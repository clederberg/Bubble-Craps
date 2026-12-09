(function () {
'use strict';
var C = window.Craps, LY = window.CrapsLayout;
var START = 100000, KEY = 'bubblecraps.v1';
var CHIPS = [1, 5, 25, 100, 500, 1000, 5000, 25000, 100000];
var SVGNS = 'http://www.w3.org/2000/svg';

function fresh(mode, chip, sound, voice) {
  return { bank: START, mode: mode || 'craps', chip: chip || 500, sound: sound !== false, voice: voice !== false, askMove: !S || S.askMove !== false,
    tables: { craps: C.newTable('craps'), crapless: C.newTable('crapless') }, last: {}, dice: {},
    stats: freshStats() };
}
function freshStats() {
  return { n: 0, totals: [0,0,0,0,0,0,0,0,0,0,0,0,0], faces: [0,0,0,0,0,0,0],
    hands: 0, longest: 0, points: 0, sevenOuts: 0, best: 0, worst: 0, won: 0, lost: 0 };
}
var S = load() || fresh();
/* The floor opens this page at one table or the other, so ?mode=crapless
   arrives already switched over rather than on whichever was last played. */
(function () {
  var want = (location.search.match(/[?&]mode=(craps|crapless)/) || [])[1];
  if (want && S.tables && S.tables[want]) S.mode = want;
})();
if (!S.dice) S.dice = {};
if (S.sound === undefined) S.sound = true;
if (S.voice === undefined) S.voice = true;
if (S.askMove === undefined) S.askMove = true;
/* Backing a come bet by hand every time it travels is bookkeeping, not a
   decision, so the table does it unless you say otherwise. */
if (S.autoOdds === undefined) S.autoOdds = true;
if (!S.stats) S.stats = freshStats();
['hands','longest','points','sevenOuts','best','worst','won','lost'].forEach(function (k) {
  if (S.stats[k] === undefined) S.stats[k] = 0;
});
var askedKeepCome = false;
var removeMode = false, offMode = false, putMode = false, rolling = false, L = null, hidden = {}, fresher = {}, movePoint = null;

function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); return s && s.tables ? s : null; } catch (e) { return null; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function T() { return S.tables[S.mode]; }
function $(id) { return document.getElementById(id); }
function money(c, sign) {
  var neg = c < 0, v = Math.abs(c) / 100;
  var s = '$' + v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return (neg ? '-' : (sign && c > 0 ? '+' : '')) + s;
}
function chipText(c) { var d = c / 100; if (d >= 1000) return (Math.round(d / 100) / 10) + 'k'; return d % 1 ? d.toFixed(2).replace(/0$/, '') : String(d); }
function chipColor(c) {
  if (c >= 10000000) return ['#6d1026', '#f2c75c'];
  if (c >= 2500000) return ['#8fb8d8', '#0d2233'];
  if (c >= 500000) return ['#e0701f', '#fff'];
  if (c >= 100000) return ['#d1a12f', '#221a03'];
  if (c >= 50000) return ['#6b3fa0', '#fff'];
  if (c >= 10000) return ['#1d1d1f', '#fff'];
  if (c >= 2500) return ['#2f8a4f', '#fff'];
  if (c >= 500) return ['#c9392f', '#fff'];
  return ['#ece6d6', '#222'];
}
function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }
var toastTimer;
function toast(msg) { var el = $('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900); }
// Unbiased 1-6 from the browser's cryptographic RNG (rejection sampling avoids modulo bias)
var RNG_LIMIT = 4294967292; // largest multiple of 6 below 2^32
function rnd() {
  var a = new Uint32Array(1);
  do { crypto.getRandomValues(a); } while (a[0] >= RNG_LIMIT);
  return 1 + (a[0] % 6);
}
function rand(a, b) { return a + Math.random() * (b - a); }

/* ---------------- sound ---------------- */
// Recorded effects (sounds.js) play through Web Audio; a synthesized click is the fallback while they load.
var actx = null, sfx = {}, sfxLoading = false;
function ac() {
  if (!S.sound) return null;
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    loadSfx();
    return actx;
  } catch (e) { return null; }
}
function loadSfx() {
  if (sfxLoading || !actx || !window.CRAPS_SOUNDS) return;
  sfxLoading = true;
  Object.keys(window.CRAPS_SOUNDS).forEach(function (name) {
    try {
      var bin = atob(window.CRAPS_SOUNDS[name]), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      var group = name.replace(/\d+$/, '');
      var ok = function (buf) { (sfx[group] = sfx[group] || []).push(buf); };
      var p = actx.decodeAudioData(u.buffer, ok, function () {});
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  });
}
var lastPick = {};
function play(group, delay, vol, rate) {
  var a = ac(); if (!a) return false;
  var list = sfx[group]; if (!list || !list.length) return false;
  var i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === lastPick[group]) i = (i + 1) % list.length;
  lastPick[group] = i;
  var src = a.createBufferSource(), g = a.createGain();
  src.buffer = list[i];
  src.playbackRate.value = rate || rand(0.94, 1.06);
  g.gain.value = vol === undefined ? 0.8 : vol;
  src.connect(g); g.connect(a.destination);
  src.start(a.currentTime + (delay || 0));
  return true;
}
function clack(delay, vol) {
  var a = ac(); if (!a) return;
  var t = a.currentTime + (delay || 0), len = 0.05;
  var buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
  for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  var src = a.createBufferSource(); src.buffer = buf;
  var f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rand(1800, 3200); f.Q.value = 1.4;
  var g = a.createGain(); g.gain.value = vol || 0.5;
  src.connect(f); f.connect(g); g.connect(a.destination); src.start(t);
}
function chipClick() { if (!play('lay', 0, 0.75)) clack(0, 0.3); }
function diceSounds(dur) {
  var hit = dur * 0.4 / 1000;
  play('shake', 0, 0.45);
  if (play('throw', hit, 0.95)) { play('roll', hit + rand(0.04, 0.09), 0.55); return; }
  clack(hit, 0.7); clack(hit + 0.01, 0.4); clack(dur * 0.64 / 1000, 0.45); clack(dur * 0.8 / 1000, 0.3);
}

// Stickman voice (browser speech). Unlocked on the Roll tap so iPhones allow it later.
var voicePick = null;
function pickVoice() {
  if (voicePick || !window.speechSynthesis) return voicePick;
  var vs = speechSynthesis.getVoices().filter(function (v) { return /^en/i.test(v.lang); });
  var pref = ['Daniel', 'Aaron', 'Alex', 'Fred', 'Google US English', 'Microsoft Guy', 'Microsoft David', 'Arthur', 'Samantha'];
  for (var i = 0; i < pref.length && !voicePick; i++) voicePick = vs.filter(function (v) { return v.name.indexOf(pref[i]) >= 0; })[0] || null;
  voicePick = voicePick || vs.filter(function (v) { return /en-US/i.test(v.lang); })[0] || vs[0] || null;
  return voicePick;
}
if (window.speechSynthesis && speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', function () { voicePick = null; });
function unlockVoice() {
  if (!S.voice || !window.speechSynthesis || unlockVoice.done) return;
  unlockVoice.done = true;
  try { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
}
function say(main, small) {
  if (!S.voice || !S.sound || !window.speechSynthesis) return;
  var text = (main + (small ? (/[!.?]$/.test(main) ? ' ' : '. ') + small : '')).replace(/Yo-leven/gi, 'Yo eleven').replace(/Ace-deuce/gi, 'Ace deuce');
  try {
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text), v = pickVoice();
    if (v) u.voice = v;
    u.rate = 1.08; u.pitch = 0.9; u.volume = 0.95;
    speechSynthesis.speak(u);
  } catch (e) {}
}

/* ---------------- table rendering ---------------- */
/* A short landscape screen always takes the wide, flat layout. The tall one
   would be hopeless there, and picking by measured width was circular: the
   width depends on the fit, which depends on the layout. */
function isWide() { return sideRail() || $('tw').clientWidth >= 720; }
function scale() { return $('tw').clientWidth / L.W; }
function isOff(t, k) { return !C.isWorking(t, k); }
/* OFF when the bet is not live, ON when you have set it working yourself and
   that is doing something the default would not. */
function betMark(t, k) {
  var st = C.betState(t, k);
  if (st === 'off') return 'OFF';
  if (st === 'working') return t.point === null ? 'ON' : null;
  return C.isWorking(t, k) ? null : 'OFF';
}
function chipSVG(k, x, y, amount, R, mark) {
  var col = chipColor(amount), h = '', stack = Math.min(3, Math.ceil(amount / 2500) - 1);
  for (var i = stack; i >= 1; i--) h += '<circle cx="0" cy="' + (i * 3) + '" r="' + R + '" fill="' + col[0] + '" stroke="rgba(0,0,0,.45)" stroke-width="1"/>';
  h += '<circle r="' + (R + 1) + '" cy="1.5" fill="rgba(0,0,0,.35)"/>'
    + '<circle r="' + R + '" fill="' + col[0] + '"/>'
    + '<circle r="' + (R - 1.5) + '" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="3" stroke-dasharray="' + (R * 0.42) + ' ' + (R * 0.42) + '"/>'
    + '<circle r="' + (R - 4.5) + '" fill="' + col[0] + '" stroke="rgba(255,255,255,.35)" stroke-width="1"/>'
    + '<text text-anchor="middle" dominant-baseline="central" font-size="' + (R * 0.62) + '" font-weight="700" fill="' + col[1] + '" font-family="Inter,sans-serif">' + chipText(amount) + '</text>';
  if (mark) {
    var badge = mark === 'ON'
      ? { fill: '#1d7a46', edge: '#8ff0bb' }
      : { fill: '#111', edge: '#fff' };
    h += '<rect x="' + (-R + 2) + '" y="' + (-R - 11) + '" width="' + (2 * R - 4) + '" height="11" rx="3" fill="' + badge.fill
      + '" stroke="' + badge.edge + '" stroke-width=".8"/><text y="' + (-R - 5.2) + '" text-anchor="middle" dominant-baseline="central" font-size="8" font-weight="700" fill="#fff">' + mark + '</text>';
  }
  var cls = 'chipg' + (hidden[k] ? ' hidden' : '') + (fresher[k] ? ' newchip' : '');
  return '<g class="' + cls + '" data-chip="' + k + '"><g transform="translate(' + x + ' ' + y + ')">' + h + '</g></g>';
}

function renderTable() {
  var t = S.tables[S.mode], wide = isWide();
  if (!L || L.mode !== S.mode || L.wide !== wide) { L = LY.build(S.mode, wide); if (window.fitTable) fitTable(); }
  var h = '<svg xmlns="' + SVGNS + '" viewBox="0 0 ' + L.W + ' ' + L.H + '">' + L.decor;
  L.tracker.forEach(function (d) {
    var hit = t.atsHits.indexOf(d.n) >= 0;
    h += '<g class="trk' + (hit ? ' hit' : '') + '"><circle cx="' + d.x + '" cy="' + d.y + '" r="' + d.r + '"/>'
      + '<text x="' + d.x + '" y="' + (d.y + 0.5) + '" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="700">' + d.n + '</text></g>';
  });
  L.spots.forEach(function (s) {
    var a = C.amt(t, s.k);
    var na = removeMode ? !!C.canRemove(t, s.k)
      : offMode ? !C.canToggle(t, s.k)
      : (!!C.canAdd(t, s.k) && !a);
    var reason = C.canAdd(t, s.k);
    h += '<g class="spot' + (a ? ' has' : '') + (na ? ' na' : '') + '" data-k="' + s.k + '"><title>' + esc(s.tip + (reason && !a ? ' (' + reason + ')' : '')) + '</title>'
      + '<rect class="hit" x="' + s.x + '" y="' + s.y + '" width="' + s.w + '" height="' + s.h + '" rx="8"/>' + s.art + '</g>';
  });
  // chips on the table
  Object.keys(t.bets).forEach(function (k) {
    var an = L.anchors[k]; if (!an) return;
    if (/Odds:/.test(k) || k === 'passOdds' || k === 'dpOdds') { if (k === 'passOdds' || k === 'dpOdds') h += chipSVG(k, an.x, an.y, t.bets[k], L.chipR, false); return; }
    h += chipSVG(k, an.x, an.y, t.bets[k], L.chipR, betMark(t, k));
  });
  // odds targets for come / don't come bets
  L.odds.forEach(function (o) {
    if (!C.amt(t, o.base)) return;
    var a = C.amt(t, o.k), R = L.chipR;
    h += '<g class="oddsT spot" data-k="' + o.k + '"><title>' + esc(C.label(o.k)) + '</title><circle class="ring" cx="' + o.x + '" cy="' + o.y + '" r="' + R + '"/>'
      + (a ? '' : '<text x="' + o.x + '" y="' + (o.y + 0.5) + '" text-anchor="middle" dominant-baseline="central" font-size="8" font-weight="700" fill="#f2c75c">ODDS</text>') + '</g>';
    if (a) h += chipSVG(o.k, o.x, o.y, a, R, betMark(t, o.k));
  });
  h += '</svg>';
  $('svgHost').innerHTML = h;
  fresher = {};
  placePuck();
  placeDice(false);
}

function toPx(p) { var s = scale(); return { x: p.x * s, y: p.y * s }; }
function placePuck() {
  var t = T(), el = $('puck'), s = scale();
  var pk = Math.round((L.wide ? 40 : 34) * s);
  el.style.setProperty('--pk', pk + 'px');
  var at = t.point !== null ? L.puck[t.point] : L.puck.off;
  var p = toPx(at);
  el.style.transform = 'translate(' + (p.x - pk / 2) + 'px,' + (p.y - pk / 2) + 'px)';
  el.className = 'puck ' + (t.point !== null ? 'on' : 'off');
  el.textContent = t.point !== null ? 'ON' : 'OFF';
}

/* ---------------- dice ---------------- */
var dieEls = [];
function buildDice() {
  var layer = $('diceLayer'); layer.innerHTML = '';
  var P = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  dieEls = [0, 1].map(function () {
    var w = document.createElement('div'); w.className = 'dwrap';
    var sh = document.createElement('div'); sh.className = 'dshadow';
    var c = document.createElement('div'); c.className = 'cube';
    for (var v = 1; v <= 6; v++) {
      var f = document.createElement('div'); f.className = 'face f' + v;
      for (var i = 0; i < 9; i++) { var pip = document.createElement('i'); if (P[v].indexOf(i) >= 0) pip.className = 'on'; f.appendChild(pip); }
      c.appendChild(f);
    }
    w.appendChild(sh); w.appendChild(c); layer.appendChild(w);
    return { wrap: w, cube: c, shadow: sh };
  });
}
var BASE = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
function rotStr(x, y, z) { return 'rotateZ(' + z + 'deg) rotateX(' + x + 'deg) rotateY(' + y + 'deg)'; }
function diceState() {
  var key = S.mode + (L.wide ? 'W' : 'N'), d = S.dice[key];
  if (!d) {
    var z = L.zone, cx = (z.x0 + z.x1) / 2, cy = z.y0 + L.ds;
    d = S.dice[key] = { v: [6, 6], pos: [{ x: cx - L.ds * 0.7, y: cy }, { x: cx + L.ds * 0.7, y: cy + 4 }], z: [8, -14] };
  }
  return d;
}
function wrapTransform(p, sc) { var s = scale(), ds = L.ds * s; return 'translate(' + (p.x * s - ds / 2) + 'px,' + (p.y * s - ds / 2) + 'px) scale(' + (sc || 1) + ')'; }
function placeDice() {
  if (rolling) return;
  var d = diceState(), ds = L.ds * scale();
  $('diceLayer').style.setProperty('--ds', ds + 'px');
  dieEls.forEach(function (e, i) {
    var b = BASE[d.v[i]];
    e.wrap.style.transform = wrapTransform(d.pos[i]);
    e.cube.style.transform = rotStr(b[0], b[1], d.z[i]);
    e.shadow.style.opacity = 1;
  });
}
function visibleRange() {
  var r = $('tw').getBoundingClientRect(), s = scale();
  var dockH = document.querySelector('.dock').getBoundingClientRect().height;
  var top = Math.max(0, -r.top) / s, bot = Math.min(r.height, window.innerHeight - dockH - r.top) / s;
  return { top: top, bot: bot };
}
function animateDice(v1, v2, done) {
  var d = diceState(), z = L.zone, vis = visibleRange(), ds = L.ds;
  var y0 = Math.max(z.y0, vis.top + ds), y1 = Math.min(z.y1, vis.bot - ds);
  if (y1 - y0 < ds) { y0 = Math.max(ds, vis.top + ds * 1.5); y1 = Math.max(y0 + ds, Math.min(L.H - ds, vis.bot - ds * 1.5)); }
  var ex = rand(z.x0, z.x1 - ds * 1.5), ey = rand(y0, y1);
  var ends = [{ x: ex, y: ey }, { x: ex + ds * rand(1.15, 1.6), y: ey + ds * rand(-0.5, 0.5) }];
  var startY = Math.min(L.H, vis.bot) + ds * 1.2, wallY = Math.max(vis.top, 0) + ds * 0.6;
  var startX = L.wide ? rand(L.W * 0.45, L.W * 0.7) : rand(L.W * 0.35, L.W * 0.65);
  var vals = [v1, v2], dur = 1250;
  var anims = [];
  dieEls.forEach(function (e, i) {
    var end = ends[i], sx = startX + i * ds * 0.9, wx = (sx + end.x) / 2 + rand(-60, 60), wy = wallY + rand(0, ds * 0.8);
    var bx = end.x + (wx - end.x) * 0.3, by = end.y + (wy - end.y) * 0.28;
    var s = { x: sx, y: startY };
    var fr = [
      { transform: wrapTransform(s, 1.9), offset: 0 },
      { transform: wrapTransform({ x: wx, y: wy }, 1.35), offset: 0.42 },
      { transform: wrapTransform({ x: bx, y: by }, 1.18), offset: 0.64 },
      { transform: wrapTransform({ x: end.x + rand(-6, 6), y: end.y + rand(-4, 4) }, 1.0), offset: 0.82 },
      { transform: wrapTransform(end, 1), offset: 1 }
    ];
    anims.push(e.wrap.animate(fr, { duration: dur, easing: 'cubic-bezier(.25,.7,.35,1)', fill: 'forwards' }));
    var b = BASE[vals[i]], zf = rand(-35, 35), sx1 = (i ? -1 : 1) * 360 * 3, sy1 = (i ? 1 : -1) * 360 * 2;
    anims.push(e.cube.animate([
      { transform: rotStr(rand(0, 360), rand(0, 360), rand(0, 180)), offset: 0 },
      { transform: rotStr(b[0] + sx1 * 0.55, b[1] + sy1 * 0.5, zf + 200), offset: 0.42 },
      { transform: rotStr(b[0] + sx1 * 0.15, b[1] + sy1 * 0.2, zf + 60), offset: 0.64 },
      { transform: rotStr(b[0], b[1], zf + 8), offset: 0.82 },
      { transform: rotStr(b[0], b[1], zf), offset: 1 }
    ], { duration: dur, easing: 'cubic-bezier(.25,.7,.35,1)', fill: 'forwards' }));
    d.z[i] = zf;
  });
  diceSounds(dur);
  setTimeout(function () {
    d.v = vals; d.pos = ends;
    rolling = false;
    anims.forEach(function (a) { a.cancel(); });
    placeDice();
    done();
  }, dur + 30);
}

/* ---------------- effects ---------------- */
function fxChip(amount, from, to, opt) {
  opt = opt || {};
  var s = scale(), R = L.chipR * s * 2, col = chipColor(amount);
  var el = document.createElement('div'); el.className = 'fxchip';
  el.style.width = el.style.height = R + 'px'; el.style.background = col[0]; el.style.color = col[1];
  el.style.fontSize = Math.max(9, R * 0.3) + 'px';
  el.textContent = chipText(amount);
  $('fx').appendChild(el);
  var a = toPx(from), b = toPx(to);
  var anim = el.animate([
    { transform: 'translate(' + (a.x - R / 2) + 'px,' + (a.y - R / 2) + 'px)', opacity: opt.fadeIn ? 0 : 1 },
    { transform: 'translate(' + (b.x - R / 2) + 'px,' + (b.y - R / 2) + 'px)', opacity: opt.fadeOut ? 0 : 1 }
  ], { duration: opt.dur || 520, delay: opt.delay || 0, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
  anim.onfinish = function () { el.remove(); if (opt.after) opt.after(); };
}
function fxText(txt, at, cls, delay) {
  var el = document.createElement('div'); el.className = 'fxtxt ' + cls; el.textContent = txt;
  var p = toPx(at);
  el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  $('fx').appendChild(el);
  var anim = el.animate([
    { transform: 'translate(-50%,-30%)', opacity: 0 },
    { transform: 'translate(-50%,-110%)', opacity: 1, offset: 0.2 },
    { transform: 'translate(-50%,-110%)', opacity: 1, offset: 0.75 },
    { transform: 'translate(-50%,-200%)', opacity: 0 }
  ], { duration: 1500, delay: delay || 0, fill: 'both' });
  anim.onfinish = function () { el.remove(); };
}
function bankPoint() {
  var tw = $('tw').getBoundingClientRect(), b = $('bank').getBoundingClientRect(), s = scale();
  return { x: (b.left + b.width / 2 - tw.left) / s, y: (b.top + b.height / 2 - tw.top) / s };
}
function showCall(main, small) {
  var el = $('call'), vis = visibleRange(), s = scale();
  el.style.top = Math.max(40, (vis.top + (vis.bot - vis.top) * 0.2) * s) + 'px';
  el.innerHTML = esc(main) + (small ? '<small>' + esc(small) + '</small>' : '');
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
function playEffects(res, prevBets) {
  var house = L.house, bank = bankPoint(), anyWin = false, anyLoss = false, anyMove = false;
  res.ev.forEach(function (e) {
    var an = L.anchors[e.k]; if (!an) return;
    if (e.r === 'lose') {
      anyLoss = true;
      fxChip(-e.net, an, house, { fadeOut: true, dur: 620 });
      fxText(money(e.net), an, 'lose');
    } else if (e.r === 'win') {
      anyWin = true;
      var stake = prevBets[e.k] || 0;
      var total = e.net + (e.keep ? 0 : stake);
      fxText(money(e.net, true), an, 'win', 150);
      fxChip(e.net, house, an, { dur: 480, delay: 250, fadeIn: true, after: function () {
        fxChip(total, an, bank, { dur: 560, delay: 250, fadeOut: true });
      } });
    } else if (e.r === 'move') {
      var dest = L.anchors[e.to];
      if (dest) {
        anyMove = true;
        hidden[e.to] = true;
        fxChip(prevBets[e.k], an, dest, { dur: 600, delay: 150, after: function () { delete hidden[e.to]; renderTable(); } });
      }
    } else if (e.r === 'push' && !e.keep) {
      fxChip(prevBets[e.k] || 0, an, bank, { dur: 560, delay: 200, fadeOut: true });
    }
  });
  if (anyLoss) play('collide', 0.08, 0.7);
  if (anyMove) play('lay', 0.72, 0.7);
  if (anyWin) { play('stack', 0.72, 0.9); play('handle', 1.3, 0.55); }
}

/* ---------------- status + page ---------------- */
function callFor(res, mode) {
  var s = res.s, pb = res.pointBefore, pa = res.pointAfter, dont = C.MODES[mode].dont;
  var hardWay = res.hard && [4, 6, 8, 10].indexOf(s) >= 0;
  var nick = { 2: 'Aces', 3: 'Ace-deuce', 11: 'Yo-leven', 12: 'Boxcars' }[s];
  if (pb === null) {
    if (s === 7) return ['Seven!', 'Front line winner'];
    if (s === 11 && dont) return ['Yo-leven!', 'Front line winner'];
    if (dont && (s === 2 || s === 3 || s === 12)) return [nick + ', craps!', 'Line away' + (s === 12 ? ' · bar the 12' : '')];
    return ['The point is ' + s, 'Mark it'];
  }
  if (pa === null && s === 7) return ['Seven out!', 'Line away'];
  if (pa === null) return ['Winner! ' + s, 'Pay the line'];
  if (hardWay) return [s + ' the hard way', (s / 2) + ' and ' + (s / 2)];
  if (nick) return [nick + '!', s === 2 || s === 12 ? 'Pay the horn' : ''];
  if ([4, 6, 8, 10].indexOf(s) >= 0) return ['Easy ' + s, ''];
  return [String(s), s === 5 ? 'No field five' : s === 9 ? 'Center field nine' : ''];
}
function summarize(res) {
  var c = callFor(res, S.mode);
  var head = res.d1 + ' + ' + res.d2 + ' = ' + res.s + ' · ' + c[0].replace(/!$/, '');
  var sub = res.pointAfter !== null ? 'Point is ' + res.pointAfter + '.' : 'Coming out.';
  if (res.ev.length) sub += ' Roll result: <span class="net ' + (res.net > 0 ? 'pos' : res.net < 0 ? 'neg' : '') + '">' + money(res.net, true) + '</span>';
  function chip(e) {
    var txt = C.label(e.k) + ' ';
    if (e.r === 'win') txt += money(e.net, true) + (e.kept ? ' · stays up' : '');
    else if (e.r === 'lose') txt += money(e.net);
    else if (e.r === 'move') txt += '\u2192 ' + e.to.split(':')[1];
    else txt += e.why ? '(' + e.why + ')' : 'push';
    return '<span class="ev ' + e.r + '">' + esc(txt) + '</span>';
  }
  /* A seven out takes everything down at once. Listing twenty losing bets
     tells you nothing, so roll them into one line and keep the winners. */
  var ev;
  if (res.pointBefore !== null && res.s === 7) {
    var lost = 0, n = 0, rest = [];
    res.ev.forEach(function (e) {
      if (e.r === 'lose') { lost += e.net; n++; } else rest.push(e);
    });
    ev = (n ? '<span class="ev lose">' + esc(money(lost) + ' down' + (n > 1 ? ' across ' + n + ' bets' : '')) + '</span>' : '')
      + rest.map(chip).join('');
  } else ev = res.ev.map(chip).join('');
  return { head: head, sub: sub, ev: ev };
}
var WAYS = [0,0,1,2,3,4,5,6,5,4,3,2,1];
function fairHTML() {
  var st = S.stats, n = st.n, max = 0, rows = '';
  for (var s = 2; s <= 12; s++) max = Math.max(max, WAYS[s] / 36, n ? st.totals[s] / n : 0);
  for (s = 2; s <= 12; s++) {
    var exp = WAYS[s] / 36, got = n ? st.totals[s] / n : 0;
    rows += '<div class="fr"><b>' + s + '</b><div class="fbar"><i style="width:' + (got / max * 100) + '%"></i><em style="left:' + (exp / max * 100) + '%"></em></div>'
      + '<span>' + (n ? (got * 100).toFixed(1) + '%' : '-') + '</span><span class="fexp">' + (exp * 100).toFixed(1) + '%</span></div>';
  }
  var faces = n ? [1,2,3,4,5,6].map(function (f) { return f + ': ' + (st.faces[f] / (2 * n) * 100).toFixed(1) + '%'; }).join(' · ') : '';
  return '<summary>Fair dice: how every roll works</summary>'
    + '<p>Every roll is random, and nothing you do at the table can change it.</p><ul>'
    + '<li><b>True randomness.</b> Each die comes from your browser\u2019s built-in cryptographic random number generator, the same source used to create encryption keys. Every face from 1 to 6 has exactly the same chance.</li>'
    + '<li><b>Decided before the throw.</b> Both dice are rolled independently the moment you press Roll. The tumbling animation only shows that result.</li>'
    + '<li><b>No thumb on the scale.</b> Your bets, bankroll and past rolls are never used to pick a number. There are no built-in hot or cold streaks.</li>'
    + '<li><b>Standard casino rules.</b> Every payout is printed on the table and matches common Las Vegas paytables.</li>'
    + '<li><b>Open for anyone to check.</b> The full code is public on GitHub, including an automated test suite for every payout.</li>'
    + '<li><b>Play money only.</b> Nothing is bought, wagered or paid out in real money.</li></ul>'
    + '<p class="fhead">Your rolls so far: <b>' + n.toLocaleString() + '</b> ' + (n === 1 ? 'roll' : 'rolls') + '. Bars show how often each total came up, and the line marks the mathematical expectation. The more you roll, the closer they get.</p>'
    + '<div class="fgrid"><div class="fr fh"><b>Total</b><div></div><span>Yours</span><span class="fexp">Expected</span></div>' + rows + '</div>'
    + (faces ? '<p class="fhead">Each face (expected 16.7%): ' + faces + '</p>' : '')
    + '<button class="ghost" id="resetStats" type="button">Reset roll stats</button>';
}
function rulesHTML() {
  if (S.mode === 'craps') return '<summary>How Craps works here</summary><ul>'
    + '<li><b>Come-out:</b> 7 or 11 wins Pass, 2, 3 or 12 loses. Don’t Pass wins on 2 or 3 and pushes on 12. Any other number becomes the point.</li>'
    + '<li><b>Point on:</b> roll the point before a 7 and Pass wins. A 7 first and Don’t Pass wins.</li>'
    + '<li><b>Come / Don’t Come</b> work the same way starting on the next roll, then travel to their own number. Tap the gold ODDS circle next to a traveled bet to add odds.</li>'
    + '<li><b>Put</b> is a Come bet made straight onto a number instead of waiting a roll for it. Switch on <b>Put bet</b> and tap a number. It gives up the come-out 7 and 11, so it is only worth making for the odds behind it, which is why the table lets you take full odds on one. A put can come back down; a Come bet that travelled cannot.</li>'
    + '<li><b>Odds:</b> ' + C.MODES.craps.oddsText + ', paid at true odds. Don’t bettors can lay enough to win 6x their flat bet. Come odds are off on the come-out.</li>'
    + '<li><b>Place</b> pays 9:5 on 4/10, 7:5 on 5/9, 7:6 on 6/8. <b>Buy</b> and <b>Lay</b> pay true odds minus 5%.</li>'
    + '<li>Place, Buy and Hardways stay up after a win and are off on the come-out. Pass and Don’t Pass flats also stay up.</li>'
    + '<li><b>Table limits:</b> Pass, Don’t Pass, Come and Don’t Come up to $5,000. Place and Buy up to $25,000. Lay up to what wins $25,000 ($50,000 on 4/10, $37,500 on 5/9, $30,000 on 6/8). Field up to $5,000. Hardways, one-roll bets and Small/Tall/All up to $1,000.</li></ul>';
  return '<summary>How Crapless Craps works here</summary><ul>'
    + '<li><b>Come-out:</b> only 7 wins. Nothing loses. 2, 3, 11 and 12 become points along with 4 through 10.</li>'
    + '<li><b>Point on:</b> roll the point before a 7 to win. No Don’t Pass or Don’t Come.</li>'
    + '<li><b>Odds:</b> ' + C.MODES.crapless.oddsText + '. True odds pay 6:1 on 2/12, 3:1 on 3/11, 2:1 on 4/10, 3:2 on 5/9, 6:5 on 6/8.</li>'
    + '<li><b>Place</b> 2/12 pays 11:2 and 3/11 pays 11:4, plus the usual 9:5, 7:5 and 7:6.</li>'
    + '<li><b>Table limits:</b> Pass and Come up to $5,000. Place and Buy up to $25,000. Lay up to what wins $25,000 ($150,000 on 2/12, $75,000 on 3/11). Field up to $5,000. Hardways, one-roll bets and Small/Tall/All up to $1,000.</li>'
    + '<li>Everything else works like the Craps tab.</li></ul>';
}
function render() {
  var t = T();
  document.querySelectorAll('.tab').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.mode === S.mode); });
  var bk = $('bank'), prevBank = +bk.dataset.v;
  bk.textContent = money(S.bank);
  if (!isNaN(prevBank) && bk.dataset.v !== undefined && S.bank !== prevBank && !rolling) {
    var cls = S.bank > prevBank ? 'bump' : 'dip';
    bk.classList.remove('bump', 'dip'); void bk.offsetWidth; bk.classList.add(cls);
  }
  bk.dataset.v = S.bank;
  var broke = S.bank < 100 && C.onTable(t) === 0 && !rolling;
  $('broke').hidden = !broke;
  document.body.classList.toggle('is-broke', broke);
  if (broke) $('brokeReset').textContent = 'Reset to ' + money(lastAmt());
  $('ontable').textContent = money(C.onTable(t));
  var Ls = S.last[S.mode];
  if (Ls) { $('headline').textContent = Ls.head; $('subline').innerHTML = Ls.sub; $('events').innerHTML = Ls.ev; }
  else {
    $('headline').textContent = t.point !== null ? 'Point is ' + t.point : 'Coming out · place your bets';
    $('subline').textContent = (C.MODES[S.mode].dont ? '' : 'Crapless: every number but 7 is a point. ')
      + 'Odds ' + C.MODES[S.mode].oddsText + '. Line ' + money(C.LIMITS.line) + ' max, place and buy ' + money(C.LIMITS.place) + '.';
    $('events').innerHTML = '';
  }
  $('hist').innerHTML = t.rolls.slice(0, 20).map(function (r) {
    return '<span class="' + (r.s === 7 ? 'seven' : '') + (r.d1 === r.d2 && r.s !== 2 && r.s !== 12 ? ' hardx' : '') + '" title="' + r.d1 + '-' + r.d2 + '">' + r.s + '</span>';
  }).join('');
  $('chips').innerHTML = CHIPS.map(function (d) { var c = d * 100; return '<button class="chip c' + d + '" data-chip="' + c + '" aria-pressed="' + (S.chip === c) + '" aria-label="$' + d + ' chip">' + chipText(c) + '</button>'; }).join('');
  $('removeMode').setAttribute('aria-pressed', removeMode);
  $('removeMode').textContent = removeMode ? 'Taking down' : 'Take down';
  $('putMode').setAttribute('aria-pressed', putMode);
  $('putMode').textContent = putMode ? 'Putting' : 'Put bet';
  $('putMode').disabled = T().point === null;
  $('putMode').title = T().point === null
    ? 'A put bet needs a point. Before that, the Pass Line is the better version of it'
    : 'Tap a number to put a flat bet straight on it, then back it with odds. It gives up the come-out seven, so only the odds make it worth making';
  $('keepCome').setAttribute('aria-pressed', !!S.keepCome);
  $('keepCome').textContent = S.keepCome ? 'Come bets: Stay up' : 'Come bets: Back';
  $('keepCome').title = S.keepCome
    ? 'A come bet that hits rides again in the Come box, and its odds ride with it'
    : 'A come bet that hits comes back to your bankroll, odds and all';
  $('autoOdds').setAttribute('aria-pressed', !!S.autoOdds);
  $('autoOdds').textContent = S.autoOdds ? 'Odds: Replace' : 'Odds: By hand';
  $('autoOdds').title = S.autoOdds
    ? 'Odds you have already put up go straight back on the number when it hits, out of the win. New come bets are still yours to back'
    : 'You put the odds back up yourself every time';
  $('offMode').setAttribute('aria-pressed', offMode);
  $('offMode').textContent = offMode ? 'Turning on/off' : 'Turn on/off';
  var w = T().working;
  $('workMode').setAttribute('aria-pressed', !!w);
  $('workMode').textContent = w ? 'Come-out: Working' : 'Come-out: Off';
  document.body.classList.toggle('is-taking', removeMode || offMode);
  $('modebar').hidden = !(removeMode || offMode);
  $('modebar').classList.toggle('offbar', offMode && !removeMode);
  $('modeText').innerHTML = (offMode && !removeMode)
    ? 'Tap a bet to cycle it: default, working on the come-out, then off'
    : 'Tap a bet to take down <b>' + money(S.chip) + '</b>';
  $('sound').textContent = !S.sound ? 'Audio: Off' : S.voice ? 'Audio: All' : 'Audio: FX';
  $('sound').title = !S.sound ? 'All sound is muted' : S.voice ? 'Sound effects and stickman voice' : 'Sound effects only, no voice';
  $('rules').innerHTML = rulesHTML();
  $('fair').innerHTML = fairHTML();
  renderTable();
}

/* ---------------- moving bets off the new point ---------------- */
function pointBets(t, p) {
  return ['place:' + p, 'buy:' + p].filter(function (k) { return C.amt(t, k) > 0; });
}
/* Which numbers are better placed and which are better bought, read off the
   paytable rather than written down, so the hint cannot go stale. */
function bestHint() {
  var pts = C.MODES[S.mode].points, pl = [], by = [];
  pts.forEach(function (n) { (C.bestType(n) === 'place' ? pl : by).push(n); });
  var list = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
  var bits = [];
  if (pl.length) bits.push('Place on ' + list(pl));
  if (by.length) bits.push('Buy on ' + list(by));
  return 'Underlined numbers are the cheaper bet on that number: ' + bits.join(' \u00b7 ')
    + '. The 5% on a Buy is only charged when it wins, which is what makes buying the better side of everything but the 6 and 8.';
}
function renderMove(point) {
  var t = T(), keys = pointBets(t, point), h = '';
  keys.forEach(function (k) {
    var kind = C.parse(k).type;
    h += '<div class="movecard" data-card="' + k + '"><div class="mhead"><span>' + esc(C.label(k)) + '</span><span class="amt2">' + money(C.amt(t, k)) + '</span></div>';
    ['place', 'buy'].forEach(function (as) {
      h += '<div class="mrow"><span class="lbl">' + (as === 'place' ? 'Place on' : 'Buy on') + '</span>';
      C.MODES[S.mode].points.forEach(function (n) {
        if (n === point) return;
        /* the engine works out which of Place or Buy is the better bet on each
           number from the paytable, so the suggestion here follows the money
           rather than the type the bet happened to start as */
        var best = C.bestType(n) === as;
        var cls = (n === S.prevPoint && best ? 'suggest' : '') + (best ? ' best' : '');
        h += '<button type="button" data-move="' + k + '|' + as + ':' + n + '"' + (cls.trim() ? ' class="' + cls.trim() + '"' : '') + '>' + n + '</button>';
      });
      h += '</div>';
    });
    h += '<div class="mrow"><button type="button" class="down" data-down="' + k + '">Take down</button>'
      + '<button type="button" data-leave="' + k + '">Leave on ' + point + '</button></div></div>';
  });
  $('moveList').innerHTML = h;
  $('moveSub').innerHTML = point + ' is the new point, and you have money on it. Move it to another number as a Place or Buy bet'
    + (S.prevPoint && S.prevPoint !== point ? ' (' + S.prevPoint + ' just hit)' : '') + ', take it down, or leave it up.'
    + '<br><span class="tiny">' + bestHint() + '</span>';
  return keys.length;
}
function openMove(point) {
  if (!S.askMove) return;
  movePoint = point;
  if (!renderMove(point)) return;
  $('askMove').checked = true;
  var d = $('moveDlg');
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
function closeMove() { var d = $('moveDlg'); if (d.close) d.close(); else d.removeAttribute('open'); }
function refreshMove() {
  if (!renderMove(movePoint)) closeMove();
}

/* ---------------- bets sheet ---------------- */
var BET_ORDER = ['pass', 'passOdds', 'dp', 'dpOdds', 'come', 'dc', 'field'];
function betRows() {
  var t = T(), keys = Object.keys(t.bets);
  keys.sort(function (x, y) {
    var ix = BET_ORDER.indexOf(x), iy = BET_ORDER.indexOf(y);
    if (ix < 0) ix = 50; if (iy < 0) iy = 50;
    return ix - iy || x.localeCompare(y);
  });
  return keys;
}
function renderBets() {
  var t = T(), keys = betRows(), h = '';
  keys.forEach(function (k) {
    var lock = C.canRemove(t, k);
    h += '<div class="betrow"><span class="nm">' + esc(C.label(k)) + '</span><span class="amt2">' + money(t.bets[k]) + '</span>'
      + (lock ? '<span class="lock">' + esc(lock.replace(/ once a point is set| until they resolve/, '')) + '</span>'
        : '<button type="button" data-take="' + k + '" data-amt="chip">&minus;' + money(Math.min(S.chip, t.bets[k])) + '</button>'
          + '<button type="button" data-take="' + k + '" data-amt="all">All</button>')
      + '</div>';
  });
  /* Odds riding with a kept come bet are not in t.bets yet, but they are the
     player's money and they are listed so the total here reconciles. They
     cannot be taken down on their own: they follow the bet. */
  if (t.comeOddsHeld) {
    h += '<div class="betrow"><span class="nm">Come odds riding</span><span class="amt2">'
      + money(t.comeOddsHeld) + '</span><span class="lock">goes back up on the next number</span></div>';
  }
  $('betList').innerHTML = h || '<p class="betempty">No bets on this table yet.</p>';
  $('betsNote').textContent = keys.length ? 'Taking a bet down returns it to your bankroll. Contract bets stay until they resolve.' : '';
  $('betsClear').disabled = !keys.length;
}
function openBets() {
  if (rolling) return;
  renderBets();
  var d = $('betsDlg');
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
function closeBets() { var d = $('betsDlg'); if (d.close) d.close(); else d.removeAttribute('open'); }

/* ---------------- actions ---------------- */
function clickBet(k, forceRemove) {
  if (rolling) return;
  var t = T();
  if (offMode && !forceRemove) {
    if (!C.canToggle(t, k)) return toast('That bet is always working');
    var next = C.cycleState(t, k);
    chipClick();
    save(); render();
    var say = next === 'working' ? ' works on every roll, come-out included'
      : next === 'off' ? ' is off'
      : ' is back to the house default';
    return toast(C.label(k) + say);
  }
  /* A put bet goes straight onto a number, so while this is on, anywhere in a
     number box means that number rather than the place or buy line you landed
     on. The odds behind it are the whole reason to make one, so the table
     opens the odds circle right away and says so. */
  if (putMode && !forceRemove && !removeMode && !offMode) {
    var pn = C.parse(k).n;
    if (pn === null || C.MODES[S.mode].points.indexOf(pn) < 0) return toast('Put bets go on the numbers');
    var pk = 'comeOn:' + pn;
    var c2 = Math.min(S.chip, S.bank);
    if (c2 <= 0) return toast('Out of chips. Take bets down or tap Reset bankroll.');
    var pa = C.add(t, pk, c2);
    if (!pa.ok) return toast(pa.reason);
    S.bank -= pa.added;
    chipClick();
    fresher[pk] = true;
    save(); render();
    return toast('Put ' + money(pa.added) + ' on the ' + pn + ' \u00b7 back it with odds'
      + (pa.capped ? ' \u00b7 ' + pa.capped : ''));
  }
  if (removeMode || forceRemove) {
    var r = C.remove(t, k, S.chip);
    if (!r.ok) return toast(r.reason);
    S.bank += r.removed;
    if (!play('handle', 0, 0.6)) chipClick();
    var an = L.anchors[k] || oddsAnchor(k);
    save(); render();
    if (an) fxChip(r.removed, an, bankPoint(), { dur: 450, fadeOut: true });
    return;
  }
  var c = Math.min(S.chip, S.bank);
  if (c <= 0) return toast('Out of chips. Take bets down or tap Reset bankroll.');
  var a = C.add(t, k, c);
  if (!a.ok) return toast(a.reason);
  S.bank -= a.added;
  if (a.capped) toast(a.capped + ' · ' + money(a.added) + ' added');
  else if (a.added < S.chip) toast('Added your last ' + money(a.added));
  chipClick();
  fresher[k] = true;
  save(); render();
}
/* Put the last layout back down. Come bets travel on their own, so those are
   skipped, and anything the bankroll cannot cover is simply left out. */
function repeatLayout() {
  if (rolling) return;
  var saved = S.layout;
  if (!saved || !Object.keys(saved).length) return toast('No previous bets to repeat');
  var t = T(), placed = 0, count = 0, skipped = 0;
  Object.keys(saved).forEach(function (k) {
    var p = C.parse(k);
    if (p.type === 'comeOn' || p.type === 'dcOn') return;        // these arrive on their own
    var want = saved[k];
    if (C.canAdd(t, k)) { skipped++; return; }
    var room = Math.min(want, S.bank - placed);
    if (room <= 0) { skipped++; return; }
    var a = C.add(t, k, room);
    if (a.ok) { placed += a.added; count++; } else skipped++;
  });
  if (!count) return toast('Could not put any of that back down');
  S.bank -= placed;
  chipClick();
  save(); render();
  toast('Put back ' + money(placed) + ' on ' + count + (count === 1 ? ' bet' : ' bets')
    + (skipped ? ' · ' + skipped + ' skipped' : ''));
}

/* A long hand deserves a scene. The page lights up harder the rarer it is. */
function hype(n) {
  var odds = C.handOdds(n);
  var tier = n >= 40 ? 3 : n >= 20 ? 2 : n >= 10 ? 1 : 0;
  /* Under 10 rolls the odds are nothing to brag about, so say something
     instead of quoting them. */
  var EARLY = { 5: 'Heating up', 7: 'Nice hand' };
  var el = $('hype');
  if (!el) return;
  el.className = 'hype t' + tier;
  el.innerHTML = '<div class="hypecard"><b>' + n + ' ROLLS</b>'
    + '<span>' + (tier ? '1 in ' + odds.toLocaleString() + ' hands get this far' : EARLY[n] || '') + '</span></div>'
    + (tier > 1 ? sparkles(tier === 3 ? 48 : 24) : '');
  el.hidden = false;
  document.body.classList.add('hyped');
  if (tier > 1) { var tb = $('tw'); if (tb) { tb.classList.remove('shake'); void tb.offsetWidth; tb.classList.add('shake'); } }
  play('stack', 0, tier === 3 ? 1 : tier ? 0.8 : 0.45);
  if (tier > 1) setTimeout(function () { play('stack', 0, 0.9); }, 260);
  /* the short hands stay quiet: a stickman calling every fifth roll would wear
     out long before the hand did */
  if (tier) say(n + ' rolls', tier === 3 ? 'Nobody is leaving this table' : 'Keep it going');
  clearTimeout(hype.timer);
  hype.timer = setTimeout(function () {
    el.hidden = true;
    document.body.classList.remove('hyped');
    var tb = $('tw'); if (tb) tb.classList.remove('shake');
  }, tier === 3 ? 4200 : tier === 2 ? 3200 : tier ? 2200 : 1300);
}
function sparkles(n) {
  var h = '';
  for (var i = 0; i < n; i++) {
    h += '<i class="spk" style="left:' + (Math.random() * 100).toFixed(1) + '%;'
      + 'animation-delay:' + (Math.random() * 0.9).toFixed(2) + 's;'
      + 'animation-duration:' + (1.5 + Math.random() * 1.6).toFixed(2) + 's;'
      + '--h:' + Math.floor(Math.random() * 60 + 35) + '"></i>';
  }
  return h;
}

/* ---------------- odds that go back up on their own ----------------
   This replaces odds, it never starts them. A come bet that travels to a
   number for the first time is yours to back or not; the table does not spend
   your money on a bet you have not backed yourself. But once you have put odds
   up and the number comes through, putting the same odds back on that number
   by hand every time is bookkeeping, so the table does it: you are paid the
   win less whatever the odds cost to reinstate. */
function autoOdds(res, prev) {
  if (!S.autoOdds || !res) return null;
  var t = T(), spent = 0, nums = [], short = false;
  res.ev.forEach(function (e) {
    if (e.r !== 'win' || !/^comeOdds:/.test(e.k)) return;
    var n = +e.k.split(':')[1], k = 'comeOdds:' + n;
    /* only if something is still sitting on that number to back */
    if (!C.amt(t, 'comeOn:' + n)) return;
    var was = prev[k] || 0;
    var want = Math.min(was, C.maxFor(t, k)) - C.amt(t, k);
    if (want <= 0) return;
    var room = Math.min(want, S.bank - spent);
    if (room < want) short = true;
    if (room < 100) return;
    var a = C.add(t, k, room);
    if (a.ok && a.added) { spent += a.added; nums.push(n); }
  });
  if (!spent) return null;
  S.bank -= spent;
  return { spent: spent, nums: nums, short: short };
}

function openKeep() {
  var d = $('keepDlg'); if (!d) return;
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
function closeKeep() { var d = $('keepDlg'); if (d.close) d.close(); else d.removeAttribute('open'); }
function setKeepCome(on) {
  S.keepCome = !!on;
  askedKeepCome = true;
  save(); render(); closeKeep();
  toast(on ? 'Come bets and their odds stay up when they hit' : 'Come bets come back when they hit');
}
function statsHTML() {
  var st = S.stats;
  var rate = st.hands ? (st.points / st.hands).toFixed(1) : '0.0';
  var rows = [
    ['Rolls', st.n.toLocaleString()],
    ['Hands', st.hands.toLocaleString()],
    ['Longest hand', st.longest + ' roll' + (st.longest === 1 ? '' : 's')
      + (st.longest >= 10 ? ' · 1 in ' + C.handOdds(st.longest >= 10 ? nearestMilestone(st.longest) : 10).toLocaleString() : '')],
    ['Points made', st.points.toLocaleString() + (st.hands ? ' · ' + rate + ' a hand' : '')],
    ['Seven outs', st.sevenOuts.toLocaleString()],
    ['Best roll', money(st.best, true)],
    ['Worst roll', money(st.worst, true)],
    ['Won / lost', money(st.won) + ' / ' + money(st.lost)]
  ];
  return '<table class="stats">' + rows.map(function (r) {
    return '<tr><td>' + r[0] + '</td><td class="num">' + esc(String(r[1])) + '</td></tr>';
  }).join('') + '</table>'
    + '<p class="note">A hand is every roll one shooter makes before a seven out. The average is 8.53 rolls.</p>';
}
function nearestMilestone(n) {
  var best = 10;
  C.MILESTONES.forEach(function (m) { if (m <= n) best = m; });
  return best;
}
function openStats() {
  $('statsBody').innerHTML = statsHTML();
  var d = $('statsDlg'); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
function oddsAnchor(k) { for (var i = 0; i < L.odds.length; i++) if (L.odds[i].k === k) return L.odds[i]; return null; }

function doRoll() {
  if (rolling) return;
  rolling = true;
  closeBets(); closeMove();
  if (removeMode || offMode || putMode) { removeMode = false; offMode = false; putMode = false; render(); }
  $('roll').disabled = true;
  ac(); unlockVoice();
  var d1 = rnd(), d2 = rnd();
  animateDice(d1, d2, function () {
    var t = T(), prev = JSON.parse(JSON.stringify(t.bets));
    if (Object.keys(prev).length) S.layout = prev;
    t.keepCome = !!S.keepCome;
    var res = C.roll(t, d1, d2);
    S.bank += res.back;
    /* after the bets have been settled and the come bet has travelled, so a
       number that just came through is backed again on the same roll */
    var auto = autoOdds(res, prev);
    var st = S.stats;
    st.n++; st.totals[res.s]++; st.faces[d1]++; st.faces[d2]++;
    if (res.net > st.best) st.best = res.net;
    if (res.net < st.worst) st.worst = res.net;
    if (res.net > 0) st.won += res.net; else st.lost -= res.net;
    if (res.pointMade) st.points++;
    if (res.hand > st.longest) st.longest = res.hand;
    if (res.handOver) { st.hands++; st.sevenOuts++; }
    S.last[S.mode] = summarize(res);
    var c = callFor(res, S.mode);
    save();
    playEffects(res, prev);
    render();
    showCall(c[0], c[1]);
    say(c[0], c[1]);
    $('roll').disabled = false;
    if (res.pointBefore !== null && res.pointAfter === null) S.prevPoint = res.pointBefore;
    if (res.oddsBack && res.oddsBack.amount) {
      toast('Odds back up on ' + res.oddsBack.n + ' · ' + money(res.oddsBack.amount)
        + (res.oddsBack.refund ? ' · ' + money(res.oddsBack.refund) + ' over the limit returned' : ''));
    } else if (auto) {
      toast('Odds back on ' + auto.nums.join(' and ') + ' · ' + money(auto.spent)
        + (auto.short ? ' · all your bankroll would cover' : ''));
    }
    if (!res.handOver && C.MILESTONES.indexOf(res.hand) >= 0) hype(res.hand);
    if (res.pointBefore === null && res.pointAfter !== null && pointBets(t, res.pointAfter).length) {
      setTimeout(function () { openMove(res.pointAfter); }, 700);
    }
    /* The first time a come bet hits in a session, ask once whether these
       should ride again instead of coming back. */
    var comeHit = res.ev.some(function (e) { return e.r === 'win' && /^comeOn:/.test(e.k); });
    if (comeHit && !askedKeepCome && !S.keepCome) {
      askedKeepCome = true;
      setTimeout(openKeep, 900);
    }
    save();
  });
}

/* ---------------- wiring ---------------- */
var press = null;
function spotFrom(e) { var g = e.target.closest && e.target.closest('[data-k]'); return g ? g.dataset.k : null; }
var host = $('svgHost');
host.addEventListener('click', function (e) {
  if (press && press.fired) { press = null; return; }
  var k = spotFrom(e); if (k) clickBet(k);
});
host.addEventListener('contextmenu', function (e) { var k = spotFrom(e); if (k) { e.preventDefault(); clickBet(k, true); } });
host.addEventListener('pointerdown', function (e) {
  if (e.pointerType === 'mouse') return;
  var k = spotFrom(e); if (!k) return;
  press = { k: k, fired: false, x: e.clientX, y: e.clientY };
  press.timer = setTimeout(function () { if (press) { press.fired = true; clickBet(k, true); } }, 480);
});
['pointerup', 'pointercancel'].forEach(function (ev) { host.addEventListener(ev, function () { if (press) clearTimeout(press.timer); if (press && !press.fired) press = null; }); });
host.addEventListener('pointermove', function (e) { if (press && !press.fired && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) { clearTimeout(press.timer); press = null; } });

$('chips').addEventListener('click', function (e) { var b = e.target.closest('[data-chip]'); if (b) { S.chip = +b.dataset.chip; chipClick(); save(); render(); } });
document.querySelector('.tabs').addEventListener('click', function (e) {
  var b = e.target.closest('[data-mode]'); if (!b || rolling) return;
  S.mode = b.dataset.mode; removeMode = false; closeBets(); save(); render();
});
$('removeMode').addEventListener('click', function () { removeMode = !removeMode; if (removeMode) { offMode = false; putMode = false; } render(); });
$('putMode').addEventListener('click', function () {
  putMode = !putMode;
  if (putMode) { offMode = false; removeMode = false; }
  render();
  if (putMode) toast('Tap a number to put a bet on it');
});
$('repeat').addEventListener('click', repeatLayout);
window.__hype = hype;   // so the test harness can look at the reaction without a 25-roll hand
$('statsBtn').addEventListener('click', openStats);
$('statsClose').addEventListener('click', function () { var d = $('statsDlg'); if (d.close) d.close(); else d.removeAttribute('open'); });
$('keepYes').addEventListener('click', function () { setKeepCome(true); });
$('keepNo').addEventListener('click', function () { setKeepCome(false); });
$('keepCome').addEventListener('click', function () { setKeepCome(!S.keepCome); });
$('autoOdds').addEventListener('click', function () {
  S.autoOdds = !S.autoOdds;
  save(); render();
  toast(S.autoOdds
    ? 'Odds go back up on their own once a number you have backed comes through'
    : 'Put the odds back up yourself');
});
$('offMode').addEventListener('click', function () { offMode = !offMode; if (offMode) { removeMode = false; putMode = false; } render(); });
$('workMode').addEventListener('click', function () {
  var t = T();
  t.working = !t.working;
  save(); render();
  toast(t.working ? 'Place, buy and hardway bets are working on the come-out' : 'Bets are off on the come-out, the usual way');
});
$('modeDone').addEventListener('click', function () { removeMode = false; offMode = false; render(); });
$('clear').addEventListener('click', function () {
  if (rolling) return;
  var back = C.removeAll(T());
  if (back) play('handle', 0, 0.7);
  S.bank += back; save(); render();
  toast(back ? 'Returned ' + money(back) + '. Contract bets stay up.' : 'Nothing to take down');
});
$('sound').addEventListener('click', function () {
  // cycle: All -> FX only -> Off -> All
  if (S.sound && S.voice) { S.voice = false; }
  else if (S.sound) { S.sound = false; if (window.speechSynthesis) speechSynthesis.cancel(); }
  else { S.sound = true; S.voice = true; }
  save(); render();
  if (S.sound) { chipClick(); if (S.voice) { unlockVoice(); say('Voice on'); } }
});
// Reset bankroll to any amount
var MAX_BANK = 10000000; // $100,000
function parseDollars(v) {
  var n = parseFloat(String(v).replace(/[$,\s]/g, ''));
  return isFinite(n) ? Math.round(n * 100) : NaN;
}
function openReset() {
  if (rolling) return;
  var d = $('resetDlg'), inp = $('resetAmt');
  var sa = (S.startAmt || START) / 100;
  inp.value = sa.toLocaleString('en-US', { minimumFractionDigits: sa % 1 ? 2 : 0, maximumFractionDigits: 2 });
  $('resetErr').textContent = '';
  var onTable = C.onTable(S.tables.craps) + C.onTable(S.tables.crapless);
  $('resetNote').textContent = onTable ? 'Bets on both tables (' + money(onTable) + ') will be cleared.' : 'Both tables start fresh. Your roll stats are kept.';
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  setTimeout(function () { inp.focus(); inp.select(); }, 30);
}
function closeReset() { var d = $('resetDlg'); if (d.close) d.close(); else d.removeAttribute('open'); }
function doReset() {
  var c = parseDollars($('resetAmt').value);
  if (isNaN(c) || c < 100) { $('resetErr').textContent = 'Enter an amount of at least $1.'; return; }
  if (c > MAX_BANK) { $('resetErr').textContent = 'The most you can start with is ' + money(MAX_BANK) + '.'; return; }
  applyReset(c);
}
function lastAmt() { return Math.min(S.startAmt || START, MAX_BANK); }
function quickReset() { if (!rolling) applyReset(lastAmt()); }
function applyReset(c) {
  var keepStats = S.stats;
  S = fresh(S.mode, S.chip, S.sound, S.voice);
  S.stats = keepStats;
  S.bank = c; S.startAmt = c;
  removeMode = false; closeReset(); save(); render();
  $('reset').textContent = 'Reset bankroll';
  toast('Bankroll reset to ' + money(c));
  if (!play('stack', 0, 0.8)) chipClick();
}
$('reset').addEventListener('click', openReset);
$('bankBtn').addEventListener('click', openReset);
$('betsBtn').addEventListener('click', openBets);
$('moveClose').addEventListener('click', closeMove);
$('moveDlg').addEventListener('click', function (e) { if (e.target === this) closeMove(); });
$('askMove').addEventListener('change', function () { S.askMove = this.checked; save(); });
$('moveDownAll').addEventListener('click', function () {
  var t = T(), back = 0;
  pointBets(t, movePoint).forEach(function (k) { var r = C.remove(t, k); if (r.ok) back += r.removed; });
  if (back) { S.bank += back; play('handle', 0, 0.7); toast('Returned ' + money(back)); }
  save(); render(); closeMove();
});
$('moveList').addEventListener('click', function (e) {
  var t = T(), b = e.target.closest('[data-move],[data-down],[data-leave]');
  if (!b) return;
  if (b.dataset.leave) {
    var card = b.closest('[data-card]');
    if (card) card.remove();
    if (!$('moveList').querySelector('[data-card]')) closeMove();
    return;
  }
  if (b.dataset.down) {
    var r = C.remove(t, b.dataset.down);
    if (!r.ok) return toast(r.reason);
    S.bank += r.removed;
    if (!play('handle', 0, 0.6)) chipClick();
    save(); render(); refreshMove();
    return;
  }
  var parts = b.dataset.move.split('|'), m = C.moveBet(t, parts[0], parts[1]);
  if (!m.ok) return toast(m.reason);
  chipClick();
  var dest = C.parse(parts[1]);
  toast('Moved ' + money(m.moved) + ' to ' + (dest.type === 'buy' ? 'Buy ' : 'Place ') + dest.n + (m.left ? ' · ' + money(m.left) + ' left on ' + movePoint : ''));
  save(); render(); refreshMove();
});
$('betsClose').addEventListener('click', closeBets);
$('betsDlg').addEventListener('click', function (e) { if (e.target === this) closeBets(); });
$('betsClear').addEventListener('click', function () {
  var back = C.removeAll(T());
  if (back) { play('handle', 0, 0.7); S.bank += back; save(); render(); renderBets(); toast('Returned ' + money(back)); }
});
$('betList').addEventListener('click', function (e) {
  var b = e.target.closest('[data-take]'); if (!b) return;
  var t = T(), k = b.dataset.take;
  var r = C.remove(t, k, b.dataset.amt === 'all' ? Infinity : S.chip);
  if (!r.ok) return toast(r.reason);
  S.bank += r.removed;
  if (!play('handle', 0, 0.6)) chipClick();
  save(); render(); renderBets();
});
$('brokeReset').addEventListener('click', quickReset);
$('resetForm').addEventListener('submit', function (e) { e.preventDefault(); doReset(); });
$('resetCancel').addEventListener('click', closeReset);
$('resetPresets').addEventListener('click', function (e) {
  var b = e.target.closest('[data-amt]'); if (!b) return;
  $('resetAmt').value = (+b.dataset.amt).toLocaleString('en-US'); $('resetErr').textContent = '';
});
$('resetDlg').addEventListener('click', function (e) { if (e.target === this) closeReset(); });
$('roll').addEventListener('click', doRoll);
$('fair').addEventListener('click', function (e) {
  if (e.target.id !== 'resetStats') return;
  S.stats = freshStats();
  save(); render();
});
$('fairLink').addEventListener('click', function (e) {
  e.preventDefault(); var f = $('fair'); f.open = true; f.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if ($('resetDlg').open || $('betsDlg').open || $('moveDlg').open || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (e.key === 'b' || e.key === 'B') {
    e.preventDefault();
    if (e.shiftKey) quickReset(); else openReset();
    return;
  }
  if (e.code === 'Space' || e.key === 'r' || e.key === 'R') { e.preventDefault(); doRoll(); }
});
var rz;
window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (!rolling) renderTable(); }, 120); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!rolling) renderTable(); });

/* The dock is fixed to the bottom, so the page has to reserve exactly as much
   room as the dock actually takes. Measuring it beats guessing in a media
   query: the dock wraps to two rows on a narrow window, and adding a button
   changes the height on a wide one. */
function sideRail() {
  return window.matchMedia('(orientation:landscape) and (max-height:540px)').matches;
}
function fitDock() {
  var d = document.querySelector('.dock');
  if (!d) return;
  if (sideRail()) { document.body.style.paddingBottom = '0px'; return; }  // the rail takes the right edge instead
  document.body.style.paddingBottom = (d.offsetHeight + 14) + 'px';
}
/* On a short landscape screen the table is fitted to the height that is left
   rather than the full width, which would make it taller than the screen. The
   SVG still fills its wrapper, so scale() and every chip position stay right;
   only the wrapper gets narrower. */
function fitTable() {
  var rail = document.querySelector('.rail');
  if (!rail) return;
  if (!sideRail() || !L || !L.H) { rail.style.maxWidth = ''; return; }
  var head = document.querySelector('header'), bar = document.querySelector('.statusbar');
  var used = (head ? head.offsetHeight : 0) + (bar ? bar.offsetHeight : 0);
  var avail = window.innerHeight - used - 18;
  var room = rail.parentElement ? rail.parentElement.clientWidth : window.innerWidth;
  rail.style.maxWidth = Math.max(300, Math.min(room, Math.round(avail * (L.W / L.H)))) + 'px';
}
function fitAll() { fitDock(); fitTable(); }
if (window.ResizeObserver) new ResizeObserver(fitAll).observe(document.querySelector('.dock'));
window.addEventListener('resize', fitAll);
window.addEventListener('orientationchange', function () { setTimeout(fitAll, 120); });
fitAll();

document.addEventListener('pointerdown', function () { ac(); }, { once: true });
buildDice();
render();
})();
