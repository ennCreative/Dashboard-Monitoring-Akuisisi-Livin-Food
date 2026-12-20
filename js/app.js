/* ============================================================
   Dashboard Monitoring Akuisisi Livin' Food — tampilan publik
   ============================================================ */
(function () {
  'use strict';
  var CFG = window.LF_CONFIG || {};
  var params = new URLSearchParams(location.search);
  var DEMO = !CFG.SCRIPT_URL || params.get('demo') === '1';
  var GOOD = CFG.THRESHOLD_GOOD || 1, WARN = CFG.THRESHOLD_WARN || 0.7;

  var state = {
    data: null, history: [], updatedAt: null,
    rmmView: 'chart', adoView: 'table',
    ado: { q: '', dn: '', rmm: '', sort: null, dir: -1 },
    rmm: { sort: null, dir: -1 },
    my: { q: '', dn: '', ado: '', sort: 'live', dir: -1, limit: 30 },
    animated: false
  };

  /* ---------------- util ---------------- */
  var $ = function (s, el) { return (el || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function fInt(v) { return isNum(v) ? Math.round(v).toLocaleString('id-ID') : '–'; }
  function fDec(v, d) { return isNum(v) ? v.toLocaleString('id-ID', { minimumFractionDigits: d == null ? 1 : d, maximumFractionDigits: d == null ? 1 : d }) : '–'; }
  function fPct(v, d) { return isNum(v) ? (v * 100).toLocaleString('id-ID', { minimumFractionDigits: d == null ? 1 : d, maximumFractionDigits: d == null ? 1 : d }) + '%' : '–'; }
  function div(a, b) { return isNum(a) && isNum(b) && b !== 0 ? a / b : null; }
  function status(r) { if (!isNum(r)) return 'none'; return r >= GOOD ? 'good' : r >= WARN ? 'warn' : 'bad'; }
  var STATUS_TXT = { good: 'Tercapai', warn: 'Mendekati', bad: 'Di bawah', none: '–' };
  var ICON = {
    good: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    warn: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    bad: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>',
    none: ''
  };
  function chip(r, txt) { var s = status(r); return '<span class="chip ' + s + '">' + ICON[s] + (txt || STATUS_TXT[s]) + '</span>'; }
  function pill(r, txt) { var s = status(r); return '<span class="pill ' + s + '" title="' + STATUS_TXT[s] + '">' + txt + '</span>'; }
  function statusColor(r) { return { good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)', none: 'var(--text-3)' }[status(r)]; }
  function medal(i, sm) { return '<span class="medal ' + (i <= 3 ? 'r' + i : '') + (sm ? ' sm' : '') + '">' + i + '</span>'; }
  function tipAttr(title, rows) {
    var h = '<div class="tt">' + esc(title) + '</div>' + rows.map(function (r) {
      return '<div class="tr"><span>' + (r[2] ? '<i class="sw" style="background:' + r[2] + '"></i>' : '') + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
    }).join('');
    return ' data-tip="' + esc(h) + '"';
  }
  function fmtDate(iso, withTime) {
    var d = new Date(iso);
    if (isNaN(d)) return '–';
    var opt = { timeZone: CFG.TIMEZONE || undefined, day: 'numeric', month: 'short', year: 'numeric' };
    if (withTime) { opt.weekday = 'long'; opt.hour = '2-digit'; opt.minute = '2-digit'; opt.hour12 = false; }
    var s = d.toLocaleString('id-ID', opt).replace(/\bpukul\s*/i, '');
    return withTime ? s + ' ' + (CFG.TIMEZONE_LABEL || '') : s;
  }
  function relTime(iso) {
    var m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (!isFinite(m)) return '';
    if (m < 1) return 'baru saja';
    if (m < 60) return m + ' menit lalu';
    var h = Math.round(m / 60);
    if (h < 24) return h + ' jam lalu';
    return Math.round(h / 24) + ' hari lalu';
  }
  function L(key, fallback) { var d = state.data; return (d && d.labels && d.labels[key]) || fallback || key; }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600); }

  /* ---------------- kolom ---------------- */
  var NUM_COLS = ['jmlRmm', 'jmlAdo', 'quota', 'jmlMy', 'target', 'grandTotal', 'ach', 'livePerMy',
    'livePrev', 'liveKemarin', 'liveHariIni', 'liveCur', 'adaTracker', 'tidakAdaTracker', 'prosesReview',
    'takeout', 'takedown', 'tidakLolos', 'reject'];
  var SUM_COLS = NUM_COLS.filter(function (k) { return k !== 'ach' && k !== 'livePerMy'; });
  var COMP = [
    { k: 'liveCur', g: 'Live', c: 'var(--s1)' },
    { k: 'adaTracker', g: 'Pipeline', c: 'var(--s2)' },
    { k: 'tidakAdaTracker', g: 'Pipeline', c: 'var(--s3)' },
    { k: 'prosesReview', g: 'Pipeline', c: 'var(--s4)' },
    { k: 'takeout', g: 'Drop', c: 'var(--s5)' },
    { k: 'takedown', g: 'Drop', c: 'var(--s6)' },
    { k: 'tidakLolos', g: 'Drop', c: 'var(--s7)' }
  ];
  function compLabel(k) { return k === 'liveCur' ? L('liveCur', 'Total Live') : L(k); }

  function rankSort(rows) {
    return rows.slice().sort(function (a, b) { return (b.ach || 0) - (a.ach || 0) || (b.grandTotal || 0) - (a.grandTotal || 0); });
  }
  function withRank(rows) { return rankSort(rows).map(function (r, i) { r._rank = i + 1; return r; }); }
  function sumRows(rows) {
    var t = {};
    SUM_COLS.forEach(function (k) { t[k] = rows.reduce(function (s, r) { return s + (isNum(r[k]) ? r[k] : 0); }, 0); });
    t.ach = div(t.liveCur, t.target);
    t.livePerMy = div(t.liveCur, t.jmlMy);
    return t;
  }

  /* ---------------- render: header ---------------- */
  function renderHeader() {
    var d = state.data;
    $('#title').textContent = (d && d.meta && d.meta.title) || "Dashboard Monitoring Akuisisi Livin' Food";
    $('#posisi').textContent = d && d.meta && d.meta.posisiData ? 'Posisi data: ' + d.meta.posisiData : '';
    var up = $('#updated');
    if (d && d.meta && d.meta.updatedAt) {
      up.classList.remove('hidden');
      var stale = Date.now() - new Date(d.meta.updatedAt).getTime() > 24 * 3600 * 1000;
      up.classList.toggle('stale', stale);
      up.querySelector('b').textContent = fmtDate(d.meta.updatedAt, true);
      up.querySelector('.rel').textContent = relTime(d.meta.updatedAt);
      up.title = 'Terakhir diperbarui ' + fmtDate(d.meta.updatedAt, true) + (d.meta.fileName ? '\nFile: ' + d.meta.fileName : '');
    } else up.classList.add('hidden');
  }

  /* ---------------- render: hero ---------------- */
  function gaugeSvg(ach) {
    var cx = 150, cy = 150, r = 120, max = Math.max(1.2, isNum(ach) ? ach * 1.05 : 1.2);
    function pt(t) { var a = Math.PI - Math.min(Math.max(t, 0), 1) * Math.PI; return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; }
    function arc(t) { var p0 = pt(0), p1 = pt(t); return 'M' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1); }
    var t = isNum(ach) ? ach / max : 0, m = 1 / max;
    var a = Math.PI - m * Math.PI, mi = [cx + (r - 16) * Math.cos(a), cy - (r - 16) * Math.sin(a)], mo = [cx + (r + 16) * Math.cos(a), cy - (r + 16) * Math.sin(a)];
    var ml = [cx + (r + 28) * Math.cos(a), cy - (r + 28) * Math.sin(a)];
    return '<svg viewBox="0 0 300 168" role="img" aria-label="Achievement ' + fPct(ach) + '">' +
      '<path d="' + arc(1) + '" fill="none" stroke="var(--track)" stroke-width="20" stroke-linecap="round"/>' +
      (t > 0 ? '<path class="g-val" d="' + arc(t) + '" fill="none" stroke="' + statusColor(ach) + '" stroke-width="20" stroke-linecap="round"/>' : '') +
      '<line x1="' + mi[0].toFixed(1) + '" y1="' + mi[1].toFixed(1) + '" x2="' + mo[0].toFixed(1) + '" y2="' + mo[1].toFixed(1) + '" stroke="var(--text)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<text x="' + ml[0].toFixed(1) + '" y="' + (ml[1] - 2).toFixed(1) + '" fill="var(--text-2)" font-size="11" font-weight="700" text-anchor="middle" font-family="var(--font)">100%</text>' +
      '</svg>';
  }

  function renderHero() {
    var d = state.data, k = d.kpi.values, kl = d.kpi.labels, kn = d.kpi.notes || {};
    var tot = (d.ado && d.ado.total) || sumRows(d.ado.rows);
    var gap = isNum(k.target) && isNum(k.liveCur) ? k.target - k.liveCur : null;
    var tpm = d.meta.targetPerMy || 10;
    var cap = function (s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };

    var tiles = [
      { cls: '', key: 'quota', icon: 'users', val: fInt(k.quota) },
      { cls: '', key: 'target', icon: 'target', val: fInt(k.target) },
      { cls: '', key: 'grandTotal', icon: 'layers', val: fInt(k.grandTotal) },
      { cls: 'k-today', key: 'liveHariIni', icon: 'bolt', val: (k.liveHariIni > 0 ? '+' : '') + fInt(k.liveHariIni) },
      { cls: 'k-live', key: 'livePerMy', icon: 'user-check', val: fDec(k.livePerMy, 2) + '<small>/ ' + fInt(tpm) + '</small>', mini: div(k.livePerMy, tpm) },
      { cls: 'k-reject', key: 'reject', icon: 'x', val: fInt(k.reject) }
    ];
    var ICONS = {
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
      target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
      layers: '<path d="m12 2 10 5-10 5L2 7l10-5z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
      bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
      'user-check': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
      x: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>'
    };
    var tileHtml = tiles.map(function (t) {
      return '<div class="card kpi ' + t.cls + '"' + tipAttr(kl[t.key] || t.key, [['Keterangan', kn[t.key] || '–']]) + '>' +
        '<div class="ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[t.icon] + '</svg></div>' +
        '<div class="lbl">' + esc(kl[t.key] || t.key) + '</div>' +
        '<div class="val num">' + t.val + '</div>' +
        (t.mini != null ? '<div class="mini"><i style="width:' + Math.min(100, t.mini * 100).toFixed(1) + '%;background:' + statusColor(t.mini) + '"></i></div>' : '') +
        '<div class="note">' + esc(cap(kn[t.key] || '')) + '</div></div>';
    }).join('');

    return '<section class="hero" id="ringkasan">' +
      '<div class="card gauge-card">' +
        '<div class="eyebrow">' + esc(kl.ach || 'Achievement') + ' · ' + esc(kn.ach || '') + '</div>' +
        '<div><div class="gauge">' + gaugeSvg(k.ach) +
          '<div class="center"><div class="big num" data-count="' + (k.ach * 100) + '" data-dec="1" data-suffix="%">' + fPct(k.ach) + '</div>' +
          '<div class="sub">' + chip(k.ach) + '</div></div></div></div>' +
        '<div class="gauge-foot">' +
          '<div><div class="v num">' + fInt(k.liveCur) + '</div><div class="l">' + esc(L('liveCur', 'Total Live')) + '</div></div>' +
          '<div><div class="v num">' + fInt(tot.livePrev) + '</div><div class="l">' + esc(L('livePrev', 'Live bulan lalu')) + '</div></div>' +
          '<div><div class="v num" style="color:' + (gap > 0 ? '#ffd166' : '#7de88e') + '">' + (gap > 0 ? fInt(gap) : '+' + fInt(-gap)) + '</div><div class="l">' + (gap > 0 ? 'Kurang ke 100%' : 'Lebih dari target') + '</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="kpis">' + tileHtml + '</div>' +
    '</section>';
  }

  /* ---------------- render: DN ---------------- */
  function compBar(r, sm) {
    var total = COMP.reduce(function (s, c) { return s + (isNum(r[c.k]) ? Math.max(0, r[c.k]) : 0); }, 0);
    if (!total) return '';
    return '<div class="stack' + (sm ? ' sm' : '') + '">' + COMP.map(function (c) {
      var v = isNum(r[c.k]) ? Math.max(0, r[c.k]) : 0;
      if (!v) return '';
      return '<span style="flex:' + v + ';background:' + c.c + '"' + tipAttr(compLabel(c.k), [[c.g, fInt(v)], ['Porsi', fPct(v / total)]]) + '></span>';
    }).join('') + '</div>';
  }

  function renderDN() {
    var d = state.data;
    if (!d.dn || !d.dn.rows.length) return '';
    var rows = withRank(d.dn.rows);
    var scale = Math.max(1, Math.max.apply(null, rows.map(function (r) { return r.ach || 0; }))) * 1.06;
    var cards = rows.map(function (r) {
      var stats = [
        [L('quota', 'Quota MY'), fInt(r.quota)], [L('jmlMy', 'Jumlah MY'), fInt(r.jmlMy)],
        [L('grandTotal', 'Grand Total'), fInt(r.grandTotal)], [L('livePerMy', 'Live / MY'), fDec(r.livePerMy, 2)],
        [L('livePrev'), fInt(r.livePrev)], [L('liveKemarin'), fInt(r.liveKemarin)],
        [L('liveHariIni'), (r.liveHariIni > 0 ? '+' : '') + fInt(r.liveHariIni)], ['Reject', fInt(r.reject)]
      ];
      return '<div class="card dn-card">' +
        '<div class="dn-top">' + medal(r._rank) + '<div><h3>' + esc(r.name) + '</h3><div class="meta">' + fInt(r.jmlRmm) + ' RMM · ' + fInt(r.jmlAdo) + ' ADO</div></div>' + chip(r.ach) + '</div>' +
        '<div class="dn-ach"><span class="pct num">' + fPct(r.ach) + '</span><span class="of num">' + fInt(r.liveCur) + ' live dari target ' + fInt(r.target) + '</span></div>' +
        '<div class="pbar"' + tipAttr(r.name, [[L('liveCur'), fInt(r.liveCur)], ['Target', fInt(r.target)], ['Achievement', fPct(r.ach)]]) + '>' +
          '<div class="fill" style="width:' + (Math.min(r.ach || 0, scale) / scale * 100).toFixed(1) + '%;background:' + statusColor(r.ach) + '"></div>' +
          '<div class="mark" style="left:' + (1 / scale * 100).toFixed(1) + '%"></div></div>' +
        '<div class="pbar-cap"><span>0%</span><span style="margin-left:auto;margin-right:' + (100 - 1 / scale * 100 - 4).toFixed(1) + '%">Target 100%</span></div>' +
        '<div class="dn-stats">' + stats.map(function (s) { return '<div><div class="v num">' + s[1] + '</div><div class="l">' + esc(s[0]) + '</div></div>'; }).join('') + '</div>' +
        '<div class="dn-comp"><div class="t"><span>Komposisi Grand Total</span><b class="num">' + fInt(r.grandTotal) + '</b></div>' + compBar(r, true) + '</div>' +
      '</div>';
    }).join('');
    return '<section class="block" id="dn"><div class="sec-head"><div><h2>Per DN <span class="tag">' + rows.length + ' DEPARTEMEN</span></h2>' +
      '<p>Diurutkan dari Achievement tertinggi. Garis putih = target 100%.</p></div>' + statusLegend() + '</div>' +
      '<div class="dn-grid">' + cards + '</div></section>';
  }
  function statusLegend() {
    return '<div class="status-legend">' + chip(GOOD, 'Hijau ≥ ' + fPct(GOOD, 0)) + chip(WARN, 'Kuning ' + fPct(WARN, 0) + '–<' + fPct(GOOD, 0)) + chip(0, 'Merah < ' + fPct(WARN, 0)) + '</div>';
  }

  /* ---------------- render: komposisi + tren ---------------- */
  function renderCompTrend() {
    var d = state.data, tot = (d.ado && d.ado.total) || sumRows(d.ado.rows);
    var gt = COMP.reduce(function (s, c) { return s + (isNum(tot[c.k]) ? Math.max(0, tot[c.k]) : 0); }, 0);
    var lastG = '';
    var legend = COMP.map(function (c) {
      var g = c.g !== lastG ? '<div class="legend-group">' + esc(c.g === 'Live' ? 'Sudah live' : c.g === 'Pipeline' ? 'Pipeline (belum live)' : 'Drop') + '</div>' : '';
      lastG = c.g;
      return g + '<div class="it"><i class="sw" style="background:' + c.c + '"></i><div><div class="nm">' + esc(compLabel(c.k)) + '</div>' +
        '<div class="vv num">' + fInt(tot[c.k]) + '<small>' + fPct(div(tot[c.k], gt)) + '</small></div></div></div>';
    }).join('');
    var comp = '<div class="card panel"><h3>Komposisi Grand Total</h3>' +
      '<div class="desc">' + fInt(tot.grandTotal) + ' tiket non-reject: yang sudah live, masih pipeline, dan drop.</div>' +
      compBar(tot) + '<div class="legend">' + legend + '</div>' +
      '<div class="reject-note"><span class="chip bad">' + ICON.bad + fInt(tot.reject) + ' Reject</span> tidak masuk perhitungan Grand Total.</div></div>';

    var trend = '<div class="card panel"><h3>Tren ' + esc(L('liveCur', 'Total Live')) + '</h3>' +
      '<div class="desc">Dari setiap kali data di-upload. Garis putus-putus = target akuisisi.</div>' +
      '<div class="trend-wrap" id="trendWrap"></div></div>';
    return '<section class="block" id="status"><div class="sec-head"><div><h2>Status & Tren</h2><p>Rincian status tiket dan perkembangan live dari waktu ke waktu.</p></div></div>' +
      '<div class="two-col">' + comp + trend + '</div></section>';
  }

  function drawTrend() {
    var wrap = document.getElementById('trendWrap');
    if (wrap) wrap.innerHTML = trendSvg(Math.max(280, wrap.clientWidth || 560));
  }
  var _rz;
  window.addEventListener('resize', function () { clearTimeout(_rz); _rz = setTimeout(drawTrend, 150); });

  function trendSvg(W) {
    var h = (state.history || []).filter(function (x) { return isNum(Number(x.live)) && x.live !== ''; });
    if (h.length < 2) {
      return '<div class="trend-empty">Grafik tren akan muncul setelah data di-upload minimal 2 kali.<br>Saat ini: ' + h.length + ' kali upload tercatat.</div>';
    }
    var H = 240, ml = 48, mr = 16, mt = 14, mb = 30;
    var vals = h.map(function (x) { return Number(x.live); });
    var tgts = h.map(function (x) { return Number(x.target); }).filter(isFinite);
    var maxV = Math.max.apply(null, vals.concat(tgts)) * 1.08, minV = 0;
    var step = niceStep(maxV / 4), top = Math.ceil(maxV / step) * step;
    var x = function (i) { return ml + (h.length === 1 ? 0 : i * (W - ml - mr) / (h.length - 1)); };
    var y = function (v) { return mt + (1 - (v - minV) / (top - minV)) * (H - mt - mb); };
    var g = '';
    for (var v = 0; v <= top + 0.001; v += step) {
      g += '<line class="gridline" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/>' +
        '<text x="' + (ml - 8) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">' + fInt(v) + '</text>';
    }
    var every = Math.max(1, Math.ceil(h.length / 6));
    h.forEach(function (p, i) {
      var lastX = x(h.length - 1);
      if ((i % every === 0 && (i === h.length - 1 || lastX - x(i) > 52)) || i === h.length - 1) g += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(fmtDate(p.t)).replace(/ \d{4}$/, '') + '</text>';
    });
    var line = vals.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
    var area = line + ' L' + x(h.length - 1).toFixed(1) + ' ' + y(0).toFixed(1) + ' L' + x(0).toFixed(1) + ' ' + y(0).toFixed(1) + ' Z';
    var tline = h.map(function (p, i) { return isFinite(Number(p.target)) ? (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(Number(p.target)).toFixed(1) : ''; }).join(' ');
    var lastI = h.length - 1;
    var hits = h.map(function (p, i) {
      var x0 = i === 0 ? ml : (x(i - 1) + x(i)) / 2, x1 = i === lastI ? W - mr : (x(i) + x(i + 1)) / 2;
      return '<rect class="hit" data-i="' + i + '" x="' + x0.toFixed(1) + '" y="' + mt + '" width="' + (x1 - x0).toFixed(1) + '" height="' + (H - mt - mb) + '" fill="transparent"' +
        tipAttr(fmtDate(p.t, true), [[L('liveCur', 'Total Live'), fInt(Number(p.live)), 'var(--s1)'], ['Target', fInt(Number(p.target))], ['Achievement', fPct(Number(p.ach))], ['Live hari ini', fInt(Number(p.liveHariIni))]]) + '/>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" id="trendSvg">' +
      '<defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#338ced" stop-opacity=".28"/><stop offset="1" stop-color="#338ced" stop-opacity="0"/></linearGradient></defs>' +
      '<g class="axis">' + g + '</g>' +
      '<path d="' + area + '" fill="url(#ga)"/>' +
      (tline ? '<path d="' + tline + '" fill="none" stroke="var(--text-2)" stroke-width="1.5" stroke-dasharray="5 5"/>' : '') +
      '<path d="' + line + '" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<line id="trendX" x1="0" x2="0" y1="' + mt + '" y2="' + (H - mb) + '" stroke="var(--text-3)" stroke-width="1" opacity="0"/>' +
      '<circle id="trendDot" r="5" fill="var(--s1)" stroke="var(--surface)" stroke-width="2" opacity="0"/>' +
      '<circle cx="' + x(lastI).toFixed(1) + '" cy="' + y(vals[lastI]).toFixed(1) + '" r="4.5" fill="var(--s1)" stroke="var(--surface)" stroke-width="2"/>' +
      hits + '</svg>';
  }
  function niceStep(raw) {
    var p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1)))), n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }

  /* ---------------- tabel generik ---------------- */
  function tableColumns(section, entity) {
    var labels = section.labels || {};
    var cols = [{ k: '_rank', label: 'Rank', cls: 'l', group: '' }, { k: 'name', label: labels[entity] || entity.toUpperCase(), cls: 'l sticky', group: '' }];
    ['dn', 'rmm'].forEach(function (k) { if (k !== entity && labels[k]) cols.push({ k: k, label: labels[k], cls: 'l', group: '' }); });
    NUM_COLS.forEach(function (k) { if (labels[k]) cols.push({ k: k, label: labels[k], group: (state.data.groups || {})[k] || '' }); });
    return cols;
  }

  function cellHtml(k, r, isTotal) {
    var v = r[k];
    if (k === '_rank') return isTotal ? '' : medal(v, true);
    if (k === 'name') return '<div class="name-cell"><b>' + esc(isTotal ? 'Total' : v) + '</b></div>';
    if (k === 'dn') return isTotal ? '' : '<span class="dn-tag">' + esc(v) + '</span>';
    if (k === 'rmm') return isTotal ? '' : '<span class="muted">' + esc(v) + '</span>';
    if (k === 'ach') {
      var w = Math.min(isNum(v) ? v : 0, 1.3) / 1.3 * 100;
      return '<div class="ach-cell"><span class="ach-bar"><i style="width:' + w.toFixed(1) + '%;background:' + statusColor(v) + '"></i><em style="left:' + (100 / 1.3).toFixed(1) + '%"></em></span>' + pill(v, fPct(v)) + '</div>';
    }
    if (k === 'livePerMy') {
      var tpm = state.data.meta.targetPerMy || 10;
      return '<span style="color:' + statusColor(div(v, tpm)) + ';font-weight:700">' + fDec(v, 2) + '</span>';
    }
    if (k === 'liveHariIni') return v > 0 ? '<span class="today-up">+' + fInt(v) + '</span>' : '<span class="zero">' + fInt(v) + '</span>';
    if (!isNum(v)) return '<span class="zero">–</span>';
    if (v === 0) return '<span class="zero">0</span>';
    if (v < 0) return '<span class="neg">' + fInt(v) + '</span>';
    return fInt(v);
  }

  function renderTable(id, section, entity, rows, sortState, total) {
    var cols = tableColumns(section, entity);
    // baris grup
    var gHtml = '', i = 0;
    while (i < cols.length) {
      var g = cols[i].group, span = 0;
      while (i + span < cols.length && cols[i + span].group === g) span++;
      gHtml += '<th colspan="' + span + '">' + esc(g) + '</th>';
      i += span;
    }
    var prevG = null;
    var hHtml = cols.map(function (c) {
      var gs = prevG !== null && c.group !== prevG ? ' gs' : ''; prevG = c.group;
      var sorted = sortState.sort === c.k;
      return '<th class="' + (c.cls || '') + gs + (sorted ? ' sorted' : '') + '" data-sort="' + c.k + '" data-table="' + id + '">' + esc(c.label) +
        (sorted ? '<span class="arr">' + (sortState.dir < 0 ? '▼' : '▲') + '</span>' : '') + '</th>';
    }).join('');
    function row(r, isTotal) {
      var pg = null;
      return cols.map(function (c) {
        var gs = pg !== null && c.group !== pg ? ' gs' : ''; pg = c.group;
        return '<td class="' + (c.cls || '') + gs + '">' + cellHtml(c.k, r, isTotal) + '</td>';
      }).join('');
    }
    var body = rows.map(function (r) { return '<tr>' + row(r) + '</tr>'; }).join('') ||
      '<tr><td colspan="' + cols.length + '" class="l" style="padding:30px;text-align:center;color:var(--text-3)">Tidak ada data yang cocok dengan filter.</td></tr>';
    return '<div class="card table-card"><div class="tscroll"><table class="dt"><thead><tr class="g">' + gHtml + '</tr><tr class="h">' + hHtml + '</tr></thead>' +
      '<tbody>' + body + '</tbody>' + (total && rows.length ? '<tfoot><tr>' + row(Object.assign({ name: 'Total' }, total), true) + '</tr></tfoot>' : '') + '</table></div></div>';
  }

  function applySort(rows, s) {
    var k = s.sort === '_no' ? '_i' : (s.sort || '_rank'), dir = s.sort ? s.dir : 1;
    return rows.slice().sort(function (a, b) {
      var x = a[k], y = b[k];
      if (typeof x === 'string' || typeof y === 'string') return String(x || '').localeCompare(String(y || ''), 'id') * dir;
      return ((isNum(x) ? x : -Infinity) - (isNum(y) ? y : -Infinity)) * dir;
    });
  }

  /* ---------------- bar list ---------------- */
  function barList(rows, sub) {
    var maxAch = Math.max(1, Math.max.apply(null, rows.map(function (r) { return r.ach || 0; })));
    var scale = maxAch * 1.05;
    return '<div class="card barlist">' + rows.map(function (r) {
      var w = Math.max(0, Math.min(r.ach || 0, scale)) / scale * 100;
      return '<div class="brow">' + medal(r._rank) +
        '<div class="who"><b>' + esc(r.name) + '</b><span>' + sub(r) + '</span></div>' +
        '<div class="btrack"' + tipAttr(r.name, [[L('liveCur'), fInt(r.liveCur)], [L('target', 'Target'), fInt(r.target)], [L('grandTotal', 'Grand Total'), fInt(r.grandTotal)], [L('livePerMy', 'Live / MY'), fDec(r.livePerMy, 2)], [L('liveHariIni'), fInt(r.liveHariIni)]]) + '>' +
          '<div class="bg"></div><div class="fill" style="width:' + w.toFixed(1) + '%;background:' + statusColor(r.ach) + '"></div>' +
          '<div class="mark" style="left:' + (1 / scale * 100).toFixed(1) + '%"></div></div>' +
        '<div class="val"><b class="num">' + fPct(r.ach) + '</b><span class="num">' + fInt(r.liveCur) + ' / ' + fInt(r.target) + '</span></div>' +
      '</div>';
    }).join('') + '</div>';
  }

  /* ---------------- render: RMM ---------------- */
  function renderRMM() {
    var d = state.data;
    if (!d.rmm || !d.rmm.rows.length) return '';
    var rows = withRank(d.rmm.rows);
    var content = state.rmmView === 'chart'
      ? barList(rows, function (r) { return esc(r.dn) + ' · ' + fInt(r.jmlAdo) + ' ADO · ' + fInt(r.jmlMy) + ' MY'; })
      : renderTable('rmm', d.rmm, 'rmm', applySort(rows, state.rmm), state.rmm, d.rmm.total || sumRows(rows));
    return '<section class="block" id="rmm"><div class="sec-head"><div><h2>Per RMM <span class="tag">' + rows.length + ' RMM</span></h2>' +
      '<p>Achievement live terhadap target akuisisi. Sorot bar untuk detail.</p></div>' + viewToggle('rmm', state.rmmView) + '</div>' + content + '</section>';
  }
  function viewToggle(id, v) {
    return '<div class="seg" data-view="' + id + '"><button data-v="chart" class="' + (v === 'chart' ? 'on' : '') + '">Grafik</button><button data-v="table" class="' + (v === 'table' ? 'on' : '') + '">Tabel</button></div>';
  }

  /* ---------------- render: ADO ---------------- */
  function adoFiltered() {
    var s = state.ado, q = s.q.trim().toLowerCase();
    return withRank(state.data.ado.rows).filter(function (r) {
      if (s.dn && r.dn !== s.dn) return false;
      if (s.rmm && r.rmm !== s.rmm) return false;
      if (q && (r.name + ' ' + (r.rmm || '') + ' ' + (r.dn || '')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }
  function renderADO() {
    var d = state.data, all = d.ado.rows;
    var dns = uniq(all.map(function (r) { return r.dn; })).sort();
    var rmms = uniq(all.filter(function (r) { return !state.ado.dn || r.dn === state.ado.dn; }).map(function (r) { return r.rmm; })).sort();
    var filters = '<div class="filters">' +
      '<label class="search"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>' +
      '<input type="search" id="adoQ" placeholder="Cari ADO / RMM…" value="' + esc(state.ado.q) + '"></label>' +
      '<div class="chips-filter" id="adoDn"><button data-v="" class="' + (!state.ado.dn ? 'on' : '') + '">Semua DN</button>' +
      dns.map(function (x) { return '<button data-v="' + esc(x) + '" class="' + (state.ado.dn === x ? 'on' : '') + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
      '<select id="adoRmm"><option value="">Semua RMM</option>' + rmms.map(function (x) { return '<option ' + (state.ado.rmm === x ? 'selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>' +
      '<span class="count" id="adoCount"></span></div>';
    return '<section class="block" id="ado"><div class="sec-head"><div><h2>Per ADO <span class="tag">' + all.length + ' ADO</span></h2>' +
      '<p>Format sama seperti tabel di Excel. Klik judul kolom untuk mengurutkan.</p></div>' + viewToggle('ado', state.adoView) + '</div>' +
      filters + '<div id="adoBody"></div></section>';
  }
  function renderADOBody() {
    var d = state.data, rows = adoFiltered();
    var filtered = rows.length !== d.ado.rows.length;
    var total = filtered ? sumRows(rows) : (d.ado.total || sumRows(rows));
    $('#adoBody').innerHTML = state.adoView === 'chart'
      ? barList(rows, function (r) { return esc(r.dn) + ' · ' + esc(r.rmm) + ' · ' + fInt(r.jmlMy) + ' MY'; })
      : renderTable('ado', d.ado, 'ado', applySort(rows, state.ado), state.ado, total);
    $('#adoCount').textContent = rows.length + ' dari ' + d.ado.rows.length + ' ADO' + (filtered ? ' · total ikut filter' : '');
  }
  function uniq(a) { return a.filter(function (v, i) { return v && a.indexOf(v) === i; }); }

  /* ---------------- render: MY ---------------- */
  var MY_GROUPS = { pipeline: 'AKUISISI', live: 'AKUISISI', pctLive: 'AKUISISI', liveVsTarget: 'AKUISISI', adaTracker: 'PIPELINE', tidakAdaTracker: 'PIPELINE', prosesReview: 'PIPELINE', takeout: 'DROP', takedown: 'DROP', tidakLolos: 'DROP', reject: 'REJECT' };
  var MY_ORDER = ['nama', 'ado', 'dn', 'rmm', 'mm', 'pipeline', 'live', 'pctLive', 'liveVsTarget', 'adaTracker', 'tidakAdaTracker', 'prosesReview', 'takeout', 'takedown', 'tidakLolos', 'reject'];

  function renderMY() {
    var d = state.data;
    if (!d.my || !d.my.rows || !d.my.rows.length) return '';
    var rows = d.my.rows, tpm = d.meta.targetPerMy || 10;
    var hit = rows.filter(function (r) { return (r.liveVsTarget != null ? r.liveVsTarget : (r.live || 0) / tpm) >= 1; }).length;
    var zero = rows.filter(function (r) { return !(r.live > 0); }).length;
    var dns = uniq(rows.map(function (r) { return r.dn; })).sort();
    var ados = uniq(rows.filter(function (r) { return !state.my.dn || r.dn === state.my.dn; }).map(function (r) { return r.ado; })).sort();
    return '<section class="block" id="my"><div class="sec-head"><div><h2>Per MY <span class="tag">' + fInt(rows.length) + ' MY</span></h2>' +
      '<p>' + esc(d.my.labels.live || 'Live') + ' per MY. Target ' + fInt(tpm) + ' live per MY.</p></div>' +
      '<div class="status-legend">' + chip(1, fInt(hit) + ' MY capai target') + chip(0.8, fInt(rows.length - hit - zero) + ' MY berjalan') + chip(0, fInt(zero) + ' MY belum live') + '</div></div>' +
      '<div class="filters">' +
        '<label class="search"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>' +
        '<input type="search" id="myQ" placeholder="Cari nama MY / ADO / MM…" value="' + esc(state.my.q) + '"></label>' +
        '<div class="chips-filter" id="myDn"><button data-v="" class="' + (!state.my.dn ? 'on' : '') + '">Semua DN</button>' +
        dns.map(function (x) { return '<button data-v="' + esc(x) + '" class="' + (state.my.dn === x ? 'on' : '') + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
        '<select id="myAdo"><option value="">Semua ADO</option>' + ados.map(function (x) { return '<option ' + (state.my.ado === x ? 'selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>' +
        '<span class="count" id="myCount"></span></div>' +
      '<div id="myBody"></div></section>';
  }

  function renderMYBody() {
    var d = state.data, s = state.my, q = s.q.trim().toLowerCase(), tpm = d.meta.targetPerMy || 10;
    var labels = d.my.labels;
    var rows = d.my.rows.map(function (r, i) { r._i = i + 1; return r; }).filter(function (r) {
      if (s.dn && r.dn !== s.dn) return false;
      if (s.ado && r.ado !== s.ado) return false;
      if (q && [r.nama, r.ado, r.mm, r.rmm].join(' ').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    rows = applySort(rows, s);
    var cols = [{ k: '_no', label: '#', cls: 'l', group: '' }].concat(MY_ORDER.filter(function (k) { return labels[k]; }).map(function (k) {
      return { k: k, label: labels[k], cls: ['nama', 'ado', 'dn', 'rmm', 'mm'].indexOf(k) > -1 ? 'l' + (k === 'nama' ? ' sticky' : '') : '', group: MY_GROUPS[k] || '' };
    }));
    var shown = rows.slice(0, s.limit);
    var gHtml = '', i = 0;
    while (i < cols.length) {
      var g = cols[i].group, span = 0;
      while (i + span < cols.length && cols[i + span].group === g) span++;
      gHtml += '<th colspan="' + span + '">' + esc(g) + '</th>'; i += span;
    }
    var pg = null;
    var hHtml = cols.map(function (c) {
      var gs = pg !== null && c.group !== pg ? ' gs' : ''; pg = c.group;
      var sorted = s.sort === c.k;
      return '<th class="' + c.cls + gs + (sorted ? ' sorted' : '') + '" data-sort="' + c.k + '" data-table="my">' + esc(c.label) + (sorted ? '<span class="arr">' + (s.dir < 0 ? '▼' : '▲') + '</span>' : '') + '</th>';
    }).join('');
    var body = shown.map(function (r, idx) {
      var pgg = null;
      return '<tr>' + cols.map(function (c) {
        var gs = pgg !== null && c.group !== pgg ? ' gs' : ''; pgg = c.group;
        var v = r[c.k], h;
        if (c.k === '_no') h = '<span class="muted">' + (idx + 1) + '</span>';
        else if (c.k === 'nama') h = '<b>' + esc(v) + '</b>';
        else if (c.k === 'dn') h = '<span class="dn-tag">' + esc(v) + '</span>';
        else if (c.k === 'ado' || c.k === 'rmm' || c.k === 'mm') h = '<span class="muted">' + esc(v) + '</span>';
        else if (c.k === 'pctLive') h = isNum(v) ? fPct(v) : '<span class="zero">–</span>';
        else if (c.k === 'liveVsTarget') h = pill(v, fPct(v, 0));
        else if (c.k === 'live') h = '<b style="color:' + statusColor(div(v, tpm)) + '">' + fInt(v) + '</b>';
        else h = cellHtml(c.k, r);
        return '<td class="' + c.cls + gs + '">' + h + '</td>';
      }).join('') + '</tr>';
    }).join('') || '<tr><td colspan="' + cols.length + '" style="padding:30px;text-align:center;color:var(--text-3)">Tidak ada MY yang cocok.</td></tr>';
    var more = rows.length > s.limit
      ? '<div style="display:flex;gap:8px"><button class="btn" id="myMore">Tampilkan 30 lagi</button><button class="btn" id="myAll">Tampilkan semua (' + rows.length + ')</button></div>' : '<span></span>';
    $('#myBody').innerHTML = '<div class="card table-card"><div class="tscroll"><table class="dt"><thead><tr class="g">' + gHtml + '</tr><tr class="h">' + hHtml + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
      '<div class="table-foot"><span>Menampilkan ' + Math.min(s.limit, rows.length) + ' dari ' + rows.length + ' MY</span>' + more + '</div></div>';
    $('#myCount').textContent = rows.length + ' dari ' + d.my.rows.length + ' MY';
  }

  /* ---------------- cara hitung ---------------- */
  function renderHowTo() {
    var d = state.data, tpm = d.meta.targetPerMy || 10;
    var items = [
      [L('target', 'Target Akuisisi'), 'Quota MY LF dikali target per MY (' + fInt(tpm) + ').'],
      [L('grandTotal', 'Grand Total'), 'Semua tiket berstatus bukan Reject, dikurangi tiket yang sudah live di bulan sebelumnya. Pipeline bulan lalu yang belum live ikut dihitung.'],
      [L('ach', 'Achievement'), L('liveCur', 'Total Live') + ' dibagi Target Akuisisi. Hijau ≥ ' + fPct(GOOD, 0) + ', kuning ' + fPct(WARN, 0) + ' s/d di bawah ' + fPct(GOOD, 0) + ', merah di bawah ' + fPct(WARN, 0) + '.'],
      [L('livePerMy', 'Akuisisi Live / MY'), L('liveCur', 'Total Live') + ' dibagi Jumlah MY. Targetnya ' + fInt(tpm) + ' per MY.'],
      [L('liveCur', 'Total Live'), 'Total tiket live di data saat ini dikurangi live bulan sebelumnya (' + L('livePrev') + ').'],
      [L('liveHariIni', 'Live Hari Ini'), 'Tambahan live hari ini saja: ' + L('liveCur') + ' dikurangi ' + L('liveKemarin') + '.'],
      ['Jumlah MY', 'Jumlah NIP MY unik yang punya tiket di DN / RMM / ADO tersebut.'],
      ['Rincian status', 'Jumlah tiket non-Reject per status akuisisi (Ada/Tidak Ada di Tracker, Proses Review, Takeout, Takedown, Tidak Lolos).'],
      ['Reject', 'Tiket berstatus Reject. Hanya informasi, tidak masuk Grand Total.'],
      ['Rank', 'Diurutkan dari Achievement tertinggi; jika sama, Grand Total tertinggi. Rank 1 emas, 2 perak, 3 perunggu.']
    ];
    return '<section class="block" id="cara"><details class="card howto"><summary>' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--brand-yellow)" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/></svg>' +
      'Cara Hitung<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></summary>' +
      '<div class="howto-body">' + items.map(function (it) { return '<div><b>' + esc(it[0]) + '</b><span>' + esc(it[1]) + '</span></div>'; }).join('') + '</div></details></section>';
  }

  /* ---------------- render utama ---------------- */
  function render() {
    renderHeader();
    var app = $('#app');
    if (!state.data) {
      app.innerHTML = '<div class="card state"><img src="assets/logo-livin-food.png" alt="" style="height:70px"><h3>Belum ada data</h3>' +
        '<p>Data akan tampil setelah admin meng-upload file Excel di halaman admin.</p></div>';
      return;
    }
    app.innerHTML = renderHero() + renderDN() + renderCompTrend() + renderRMM() + renderADO() + renderMY() + renderHowTo();
    drawTrend();
    renderADOBody();
    if (state.data.my && state.data.my.rows && state.data.my.rows.length) renderMYBody();
    else { var a = document.querySelector('.subnav a[href="#my"]'); if (a) a.classList.add('hidden'); }
    if (!state.animated) { countUp(); state.animated = true; }
    setupSpy();
  }

  function countUp() {
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var to = parseFloat(el.dataset.count), dec = +el.dataset.dec || 0, suf = el.dataset.suffix || '', t0 = performance.now();
      if (!isFinite(to) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      (function step(t) {
        var p = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - p, 3);
        el.textContent = (to * e).toLocaleString('id-ID', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    });
  }

  /* ---------------- interaksi ---------------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var th = t.closest('th[data-sort]');
    if (th) {
      var id = th.dataset.table, k = th.dataset.sort, s = state[id];
      if (s.sort === k) s.dir = -s.dir; else { s.sort = k; s.dir = ['name', 'nama', 'ado', 'dn', 'rmm', 'mm', '_rank', '_no'].indexOf(k) > -1 ? 1 : -1; }
      if (id === 'ado') renderADOBody(); else if (id === 'my') renderMYBody(); else rerenderSection('rmm', renderRMM);
      return;
    }
    var seg = t.closest('.seg[data-view] button');
    if (seg) {
      var view = seg.parentNode.dataset.view;
      state[view + 'View'] = seg.dataset.v;
      seg.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === seg); });
      if (view === 'ado') renderADOBody(); else rerenderSection('rmm', renderRMM);
      return;
    }
    var dnb = t.closest('#adoDn button');
    if (dnb) { state.ado.dn = dnb.dataset.v; state.ado.rmm = ''; rerenderSection('ado', renderADO); renderADOBody(); return; }
    var mdb = t.closest('#myDn button');
    if (mdb) { state.my.dn = mdb.dataset.v; state.my.ado = ''; state.my.limit = 30; rerenderSection('my', renderMY); renderMYBody(); return; }
    if (t.closest('#myMore')) { state.my.limit += 30; renderMYBody(); return; }
    if (t.closest('#myAll')) { state.my.limit = 1e9; renderMYBody(); return; }
    if (t.closest('#refreshBtn')) { load(true); return; }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'adoQ') { state.ado.q = e.target.value; renderADOBody(); }
    if (e.target.id === 'myQ') { state.my.q = e.target.value; state.my.limit = 30; renderMYBody(); }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'adoRmm') { state.ado.rmm = e.target.value; renderADOBody(); }
    if (e.target.id === 'myAdo') { state.my.ado = e.target.value; state.my.limit = 30; renderMYBody(); }
  });
  function rerenderSection(id, fn) {
    var el = document.getElementById(id);
    if (!el) return;
    var focusId = document.activeElement && document.activeElement.id;
    var tmp = document.createElement('div'); tmp.innerHTML = fn();
    el.replaceWith(tmp.firstChild);
    if (focusId && document.getElementById(focusId)) document.getElementById(focusId).focus();
  }

  /* tooltip */
  var tip = null;
  function showTip(el, x, y) {
    tip.innerHTML = el.getAttribute('data-tip');
    tip.classList.add('show');
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var left = Math.min(window.innerWidth - w - 10, Math.max(10, x + 14)), top = y - h - 12;
    if (top < 10) top = y + 18;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  document.addEventListener('mousemove', function (e) {
    var el = e.target.closest && e.target.closest('[data-tip]');
    if (el) {
      showTip(el, e.clientX, e.clientY);
      if (el.classList.contains('hit')) trendHover(el);
    } else { tip.classList.remove('show'); trendHover(null); }
  });
  document.addEventListener('touchstart', function (e) {
    var el = e.target.closest && e.target.closest('[data-tip]');
    if (el) { var p = e.touches[0]; showTip(el, p.clientX, p.clientY - 30); if (el.classList.contains('hit')) trendHover(el); }
    else { tip.classList.remove('show'); trendHover(null); }
  }, { passive: true });
  window.addEventListener('scroll', function () { tip && tip.classList.remove('show'); }, { passive: true });
  function trendHover(el) {
    var svg = document.getElementById('trendSvg');
    if (!svg) return;
    var X = svg.querySelector('#trendX'), D = svg.querySelector('#trendDot');
    if (!el) { X.setAttribute('opacity', 0); D.setAttribute('opacity', 0); return; }
    var i = +el.dataset.i, path = svg.querySelectorAll('path')[svg.querySelectorAll('path').length - 1];
    var seg = path.getAttribute('d').split(/[ML]/).filter(Boolean)[i].trim().split(' ');
    X.setAttribute('x1', seg[0]); X.setAttribute('x2', seg[0]); X.setAttribute('opacity', 1);
    D.setAttribute('cx', seg[0]); D.setAttribute('cy', seg[1]); D.setAttribute('opacity', 1);
  }

  /* scroll spy subnav */
  var spy;
  function setupSpy() {
    if (spy) spy.disconnect();
    var links = document.querySelectorAll('.subnav a');
    spy = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (en.isIntersecting) links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['ringkasan', 'dn', 'status', 'rmm', 'ado', 'my', 'cara'].forEach(function (id) { var el = document.getElementById(id); if (el) spy.observe(el); });
  }

  /* ---------------- data ---------------- */
  function load(manual) {
    var btn = $('#refreshBtn');
    btn.classList.add('spin');
    var url = DEMO ? 'data/sample.json?t=' + Date.now() : CFG.SCRIPT_URL + (CFG.SCRIPT_URL.indexOf('?') > -1 ? '&' : '?') + 'action=data&t=' + Date.now();
    return fetch(url, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        if (!j.ok) throw new Error(j.error || 'Gagal memuat data');
        var newAt = j.data && j.data.meta ? j.data.meta.updatedAt : null;
        var changed = newAt !== state.updatedAt || (j.history || []).length !== state.history.length;
        state.data = j.data; state.history = j.history || []; state.updatedAt = newAt;
        if (changed || manual) {
          var y = window.scrollY; render(); window.scrollTo(0, y);
        } else renderHeader();
        if (manual) toast(changed ? 'Data terbaru dimuat' : 'Data sudah yang terbaru');
      })
      .catch(function (err) {
        console.error(err);
        if (!state.data) {
          $('#app').innerHTML = '<div class="card state"><h3>Gagal memuat data</h3><p>' + esc(err.message) + '</p><button class="btn primary" id="refreshBtn2" onclick="location.reload()">Coba lagi</button></div>';
        } else toast('Gagal memperbarui: ' + err.message);
      })
      .finally(function () { btn.classList.remove('spin'); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    tip = $('#tip');
    if (DEMO) $('#demoBanner').classList.remove('hidden');
    load(false);
    var mins = CFG.AUTO_REFRESH_MINUTES;
    if (mins > 0) setInterval(function () { if (!document.hidden) load(false); }, mins * 60000);
    setInterval(function () { if (state.data) renderHeader(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && state.data && mins > 0) load(false); });
  });
})();
