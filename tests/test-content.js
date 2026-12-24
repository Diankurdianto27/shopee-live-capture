const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const coreSrc = fs.readFileSync(path.join(__dirname, "..", "core.js"), "utf8");
const contentSrc = fs.readFileSync(path.join(__dirname, "..", "content.js"), "utf8");

const listingHtml = `<!doctype html>
<html>
  <body>
    <a href="/product/111/222">
      <div class="product-card">
        <div class="product-name">Product One</div>
        <div>Rp 10.000</div>
        <div>Terjual 2.000</div>
        <div>Penilaian: 4.5 (1.000)</div>
      </div>
    </a>
    <a href="/product/333/444">
      <div class="product-card">
        <div class="product-name">Product Two</div>
        <div>Rp 25.500</div>
        <div>Terjual 500</div>
        <div>Penilaian: 4.8 (500)</div>
      </div>
    </a>
  </body>
</html>`;

const productHtml = `<!doctype html>
<html><head><meta property="product:price:amount" content="17290"></head>
<body><h1>Fixture Lip Cream</h1><div>Terjual 1rb+</div><div>Penilaian: 4.9 (12.345)</div></body></html>`;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setup(html, url) {
  const dom = new JSDOM(html, {
    url,
    runScripts: "outside-only",
    pretendToBeVisual: true
  });
  const { window } = dom;
  const store = { captures: [] };
  let listener = null;

  window.chrome = {
    storage: {
      local: {
        async get(defaults) {
          return { captures: store.captures.length ? store.captures : defaults.captures || [] };
        },
        async set(obj) {
          if (obj.captures) store.captures = obj.captures;
        }
      }
    },
    runtime: {
      onMessage: {
        addListener(fn) {
          listener = fn;
        }
      }
    }
  };

  window.eval(coreSrc);
  window.eval(contentSrc);
  return { window, store, getListener: () => listener };
}

test("v2 content script handles capture/list", async () => {
  const { window, store, getListener } = setup(
    listingHtml,
    "https://shopee.co.id/Perlengkapan-Rumah-cat.11043778"
  );
  const listener = getListener();
  assert.equal(typeof listener, "function");

  let response = null;
  const keepOpen = listener({ type: "capture", mode: "list" }, {}, (result) => {
    response = result;
  });
  assert.equal(keepOpen, true);
  await wait(100);

  assert.ok(response);
  assert.equal(response.ok, true);
  assert.equal(response.count, 2);
  assert.equal(store.captures.length, 2);
  assert.equal(store.captures[0].title, "Product Two");
  assert.equal(store.captures[0].price.value, 25500);
  assert.equal(store.captures[0].sold.value, 500);
  assert.equal(store.captures[1].title, "Product One");
  assert.equal(store.captures[1].price.value, 10000);
});

test("v2 content script handles capture/page", async () => {
  const { window, store, getListener } = setup(
    productHtml,
    "https://shopee.co.id/product/38076091/22358999301"
  );
  const listener = getListener();
  let response = null;
  listener({ type: "capture", mode: "page" }, {}, (result) => {
    response = result;
  });
  await wait(100);

  assert.ok(response);
  assert.equal(response.ok, true);
  assert.equal(response.count, 1);
  assert.equal(store.captures[0].product_id, "22358999301");
  assert.equal(store.captures[0].price.value, 17290);
  assert.equal(store.captures[0].sold.value, 1000);
});