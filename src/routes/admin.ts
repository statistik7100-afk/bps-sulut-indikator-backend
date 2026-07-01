import { Router, Request, Response } from 'express';
import { prisma } from '../prismaClient';
import { BASELINE_INDICATORS_V2 } from '../config/baseline';
import { invalidateCache } from '../services/cache';

const adminRoutes = Router();

// Helper untuk mencari numeric indicator_id dari string baseline_id
function getNumericIndicatorId(baselineId: string): number | null {
  const match = BASELINE_INDICATORS_V2.find(b => b.baseline_id === baselineId);
  return match && match.indicator_id !== null ? match.indicator_id : null;
}

// Endpoint untuk mendapatkan daftar indikator untuk di-manage admin
adminRoutes.get('/indicators', async (req: Request, res: Response) => {
  try {
    // Di sini seharusnya kita mengambil rawData BPS, lalu map dengan override.
    // Tapi untuk dashboard admin dasar, kita bisa hanya return data override.
    // Atau ambil rawData BPS, terus ditimpa:
    const overrides = await prisma.indicatorOverride.findMany();
    res.json({ overrides });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Endpoint untuk update/create override
adminRoutes.post('/indicators/:id/override', async (req: Request, res: Response) => {
  const baselineId = req.params.id;
  const indicatorId = getNumericIndicatorId(baselineId);
  
  if (indicatorId === null) {
    return res.status(400).json({ error: `Indicator with baseline_id '${baselineId}' does not have a valid numeric indicator_id to override.` });
  }
  const { title, value, unit } = req.body;

  try {
    const override = await prisma.indicatorOverride.upsert({
      where: { indicator_id: indicatorId },
      update: { title, value, unit, updated_at: new Date() },
      create: { indicator_id: indicatorId, title, value, unit },
    });
    invalidateCache();
    res.json({ success: true, override });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Endpoint untuk get series
adminRoutes.get('/indicators/:id/series', async (req: Request, res: Response) => {
  const baselineId = req.params.id;
  const indicatorId = getNumericIndicatorId(baselineId);
  
  if (indicatorId === null) return res.json({ series: [] });
  try {
    const series = await prisma.indicatorSeries.findMany({
      where: { indicator_id: indicatorId },
      orderBy: { period_label: 'asc' }
    });
    res.json({ series });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Endpoint untuk update/create series
adminRoutes.post('/indicators/:id/series', async (req: Request, res: Response) => {
  const baselineId = req.params.id;
  const indicatorId = getNumericIndicatorId(baselineId);
  
  if (indicatorId === null) {
    return res.status(400).json({ error: `Indicator with baseline_id '${baselineId}' does not have a valid numeric indicator_id.` });
  }
  const { period_label, value } = req.body;

  try {
    const series = await prisma.indicatorSeries.upsert({
      where: {
        indicator_id_period_label: {
          indicator_id: indicatorId,
          period_label
        }
      },
      update: { value, updated_at: new Date() },
      create: { indicator_id: indicatorId, period_label, value },
    });
    invalidateCache();
    res.json({ success: true, series });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Helper endpoint for BPS Dynamic
import https from 'https';
import axios from 'axios';
const httpsAgent = new https.Agent({ rejectUnauthorized: false });

adminRoutes.get('/bps-dynamic', async (req: Request, res: Response) => {
  const { varId, th } = req.query; // th = 125;126 etc.
  const apiKey = process.env.BPS_API_KEY;

  if (!varId || !th) return res.status(400).json({ error: 'Missing varId or th parameter' });

  const url = `https://webapi.bps.go.id/v1/api/list/model/data/domain/7100/var/${varId}/th/${th}/key/${apiKey}`;
  try {
    const response = await axios.get(url, { httpsAgent });
    res.json(response.data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default adminRoutes;
