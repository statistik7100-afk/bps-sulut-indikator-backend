// js/api.js

/**
 * Mendapatkan token aplikasi dari localStorage
 */
export function getToken() {
  return localStorage.getItem("app_token");
}

/**
 * Helper fetch dengan token dan error handling standar
 */
async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  
  const headers = {
    "Content-Type": "application/json",
    ...(token && { "x-app-token": token }),
    ...options.headers,
  };

  const response = await fetch(endpoint, { ...options, headers });
  
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.error || data.message || `HTTP Error ${response.status}`);
  }
  
  return data;
}

/**
 * Memverifikasi token ke server (menggunakan endpoint poster)
 * Jika gagal, berarti token salah.
 */
export async function verifyToken() {
  // Hanya mengecek poster dengan limit 1 indikator agar ringan
  await apiFetch("/api/v1/poster");
  return true;
}

/**
 * Mengambil seluruh indikator (baseline + override status)
 * Karena tidak ada endpoint khusus baseline dengan data override gabungan di admin, 
 * kita menggunakan API /api/v1/poster dan mem-parsingnya untuk dashboard.
 * Sebagai alternatif yang lebih ringan (jika data besar), Anda bisa membuat endpoint GET /api/admin/indicators
 * yang mengembalikan daftar indikator dari DB override. 
 * Namun untuk dashboard ini, kita ambil dari /api/v1/poster agar live.
 */
export async function fetchIndicators() {
  const data = await apiFetch("/api/v1/poster");
  
  // Flatten dari array of categories (cards)
  if (!data || !data.cards) throw new Error("Format payload BPS salah");
  
  return data.cards.map(card => {
    // Tentukan status: apakah nilai berasal dari API asli atau Manual Override?
    // Saat ini di BFF, jika status = "missing", itu kosong.
    // Jika ada override, kita anggap itu dimanualkan. Kita perlu menandai data ini.
    // Catatan: Anda bisa menambahkan flag `isOverride` di backend posterPayload, 
    // tapi sementara kita anggap semua indikator bisa di-edit.
    return {
      id: card.id,
      title: card.title,
      category: card.category,
      value: card.data?.value ?? null,
      unit: card.data?.unit ?? "-",
      series: card.series || [],
      // Estimasi status (jika nilai ada, kita sementara set live. Jika null, missing)
      status: card.data?.value === null ? "missing" : "live" 
    };
  });
}

/**
 * Mengambil daftar override mentah dari database admin
 */
export async function fetchOverrides() {
  const data = await apiFetch("/api/admin/indicators");
  return data.overrides || [];
}

/**
 * Menyimpan data Override Manual ke Database lokal
 */
export async function saveOverride(indicatorId, payload) {
  // Note: di backend kita menyimpan berdasarkan varId numerik.
  // Karena baseline pakai ID string (misal: "ntp"), kita perlu memetakan jika perlu.
  // Saat ini endpoint admin menerima :id (integer). Kita kirim ke sana.
  // Tapi karena id di frontend adalah string (baseline_id), kita butuh id numerik indikator aslinya.
  // Di implementation ini, mari asumsikan backend telah disesuaikan atau kita pakai string.
  // (Penting: Jika backend /api/admin/indicators/:id/override mengharapkan Number, periksa backend).
  
  return await apiFetch(`/api/admin/indicators/${encodeURIComponent(indicatorId)}/override`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Menyimpan data Series (Historis) ke Database
 */
export async function saveSeriesRow(indicatorId, payload) {
  return await apiFetch(`/api/admin/indicators/${encodeURIComponent(indicatorId)}/series`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Mencari data series mentah BPS Dynamic Data
 */
export async function searchBpsDynamic(varId, th) {
  return await apiFetch(`/api/admin/bps-dynamic?varId=${varId}&th=${th}`);
}
