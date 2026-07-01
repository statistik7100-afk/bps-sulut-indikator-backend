import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import path from "path";
import rateLimit from "express-rate-limit";
import "dotenv/config";

import { fetchAllRawIndicators } from "./services/bpsFetcher";
import { processToPosterPayload } from "./services/dataTransformer";
import { getCachedPayload, setCachedPayload, invalidateCache } from "./services/cache";

import { prisma } from "./prismaClient";
import adminRoutes from "./routes/admin";

const app = express();
const PORT = process.env.PORT || 3000;

// Konfigurasi CORS dasar
app.use(cors());
app.use(express.json());

// Serve static frontend UI
app.use('/admin', express.static(path.join(__dirname, "../public")));

// 1. Health check (Umum, tanpa otentikasi, berguna untuk ping monitoring)
app.get("/health", (req: Request, res: Response) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

// Admin routes (tanpa rate limiter ketat untuk internal dashboard, bisa ditambahkan auth middleware nanti)
app.use('/api/admin', adminRoutes);

// 2. Rate Limiting: Maksimal 30 request per menit per alamat IP
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 menit
  max: 30, 
  message: {
    error: "Too many requests, please try again later.",
    message: "Terlalu banyak permintaan dari IP Anda, silakan coba lagi setelah 1 menit."
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// 3. Security Middleware: Validasi Shared Secret Token (App Token)
const verifyAppToken = (req: Request, res: Response, next: NextFunction) => {
  // Untuk endpoint admin yang sudah punya auth sendiri, kita bisa skip ini
  // Tapi karena ini BFF sederhana, kita biarkan saja.
  const clientToken = req.headers["x-app-token"];
  const serverToken = process.env.APP_SECRET_TOKEN;

  if (!serverToken) {
    console.error("Peringatan: APP_SECRET_TOKEN belum didefinisikan di .env!");
    return res.status(500).json({ error: "Server configuration error: APP_SECRET_TOKEN missing" });
  }

  if (!clientToken || clientToken !== serverToken) {
    return res.status(401).json({ error: "Unauthorized access: Invalid or missing x-app-token header" });
  }

  next();
};

// Amankan rute API di bawah ini menggunakan filter token
app.use(verifyAppToken);

// 4. Endpoint Utama: GET /api/v1/poster
app.get("/api/v1/poster", async (req: Request, res: Response) => {
  const forceRefresh = req.query.force === "true";

  try {
    if (forceRefresh) {
      console.log("Force refresh dipicu, mengosongkan cache...");
      invalidateCache();
    } else {
      const cached = getCachedPayload();
      if (cached) {
        return res.status(200).json(cached);
      }
    }

    // Mengambil data mentah dari API BPS secara paralel
    const rawData = await fetchAllRawIndicators();
    
    // Ambil overrides dan series dari Database lokal
    const overrides = await prisma.indicatorOverride.findMany();
    const seriesData = await prisma.indicatorSeries.findMany();

    // Mengolah raw data BPS ke format PosterPayload dengan menggabungkan data DB
    const payload = processToPosterPayload(rawData, undefined, overrides, seriesData);
    
    // Menyimpan hasil olah data ke cache memori
    setCachedPayload(payload);

    return res.status(200).json(payload);
  } catch (error: any) {
    console.error("Gagal memproses data poster:", error.message || error);
    return res.status(500).json({
      error: "Internal Server Error",
      message: error.message || "Failed to fetch and process BPS indicators",
    });
  }
});

// Menjalankan server lokal
app.listen(PORT, () => {
  console.log(`BPS Sulut BFF Backend berjalan pada http://localhost:${PORT}`);
});
