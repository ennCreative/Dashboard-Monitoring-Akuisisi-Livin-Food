/* ============================================================
   Admin — upload Excel → parsing di browser → kirim ke Apps Script
   ============================================================ */
(function () {
  'use strict';
  var CFG = window.LF_CONFIG || {};
  var DEMO = !CFG.SCRIPT_URL;
  var KEY_STORE = 'lf_admin_key';
  var $ = function (s) { return document.querySelector(s); };
  var parsed = null, parsedFile = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function fInt(v) { return isNum(v) ? Math.round(v).toLocaleString('id-ID') : '–'; }
  function fPct(v) { return isNum(v) ? (v * 100).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%' : '–'; }
  function fDec(v) { return isNum(v) ? v.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '–'; }
  function fDate(iso) {
    var d = new Date(iso); if (isNaN(d)) return esc(iso || '–');
    return d.toLocaleString('id-ID', { timeZone: CFG.TIMEZONE || undefined, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).replace(/\bpukul\s*/i, '') + ' ' + (CFG.TIMEZONE_LABEL || '');
  }
  function fSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB'; }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 3000); }
  function key() { return sessionStorage.getItem(KEY_STORE) || ''; }

  function api(action, extra) {
    var body = Object.assign({ action: action, key: key() }, extra || {});
    return fetch(CFG.SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        if (!j.ok) { var e = new Error(j.error || 'Gagal'); e.code = j.code; throw e; }
        return j;
      });
  }

  /* ---------------- login ---------------- */
  function showApp(meta) {
    $('#loginView').classList.add('hidden');
    $('#appView').classList.remove('hidden');
    $('#logoutBtn').classList.toggle('hidden', DEMO);
    if (meta !== undefined) renderCurrent(meta); else loadCurrent();
    loadHistory();
  }
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var k = $('#keyInput').value.trim();
    if (!k) return;
    $('#loginBtn').disabled = true; $('#loginErr').textContent = '';
    sessionStorage.setItem(KEY_STORE, k);
    api('verify').then(function (j) { showApp(j.meta || null); })
      .catch(function (err) {
        sessionStorage.removeItem(KEY_STORE);
        $('#loginErr').textContent = err.code === 'AUTH' ? 'Kunci admin salah.' : 'Gagal terhubung: ' + err.message;
      })
      .finally(function () { $('#loginBtn').disabled = false; });
  });
  $('#logoutBtn').addEventListener('click', function () { sessionStorage.removeItem(KEY_STORE); location.reload(); });

  /* ---------------- data tayang & riwayat ---------------- */
  function loadCurrent() {
    if (DEMO) { $('#currentBody').innerHTML = '<div class="meta-line">Mode demo — belum terhubung ke Google Apps Script.</div>'; return; }
    api('verify').then(function (j) { renderCurrent(j.meta); }).catch(handleErr);
  }
  function renderCurrent(m) {
    if (!m || !m.meta) { $('#currentBody').innerHTML = '<div class="meta-line">Belum ada data. Upload Excel pertama di bawah.</div>'; return; }
    var k = m.kpi || {};
    $('#currentBody').innerHTML = '<div class="meta-line"><span>Diperbarui <b>' + fDate(m.meta.updatedAt) + '</b></span>' +
      '<span>Posisi data <b>' + esc(m.meta.posisiData || '–') + '</b></span>' + (m.meta.fileName ? '<span>File <b>' + esc(m.meta.fileName) + '</b></span>' : '') + '</div>' +
      kpiGrid(k);
  }
  function kpiGrid(k) {
    return '<div class="live-grid">' +
      '<div><div class="l">Target</div><div class="v">' + fInt(k.target) + '</div></div>' +
      '<div><div class="l">Total Live</div><div class="v">' + fInt(k.liveCur) + '</div></div>' +
      '<div><div class="l">Achievement</div><div class="v">' + fPct(k.ach) + '</div></div>' +
      '<div><div class="l">Grand Total</div><div class="v">' + fInt(k.grandTotal) + '</div></div>' +
      '<div><div class="l">Quota MY</div><div class="v">' + fInt(k.quota) + '</div></div>' +
      '<div><div class="l">Live / MY</div><div class="v">' + fDec(k.livePerMy) + '</div></div>' +
      '<div><div class="l">Live hari ini</div><div class="v">' + fInt(k.liveHariIni) + '</div></div>' +
      '<div><div class="l">Reject</div><div class="v">' + fInt(k.reject) + '</div></div></div>';
  }
  function loadHistory() {
    if (DEMO) { $('#historyBody').innerHTML = '<div class="meta-line">Tersedia setelah terhubung ke Google Apps Script.</div>'; return; }
    $('#historyBody').innerHTML = '<div class="progress"><i></i></div>';
    api('history').then(function (j) {
      var h = (j.history || []).slice().reverse();
      if (!h.length) { $('#historyBody').innerHTML = '<div class="meta-line">Belum ada riwayat.</div>'; return; }
      $('#historyBody').innerHTML = '<div class="card table-card"><div class="tscroll" style="max-height:420px"><table class="dt hist"><thead><tr class="h" style="top:0">' +
        '<th class="l" style="top:0">Waktu upload</th><th class="l" style="top:0">Posisi data</th><th class="l" style="top:0">File</th><th style="top:0">Total Live</th><th style="top:0">Achievement</th><th style="top:0">Live hari ini</th></tr></thead><tbody>' +
        h.map(function (r) {
          return '<tr><td class="l">' + fDate(r.t) + '</td><td class="l muted">' + esc(r.posisi) + '</td><td class="l muted">' + esc(r.file) + '</td>' +
            '<td>' + fInt(Number(r.live)) + '</td><td>' + fPct(Number(r.ach)) + '</td><td>' + fInt(Number(r.liveHariIni)) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    }).catch(handleErr);
  }
  function handleErr(err) {
    if (err.code === 'AUTH') { sessionStorage.removeItem(KEY_STORE); location.reload(); return; }
    toast('Error: ' + err.message);
  }

  /* ---------------- upload & preview ---------------- */
  var drop = $('#drop'), input = $('#fileInput');
  drop.addEventListener('click', function () { input.click(); });
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { var f = e.dataTransfer.files[0]; if (f) handleFile(f); });
  input.addEventListener('change', function () { if (input.files[0]) handleFile(input.files[0]); input.value = ''; });

  function handleFile(file) {
    parsed = null; parsedFile = file;
    var pv = $('#previewBody');
    if (!/\.(xlsx|xlsm|xls)$/i.test(file.name)) { pv.innerHTML = '<div class="err-box">File harus berformat Excel (.xlsx).</div>'; return; }
    pv.innerHTML = filePill(file) + '<div><div class="meta-line" style="margin-bottom:8px">Membaca file…</div><div class="progress"><i></i></div></div>';
    if (typeof XLSX === 'undefined') { pv.innerHTML = filePill(file) + '<div class="err-box">Library pembaca Excel gagal dimuat. Periksa koneksi internet lalu muat ulang halaman.</div>'; return; }
    var reader = new FileReader();
    reader.onload = function () {
      setTimeout(function () {
        try {
          var res = LFParser.parseWorkbook(XLSX, new Uint8Array(reader.result));
          parsed = res.payload; renderPreview(file, res);
        } catch (err) {
          console.error(err);
          pv.innerHTML = filePill(file) + '<div class="err-box"><b>File tidak bisa dibaca.</b><br>' + esc(err.message) + '</div>';
        }
      }, 30);
    };
    reader.onerror = function () { pv.innerHTML = '<div class="err-box">Gagal membaca file.</div>'; };
    reader.readAsArrayBuffer(file);
  }
  function filePill(file) {
    return '<div class="file-pill"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3ecf6b" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13l4 5M12 13l-4 5"/></svg>' +
      '<div><div class="nm">' + esc(file.name) + '</div><div class="sz">' + fSize(file.size) + '</div></div></div>';
  }
  function renderPreview(file, res) {
    var p = res.payload, k = p.kpi.values;
    var top = p.ado.rows.slice().sort(function (a, b) { return (b.ach || 0) - (a.ach || 0); }).slice(0, 5);
    $('#previewBody').innerHTML = filePill(file) +
      (res.warnings.length ? '<div class="warn-box"><b>Perhatian:</b><ul>' + res.warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>'
        : '<div class="ok-box">✓ Format sesuai. Periksa ringkasan di bawah sebelum dipublikasikan.</div>') +
      '<div class="counts">' + (p.dn ? '<span>' + p.dn.rows.length + ' DN</span>' : '') + (p.rmm ? '<span>' + p.rmm.rows.length + ' RMM</span>' : '') +
        '<span>' + p.ado.rows.length + ' ADO</span>' + (p.my ? '<span>' + p.my.rows.length + ' MY</span>' : '') +
        (p.tickets ? '<span>' + fInt(p.tickets.rows.length) + ' tiket (rincian per MY)</span>' : '') + '</div>' +
      kpiGrid(k) +
      '<div><div class="meta-line" style="margin-bottom:8px">5 ADO teratas (Achievement)</div><div class="card table-card"><div class="tscroll"><table class="dt"><thead><tr class="h" style="top:0">' +
        '<th class="l" style="top:0">ADO</th><th class="l" style="top:0">DN</th><th style="top:0">Target</th><th style="top:0">Total Live</th><th style="top:0">Achievement</th></tr></thead><tbody>' +
        top.map(function (r) { return '<tr><td class="l"><b>' + esc(r.name) + '</b></td><td class="l"><span class="dn-tag">' + esc(r.dn) + '</span></td><td>' + fInt(r.target) + '</td><td>' + fInt(r.liveCur) + '</td><td>' + fPct(r.ach) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div></div>' +
      '<div class="field"><label for="posisiInput">Teks "Posisi data" (diambil dari Excel, boleh diubah)</label><input type="text" id="posisiInput" value="' + esc(p.meta.posisiData) + '"></div>' +
      '<div id="publishMsg"></div>' +
      '<div class="actions"><button class="btn" id="cancelBtn">Batal</button>' +
      '<button class="btn primary" id="publishBtn"' + (DEMO ? ' disabled title="Isi SCRIPT_URL dulu"' : '') + '>' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 19V5M5 12l7-7 7 7"/></svg>Publikasikan ke Dashboard</button></div>';
    $('#cancelBtn').onclick = function () { parsed = null; $('#previewBody').innerHTML = ''; };
    $('#publishBtn').onclick = publish;
  }

  function publish() {
    if (!parsed || DEMO) return;
    var btn = $('#publishBtn'), msg = $('#publishMsg');
    parsed.meta.posisiData = $('#posisiInput').value.trim();
    btn.disabled = true; $('#cancelBtn').disabled = true;
    msg.innerHTML = '<div class="meta-line" style="margin-bottom:8px">Mengirim ke server…</div><div class="progress"><i></i></div>';
    api('upload', { payload: parsed, fileName: parsedFile ? parsedFile.name : '' })
      .then(function (j) {
        msg.innerHTML = '<div class="ok-box">✓ Berhasil dipublikasikan pada <b>' + fDate(j.updatedAt) + '</b>. Dashboard publik akan menampilkan data ini saat dibuka/dimuat ulang.</div>';
        btn.classList.add('hidden'); $('#cancelBtn').textContent = 'Selesai'; $('#cancelBtn').disabled = false;
        toast('Data berhasil dipublikasikan');
        loadCurrent(); loadHistory();
      })
      .catch(function (err) {
        if (err.code === 'AUTH') return handleErr(err);
        msg.innerHTML = '<div class="err-box"><b>Gagal publikasi.</b> ' + esc(err.message) + '</div>';
        btn.disabled = false; $('#cancelBtn').disabled = false;
      });
  }

  /* ---------------- start ---------------- */
  if (DEMO) { $('#demoBanner').classList.remove('hidden'); showApp(); }
  else if (key()) {
    api('verify').then(function (j) { showApp(j.meta || null); })
      .catch(function () { sessionStorage.removeItem(KEY_STORE); });
  }
})();
