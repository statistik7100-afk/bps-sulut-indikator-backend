import { PosterPayload } from "../types";

let cachedData: PosterPayload | null = null;
let lastFetchTime = 0;
const TTL = 12 * 60 * 60 * 1000; // 12 Jam dalam milidetik

/**
 * Mengambil payload dari cache jika cache masih valid (belum lewat TTL).
 * Mengembalikan null jika cache kosong atau kadaluwarsa.
 */
export function getCachedPayload(): PosterPayload | null {
  const now = Date.now();
  if (cachedData && (now - lastFetchTime) < TTL) {
    console.log("Serving PosterPayload from memory cache");
    return cachedData;
  }
  return null;
}

/**
 * Menyimpan payload baru ke cache dan mencatat waktu penyimpanan.
 */
export function setCachedPayload(data: PosterPayload): void {
  cachedData = data;
  lastFetchTime = Date.now();
  console.log(`PosterPayload cached at: ${new Date(lastFetchTime).toISOString()}`);
}

/**
 * Mengosongkan cache secara manual jika diperlukan (misal untuk force refresh).
 */
export function invalidateCache(): void {
  cachedData = null;
  lastFetchTime = 0;
  console.log("Memory cache invalidated");
}
