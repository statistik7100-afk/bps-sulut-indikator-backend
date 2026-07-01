import axios from "axios";
import https from "https";
import { BpsIndicatorRaw, ListMeta } from "../types";

const BPS_API_URL = "https://webapi.bps.go.id";
const DOMAIN = "7100";

const httpsAgent = new https.Agent({ rejectUnauthorized: false });

/**
 * Mengambil seluruh indikator mentah dari web API BPS (multi-page).
 * Menggunakan Promise.all untuk fetch paralel agar lebih cepat dibanding sekuensial di mobile.
 */
export async function fetchAllRawIndicators(maxPages = 20): Promise<BpsIndicatorRaw[]> {
  const apiKey = process.env.BPS_API_KEY;
  if (!apiKey) {
    throw new Error("BPS_API_KEY is not defined in environment variables");
  }

  const firstUrl = `${BPS_API_URL}/v1/api/list/model/indicators/domain/${DOMAIN}/page/1/key/${apiKey}`;
  
  console.log("Fetching first page of indicators...");
  const firstResponse = await axios.get<{
    status?: string;
    data?: [ListMeta, BpsIndicatorRaw[]] | any;
    message?: string;
  }>(firstUrl, { timeout: 20000, httpsAgent });


  const firstPayload = firstResponse.data?.data;
  if (!Array.isArray(firstPayload)) {
    console.error("Invalid first page payload:", firstResponse.data);
    return [];
  }

  const meta0 = firstPayload[0] ?? {};
  const firstPageItems = Array.isArray(firstPayload[1]) ? firstPayload[1] : [];

  const totalPagesRaw = typeof meta0?.pages === "number"
    ? meta0.pages
    : Number(meta0?.pages ?? 1);

  const totalPages = Number.isFinite(totalPagesRaw)
    ? Math.min(Math.max(totalPagesRaw, 1), maxPages)
    : 1;

  const allIndicators: BpsIndicatorRaw[] = [...firstPageItems];

  // Fetch halaman selanjutnya secara paralel
  const pagePromises = [];
  for (let page = 2; page <= totalPages; page++) {
    const url = `${BPS_API_URL}/v1/api/list/model/indicators/domain/${DOMAIN}/page/${page}/key/${apiKey}`;
    pagePromises.push(
      axios.get<{
        status?: string;
        data?: [ListMeta, BpsIndicatorRaw[]] | any;
        message?: string;
      }>(url, { timeout: 20000, httpsAgent })
        .then(res => {
          const payload = res.data?.data;
          if (Array.isArray(payload) && Array.isArray(payload[1])) {
            return payload[1] as BpsIndicatorRaw[];
          }
          return [] as BpsIndicatorRaw[];
        })
        .catch(err => {
          console.warn(`Failed to fetch page ${page}:`, err.message);
          return [] as BpsIndicatorRaw[];
        })
    );
  }

  const results = await Promise.all(pagePromises);
  for (const pageItems of results) {
    allIndicators.push(...pageItems);
  }

  console.log(`Successfully fetched total of ${allIndicators.length} raw indicators from BPS`);
  return allIndicators;
}
