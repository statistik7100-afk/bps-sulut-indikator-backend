// js/ui.js

/**
 * Helper untuk format ribuan (Indonesian locale)
 */
function formatNumber(n) {
  if (n === null || n === undefined || isNaN(Number(n))) return "N/A";
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(Number(n));
}

/**
 * Tampilkan pesan notifikasi (Toast)
 */
export function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  
  // Icon based on type
  const iconName = type === "success" ? "check-circle" : (type === "warning" ? "alert-triangle" : "x-circle");
  
  toast.innerHTML = `
    <i data-feather="${iconName}"></i>
    <span>${message}</span>
  `;
  
  container.appendChild(toast);
  if (window.feather) window.feather.replace();

  setTimeout(() => {
    toast.classList.add("fade-out");
    setTimeout(() => {
      if (container.contains(toast)) container.removeChild(toast);
    }, 300);
  }, 3000);
}

/**
 * Render daftar kartu indikator ke dalam grid
 */
export function renderIndicatorsList(indicators, containerId, onClickCallback) {
  const container = document.getElementById(containerId);
  const countEl = document.getElementById("indicators-count");
  if (!container) return;

  container.innerHTML = "";
  if (countEl) countEl.innerText = `${indicators.length} Indikator`;

  if (indicators.length === 0) {
    container.innerHTML = `<p style="color:var(--text-muted); grid-column: 1/-1; text-align:center;">Tidak ada indikator ditemukan.</p>`;
    return;
  }

  const fragment = document.createDocumentFragment();

  indicators.forEach(ind => {
    const card = document.createElement("div");
    card.className = "glass-card indicator-card";
    
    // Tentukan badge visual (kuning jika manual override, hijau jika asli)
    // Di endpoint poster saat ini, nilai override akan menggantikan nilai BPS secara seamless.
    // Jika ada indikasi override, kita warnai berbeda. Untuk sekarang, asumsikan jika punya status 'live', itu hijau.
    // Kita cek apakah 'series' > 0 juga sebagai indikasi telah diubah manual.
    // Nanti kita tingkatkan logic flag isOverride di API.
    const isOverridden = ind.status === "override" || ind.series.length > 0;
    
    const badgeHtml = isOverridden 
      ? `<span class="badge badge-warning">Ada Manual Override</span>`
      : `<span class="badge badge-success">Data API BPS</span>`;

    card.innerHTML = `
      <span class="card-category">${ind.category}</span>
      <h3 class="card-title">${ind.title}</h3>
      <div style="margin-bottom: 0.5rem;">${badgeHtml}</div>
      <div class="card-footer">
        <span class="card-value">${ind.value !== null ? formatNumber(ind.value) : "N/A"}</span>
        <span class="card-unit">${ind.unit || ""}</span>
      </div>
    `;

    card.addEventListener("click", () => onClickCallback(ind));
    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

/**
 * Kontrol Drawer Samping
 */
export function openDrawer() {
  document.getElementById("detail-drawer")?.classList.add("open");
  document.getElementById("drawer-overlay")?.classList.remove("hidden");
}

export function closeDrawer() {
  document.getElementById("detail-drawer")?.classList.remove("open");
  document.getElementById("drawer-overlay")?.classList.add("hidden");
}

/**
 * Isi (populate) form detail di drawer dengan data indikator yang diklik
 */
export function populateDrawer(ind) {
  document.getElementById("drawer-title-text").innerText = ind.title;
  
  // Set badge
  const badge = document.getElementById("drawer-status-badge");
  if (badge) {
    if (ind.series.length > 0) {
      badge.className = "badge badge-warning";
      badge.innerText = "Custom Series / Override";
    } else {
      badge.className = "badge badge-success";
      badge.innerText = "API BPS Asli";
    }
  }

  // Populate Override Form
  document.getElementById("input-title").value = ind.title;
  document.getElementById("input-value").value = ind.value !== null ? ind.value : "";
  document.getElementById("input-unit").value = ind.unit || "";
  
  // Kosongkan helper result
  document.getElementById("helper-result").innerHTML = "";
  document.getElementById("helper-result").classList.add("hidden");

  // Populate Series Form
  renderSeriesTable(ind.series);
}

/**
 * Render tabel series
 */
export function renderSeriesTable(seriesArr = []) {
  const tbody = document.getElementById("series-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  seriesArr.forEach((s) => {
    tbody.appendChild(createSeriesRow(s.period_label, s.value));
  });
  
  if (window.feather) window.feather.replace();
}

/**
 * Membuat tr element untuk 1 baris data series
 */
export function createSeriesRow(label = "", value = "") {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input type="text" value="${label}" placeholder="Cth: Tahun 2025" class="series-label-input" required /></td>
    <td><input type="number" step="any" value="${value !== null ? value : ''}" placeholder="Cth: 120" class="series-value-input" required /></td>
    <td>
      <button type="button" class="icon-btn btn-delete-row" title="Hapus Baris">
        <i data-feather="trash-2" style="color: var(--color-danger)"></i>
      </button>
    </td>
  `;

  // Attach event hapus
  tr.querySelector(".btn-delete-row").addEventListener("click", () => {
    tr.remove();
  });

  return tr;
}
