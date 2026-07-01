// js/app.js
import * as api from "./api.js";
import * as ui from "./ui.js";

// Global State
let allIndicators = [];
let currentIndicator = null;

// =========================================
// Initialization & Auth
// =========================================
async function init() {
  const token = api.getToken();
  if (token) {
    try {
      // Test token
      await api.verifyToken();
      showDashboard();
      await loadIndicators();
    } catch (e) {
      // Token invalid or expired
      ui.showToast("Sesi kadaluarsa atau token tidak valid. Silakan login.", "error");
      localStorage.removeItem("app_token");
    }
  }

  // Setup event listeners
  setupEventListeners();
}

init();

function showDashboard() {
  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("dashboard-screen").classList.remove("hidden");
}

function handleLogout() {
  localStorage.removeItem("app_token");
  window.location.reload();
}

// =========================================
// Data Loading & Searching
// =========================================
async function loadIndicators() {
  document.getElementById("indicators-count").innerText = "Memuat data dari BPS...";
  try {
    allIndicators = await api.fetchIndicators();
    applyFilters();
  } catch (err) {
    ui.showToast("Gagal mengambil data indikator: " + err.message, "error");
    document.getElementById("indicators-count").innerText = "Error memuat data.";
  }
}

function applyFilters() {
  const query = (document.getElementById("search-input").value || "").toLowerCase();
  const category = document.getElementById("category-filter").value;

  const filtered = allIndicators.filter(ind => {
    const matchSearch = ind.title.toLowerCase().includes(query) || (ind.category || "").toLowerCase().includes(query);
    const matchCat = category === "all" || ind.category === category;
    return matchSearch && matchCat;
  });

  ui.renderIndicatorsList(filtered, "indicators-list", handleIndicatorClick);
}

let searchTimeout;
function handleSearchInput() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    applyFilters();
  }, 300); // Debounce 300ms
}

// =========================================
// Drawer & Editing Logic
// =========================================
function handleIndicatorClick(indicator) {
  currentIndicator = indicator;
  ui.populateDrawer(indicator);
  ui.openDrawer();
}

// SIMPAN OVERRIDE
async function handleSaveOverride(e) {
  e.preventDefault();
  if (!currentIndicator) return;

  const btn = document.getElementById("btn-save-override");
  const originalText = btn.innerText;
  btn.innerText = "Menyimpan...";
  btn.disabled = true;

  const payload = {
    title: document.getElementById("input-title").value,
    value: parseFloat(document.getElementById("input-value").value),
    unit: document.getElementById("input-unit").value
  };

  try {
    await api.saveOverride(currentIndicator.id, payload);
    ui.showToast("Override berhasil disimpan!", "success");
    // Reload list to get updated status
    await loadIndicators(); 
    // Wait UI to update then close drawer or keep open. Let's keep open and just update current status.
    ui.closeDrawer();
  } catch (err) {
    ui.showToast(err.message, "error");
  } finally {
    btn.innerText = originalText;
    btn.disabled = false;
  }
}

// RESET OVERRIDE
async function handleResetOverride() {
  if (!currentIndicator) return;
  if (!confirm("Apakah Anda yakin ingin menghapus manual override ini dan menggunakan nilai asli API BPS?")) return;

  const btn = document.getElementById("btn-reset-override");
  btn.disabled = true;

  const payload = {
    title: null,
    value: null,
    unit: null
  };

  try {
    // Send nulls to clear it (or backend needs a DELETE route, but currently we use upsert with null if supported)
    await api.saveOverride(currentIndicator.id, payload);
    ui.showToast("Override telah direset ke nilai asli.", "success");
    await loadIndicators();
    ui.closeDrawer();
  } catch (err) {
    ui.showToast(err.message, "error");
  } finally {
    btn.disabled = false;
  }
}

