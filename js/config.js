/**
 * KONFIGURASI — ubah bagian ini saja.
 * SCRIPT_URL : URL Web App Google Apps Script (berakhiran /exec).
 *              Kosongkan ('') untuk mode demo (pakai data/sample.json).
 */
window.LF_CONFIG = {
  SCRIPT_URL: '',

  // Zona waktu untuk menampilkan "Terakhir diperbarui"
  TIMEZONE: 'Asia/Jakarta',
  TIMEZONE_LABEL: 'WIB',

  // Muat ulang data otomatis (menit). 0 = mati.
  AUTO_REFRESH_MINUTES: 5,

  // Ambang warna Achievement (sama seperti di Excel)
  THRESHOLD_GOOD: 1.0,   // hijau  ≥ 100%
  THRESHOLD_WARN: 0.7    // kuning 70% s/d < 100%, merah < 70%
};
