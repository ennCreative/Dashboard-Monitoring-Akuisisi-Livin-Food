/*!
 * Parser Excel "Dashboard Monitoring Akuisisi Livin' Food"
 * Membaca sheet "Dashboard" (KPI, Per DN, Per RMM, Per ADO) dan sheet "Per MY <bulan>".
 * Kolom dicari berdasarkan JUDUL kolom, bukan posisi, jadi aman kalau kolom bergeser.
 * Butuh SheetJS (XLSX) — di browser lewat CDN, di Node lewat require('xlsx').
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LFParser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MONTHS = 'jan|feb|mar|apr|mei|may|jun|jul|agu|agt|aug|sep|okt|oct|nov|des|dec';
  var reMonth = function (pattern) { return new RegExp('^' + pattern.replace('{M}', '(' + MONTHS + ')[a-z]*') + '$'); };

  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function txt(v) { return v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function num(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v).trim();
    if (!s || s === '-') return null;
    var pct = /%$/.test(s);
    s = s.replace(/%$/, '').replace(/\s/g, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    var n = parseFloat(s);
    if (!isFinite(n)) return null;
    return pct ? n / 100 : n;
  }

  /* ---------- Pemetaan judul kolom tabel Per DN / RMM / ADO ---------- */
  var TABLE_COLS = [
    ['no', /^no$/],
    ['dn', /^(departemen|dn)$/],
    ['rmm', /^rmm$/],
    ['ado', /^ado$/],
    ['jmlRmm', /^jumlahrmm$/],
    ['jmlAdo', /^jumlahado$/],
    ['quota', /^quotamy/],
    ['jmlMy', /^jumlahmy$/],
    ['target', /^targetakuisisi$/],
    ['grandTotal', /^grandtotal$/],
    ['ach', /^achievement/],
    ['livePerMy', /^akuisisilive(per)?my$/],
    ['liveKemarin', /kemarin/],
    ['liveHariIni', /^livehariini$/],
    ['liveCur', reMonth('totallive{M}')],
    ['livePrev', reMonth('live{M}')],
    ['adaTracker', /^adaditracker$/],
    ['tidakAdaTracker', /^tidakadaditracker$/],
    ['prosesReview', /^prosesreview$/],
    ['takeout', /^takeout$/],
    ['takedown', /^takedown$/],
    ['tidakLolos', /^tidaklolos$/],
    ['reject', /^reject/]
  ];
  var KPI_COLS = [
    ['quota', /^quotamy$/],
    ['target', /^targetakuisisi$/],
    ['grandTotal', /^grandtotal$/],
    ['ach', /^achievement$/],
    ['livePerMy', /^akuisisilive(per)?my$/],
    ['liveHariIni', /^livehariini$/],
    ['liveCur', reMonth('totallive{M}')],
    ['reject', /^reject/]
  ];
  var MY_COLS = [
    ['ado', /^ado$/],
    ['nip', /^nipmy$/],
    ['nama', /^namamy$/],
    ['dn', /^dn$/],
    ['rmm', /^rmm$/],
    ['mm', /^mm$/],
    ['pipeline', reMonth('pipeline{M}')],
    ['liveVsTarget', reMonth('live{M}vstarget')],
    ['live', reMonth('live{M}')],
    ['pctLive', /^live$/],
    ['adaTracker', /^adaditracker$/],
    ['tidakAdaTracker', /^tidakadaditracker$/],
    ['prosesReview', /^prosesreview$/],
    ['takeout', /^takeout$/],
    ['takedown', /^takedown$/],
    ['tidakLolos', /^tidaklolos$/],
    ['reject', /^reject/]
  ];
  var TEXT_KEYS = { dn: 1, rmm: 1, ado: 1, nama: 1, mm: 1, nip: 1 };

  function keyFor(header, defs) {
    var n = norm(header);
    if (!n) return null;
    for (var i = 0; i < defs.length; i++) if (defs[i][1].test(n)) return defs[i][0];
    return null;
  }

  function findCell(aoa, test, fromRow) {
    for (var r = fromRow || 0; r < aoa.length; r++) {
      var row = aoa[r] || [];
      for (var c = 0; c < row.length; c++) if (row[c] != null && test(row[c], r, c)) return { r: r, c: c };
    }
    return null;
  }

  /** Bersihkan nama yang ternyata email: "vlademir.manullang@gmail.com" -> "Vlademir Manullang" */
  function cleanName(v) {
    var s = txt(v);
    if (s.indexOf('@') > -1) {
      s = s.split('@')[0].replace(/[._\-]+/g, ' ').replace(/\d+/g, '').trim();
      s = s.replace(/\b\w/g, function (m) { return m.toUpperCase(); });
    }
    return s;
  }

  /* ---------- Tabel bagian (Per DN / Per RMM / Per ADO) ---------- */
  function parseSection(aoa, label, entityKey) {
    var lab = norm(label);
    var start = findCell(aoa, function (v) { return norm(v) === lab; });
    if (!start) return null;
    var hdr = findCell(aoa, function (v) { return norm(v) === 'no'; }, start.r + 1);
    if (!hdr || hdr.r - start.r > 4) return null;

    var headRow = aoa[hdr.r], cols = {}, labels = {};
    for (var c = 0; c < headRow.length; c++) {
      var k = keyFor(headRow[c], TABLE_COLS);
      if (k && cols[k] == null) { cols[k] = c; labels[k] = txt(headRow[c]); }
    }
    // Judul grup (TARGET & PENCAPAIAN, LIVE, PIPELINE, ...) di baris label bagian
    var groups = [];
    var gRow = aoa[start.r] || [];
    for (var g = start.c + 1; g < gRow.length; g++) if (txt(gRow[g])) groups.push({ col: g, label: txt(gRow[g]) });

    var nameCol = cols[entityKey];
    if (nameCol == null) return null;
    var rows = [], total = null;
    for (var r = hdr.r + 1; r < aoa.length; r++) {
      var row = aoa[r] || [];
      var name = txt(row[nameCol]);
      var isBlank = !name && row.every(function (v) { return v == null || v === ''; });
      if (isBlank) break;
      if (/^per\s/i.test(txt(row[start.c]))) break;
      var rec = {};
      Object.keys(cols).forEach(function (key) {
        var v = row[cols[key]];
        rec[key] = TEXT_KEYS[key] ? txt(v) : num(v);
      });
      if (norm(name) === 'total') { delete rec.no; rec[entityKey] = 'Total'; total = rec; break; }
      if (!name) continue;
      rec.name = name;
      rows.push(rec);
    }
    // Kelompokkan kolom ke judul grupnya
    var colGroup = {};
    Object.keys(cols).forEach(function (key) {
      var gl = '';
      for (var i = 0; i < groups.length; i++) if (cols[key] >= groups[i].col) gl = groups[i].label;
      colGroup[key] = gl;
    });
    return { rows: rows, total: total, labels: labels, groups: colGroup };
  }

  function parseKpi(aoa) {
    var at = findCell(aoa, function (v, r) {
      if (norm(v) !== 'quotamy') return false;
      return (aoa[r] || []).some(function (x) { return norm(x) === 'targetakuisisi'; });
    });
    if (!at) return null;
    var head = aoa[at.r], vals = aoa[at.r + 1] || [], desc = aoa[at.r + 2] || [];
    var out = { values: {}, labels: {}, notes: {} };
    for (var c = 0; c < head.length; c++) {
      var k = keyFor(head[c], KPI_COLS);
      if (!k || out.values[k] != null) continue;
      out.values[k] = num(vals[c]);
      out.labels[k] = txt(head[c]);
      out.notes[k] = txt(desc[c]);
    }
    return out;
  }

  function parseMy(aoa) {
    var hdr = findCell(aoa, function (v, r) {
      if (norm(v) !== 'namamy') return false;
      return (aoa[r] || []).some(function (x) { return norm(x) === 'ado'; });
    });
    if (!hdr) return null;
    var head = aoa[hdr.r], cols = {}, labels = {};
    for (var c = 0; c < head.length; c++) {
      var k = keyFor(head[c], MY_COLS);
      if (k && cols[k] == null) { cols[k] = c; labels[k] = txt(head[c]); }
    }
    var rows = [];
    for (var r = hdr.r + 1; r < aoa.length; r++) {
      var row = aoa[r] || [];
      var nama = cols.nama != null ? cleanName(row[cols.nama]) : '';
      var ado = cols.ado != null ? txt(row[cols.ado]) : '';
      if (!nama && !ado) continue;
      var rec = {};
      Object.keys(cols).forEach(function (key) {
        var v = row[cols[key]];
        if (key === 'nip') { rec._nip = normNip(v); return; } // NIP hanya dipakai internal, tidak dipublikasikan
        rec[key] = key === 'nama' ? nama : (TEXT_KEYS[key] ? txt(v) : num(v));
      });
      rows.push(rec);
    }
    delete labels.nip;
    var title = txt((aoa[0] || [])[0]);
    return { rows: rows, labels: labels, title: title };
  }

  function normNip(v) { return v == null ? '' : String(typeof v === 'number' ? Math.round(v) : v).replace(/\.0+$/, '').trim(); }
  /** Samakan nama ADO seperti di Excel: PROPER(), Bandung Barat/Timur -> Bandung */
  function normAdo(v) {
    var s = txt(v);
    if (/^bandung/i.test(s)) return 'Bandung';
    return s.toLowerCase().replace(/(^|[^a-z])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }
  function ymd(v, XLSX) {
    if (v == null || v === '' || v === '-') return '';
    if (typeof v === 'number' && v > 20000 && v < 80000) {
      var d = XLSX.SSF.parse_date_code(v);
      return d ? d.y + '-' + ('0' + d.m).slice(-2) + '-' + ('0' + d.d).slice(-2) : '';
    }
    if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + ('0' + (v.getMonth() + 1)).slice(-2) + '-' + ('0' + v.getDate()).slice(-2);
    var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
  }
  var SP_CAT = { live: 'live', adaditracker: 'ada', tidakadaditracker: 'tidakAda', prosesreview: 'review', takeout: 'takeout', takedown: 'takedown', tidaklolos: 'tidakLolos' };

  /**
   * Rincian tiket per MY dari sheet "Data".
   * Live bulan ini  = kolom "Live" berisi "Live <bulan ini>" (fallback: SHARE POINT = Live & tidak ada di sheet "Data <bulan lalu>").
   * Tiket "Live <bulan lalu>" tidak dihitung (sama seperti Pipeline Des di Excel). Status = Reject masuk kategori reject.
   * Kolom pribadi (HP, email, rekening, alamat, NIP, PIC) TIDAK diambil.
   */
  function parseTickets(XLSX, wb, dataName, prevName, curMonth, prevMonth, my, warnings) {
    var aoa = sheetAoa(XLSX, wb.Sheets[dataName]);
    var hdrRow = -1;
    for (var r = 0; r < Math.min(aoa.length, 10); r++) {
      if ((aoa[r] || []).some(function (x) { return norm(x) === 'ticketid'; })) { hdrRow = r; break; }
    }
    if (hdrRow < 0) { warnings.push('Sheet "' + dataName + '" tidak punya kolom "Ticket ID" — rincian tiket tidak dibuat.'); return null; }
    var head = aoa[hdrRow], col = {};
    var want = { ticketid: 'id', status: 'status', sharepoint: 'sp', ado: 'ado', nipmy: 'nip', merchant: 'merchant', dibuat: 'dibuat',
      tanggalaktivasi: 'aktivasi', sumber: 'sumber', live: 'live' };
    head.forEach(function (h, c) {
      var n = norm(h);
      if (want[n] && col[want[n]] == null) col[want[n]] = c;
      if (col.kategori == null && /^kategoriresto/.test(n)) col.kategori = c;
    });
    if (col.id == null || col.nip == null || col.sp == null) { warnings.push('Kolom Ticket ID / NIP MY / SHARE POINT tidak lengkap di sheet "' + dataName + '" — rincian tiket tidak dibuat.'); return null; }

    // Tiket yang sudah live bulan lalu (fallback bila kolom "Live" tidak ada)
    var prevLive = null;
    if (col.live == null && prevName && wb.Sheets[prevName]) {
      prevLive = {};
      var pa = sheetAoa(XLSX, wb.Sheets[prevName]), ph = pa[0] || [], pc = {};
      ph.forEach(function (h, c) { var n = norm(h); if (pc[n] == null) pc[n] = c; });
      for (var i = 1; i < pa.length; i++) {
        var pr = pa[i] || [];
        if (norm(pr[pc.sharepoint]) === 'live' && norm(pr[pc.status]) !== 'reject') prevLive[txt(pr[pc.ticketid])] = 1;
      }
    } else if (col.live == null) {
      warnings.push('Kolom "Live" dan sheet "Data ' + (prevMonth || 'bulan lalu') + '" tidak ada — semua tiket Live ikut masuk rincian.');
    }

    var byNipAdo = {}, byNip = {};
    my.rows.forEach(function (m, i) {
      byNipAdo[m._nip + '|' + m.ado] = i;
      byNip[m._nip] = byNip[m._nip] == null ? i : -1;
    });
    var reCur = curMonth ? new RegExp('^live' + curMonth) : null, rePrev = prevMonth ? new RegExp('^live' + prevMonth) : null;
    var rows = [], unmatched = 0, dSumber = [], dKat = [];
    function dictIdx(d, v) { var i = d.indexOf(v); if (i < 0) { d.push(v); i = d.length - 1; } return i; }
    for (var j = hdrRow + 1; j < aoa.length; j++) {
      var t = aoa[j] || [];
      var id = txt(t[col.id]);
      if (!id) continue;
      var nip = normNip(t[col.nip]), ado = col.ado != null ? normAdo(t[col.ado]) : '';
      var mi = byNipAdo[nip + '|' + ado];
      if (mi == null && byNip[nip] >= 0) mi = byNip[nip];
      if (mi == null || mi < 0) { unmatched++; continue; }
      var isReject = norm(t[col.status]) === 'reject';
      var liveMark = col.live != null ? norm(t[col.live]) : '';
      var cat;
      if (isReject) cat = 'reject';
      else {
        if (rePrev && rePrev.test(liveMark)) continue;          // live bulan lalu: tidak dihitung
        if (prevLive && prevLive[id]) continue;
        if (reCur && reCur.test(liveMark)) cat = 'live';
        else cat = SP_CAT[norm(t[col.sp])] || 'lain';
      }
      rows.push([mi, id, txt(t[col.merchant]), cat, ymd(t[col.dibuat], XLSX), ymd(t[col.aktivasi], XLSX),
        dictIdx(dSumber, col.sumber != null ? txt(t[col.sumber]) : ''), dictIdx(dKat, col.kategori != null ? txt(t[col.kategori]) : '')]);
    }
    // cek kecocokan dengan angka Per MY
    var cnt = {};
    rows.forEach(function (x) { var c = cnt[x[0]] || (cnt[x[0]] = { live: 0, reject: 0 }); if (x[3] === 'live') c.live++; if (x[3] === 'reject') c.reject++; });
    var diff = 0;
    my.rows.forEach(function (m, i) { var c = cnt[i] || { live: 0 }; if ((m.live || 0) !== c.live) diff++; });
    if (diff) warnings.push(diff + ' MY punya jumlah tiket Live sedikit berbeda dari angka Per MY (biasanya karena tiket Live bulan lalu pindah MY). Angka di tabel tetap mengikuti Excel.');
    if (unmatched) warnings.push(unmatched + ' tiket milik MY yang tidak ada di sheet Per MY — tidak ditampilkan di rincian.');
    return { v: 1, cols: ['my', 'id', 'merchant', 'cat', 'dibuat', 'aktivasi', 'sumber', 'kategori'], dict: { sumber: dSumber, kategori: dKat },
      rows: rows, month: curMonth, prevMonth: prevMonth };
  }

  function sheetAoa(XLSX, ws) {
    return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
  }

  function monthToken(label) {
    var last = txt(label).split(' ').pop();
    var m = norm(last).match(new RegExp('^(' + MONTHS + ')'));
    return m ? m[1] : '';
  }

  /**
   * @param XLSX  library SheetJS
   * @param data  ArrayBuffer / Uint8Array isi file .xlsx
   * @returns {payload, warnings}
   */
  function parseWorkbook(XLSX, data) {
    var warnings = [];
    var names = XLSX.read(data, { type: 'array', bookSheets: true }).SheetNames;
    var dashName = names.filter(function (n) { return norm(n) === 'dashboard'; })[0] ||
      names.filter(function (n) { return /dashboard/i.test(n); })[0] || names[0];
    var myCandidates = names.filter(function (n) { return /^permy/.test(norm(n)); });
    var dataCandidates = names.filter(function (n) { return /^data/.test(norm(n)); });

    var wb = XLSX.read(data, { type: 'array', sheets: [dashName].concat(myCandidates, dataCandidates) });
    var aoa = sheetAoa(XLSX, wb.Sheets[dashName]);

    var titleCell = findCell(aoa, function (v) { return /dashboard monitoring/i.test(String(v)); });
    var posCell = findCell(aoa, function (v) { return /^\s*posisi data/i.test(String(v)); });
    var tpmCell = findCell(aoa, function (v) { return /^target akuisisi per my/i.test(txt(v)); });
    var targetPerMy = null;
    if (tpmCell) {
      var tr = aoa[tpmCell.r];
      for (var c = tpmCell.c + 1; c < tr.length; c++) if (num(tr[c]) != null) { targetPerMy = num(tr[c]); break; }
    }

    var kpi = parseKpi(aoa);
    var dn = parseSection(aoa, 'Per DN', 'dn');
    var rmm = parseSection(aoa, 'Per RMM', 'rmm');
    var ado = parseSection(aoa, 'Per ADO', 'ado');

    if (!kpi) throw new Error('Kartu ringkasan (QUOTA MY, TARGET AKUISISI, …) tidak ditemukan di sheet "' + dashName + '".');
    if (!ado || !ado.rows.length) throw new Error('Tabel "Per ADO" tidak ditemukan atau kosong di sheet "' + dashName + '".');
    if (!dn) warnings.push('Tabel "Per DN" tidak ditemukan.');
    if (!rmm) warnings.push('Tabel "Per RMM" tidak ditemukan.');

    // Sheet Per MY bulan berjalan (mengikuti label "Total Live <bulan>")
    var curMonth = monthToken(ado.labels.liveCur || kpi.labels.liveCur || '');
    var myName = myCandidates.filter(function (n) { return monthToken(n) === curMonth; })[0];
    var my = null;
    if (myName) my = parseMy(sheetAoa(XLSX, wb.Sheets[myName]));
    if (!my) warnings.push('Sheet "Per MY ' + (curMonth || '…') + '" tidak ditemukan — tab Per MY tidak akan tampil.');

    ['dn', 'rmm', 'ado'].forEach(function (k) {
      var s = { dn: dn, rmm: rmm, ado: ado }[k];
      if (s && !s.total) warnings.push('Baris "Total" di tabel Per ' + k.toUpperCase() + ' tidak ditemukan; total dihitung otomatis.');
    });

    // Rincian tiket (sheet "Data")
    var tickets = null;
    if (my) {
      var prevMonth = monthToken(ado.labels.livePrev || '');
      var dataName = names.filter(function (n) { return norm(n) === 'data'; })[0];
      var prevName = prevMonth ? names.filter(function (n) { return monthToken(n) === prevMonth && /^data/.test(norm(n)); })[0] : null;
      if (dataName) tickets = parseTickets(XLSX, wb, dataName, prevName, curMonth, prevMonth, my, warnings);
      else warnings.push('Sheet "Data" tidak ditemukan — rincian tiket per MY tidak tersedia.');
      my.rows.forEach(function (m) { delete m._nip; });
    }

    var posisi = posCell ? txt(aoa[posCell.r][posCell.c]).replace(/^posisi data\s*:?\s*/i, '') : '';
    var payload = {
      version: 1,
      meta: {
        title: titleCell ? txt(aoa[titleCell.r][titleCell.c]) : "Dashboard Monitoring Akuisisi Livin' Food",
        posisiData: posisi,
        targetPerMy: targetPerMy,
        sheet: dashName,
        mySheet: myName || null,
        month: curMonth,
        hasTickets: !!(tickets && tickets.rows.length),
        ticketCount: tickets ? tickets.rows.length : 0
      },
      kpi: kpi,
      labels: ado.labels,
      groups: ado.groups,
      dn: dn ? { rows: dn.rows, total: dn.total, labels: dn.labels } : null,
      rmm: rmm ? { rows: rmm.rows, total: rmm.total, labels: rmm.labels } : null,
      ado: { rows: ado.rows, total: ado.total, labels: ado.labels },
      my: my,
      tickets: tickets
    };
    return { payload: payload, warnings: warnings };
  }

  return { parseWorkbook: parseWorkbook, _norm: norm, _num: num, cleanName: cleanName, normAdo: normAdo };
});
