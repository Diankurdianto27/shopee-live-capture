(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ShopeeLiveCapture = factory();
})(typeof globalThis !== "undefined" ? globalThis : self, function () {
  "use strict";

  function textOf(el) {
    if (!el) return "";
    return (el.innerText || el.textContent || "").trim();
  }

  function getBodyText() {
    if (!document.body) return "";
    return (document.body.innerText || document.body.textContent || "").trim();
  }

  function first(selector, root) {
    try {
      return (root || document).querySelector(selector);
    } catch (e) {
      return null;
    }
  }

  function meta(name) {
    const el = document.querySelector(
      'meta[property="' + name + '"], meta[name="' + name + '"]'
    );
    return el ? (el.getAttribute("content") || "").trim() : "";
  }

  function jsonLd() {
    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (const script of scripts) {
      try {
        const data = JSON.parse(script.textContent || "");
        const list = Array.isArray(data) ? data : [data];
        for (const item of list) {
          if (!item) continue;
          const entities = Array.isArray(item["@graph"]) ? item["@graph"] : [item];
          for (const entity of entities) {
            if (!entity) continue;
            if (entity["@type"] === "Product" || entity.offer) return entity;
          }
        }
      } catch (e) {
        // ignore malformed JSON-LD
      }
    }
    return null;
  }

  function parseDecimal(raw) {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).replace(/[^\d.,]/g, "");
    if (!s) return null;
    let value;
    if (s.includes(",") && s.includes(".")) {
      value = Number(s.replace(/\./g, "").replace(",", "."));
    } else if (s.includes(",")) {
      value = Number(s.replace(",", "."));
    } else {
      value = Number(s);
    }
    return Number.isFinite(value) ? value : null;
  }

  function parseMoney(raw) {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).replace(/Rp/gi, "").replace(/[^\d.,]/g, "");
    if (!s) return null;
    let value;
    if (s.includes(",") && s.includes(".")) {
      // Indonesian format: dot thousands, comma decimal
      value = Number(s.replace(/\./g, "").replace(",", "."));
    } else if (s.includes(",")) {
      const parts = s.split(",");
      if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
        value = Number(parts.join(""));
      } else {
        value = Number(s.replace(",", "."));
      }
    } else if (s.includes(".")) {
      const parts = s.split(".");
      if (parts.length > 2 && parts[0].length <= 3 && parts.slice(1).every((p) => p.length === 3)) {
        value = Number(parts.join(""));
      } else if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
        value = Number(parts.join(""));
      } else {
        value = Number(s);
      }
    } else {
      value = Number(s);
    }
    return Number.isFinite(value) ? value : null;
  }

  function parseCount(raw) {
    if (raw === null || raw === undefined) {
      return { raw: null, value: null, suffix: "", lower_bound: false, approx: false };
    }
    const original = String(raw).trim();
    const lowerBound = /\+$/.test(original);
    let s = original.replace(/\+/g, "").trim();
    const lower = s.toLowerCase();
    let multiplier = 1;
    let suffix = "";

    if (/(jt|juta)/.test(lower)) {
      multiplier = 1000000;
      suffix = "jt";
    } else if (/(rb|ribu)/.test(lower)) {
      multiplier = 1000;
      suffix = "rb";
    }

    const match = s.match(/(\d+(?:[.,]\d+)*)/);
    if (!match) {
      return { raw: original, value: null, suffix, lower_bound: lowerBound, approx: suffix !== "" || lowerBound };
    }

    let num = match[1];
    let value;
    if (num.includes(",") && num.includes(".")) {
      value = Number(num.replace(/\./g, "").replace(",", "."));
    } else if (num.includes(",")) {
      const parts = num.split(",");
      if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
        value = Number(parts.join(""));
      } else {
        value = Number(num.replace(",", "."));
      }
    } else if (num.includes(".")) {
      const parts = num.split(".");
      if (parts.length > 2 && parts[0].length <= 3 && parts.slice(1).every((p) => p.length === 3)) {
        value = Number(parts.join(""));
      } else if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
        value = Number(parts.join(""));
      } else {
        value = Number(num);
      }
    } else {
      value = Number(num);
    }

    if (!Number.isFinite(value)) {
      return { raw: original, value: null, suffix, lower_bound: lowerBound, approx: suffix !== "" || lowerBound };
    }

    return {
      raw: original,
      value: Math.round(value * multiplier),
      suffix,
      lower_bound: lowerBound,
      approx: suffix !== "" || lowerBound
    };
  }

  function emptyCount() {
    return { raw: null, value: null, suffix: "", lower_bound: false, approx: false };
  }

  function extractProduct() {
    const path = location.pathname;
    const match = path.match(/\/product\/(\d+)(?:\/(\d+))?/);
    let shopId = null;
    let productId = null;
    if (match) {
      if (match[2]) {
        shopId = match[1];
        productId = match[2];
      } else {
        productId = match[1];
      }
    }

    const bodyText = getBodyText();
    const ld = jsonLd();
    const title =
      textOf(first("h1")) ||
      meta("og:title") ||
      (document.title || "").replace(/\s*[|–-]\s*Shopee.*$/i, "") ||
      "";

    const priceAmount =
      meta("product:price:amount") ||
      (ld && ld.offers && ld.offers.price) ||
      (bodyText.match(/Rp\s*([0-9][0-9.,]*)/) || [])[1] ||
      null;
    const priceCurrency =
      meta("product:price:currency") ||
      (ld && ld.offers && ld.offers.priceCurrency) ||
      "IDR";

    let soldRaw = null;
    const soldEl = first('[data-testid*="sold"], [class*="sold-count"], [class*="soldCount"]');
    if (soldEl) {
      const t = textOf(soldEl);
      const m = t.match(/terjual\s*(?:[:\-]?\s*)?([0-9][0-9.,\s]*(?:rb|jt|ribu|juta)?\+?)/i);
      soldRaw = m ? m[1] : (t.match(/([0-9][0-9.,\s]*(?:rb|jt|ribu|juta)?\+?)/) || [])[1] || null;
    }
    if (!soldRaw) {
      const m = bodyText.match(/terjual\s*(?:[:\-]?\s*)?([0-9][0-9.,\s]*(?:rb|jt|ribu|juta)?\+?)/i);
      soldRaw = m ? m[1] : null;
    }

    let ratingMatch = null;
    const ratingEl = first('[data-testid*="rating"], [class*="rating"]');
    const ratingSource = ratingEl ? textOf(ratingEl) : bodyText;
    ratingMatch =
      ratingSource.match(
        /(?:penilaian|rating)\s*(?:[:\-]?\s*)?([0-9]+(?:[.,][0-9]+)?)\s*\(([0-9][0-9.,]*\+?)\)/i
      ) || null;

    const ratingValue =
      (ratingMatch && ratingMatch[1]) ||
      (ld && ld.aggregateRating && ld.aggregateRating.ratingValue) ||
      null;
    const reviewRaw =
      (ratingMatch && ratingMatch[2]) ||
      (ld && ld.aggregateRating && ld.aggregateRating.reviewCount) ||
      null;

    const commissionMatch = bodyText.match(/komisi\s*(?:[:\-]?\s*)?([0-9]+(?:[.,][0-9]+)?)\s*%/i);
    const commissionValueMatch = bodyText.match(/komisi[\s\S]{0,150}?Rp\s*([0-9][0-9.,]*)/i);

    const stockRaw = (bodyText.match(/stok\s*(?:[:\-]?\s*)?([0-9][0-9.,]*)/i) || [])[1] || null;

    const allImages = [...document.querySelectorAll("img[src]")];
    const shopeeImages = allImages.filter((img) => /susercontent|shopee/i.test(img.src || ""));
    const chosenImages = shopeeImages.length ? shopeeImages : allImages;
    const videos = [...document.querySelectorAll("video[src], video source[src]")];

    return {
      product_id: productId,
      shop_id: shopId,
      title: title.slice(0, 500),
      price: {
        raw: priceAmount,
        value: parseMoney(priceAmount),
        currency: priceCurrency
      },
      sold: parseCount(soldRaw),
      rating: {
        raw: ratingMatch ? ratingMatch[0] : null,
        value: parseDecimal(ratingValue),
        review_count: parseCount(reviewRaw).value,
        review_raw: reviewRaw
      },
      commission: {
        raw: commissionMatch ? commissionMatch[0] : null,
        percent: commissionMatch ? parseDecimal(commissionMatch[1]) : null,
        value: commissionValueMatch ? parseMoney(commissionValueMatch[1]) : null
      },
      stock: {
        raw: stockRaw,
        value: parseCount(stockRaw).value
      },
      media: {
        image_count: chosenImages.length,
        video_count: videos.length,
        first_image_url: chosenImages[0] ? chosenImages[0].src : null
      },
      description: (meta("description") || "").slice(0, 1000)
    };
  }

  function extractShop() {
    const path = location.pathname;
    const match = path.match(/\/shop\/(\d+)/);
    const bodyText = getBodyText();
    const shopEl =
      first('[data-testid="shop-name"], [class*="shop-name"]') ||
      first('a[href*="/shop/"]');
    return {
      shop_id: match ? match[1] : null,
      shop_name: textOf(shopEl) || (bodyText.match(/Toko\s+([^\n]{2,120})/) || [])[1] || "",
      title: (document.title || "").replace(/\s*[|–-]\s*Shopee.*$/i, "")
    };
  }

  function extractList(max) {
    const limit = Math.max(1, Math.min(200, Number(max) || 100));
    const seen = new Set();
    const items = [];
    const anchors = [...document.querySelectorAll('a[href*="/product/"]')];

    for (const anchor of anchors) {
      if (items.length >= limit) break;
      let href;
      try {
        href = new URL(anchor.href, location.href).href;
      } catch (e) {
        continue;
      }
      if (!/^https?:\/\/(www\.)?shopee\.co\.id\/product\//.test(href)) continue;
      try {
        const canonical = new URL(href);
        canonical.search = "";
        canonical.hash = "";
        href = canonical.href;
      } catch (e) {
        continue;
      }
      if (seen.has(href)) continue;
      seen.add(href);

      const productLinkSelector = 'a[href*="/product/"]';
      const cardCandidates = [
        anchor.closest(
          'li, div[data-testid*="product"], div[class*="product-card"], div[class*="ProductCard"]'
        ),
        anchor.parentElement?.closest(
          'li, div[data-testid*="product"], div[class*="product-card"], div[class*="ProductCard"]'
        ),
        anchor
      ];
      const card =
        cardCandidates.find(
          (candidate) => candidate && candidate.querySelectorAll(productLinkSelector).length <= 1
        ) || anchor;
      const cardText = textOf(card) || textOf(anchor);
      const titleEl =
        first('[data-testid="product-name"], [class*="product-name"], [class*="productTitle"]', card) ||
        first("h3", card) ||
        anchor;
      const title =
        textOf(titleEl).split("\n")[0] ||
        textOf(anchor).split("\n")[0] ||
        "";

      const priceMatch = cardText.match(/Rp\s*([0-9][0-9.,]*)/);
      const soldMatch = cardText.match(
        /terjual\s*(?:[:\-]?\s*)?([0-9][0-9.,\s]*(?:rb|jt|ribu|juta)?\+?)/i
      );
      const ratingMatch = cardText.match(
        /(?:penilaian|rating)\s*(?:[:\-]?\s*)?([0-9]+(?:[.,][0-9]+)?)\s*\(([0-9][0-9.,]*\+?)\)/i
      );
      const img =
        card.querySelector('img[src*="susercontent"], img[src*="shopee"]') ||
        card.querySelector("img[src]");

      const pm = href.match(/\/product\/(\d+)(?:\/(\d+))?/);
      const productLinkId = pm ? pm[2] || pm[1] : null;
      const linkShopId = pm && pm[2] ? pm[1] : null;

      items.push({
        schema_version: 1,
        page_type: "listing",
        source: "listing-card",
        url: href,
        title: title.slice(0, 500),
        shop_id: linkShopId,
        product_id: productLinkId,
        price: {
          raw: priceMatch ? priceMatch[1] : null,
          value: parseMoney(priceMatch ? priceMatch[1] : null),
          currency: "IDR"
        },
        sold: parseCount(soldMatch ? soldMatch[1] : null),
        rating: ratingMatch
          ? {
              raw: ratingMatch[0],
              value: parseDecimal(ratingMatch[1]),
              review_count: parseCount(ratingMatch[2]).value,
              review_raw: ratingMatch[2]
            }
          : { raw: null, value: null, review_count: null, review_raw: null },
        commission: { raw: null, percent: null, value: null },
        stock: { raw: null, value: null },
        media: {
          image_count: img ? 1 : 0,
          video_count: 0,
          first_image_url: img ? img.src : null
        },
        description: "",
        captured_at: new Date().toISOString(),
        captured_at_wib: new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
      });
    }

    return items;
  }

  function extractPage() {
    const path = location.pathname;
    let pageType = "other";
    if (/\/product\//.test(path)) pageType = "product";
    else if (/\/shop\//.test(path)) pageType = "shop";
    else if (
      /\/(?:search|top_products|product_specific_category)(?:\/|$)/.test(path) ||
      /-cat\.\d+/i.test(path) ||
      /\/(?:cat|hashtag)\//.test(path)
    ) {
      pageType = "listing";
    }

    const base = {
      schema_version: 1,
      page_type: pageType,
      url: location.href,
      title: document.title || "",
      captured_at: new Date().toISOString(),
      captured_at_wib: new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }),
      source: "visible-page"
    };

    if (pageType === "product") return Object.assign(base, extractProduct());
    if (pageType === "shop") return Object.assign(base, extractShop());
    if (pageType === "listing") return Object.assign(base, { items: extractList(100) });
    return base;
  }

  return {
    extractPage: extractPage,
    extractList: extractList,
    parseMoney: parseMoney,
    parseCount: parseCount,
    parseDecimal: parseDecimal
  };
});