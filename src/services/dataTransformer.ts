import { BpsIndicatorRaw, BaselineIndicator, PosterCard, PosterPayload, PosterMeta, PosterPeriod } from "../types";
import { BASELINE_INDICATORS_V2 } from "../config/baseline";

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .replace(/[‐-–—]/g, "-")
    .trim();
}

function matchesKeywords(title: string, keywords: string[]): boolean {
  const t = normalizeText(title);
  return keywords.some((k) => t.includes(normalizeText(k)));
}

export function findBaselineMatch(
  apiItem: {
    indicator_id?: number;
    var?: number;
    subject_csa?: number;
    title?: string;
  },
  baseline: BaselineIndicator[] = BASELINE_INDICATORS_V2,
): BaselineIndicator | null {
  // 1. PALING AKURAT → indicator_id
  if (typeof apiItem.indicator_id === "number" && apiItem.indicator_id !== null) {
    const byId = baseline.find((b) => b.indicator_id === apiItem.indicator_id);
    if (byId) return byId;
  }

  // 2. fallback: var saja (jangan pakai subject_csa!)
  if (typeof apiItem.var === "number" && apiItem.var !== null) {
    const byVar = baseline.find((b) => b.var === apiItem.var);
    if (byVar) return byVar;
  }

  // 3. fallback terakhir: keyword
  if (apiItem.title) {
    const byKeywords = baseline.find((b) =>
      matchesKeywords(apiItem.title!, b.match_keywords),
    );
    if (byKeywords) return byKeywords;
  }

  return null;
}

function groupByBaseline(
  raw: BpsIndicatorRaw[],
  baseline: BaselineIndicator[] = BASELINE_INDICATORS_V2,
): Map<string, BpsIndicatorRaw[]> {
  const map = new Map<string, BpsIndicatorRaw[]>();

  for (const item of raw) {
    const match = findBaselineMatch(
      {
        indicator_id: item.indicator_id,
        var: item.var,
        subject_csa: item.subject_csa,
        title: item.title,
      },
      baseline,
    );

    if (!match) continue;

    if (!map.has(match.baseline_id)) {
      map.set(match.baseline_id, []);
    }

    map.get(match.baseline_id)!.push(item);
  }

  return map;
}

function capitalize(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

function parsePeriod(periode?: string): PosterPeriod {
  if (!periode) return {};
  const p = periode.trim();

  // "Desember 2025" / "Januari 2026"
  const m1 = p.match(/^([A-Za-zÀ-ÿ]+)\s+(\d{4})$/i);
  if (m1) return { label: capitalize(m1[1]), year: Number(m1[2]) };

  // "Triwulan IV 2025"
  const m2 = p.match(/^(Triwulan\s+[IVX]+)\s+(\d{4})$/i);
  if (m2) return { label: capitalize(m2[1]), year: Number(m2[2]) };

  // "Tahun 2025" (kadang API juga pakai "Tahun 2026")
  const m3 = p.match(/^Tahun\s+(\d{4})$/i);
  if (m3) return { label: String(Number(m3[1])), year: Number(m3[1]) };

  // "Semester 2 2025"
  const m4 = p.match(/^(Semester\s+\d)\s+(\d{4})$/i);
  if (m4) return { label: capitalize(m4[1]), year: Number(m4[2]) };

  // fallback: coba ambil tahun terakhir yang 4 digit
  const y = p.match(/(\d{4})/);
  if (y) return { label: p, year: Number(y[1]) };

  return { label: p };
}

function buildCardsFromBaseline(
  grouped: Map<string, BpsIndicatorRaw[]>,
  baseline: BaselineIndicator[] = BASELINE_INDICATORS_V2,
  overrides: any[] = [],
  seriesData: any[] = []
): PosterCard[] {
  const cards: PosterCard[] = [];

  for (const b of baseline) {
    const items = grouped.get(b.baseline_id);
    const override = overrides.find(o => o.indicator_id === b.indicator_id);
    const series = seriesData.filter(s => s.indicator_id === b.indicator_id).map(s => ({ period_label: s.period_label, value: s.value }));

    if (!items || items.length === 0) {
      if (override) {
        cards.push({
          id: b.baseline_id,
          title: override.title || b.title,
          category: b.category,
          type: "single",
          period: {},
          data: {
            value: override.value !== null ? override.value : null,
            unit: override.unit || b.unit,
          },
          ...(series.length > 0 ? { series } : {})
        });
      } else {
        cards.push({
          id: b.baseline_id,
          title: b.title,
          category: b.category,
          type: "single",
          period: {},
          data: {
            value: null,
            unit: b.unit,
            status: "missing",
          },
          ...(series.length > 0 ? { series } : {})
        });
      }
      continue;
    }
    
    // Ambil item pertama (terupdate/paling relevan)
    const item = items[0];

    cards.push({
      id: b.baseline_id,
      title: override?.title || b.title,
      category: b.category,
      type: "single",
      period: parsePeriod(item.periode),
      data: {
        value: override?.value !== undefined && override?.value !== null ? override.value : (item.value !== null && item.value !== undefined ? Number(item.value) : null),
        unit: override?.unit || (item.unit === "Tidak Ada Satuan" ? undefined : item.unit),
      },
      ...(series.length > 0 ? { series } : {})
    });
  }

  return cards;
}

export function processToPosterPayload(
  raw: BpsIndicatorRaw[],
  meta?: Partial<PosterMeta>,
  overrides: any[] = [],
  seriesData: any[] = []
): PosterPayload {
  const grouped = groupByBaseline(raw, BASELINE_INDICATORS_V2);
  const cards = buildCardsFromBaseline(grouped, BASELINE_INDICATORS_V2, overrides, seriesData);

  // Cari meta otomatis jika tidak disuplai
  const periods = raw.map((r) => parsePeriod(r.periode)).filter((p) => p.year);
  let autoYear = meta?.release_year;
  let autoMonth = meta?.release_month;

  if (!autoYear && periods.length > 0) {
    autoYear = Math.max(...periods.map((p) => p.year!));
    const latestPeriod = periods.find((p) => p.year === autoYear);
    autoMonth = latestPeriod?.label;
  }

  return {
    meta: {
      province: "Sulawesi Utara",
      release_month: autoMonth,
      release_year: autoYear,
      release_date: meta?.release_date,
      ...meta,
    },
    cards,
  };
}
