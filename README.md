# Shopee Live Capture v2

Versi 0.2.2: **popup-only**, tanpa panel floating. Klik ikon extension → satu tombol sesuai halaman → data tersimpan lokal → ekspor JSON/CSV.

Repo: `https://github.com/Diankurdianto27/shopee-live-capture`  
Update manual: lihat [`UPDATE.md`](UPDATE.md). Chrome unpacked tidak auto-update.

## Install

1. Unzip `shopee-live-capture-v2.zip`.
2. Di Chrome, buka `chrome://extensions`.
3. **Hapus** versi “Shopee Live Capture” lama kalau ada.
4. Aktifkan **Developer mode**.
5. Klik **Load unpacked** → pilih folder `shopee-live-capture-v2` (folder berisi `manifest.json`).
6. Buka halaman Shopee produk/kategori/top products.
7. Klik ikon extension → klik tombol aksi:
   - halaman kategori/search/top products → **Capture semua produk**
   - halaman produk/toko → **Capture halaman**
8. Jika popup bilang “Content script tidak terhubung”, klik **Muat ulang halaman** di popup (atau Ctrl+Shift+R), lalu buka popup lagi.
9. Lihat jumlah rekaman, lalu **CSV/JSON**.

## Kenapa versi ini berbeda

- Satu alur: ikon extension → popup → tombol. Tidak ada panel floating yang bisa tertukar.
- Popup membaca halaman aktif dan memilih mode otomatis.
- Di halaman listing, mode default **Capture semua produk**.
- Data URL sama diganti, tidak diduplikasi.
- `manifest.version` 0.2.2 supaya perubahan terlihat di `chrome://extensions`.

## Yang ditangkap

- Produk: judul, harga, terjual (raw + parsed), rating/review, komisi, stok, media, URL.
- Listing: maksimal 100 kartu produk yang terlihat; tiap kartu dibatasi satu produk.
- Halaman non-listing: record halaman.

`1RB+`/`10RB+` dicatat sebagai batas bawah (1000/10000), bukan angka pasti. Kalau 30 hari/omzet tidak muncul di halaman, tidak dibuat.

## Batasan

- Hanya data yang tampil/terakses di halaman yang dibuka.
- Tidak ada auto-scroll/navigasi otomatis; buka halaman berikutnya lalu capture lagi.
- DOM Shopee bisa berubah; kalau field kosong, itu tanda selector/datanya tidak tersedia.
- Test fixture jsdom bukan smoke test halaman Shopee asli. Untuk verifikasi asli, buka satu kategori produk dan cek jumlah baris CSV.

## Kalau “Content script tidak terhubung”

Popup v0.2.2 otomatis menyisipkan `core.js` + `content.js` ke tab aktif kalau koneksi awal gagal. Jadi coba klik **Capture** lagi dulu.

Kalau tetap gagal, biasanya **Site access** extension:

1. Buka `chrome://extensions`.
2. Klik **Details** pada Shopee Live Capture v2.
3. **Site access** → pilih **On all sites** (atau **On specific sites** → tambahkan `https://shopee.co.id/*`).
4. Klik **Reload** (⟳) di kartu extension.
5. Muat ulang halaman Shopee (`Ctrl+Shift+R`), lalu buka popup lagi.

Kalau “On all sites” tidak muncul, pastikan extension aktif dan bukan versi lama. `chrome://extensions` harus menampilkan `v0.2.2`.

## Test

```bash
cd tests
npm install
npm test
```

Test memakai jsdom dan mock `chrome.storage`/`chrome.runtime`; test content script message `capture/list`.