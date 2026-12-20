# Dashboard Monitoring Akuisisi Livin' Food

Dashboard publik untuk memantau akuisisi merchant Livin' Food per **DN, RMM, ADO, dan MY**, dengan halaman **admin** untuk upload Excel. Database memakai **Google Apps Script + Google Sheets**, tampilan di-host lewat **GitHub Pages**.

```
index.html              → dashboard publik (view only)
admin.html              → halaman admin: upload Excel & publikasikan
assets/                 → logo + style
js/config.js            → ⚙️ isi SCRIPT_URL di sini
js/app.js               → logika dashboard publik
js/admin.js             → logika halaman admin
js/parser.js            → pembaca Excel (format sheet "Dashboard" & "Per MY <bulan>")
apps-script/Code.gs     → backend Google Apps Script
apps-script/appsscript.json
data/sample.json        → data contoh untuk mode demo (boleh dihapus setelah online)
```

## Isi dashboard

- **Ringkasan**: Achievement (gauge), Quota MY, Target Akuisisi, Grand Total, Live Hari Ini, Akuisisi Live/MY, Reject
- **Per DN**: kartu per departemen + rank emas/perak/perunggu
- **Status & Tren**: komposisi Grand Total (Live, Pipeline, Drop) + grafik tren Total Live dari setiap upload
- **Per RMM**: grafik bar Achievement / tabel lengkap
- **Per ADO**: tabel seperti di Excel (grup kolom Target & Pencapaian, Live, Pipeline, Drop, Reject), bisa cari, filter DN/RMM, dan urutkan
- **Per MY**: tabel per MY dengan pencarian & filter
- **Terakhir diperbarui**: tampil di pojok kanan atas (waktu upload terakhir), plus teks "Posisi data" dari Excel

Warna Achievement mengikuti Excel: hijau ≥ 100%, kuning 70% s/d < 100%, merah < 70%.

---

## Langkah 1 — Siapkan Google Apps Script (database)

1. Buat **Google Spreadsheet baru** (misal: `DB Dashboard Livin Food`).
2. Menu **Extensions → Apps Script**.
3. Hapus isi `Code.gs`, lalu tempel isi file `apps-script/Code.gs` dari repo ini. Simpan.
4. (Opsional) **Project Settings** → centang *Show "appsscript.json"* → tempel isi `apps-script/appsscript.json`.
5. Pilih fungsi **`setupAwal`** di toolbar → **Run** → izinkan akses (Authorize).
6. Buka **Executions / Log** → catat **kunci admin** (format `LF-XXXXXXXX-0000`).
   Kunci juga bisa dilihat/diganti di **Project Settings → Script properties → `ADMIN_KEY`**.
7. **Deploy → New deployment** → tipe **Web app**:
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
8. Klik **Deploy** → salin **Web app URL** (berakhiran `/exec`).

## Langkah 2 — Hubungkan ke dashboard

Buka `js/config.js`, isi:

```js
SCRIPT_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec',
```

Selama `SCRIPT_URL` kosong, dashboard berjalan dalam **mode demo** (pakai `data/sample.json`, nama MY disamarkan).

## Langkah 3 — Upload ke GitHub & aktifkan GitHub Pages

1. Buat repo baru, misal `dashboard-livin-food`.
2. Upload **semua file** di folder ini (struktur folder jangan diubah).
3. **Settings → Pages → Build and deployment → Deploy from a branch** → pilih `main` / `(root)` → Save.
4. Setelah 1–2 menit:
   - Dashboard publik: `https://<username>.github.io/dashboard-livin-food/`
   - Admin: `https://<username>.github.io/dashboard-livin-food/admin.html`

## Cara update data (rutin)

1. Update Excel seperti biasa (langkah di sheet **Cara Hitung**).
2. Buka **admin.html** → masukkan kunci admin.
3. Tarik file Excel ke kotak upload → cek ringkasan (Target, Total Live, Achievement, jumlah DN/RMM/ADO/MY).
4. Ubah teks **Posisi data** bila perlu → klik **Publikasikan ke Dashboard**.
5. Dashboard publik otomatis menampilkan data baru (auto-refresh tiap 5 menit, atau tombol ⟳).

File Excel dibaca langsung di browser admin; yang dikirim ke Google hanya hasil rekapnya (± 100 KB), jadi upload tetap cepat walau file Excel besar.

## Catatan format Excel

- Parser mencari tabel berdasarkan **judul**, bukan posisi sel: `Per DN`, `Per RMM`, `Per ADO`, kartu `QUOTA MY … REJECT`, teks `Posisi data:` dan `Target akuisisi per MY`.
- Label bulan dibaca otomatis (mis. `Total Live Des` → bulan berikutnya `Total Live Jan`), dan sheet **`Per MY <bulan>`** yang sama dipakai untuk tab Per MY.
- Baris **Total** di tiap tabel dipakai apa adanya; kalau tidak ada, total dihitung otomatis.
- **NIP MY tidak dipublikasikan.** Nama MY yang berupa alamat email ditampilkan sebagai nama saja (bagian sebelum `@`).

## Data di Google Sheets

Setiap upload, script menulis:
- `_DB` (tersembunyi) — data JSON untuk dashboard. **Jangan diedit manual.**
- `Riwayat Upload` — 1 baris per upload (dipakai grafik tren)
- `Ringkasan`, `Per DN`, `Per RMM`, `Per ADO`, `Per MY` — salinan tabel agar mudah dicek

## Mengubah backend nanti

Setelah mengedit `Code.gs`: **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. URL `/exec` tetap sama, tidak perlu ubah `config.js`.

## Keamanan

- Halaman admin bisa dibuka siapa saja, tapi upload hanya berhasil dengan **kunci admin** yang dicek di server (Apps Script).
- Kunci disimpan di `sessionStorage` browser dan hilang saat tab ditutup.
- Ganti kunci kapan saja lewat Script properties `ADMIN_KEY` atau fungsi `gantiKunciAdmin()`.
