export type IndicatorCategory =
  | "Statistik Ekonomi"
  | "Statistik Demografi & Sosial"
  | "Statistik Lingkungan Hidup & Multi-Domain";

export type BpsIndicatorRaw = {
  var: number;
  indicator_id: number;
  subject_csa: number;
  title: string;
  name: string;
  data_source: string;
  value: number;
  unit: string;
  category: number;
  hash_id: string;
  periode: string;
};

export type ListMeta = {
  page: number;
  pages: number;
  per_page: number;
  count: number;
  total: number;
};

export type PosterMeta = {
  province: string;
  release_month?: string;
  release_year?: number;
  release_date?: string; // YYYY-MM-DD
};

export type PosterPeriod = {
  label?: string;
  year?: number;
};

export type SingleCard = {
  id: string;
  category: string;
  title: string;
  type: "single";
  data: Record<string, any>;
  period: PosterPeriod;
  series?: Array<{ period_label: string; value: number }>;
};

export type MultiCard = {
  id: string;
  category: string;
  title: string;
  type: "multi";
  data: Array<{ label: string; value: number; unit?: string }>;
  period: PosterPeriod;
  series?: Array<{ period_label: string; value: number }>;
};

export type PosterCard = SingleCard | MultiCard;

export type PosterPayload = {
  meta: PosterMeta;
  cards: Array<SingleCard | MultiCard>;
};

export type BaselineIndicator = {
  baseline_id: string;
  category: IndicatorCategory;
  title: string;
  indicator_id: number | null;
  var: number | null;
  subject_csa: number | null;
  unit: string | null;
  group_key: string;
  match_keywords: string[];
};