// SIMPAN SERIES
async function handleSaveSeries(e) {
  e.preventDefault();
  if (!currentIndicator) return;

  const btn = document.getElementById("btn-save-series");
  btn.innerText = "Menyimpan...";
  btn.disabled = true;

  // Kumpulkan data dari tabel HTML
  const tbody = document.getElementById("series-tbody");
  const rows = Array.from(tbody.querySelectorAll("tr"));
  
  // Karena backend menerima 1 row (upsert) per request /api/admin/indicators/:id/series
  // Kita loop post atau kita asumsikan backend menerima bulk array. 
  // PENTING: Backend di admin.ts menerima `{ period_label, value }` (1 per request).
  // Mari eksekusi berurutan menggunakan Promise.all.
  try {
    const promises = rows.map(tr => {
      const label = tr.querySelector(".series-label-input").value;
      const value = parseFloat(tr.querySelector(".series-value-input").value);
      if(label && !isNaN(value)) {
        return api.saveSeriesRow(currentIndicator.id, { period_label: label, value });
      }
      return Promise.resolve();
    });

    await Promise.all(promises);
    ui.showToast("Data Series berhasil diperbarui!", "success");
    await loadIndicators();
    ui.closeDrawer();
  } catch (err) {
    ui.showToast("Gagal menyimpan series: " + err.message, "error");
  } finally {
    btn.innerText = "Simpan Data Series";
    btn.disabled = false;
  }
}

// TAMBAH BARIS SERIES KOSONG
function handleAddSeriesRow() {
  const tbody = document.getElementById("series-tbody");
  tbody.appendChild(ui.createSeriesRow("", ""));
  if (window.feather) window.feather.replace();
}

// BPS DYNAMIC SEARCH HELPER
async function handleBpsSearch() {
  const varId = document.getElementById("helper-varid").value;
  const th = document.getElementById("helper-th").value;
  
  if (!varId || !th) {
    ui.showToast("Masukkan Var ID dan Tahun terlebih dahulu", "warning");
    return;
  }

  const btn = document.getElementById("btn-search-bps");
  btn.innerText = "Mencari...";
  
  const resultBox = document.getElementById("helper-result");
  
  try {
    const res = await api.searchBpsDynamic(varId, th);
    resultBox.classList.remove("hidden");
    
    if (res.data && res.data[1] && res.data[1].length > 0) {
      const itemsHtml = res.data[1].map(item => {
        // Asumsikan struktur data BPS Dynamic return: { tahun, nilai, ... }
        // Kita ambil field pertama yang mirip dengan value.
        const val = item.nilai || item.value || Object.values(item)[1] || "0";
        const label = item.tahun || item.periode || Object.values(item)[0] || `Tahun ${th}`;
        
        return `
          <div class="helper-result-item">
            <span><strong>${label}</strong>: ${val}</span>
            <button type="button" class="copy-btn" data-label="${label}" data-value="${val}">Pakai</button>
          </div>
        `;
      }).join("");
      
      resultBox.innerHTML = itemsHtml;

      // Attach click to "Pakai" buttons
      resultBox.querySelectorAll(".copy-btn").forEach(b => {
        b.addEventListener("click", (e) => {
          const l = e.target.getAttribute("data-label");
          const v = e.target.getAttribute("data-value");
          const tbody = document.getElementById("series-tbody");
          tbody.appendChild(ui.createSeriesRow(l, v));
          ui.showToast("Ditambahkan ke tabel series", "success");
        });
      });

    } else {
      resultBox.innerHTML = "<p>Data tidak ditemukan/kosong.</p>";
    }
  } catch (err) {
    ui.showToast(err.message, "error");
    resultBox.classList.add("hidden");
  } finally {
    btn.innerText = "Cari";
  }
}

// =========================================
// Setup Event Listeners
// =========================================
function setupEventListeners() {
  // Login
  document.getElementById("login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const token = document.getElementById("app-token").value;
    localStorage.setItem("app_token", token);
    try {
      await api.verifyToken();
      ui.showToast("Login Berhasil!", "success");
      showDashboard();
      await loadIndicators();
    } catch (err) {
      ui.showToast("Token salah atau akses ditolak.", "error");
      localStorage.removeItem("app_token");
    }
  });

  // Logout
  document.getElementById("btn-logout")?.addEventListener("click", handleLogout);

  // Search & Filter
  document.getElementById("search-input")?.addEventListener("input", handleSearchInput);
  document.getElementById("category-filter")?.addEventListener("change", applyFilters);

  // Drawer
  document.getElementById("drawer-overlay")?.addEventListener("click", ui.closeDrawer);
  document.getElementById("btn-close-drawer")?.addEventListener("click", ui.closeDrawer);

  // Forms
  document.getElementById("override-form")?.addEventListener("submit", handleSaveOverride);
  document.getElementById("btn-reset-override")?.addEventListener("click", handleResetOverride);
  
  document.getElementById("series-form")?.addEventListener("submit", handleSaveSeries);
  document.getElementById("btn-add-series-row")?.addEventListener("click", handleAddSeriesRow);

  // BPS Helper
  document.getElementById("btn-search-bps")?.addEventListener("click", handleBpsSearch);
}
