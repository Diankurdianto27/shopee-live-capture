"use strict";

const statusEl = document.getElementById("status");
const pageTypeEl = document.getElementById("page-type");
const captureBtn = document.getElementById("capture");
const countEl = document.getElementById("count");
const lastEl = document.getElementById("last");
const listEl = document.getElementById("list");
const reloadBtn = document.getElementById("reload-tab");
let currentTab = null;

function setStatus(message, kind) {
  statusEl.textContent = message;
  statusEl.classList.remove("error", "ok");
  if (kind) statusEl.classList.add(kind);
}

function isListingUrl(url) {
  if (!url) return false;
  let path;
  try {
    path = new URL(url).pathname;
  } catch (e) {
    return false;
  }
  return (
    /\/(?:search|top_products|product_specific_category)(?:\/|$)/.test(path) ||
    /-cat\.\d+/i.test(path) ||
    /\/(?:cat|hashtag)\//.test(path)
  );
}

function pageType(url) {
  if (!url) return "-";
  let path;
  try {
    path = new URL(url).pathname;
  } catch (e) {
    return "-";
  }
  if (/\/product\//.test(path)) return "Produk";
  if (/\/shop\//.test(path)) return "Toko";
  if (isListingUrl(url)) return "Daftar produk";
  return "Lainnya";
}

function isShopeeUrl(url) {
  return /^https:\/\/(www\.)?shopee\.co\.id\//i.test(url || "");
}

function download(filename, text, type) {
  const blob = new Blob([text], { type: type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function flatRecord(record) {
  return {
    captured_at_wib: record.captured_at_wib || "",
    page_type: record.page_type || "",
    url: record.url || "",
    title: record.title || "",
    shop_id: record.shop_id || "",
    product_id: record.product_id || "",
    price_value: record.price && record.price.value !== undefined ? record.price.value : "",
    price_currency: record.price && record.price.currency ? record.price.currency : "",
    sold_raw: record.sold && record.sold.raw ? record.sold.raw : "",
    sold_value: record.sold && record.sold.value !== undefined ? record.sold.value : "",
    sold_approx: record.sold && record.sold.approx ? "1" : "0",
    rating_value: record.rating && record.rating.value !== undefined ? record.rating.value : "",
    review_count: record.rating && record.rating.review_count !== undefined ? record.rating.review_count : "",
    commission_percent: record.commission && record.commission.percent !== undefined ? record.commission.percent : "",
    commission_value: record.commission && record.commission.value !== undefined ? record.commission.value : "",
    stock_value: record.stock && record.stock.value !== undefined ? record.stock.value : "",
    image_count: record.media && record.media.image_count !== undefined ? record.media.image_count : "",
    video_count: record.media && record.media.video_count !== undefined ? record.media.video_count : "",
    first_image_url: record.media && record.media.first_image_url ? record.media.first_image_url : ""
  };
}

function csvCell(value) {
  const s = String(value === null || value === undefined ? "" : value);
  return '"' + s.replace(/"/g, '""') + '"';
}

function toCsv(captures) {
  if (!captures.length) return "";
  const rows = captures.map(flatRecord);
  const headers = Object.keys(rows[0]);
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(headers.map((key) => csvCell(row[key])).join(","));
  }
  return lines.join("\r\n");
}

function summarize(record) {
  if (record.page_type === "listing" || record.page_type === "search") {
    return record.title || record.url || "(tanpa judul)";
  }
  return record.title || record.url || "(tanpa judul)";
}

async function refresh() {
  const data = await chrome.storage.local.get({ captures: [] });
  const captures = data.captures || [];
  countEl.textContent = String(captures.length);
  lastEl.textContent = captures.length ? captures[0].captured_at_wib || "-" : "-";

  if (!captures.length) {
    listEl.innerHTML = '<li class="empty">Belum ada data.</li>';
    return;
  }

  listEl.innerHTML = captures
    .slice(0, 10)
    .map(
      (record) =>
        "<li><strong>" +
        summarize(record) +
        "</strong><span>" +
        (record.captured_at_wib || "") +
        "</span></li>"
    )
    .join("");
}

async function requestCapture(tab, mode) {
  try {
    const result = await chrome.tabs.sendMessage(tab.id, { type: "capture", mode });
    if (result && result.ok) return result;
    if (result && result.error) throw new Error(result.error);
  } catch (error) {
    // Fallback: inject the content script on demand (also covers Site access = On click).
  }

  if (!chrome.scripting || !chrome.scripting.executeScript) {
    throw new Error("Content script tidak terhubung.");
  }

  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["core.js", "content.js"]
  });
  await new Promise((resolve) => setTimeout(resolve, 100));

  const result = await chrome.tabs.sendMessage(tab.id, { type: "capture", mode });
  if (!result || !result.ok) {
    throw new Error(result && result.error ? result.error : "Respons kosong dari halaman.");
  }
  return result;
}

async function prepareTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab || null;
  reloadBtn.hidden = true;
  if (!tab) {
    setStatus("Tidak ada tab aktif.", "error");
    return null;
  }
  pageTypeEl.textContent = pageType(tab.url);
  if (!isShopeeUrl(tab.url)) {
    captureBtn.disabled = true;
    captureBtn.textContent = "Buka halaman Shopee";
    setStatus("Buka halaman Shopee dulu. Data ekspor tetap bisa dipakai.", "error");
    return null;
  }
  captureBtn.disabled = false;
  captureBtn.textContent = isListingUrl(tab.url) ? "Capture semua produk" : "Capture halaman";
  return tab;
}

captureBtn.addEventListener("click", async () => {
  const tab = await prepareTab();
  if (!tab) return;
  captureBtn.disabled = true;
  setStatus("Mengambil data yang terlihat…");
  try {
    const result = await requestCapture(tab, isListingUrl(tab.url) ? "list" : "page");
    if (!result || !result.ok) {
      throw new Error(result && result.error ? result.error : "Respons kosong dari halaman.");
    }
    setStatus(
      result.mode === "list"
        ? result.count + " produk disimpan."
        : "Halaman disimpan.",
      "ok"
    );
  } catch (error) {
    reloadBtn.hidden = false;
    setStatus(
      "Content script tidak terhubung. Di chrome://extensions → Details → Site access → On all sites (atau tambahkan shopee.co.id), lalu Ctrl+Shift+R.",
      "error"
    );
  } finally {
    await refresh();
    await prepareTab();
  }
});

document.getElementById("export-json").addEventListener("click", async () => {
  const { captures = [] } = await chrome.storage.local.get({ captures: [] });
  if (!captures.length) {
    setStatus("Belum ada data.", "error");
    return;
  }
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  download(
    "shopee-live-capture-" + stamp + ".json",
    JSON.stringify(captures, null, 2),
    "application/json"
  );
  setStatus(captures.length + " rekaman diexport.", "ok");
});

document.getElementById("export-csv").addEventListener("click", async () => {
  const { captures = [] } = await chrome.storage.local.get({ captures: [] });
  if (!captures.length) {
    setStatus("Belum ada data.", "error");
    return;
  }
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  download(
    "shopee-live-capture-" + stamp + ".csv",
    toCsv(captures),
    "text/csv;charset=utf-8"
  );
  setStatus(captures.length + " rekaman diexport.", "ok");
});

document.getElementById("clear").addEventListener("click", async () => {
  const { captures = [] } = await chrome.storage.local.get({ captures: [] });
  if (!captures.length) {
    setStatus("Belum ada data.", "error");
    return;
  }
  if (!confirm("Hapus semua data tersimpan?")) return;
  await chrome.storage.local.set({ captures: [] });
  setStatus("Semua data dihapus.", "ok");
  await refresh();
  await prepareTab();
});

reloadBtn.addEventListener("click", async () => {
  if (!currentTab) return;
  reloadBtn.disabled = true;
  try {
    await chrome.tabs.reload(currentTab.id);
    window.close();
  } catch (error) {
    setStatus("Gagal memuat ulang halaman: " + error.message, "error");
  } finally {
    reloadBtn.disabled = false;
  }
});

prepareTab().catch((error) => {
  setStatus("Gagal membaca tab: " + error.message, "error");
});
refresh().catch((error) => {
  setStatus("Gagal membaca data: " + error.message, "error");
});