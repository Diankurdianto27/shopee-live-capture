(function () {
  "use strict";

  if (globalThis.__shopeeLiveCaptureV2Loaded) return;
  globalThis.__shopeeLiveCaptureV2Loaded = true;

  const core = globalThis.ShopeeLiveCapture;
  if (!core) return;

  const MAX_CAPTURES = 500;

  async function saveCapture(record) {
    const data = await chrome.storage.local.get({ captures: [] });
    const captures = data.captures || [];
    const next = record.url ? captures.filter((item) => item.url !== record.url) : captures;
    next.unshift(record);
    if (next.length > MAX_CAPTURES) next.length = MAX_CAPTURES;
    await chrome.storage.local.set({ captures: next });
  }

  async function handleCapture(mode) {
    if (mode === "list") {
      const items = core.extractList(100);
      if (!items.length) {
        return { ok: false, error: "Belum ada kartu produk yang terlihat. Scroll/refresh lalu coba lagi." };
      }
      for (const item of items) await saveCapture(item);
      return { ok: true, count: items.length, mode: "list" };
    }

    const data = core.extractPage();
    await saveCapture(data);
    return { ok: true, count: 1, mode: "page" };
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || message.type !== "capture") return;
    handleCapture(message.mode)
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ ok: false, error: error.message || String(error) }));
    return true;
  });
})();