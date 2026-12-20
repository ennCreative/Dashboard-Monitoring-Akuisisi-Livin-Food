/**
 * KONFIGURASI — ubah bagian ini saja.
 * SCRIPT_URL : URL Web App Google Apps Script (berakhiran /exec).
 *              Kosongkan ('') untuk mode demo (pakai data/sample.json).
 */
window.LF_CONFIG = {
  SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxDHTcuw4wmnxTu7Frmc1kFnWJSjN65vN8xIEPKJBu_j65R8ZmYbLXyACrg5-4ZDU03yA/exec',

  // Zona waktu untuk menampilkan "Terakhir diperbarui"
  TIMEZONE: 'Asia/Jakarta',
  TIMEZONE_LABEL: 'WIB',

  // Muat ulang data otomatis (menit). 0 = mati.
  AUTO_REFRESH_MINUTES: 5,

  // Ambang warna Achievement (sama seperti di Excel)
  THRESHOLD_GOOD: 1.0,   // hijau  ≥ 100%
  THRESHOLD_WARN: 0.7    // kuning 70% s/d < 100%, merah < 70%
};
