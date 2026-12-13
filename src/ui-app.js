/* NEON LEGIONS v1.0 — src/ui-app.js
 * Title / Warband select, Deploy grid, Auto-Battle HUD, MVP Recap, Balatro War Camp shop, Endless Mode.
 * Attaches window.NL.UI. Plain browser script.
 */
(function (global) {
  'use strict';
  var root = global || window;
  root.NL = root.NL || {};
  var NL = root.NL;
  var META_KEY = 'neonLegions.meta.v1';
  var PACK = null, U = {}, B = {}, T = {}, F = {}, WB = {}, ECON = {};
  var meta, run = null, battle = null, screen = 'title', selWarband = 'vanguard_pact', sel = null, inspectId = null, autoTimer = 0, speed = 1;
  var $s, $top, $modal;

  /* ---------------- utils ---------------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function get(o, path, d) { var p = path.split('.'); for (var i = 0; i < p.length; i++) { if (o == null) return d; o = o[p[i]]; } return o == null ? d : o; }
  function audio(n) { try { if (NL.Audio && NL.Audio.play) NL.Audio.play(n); } catch (e) {} }
  function copy(group, id) { try { var c = NL.Copy; return (c && c[group] && c[group][id]) || ''; } catch (e) { return ''; } }
  function uidGen() { return 'r' + Math.random().toString(36).slice(2, 9); }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function weighted(items, wf) { var tot = 0, i; for (i = 0; i < items.length; i++) tot += wf(items[i]); var r = Math.random() * tot; for (i = 0; i < items.length; i++) { r -= wf(items[i]); if (r <= 0) return items[i]; } return items[items.length - 1]; }
  function toast(msg, cls) { var d = document.createElement('div'); d.className = 'toast ' + (cls || ''); d.textContent = msg; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 1600); }
  function fcol(fid) { return (F[fid] && F[fid].color) || (NL.Sim && NL.Sim.FACTION_COLORS[fid]) || '#9AF'; }

  var thumbCache = {};
  function thumb(unitId, side, vet) {
    var k = unitId + side + (vet ? 'v' : '');
    if (thumbCache[k]) return thumbCache[k];
    var url = '';
    try { var c = NL.Sprites && NL.Sprites.getSprite(unitId, side || 'player', vet ? 'veteran' : 'normal'); if (c && c.canvas) c = c.canvas; if (c && c.toDataURL) url = c.toDataURL(); } catch (e) {}
    if (!url) { var cv = document.createElement('canvas'); cv.width = cv.height = 24; var g = cv.getContext('2d'); g.fillStyle = fcol(U[unitId] && U[unitId].factionId); g.fillRect(4, 4, 16, 16); url = cv.toDataURL(); }
    thumbCache[k] = url; return url;
  }
  function lab(l, s) { return '<span class="ll">' + l + '</span><span class="ls">' + s + '</span>'; }
  var COMPACT_MQ = '(max-width:768px), (max-height:500px) and (max-width:950px)';
  function isCompact() { try { return !!(root.matchMedia && root.matchMedia(COMPACT_MQ).matches); } catch (e) { return false; } }
  function openSheet() { if (!isCompact()) return; var el = document.getElementById('insp'); if (el) el.classList.add('open'); }
  function closeSheet() { var el = document.getElementById('insp'); if (el) el.classList.remove('open'); }
  function factionIcon(fid) { try { if (NL.Sprites && NL.Sprites.getFactionIconSvg) return NL.Sprites.getFactionIconSvg(fid) || ''; } catch (e) {} return ''; }

  /* ---------------- content packs ---------------- */
  function mergePacks(packs) {
    var out = { factions: [], units: [], banners: [], terrains: [], warbands: [], economy: {}, waves: [], generateEndlessWave: null };
    function mergeArr(key, arr, idKey) { idKey = idKey || 'id'; (arr || []).forEach(function (x) { var i = out[key].findIndex(function (y) { return y[idKey] === x[idKey]; }); if (i >= 0) out[key][i] = x; else out[key].push(x); }); }
    (packs || []).forEach(function (p) {
      if (!p) return;
      ['factions', 'units', 'banners', 'terrains', 'warbands'].forEach(function (k) { mergeArr(k, p[k]); });
      mergeArr('waves', p.waves, 'waveNo');
      if (p.economy) for (var k in p.economy) out.economy[k] = p.economy[k];
      if (typeof p.generateEndlessWave === 'function') out.generateEndlessWave = p.generateEndlessWave.bind(p);
    });
    out.waves.sort(function (a, b) { return a.waveNo - b.waveNo; });
    return out;
  }
  function index() {
    U = {}; B = {}; T = {}; F = {}; WB = {};
    PACK.units.forEach(function (u) { U[u.id] = u; }); PACK.banners.forEach(function (b) { B[b.id] = b; });
    PACK.terrains.forEach(function (t) { T[t.id] = t; }); PACK.factions.forEach(function (f) { F[f.id] = f; }); PACK.warbands.forEach(function (w) { WB[w.id] = w; });
    ECON = PACK.economy || {};
  }

  /* ---------------- meta (localStorage) ---------------- */
  function loadMeta() {
    var d = { warTokens: 0, highestEndless: 0, highestWave: 0, unlocked: ['vanguard_pact'], bossesDefeated: [], discoveredMythics: [], discoveredBanners: [], runsWon: 0, runs: 0, muted: false, endlessUnlocked: false };
    try { var raw = root.localStorage && root.localStorage.getItem(META_KEY); if (raw) { var o = JSON.parse(raw); for (var k in o) d[k] = o[k]; } } catch (e) {}
    return d;
  }
  function saveMeta() { try { root.localStorage && root.localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {} }
  function isUnlocked(w) { if (!w) return false; if (w.unlocked || meta.unlocked.indexOf(w.id) >= 0) return true; var c = w.unlockCondition || {}; return c.bossWave && meta.bossesDefeated.indexOf(c.bossWave) >= 0; }
  function discover(id) {
    if (U[id] && U[id].rarity === 'mythic' && meta.discoveredMythics.indexOf(id) < 0) { meta.discoveredMythics.push(id); saveMeta(); }
    if (B[id] && meta.discoveredBanners.indexOf(id) < 0) { meta.discoveredBanners.push(id); saveMeta(); }
  }

  /* ---------------- economy helpers ---------------- */
  function actOf(waveNo) { var w = waveDef(waveNo); return (w && w.act) || (waveNo <= 5 ? 1 : waveNo <= 10 ? 2 : waveNo <= 15 ? 3 : 4); }
  function armyCap() { var a = actOf(run.wave); return get(ECON, 'armyCap.' + a, a === 1 ? 4 : a === 2 ? 6 : 8); }
  function priceOf(id) { if (B[id]) return B[id].cost || get(ECON, 'prices.banner', 8); var u = U[id]; return (u && u.cost) || get(ECON, 'prices.' + (u && u.rarity), 4); }
  function interestCap() { return has('cursed_ledger') ? get(ECON, 'interest.capWithCursedLedger', 8) : get(ECON, 'interest.cap', 5); }
  function has(bid) { return run && run.banners.indexOf(bid) >= 0; }
  function waveDef(n) {
    if (n <= (PACK.waves.length || 15) && PACK.waves[n - 1]) return PACK.waves[n - 1];
    if (run && run.endlessCache && run.endlessCache[n]) return run.endlessCache[n];
    var w = null;
    try { if (PACK.generateEndlessWave) w = PACK.generateEndlessWave(n); } catch (e) { w = null; }
    if (!w || !w.enemyArmy) w = fallbackEndless(n);
    if (run) { run.endlessCache = run.endlessCache || {}; run.endlessCache[n] = w; }
    return w;
  }
  function fallbackEndless(n) {
    var ids = Object.keys(U), army = [], k = Math.min(12, 4 + Math.floor((n - 15) / 3));
    for (var i = 0; i < k; i++) army.push({ unitId: rnd(ids), col: i % 3, row: Math.floor(i / 3) % 4, veteran: n > 25 });
    var tid = rnd(Object.keys(T).length ? Object.keys(T) : ['open_plains']);
    var sc = 1 + (n - 15) * 0.12;
    return { waveNo: n, act: 4, isBoss: n % 10 === 0, bossName: n % 10 === 0 ? 'Endless Warlord' : null, terrainId: tid, statScale: { hpMult: sc, dmgMult: Math.sqrt(sc) }, enemyArmy: army };
  }
  function bounty(n) {
    if (n > 15) return get(ECON, 'endless.bountyBase', 10) + Math.floor((n - 15) / 5) * get(ECON, 'endless.bountyPer5Waves', 1);
    var a = actOf(n); return get(ECON, 'baseWaveBounty.' + a, a === 1 ? 6 : a === 2 ? 8 : 10);
  }
  function rollRarity(odds) { var r = Math.random(), c = 0; var keys = ['common', 'rare', 'mythic']; for (var i = 0; i < keys.length; i++) { c += odds[keys[i]] || 0; if (r < c) return keys[i]; } return 'common'; }
  function rollUnit(oddsTable, factionId) {
    var odds = oddsTable || get(ECON, 'rarityOdds.' + Math.min(3, actOf(run.wave)), { common: 0.75, rare: 0.22, mythic: 0.03 });
    var rar = rollRarity(odds);
    var pool = PACK.units.filter(function (u) { return u.rarity === rar && (!factionId || u.factionId === factionId); });
    if (!pool.length) pool = PACK.units.filter(function (u) { return !factionId || u.factionId === factionId; });
    var bias = get(ECON, 'duplicateBias.ownedUnitWeightMult', 1.5);
    return weighted(pool, function (u) { return (rar !== 'mythic' && run.army.some(function (a) { return a.unitId === u.id && !a.veteran; })) ? bias : 1; }).id;
  }
  function rollBanner(exclude) {
    var pool = PACK.banners.filter(function (b) { return run.banners.indexOf(b.id) < 0 && (exclude || []).indexOf(b.id) < 0; });
    return pool.length ? rnd(pool).id : null;
  }

  /* ---------------- run lifecycle ---------------- */
  function newRun(wbId) {
    var w = WB[wbId] || PACK.warbands[0];
    run = { wave: 1, gold: w.startGold != null ? w.startGold : get(ECON, 'startGoldDefault', 8), army: [], banners: [], warband: w.id, endless: false,
      shop: null, rerollCost: get(ECON, 'reroll.baseCost', 2), freeRerolls: 0, autoAdvance: false, lastIncome: null, history: [] };
    (w.unitIds || w.units || []).forEach(function (id) { addUnit(typeof id === 'string' ? id : id.unitId, true); });
    (w.bannerIds || w.banners || []).forEach(function (id) { if (B[id] && run.banners.length < 5) { run.banners.push(id); discover(id); } });
    meta.runs++; saveMeta();
    autoDeploy(); goDeploy();
  }
  /* add a regiment copy; returns 'merge' | 'veteran' | 'new' | false */
  function addUnit(id, free) {
    var need = get(ECON, 'veteranMerge.copiesRequired', 3);
    var ex = run.army.find(function (a) { return a.unitId === id && !a.veteran; });
    discover(id);
    if (ex) { ex.copies++; if (ex.copies >= need) { ex.veteran = true; ex.copies = need; return 'veteran'; } return 'merge'; }
    if (!free && run.army.length >= armyCap()) return false;
    run.army.push({ uid: uidGen(), unitId: id, veteran: false, copies: 1, col: null, row: null });
    return 'new';
  }
  function canAdd(id) { return run.army.some(function (a) { return a.unitId === id && !a.veteran; }) || run.army.length < armyCap(); }
  function autoDeploy(force) {
    var taken = {};
    run.army.forEach(function (a) { if (force) { a.col = null; a.row = null; } if (a.col != null) taken[a.col + ',' + a.row] = 1; });
    var pref = { anvil: [[0, 1], [0, 2], [0, 0], [0, 3], [1, 1], [1, 2]], juggernaut: [[0, 2], [0, 1], [1, 1], [1, 2], [0, 0], [0, 3]], flanker: [[1, 0], [1, 3], [0, 0], [0, 3], [2, 0], [2, 3]], ranged: [[2, 1], [2, 2], [2, 0], [2, 3], [1, 1], [1, 2]] };
    run.army.forEach(function (a) {
      if (a.col != null) return;
      var p = (pref[(U[a.unitId] || {}).role] || pref.anvil).concat(allSlots());
      for (var i = 0; i < p.length; i++) { var k = p[i][0] + ',' + p[i][1]; if (!taken[k]) { taken[k] = 1; a.col = p[i][0]; a.row = p[i][1]; break; } }
    });
  }
  function allSlots() { var o = []; for (var c = 0; c < 3; c++) for (var r = 0; r < 4; r++) o.push([c, r]); return o; }

  /* ---------------- fullscreen & scroll helpers ---------------- */
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsSupported() {
    var de = document.documentElement;
    return !!(de && (de.requestFullscreen || de.webkitRequestFullscreen) && (document.fullscreenEnabled !== false || document.webkitFullscreenEnabled));
  }
  function fsBtn(extra) { var on = !!fsEl(); return '<button class="btn sm fs-btn' + (on ? ' on' : '') + (extra ? ' ' + extra : '') + '" data-act="fs" aria-label="Toggle fullscreen">' + (on ? '⛶ EXIT' : '⛶ FULL') + '</button>'; }
  function toggleFullscreen() {
    try {
      var de = document.documentElement, p = null;
      if (fsEl()) { if (document.exitFullscreen) p = document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); }
      else if (de.requestFullscreen) p = de.requestFullscreen({ navigationUI: 'hide' });
      else if (de.webkitRequestFullscreen) de.webkitRequestFullscreen();
      if (p && p.catch) p.catch(function () { toast('Fullscreen unavailable here'); });
    } catch (e) { toast('Fullscreen unavailable here'); }
  }
  function syncFs() {
    var on = !!fsEl();
    document.querySelectorAll('[data-act=fs]').forEach(function (b) { b.classList.toggle('on', on); b.textContent = on ? '⛶ EXIT' : '⛶ FULL'; });
    if (battle) setTimeout(function () { if (battle) battle.resize(true); }, 60);
  }
  function resetScroll() {
    try { root.scrollTo(0, 0); } catch (e) {}
    try { if (document.scrollingElement) document.scrollingElement.scrollTop = 0; document.body.scrollTop = 0; } catch (e) {}
    if ($s) { $s.scrollTop = 0; $s.querySelectorAll('.scr, .title-scroll').forEach(function (el) { el.scrollTop = 0; }); }
  }

  /* ---------------- top bar ---------------- */
  function renderTop() {
    var h = '<div class="logo">NEON <b>LEGIONS</b></div>', inRun = run && screen !== 'title';
    if (inRun) {
      var w = waveDef(run.wave);
      h += '<div class="tb-stats"><div class="stat' + (w && w.isBoss ? ' bossw' : '') + '"><em>' + (run.wave > 15 ? 'ENDLESS' : lab('ACT ' + actOf(run.wave), 'WAVE')) + '</em>' + lab('WAVE ', '') + run.wave + (run.wave <= 15 ? '/15' : '') + '</div>';
      h += '<div class="stat gold" id="goldStat"><em>GOLD</em>$' + run.gold + '</div>';
      h += '<div class="stat"><em>ARMY</em>' + run.army.length + '/' + armyCap() + '</div>';
      h += '<div class="stat"><em>' + lab('BANNERS', 'BNR') + '</em>' + run.banners.length + '/5</div>';
      if (w && w.isBoss) h += '<div class="stat d-only" style="color:var(--red);border-color:#5a1a2a">BOSS</div>';
      h += '</div>';
    }
    h += '<div class="spacer"></div><div class="tb-acts"><div class="stat d-only"><em>WAR TOKENS</em>' + meta.warTokens + '</div>';
    h += '<button class="btn sm' + (meta.muted ? '' : ' on') + '" data-act="mute" aria-label="Toggle sound">' + (meta.muted ? lab('MUTED', '♪ OFF') : lab('SOUND ON', '♪ ON')) + '</button>';
    if (fsSupported()) h += fsBtn('');
    if (inRun) h += '<button class="btn sm" data-act="abandon" aria-label="Quit run">' + lab('QUIT RUN', '✕ QUIT') + '</button>';
    h += '</div>';
    $top.innerHTML = h;
    try { document.body.classList.toggle('in-battle', screen === 'battle'); } catch (e) {}
  }

  /* ---------------- title ---------------- */
  function goTitle() { stopBattle(); screen = 'title'; run = null; renderTop(); renderTitle(); resetScroll(); }
  function renderTitle() {
    var h = '<div class="scr title-wrap"><div class="title-scroll"><div class="big-logo">NEON <b>LEGIONS</b></div><div class="sub">ROGUELIKE TACTICAL AUTO-BATTLER · 15 WAVES · ENDLESS</div>';
    h += '<div class="meta-row"><div class="stat"><em>WAR TOKENS</em>' + meta.warTokens + '</div><div class="stat"><em>BEST WAVE</em>' + meta.highestWave + '</div><div class="stat"><em>HIGHEST ENDLESS</em>' + (meta.highestEndless || '—') + '</div><div class="stat"><em>MYTHICS</em>' + meta.discoveredMythics.length + '/' + PACK.units.filter(function (u) { return u.rarity === 'mythic'; }).length + '</div><div class="stat"><em>BANNERS</em>' + meta.discoveredBanners.length + '/' + PACK.banners.length + '</div><div class="stat"><em>RUNS WON</em>' + meta.runsWon + '</div></div>';
    h += '<div class="wb-grid">';
    PACK.warbands.forEach(function (w) {
      var un = isUnlocked(w), cost = get(w, 'unlockCondition.tokenCost', 0);
      h += '<div class="wb' + (un ? '' : ' locked') + (selWarband === w.id ? ' sel' : '') + '" data-act="wb" data-id="' + w.id + '"><h3>' + esc(w.name) + '</h3><div class="tag">' + esc(copy('warbandTaglines', w.id) || w.desc || '') + '</div><div class="chips">';
      (w.unitIds || []).forEach(function (id) { var u = U[id]; if (u) h += '<span class="chip" style="border-color:' + fcol(u.factionId) + '66"><span class="fdot" style="background:' + fcol(u.factionId) + '"></span>' + esc(u.name) + '</span>'; });
      (w.bannerIds || []).forEach(function (id) { if (B[id]) h += '<span class="chip b">⚑ ' + esc(B[id].name) + '</span>'; });
      h += '</div><div class="chip b" style="align-self:flex-start">START $' + (w.startGold != null ? w.startGold : 8) + '</div>';
      if (!un) h += '<div class="lock">🔒 ' + esc(w.unlockText || '') + '</div>' + (cost ? '<button class="btn sm gold" data-act="unlock" data-id="' + w.id + '"' + (meta.warTokens >= cost ? '' : ' disabled') + '>UNLOCK · ' + cost + ' TOKENS</button>' : '');
      h += '</div>';
    });
    h += '</div><div class="disc">Deploy · Auto-Battle · MVP Recap · War Camp. Beat Wave 15 to unlock Endless Mode. Act bosses &amp; run wins earn War Tokens.</div></div>';
    h += '<div class="cta-bar"><button class="btn pri" style="font-size:16px;padding:12px 40px" data-act="start"' + (isUnlocked(WB[selWarband]) ? '' : ' disabled') + '>▶ MUSTER WARBAND</button></div></div>';
    $s.innerHTML = h;
  }

  /* ---------------- deploy ---------------- */
  function goDeploy() {
    stopBattle(); screen = 'deploy'; sel = null; if (!inspectId && run.army[0]) inspectId = run.army[0].unitId;
    renderTop(); renderDeploy(); resetScroll();
    var w = waveDef(run.wave);
    if (run.autoAdvance && !w.isBoss) { clearTimeout(autoTimer); autoTimer = setTimeout(function () { if (screen === 'deploy' && run && run.autoAdvance) startBattle(); }, 900); }
  }
  function slotOf(c, r) { return run.army.find(function (a) { return a.col === c && a.row === r; }); }
  function renderDeploy() {
    var w = waveDef(run.wave), tid = w.terrainId || 'open_plains', t = T[tid] || { name: tid, desc: '' };
    var selA = sel ? run.army.find(function (x) { return x.uid === sel; }) : null; if (!selA) sel = null;
    var h = '<div class="scr dep"><div class="col dep-left"><div class="panel col roster-panel"><div class="ptitle">Your Regiments · ' + lab('drag or click', 'tap to select') + '</div><div class="roster">';
    run.army.forEach(function (a) { h += unitCard(a); });
    if (!run.army.length) h += '<div class="meta">No regiments — visit the War Camp.</div>';
    h += '</div></div>';
    h += '<div class="panel insp" id="insp">' + inspector(inspectId) + '</div></div>';
    h += '<div class="col dep-mid"><div class="terrain"><span class="tn">◆ ' + esc(t.name) + '</span><span class="tt">' + esc(copy('terrainTips', tid) || t.desc) + '</span></div>';
    if (w.isBoss) h += '<div class="boss"><b>⚠ BOSS WAVE — ' + esc(w.bossName || 'Warlord') + '</b><br>' + esc(copy('bossIntros', w.waveNo) || '') + (w.bossModDesc ? '<br><i>' + esc(w.bossModDesc) + '</i>' : '') + '</div>';
    h += '<div class="hint' + (selA ? ' on' : '') + '">' + (selA ? '<span><b>' + esc((U[selA.unitId] || {}).name) + '</b> ' + lab('selected — click any glowing cell to place or swap', '→ tap a glowing cell') + '</span><span class="hint-btns"><button class="btn sm" data-act="info">ⓘ INFO</button><button class="btn sm" data-act="desel">CANCEL</button></span>' : '<span>' + lab('Click or drag a unit, then click any cell to place or swap', 'Tap a unit, then tap any blue cell to place or swap') + '</span>') + '</div>';
    h += '<div class="grid-wrap"><div class="gw-player"><div class="ptitle" style="text-align:center;color:var(--cyan)">YOUR DEPLOYMENT</div><div class="dgrid">';
    var order = [2, 1, 0], labels = ['BACKLINE', 'MIDLINE', 'FRONTLINE'];
    labels.forEach(function (l) { h += '<div class="hd">' + l + '</div>'; });
    for (var r = 0; r < 4; r++) for (var i = 0; i < 3; i++) {
      var c = order[i], a = slotOf(c, r), flank = r === 0 || r === 3;
      if (a) { var u = U[a.unitId]; h += '<div class="cell filled' + (a.veteran ? ' vet' : '') + (sel ? (sel === a.uid ? ' picked' : ' drop') : '') + '" data-act="cell" data-c="' + c + '" data-r="' + r + '" draggable="true" data-uid="' + a.uid + '"><img src="' + thumb(a.unitId, 'player', a.veteran) + '" alt=""><span class="lbl" style="color:' + fcol(u.factionId) + '">' + esc(u.name) + '</span></div>'; }
      else h += '<div class="cell' + (flank ? ' flank' : '') + (sel ? ' drop' : '') + '" data-act="cell" data-c="' + c + '" data-r="' + r + '"><span style="color:#3d4870">' + (flank ? 'FLANK' : '+') + '</span></div>';
    }
    h += '</div></div><div class="gw-enemy"><div class="ptitle" style="text-align:center;color:var(--red)">ENEMY FORMATION</div><div class="dgrid">';
    ['FRONTLINE', 'MIDLINE', 'BACKLINE'].forEach(function (l) { h += '<div class="hd">' + l + '</div>'; });
    var emap = {}; (w.enemyArmy || []).forEach(function (e) { var k = e.col + ',' + e.row; (emap[k] = emap[k] || []).push(e); });
    for (r = 0; r < 4; r++) for (c = 0; c < 3; c++) {
      var es = emap[c + ',' + r];
      if (es) { var eu = U[es[0].unitId] || { name: es[0].unitId }; h += '<div class="cell enemy filled" data-act="einspect" data-id="' + es[0].unitId + '"><img src="' + thumb(es[0].unitId, 'enemy', es[0].veteran) + '" alt=""><span class="lbl" style="color:' + fcol(eu.factionId) + '">' + esc(eu.name) + (es.length > 1 ? ' ×' + es.length : '') + (es[0].veteran ? ' ★' : '') + '</span></div>'; }
      else h += '<div class="cell enemy"></div>';
    }
    h += '</div></div></div><div class="dep-actions"><button class="btn" data-act="autodeploy">AUTO-DEPLOY</button><button class="btn" data-act="cleargrid">CLEAR</button><button class="btn pri fight" data-act="fight"' + (run.army.some(function (a) { return a.col != null; }) ? '' : ' disabled') + '>⚔ BEGIN BATTLE</button></div></div>';
    h += '<div class="col dep-right"><div class="panel col" style="flex:1;overflow:auto"><div class="ptitle">Active War Banners</div><div class="chips" style="flex-direction:column;align-items:stretch">';
    if (!run.banners.length) h += '<div class="meta" style="color:var(--dim);font-size:12px">None yet — buy them in the War Camp.</div>';
    run.banners.forEach(function (id) { h += '<div class="chip b" style="white-space:normal;padding:6px"><b>⚑ ' + esc(B[id].name) + '</b><br><span style="color:var(--dim)">' + esc(B[id].desc) + '</span></div>'; });
    h += '</div><div class="ptitle" style="margin-top:10px">Enemy Roster</div>';
    (w.enemyArmy || []).forEach(function (e) { var eu = U[e.unitId]; if (eu) h += '<div class="chip" style="margin-bottom:3px;cursor:pointer" data-act="einspect" data-id="' + e.unitId + '"><span class="fdot" style="background:' + fcol(eu.factionId) + '"></span>' + esc(eu.name) + (e.veteran ? ' ★VET' : '') + ' · ' + esc(eu.role) + '</div>'; });
    if (w.statScale && (w.statScale.hpMult > 1 || w.statScale.dmgMult > 1)) h += '<div class="chip" style="color:var(--red)">Enemy scaling: HP ×' + (+w.statScale.hpMult).toFixed(2) + ' · DMG ×' + (+w.statScale.dmgMult).toFixed(2) + '</div>';
    h += '</div></div></div>';
    $s.innerHTML = h;
  }
  function unitCard(a, opts) {
    var u = U[a.unitId] || { name: a.unitId }; opts = opts || {};
    var need = get(ECON, 'veteranMerge.copiesRequired', 3);
    var pips = a.veteran ? '★ VETERAN' : (a.copies > 1 || true ? '●'.repeat(a.copies) + '○'.repeat(Math.max(0, need - a.copies)) : '');
    return '<div class="ucard' + (a.veteran ? ' vet' : '') + (sel === a.uid ? ' sel' : '') + (a.col != null && !opts.shop ? ' placed' : '') + '" data-act="' + (opts.shop ? 'ainspect' : 'pick') + '" data-uid="' + a.uid + '" draggable="' + (!opts.shop) + '">' +
      '<img src="' + thumb(a.unitId, 'player', a.veteran) + '" alt=""><div style="flex:1;min-width:0"><div class="nm" style="color:' + fcol(u.factionId) + '">' + esc(u.name) + '</div><div class="meta">' + esc(u.role) + ' · ' + esc(u.rarity) + ' <span class="pips">' + pips + '</span></div></div>' +
      (opts.shop ? '<button class="btn sm" data-act="sellreg" data-uid="' + a.uid + '">SELL $' + sellValue(a) + '</button>' : '') + '</div>';
  }
  function inspector(id) {
    var u = U[id]; if (!u) return '<div class="ptitle">Inspector</div><div style="color:var(--dim)">Select a unit.</div>';
    var n = NL.Sim ? NL.Sim.normUnit(u, false) : {};
    return '<button class="btn sm sheet-x" data-act="closeinsp" aria-label="Close inspector">✕</button><div class="ptitle">Inspector</div><h3 style="color:' + fcol(u.factionId) + '">' + esc(u.name) + '</h3><div class="meta" style="font-family:var(--mono);font-size:11px;color:var(--dim)">' + esc((F[u.factionId] || {}).name || u.factionId) + ' · <span class="r ' + u.rarity + '">' + esc(u.rarity) + '</span> · ' + esc(u.role) + ' · $' + priceOf(u.id) + '</div>' +
      '<div class="sgrid"><div>' + u.squadSize + '<small>SQUAD</small></div><div>' + u.hp + '<small>HP</small></div><div>' + u.dmg + '<small>DMG</small></div><div>' + u.mass + '<small>MASS</small></div><div>' + u.speed + '<small>SPEED</small></div><div>' + u.range + '<small>RANGE</small></div><div>' + u.attackCd + 's<small>ATK CD</small></div><div>' + (n.moraleImmune || u.factionId === 'undead' ? '∞' : u.morale) + '<small>MORALE</small></div></div>' +
      '<div class="trait"><b>' + esc(u.traitName) + ':</b> ' + esc(u.traitDesc) + '</div><div class="blurb">' + esc(copy('unitBlurbs', u.id)) + '</div>';
  }
  function placeUid(uid, c, r) {
    var a = run.army.find(function (x) { return x.uid === uid; }); if (!a) return;
    var other = slotOf(c, r);
    if (other && other !== a) { other.col = a.col; other.row = a.row; }
    a.col = c; a.row = r; sel = null; audio('click'); renderDeploy();
  }

  /* ---------------- battle ---------------- */
  function stopBattle() { clearTimeout(autoTimer); if (battle) { battle.destroy(); battle = null; } }
  function startBattle() {
    autoDeploy();
    var w = waveDef(run.wave);
    var pa = run.army.filter(function (a) { return a.col != null; }).map(function (a) { return { uid: a.uid, unitId: a.unitId, veteran: a.veteran, col: a.col, row: a.row }; });
    if (!pa.length) { toast('Deploy at least one regiment'); return; }
    stopBattle(); screen = 'battle'; renderTop();
    run.goldAtStart = run.gold; run.liveGold = 0;
    var h = '<div class="scr bat"><div class="bbar"><div class="stat bb-info"><em>WAVE ' + run.wave + '</em>' + esc((T[w.terrainId] || {}).name || w.terrainId) + (w.isBoss ? ' · <span style="color:var(--red)">' + esc(w.bossName || 'BOSS') + '</span>' : '') + '</div>' +
      '<div class="bb-ctl"><div class="seg"><button class="btn sm" data-act="speed" data-v="1">1x</button><button class="btn sm" data-act="speed" data-v="2">2x</button><button class="btn sm" data-act="speed" data-v="4">4x</button></div>' +
      '<button class="btn sm" data-act="pause" id="pauseBtn">PAUSE</button><button class="btn sm' + (run.autoAdvance ? ' on' : '') + '" data-act="auto" id="autoBtn">' + autoLabel() + '</button>' + (fsSupported() ? fsBtn('m-inl') : '') + '<button class="btn sm m-inl" data-act="abandon" aria-label="Quit run">✕</button>' +
      '<button class="btn sm d-only' + (meta.muted ? '' : ' on') + '" data-act="mute">' + (meta.muted ? 'MUTED' : 'SOUND') + '</button></div>' +
      '<div class="spacer"></div><div class="counter" id="counter"></div>' + (has('war_profiteer') ? '<div class="stat gold ticker" id="ticker">PROFITEER +$0</div>' : '') + '</div>' +
      '<div class="canvas-wrap" id="cwrap"><canvas id="bcv"></canvas></div><div class="bstrip" id="bstrip">';
    run.banners.forEach(function (id) { h += '<span class="bchip" id="bc_' + id + '" title="' + esc(B[id].desc) + '">⚑ ' + esc(B[id].name) + '</span>'; });
    if (!run.banners.length) h += '<span class="chip" style="color:var(--dim)">No War Banners equipped</span>';
    h += '</div></div>';
    $s.innerHTML = h;
    markSpeed();
    var frameN = 0;
    battle = NL.Sim.create({
      canvas: document.getElementById('bcv'), pack: PACK, unitsById: U, playerArmy: pa, enemyArmy: w.enemyArmy || [], banners: run.banners.slice(),
      terrainId: w.terrainId || 'open_plains', bossMod: w.bossMod || null, statScale: w.statScale || null, seed: (run.wave * 7919 + 17) >>> 0, speed: speed,
      callbacks: {
        onBannerTrigger: function (id) { var el = document.getElementById('bc_' + id); if (el) { el.classList.add('fl'); setTimeout(function () { el.classList.remove('fl'); }, 380); } },
        onGold: function (amt, total) { run.gold += amt; run.liveGold = total; var tk = document.getElementById('ticker'); if (tk) { tk.textContent = 'PROFITEER +$' + total; tk.classList.remove('bump'); void tk.offsetWidth; tk.classList.add('bump'); } renderTop(); },
        onTick: function (b) { if ((frameN++ % 8) === 0) { var c = b.liveCounts(), el = document.getElementById('counter'); if (el) el.innerHTML = '<span class="p">▲ ' + c.player + '</span> vs <span class="e">' + c.enemy + ' ▼</span> · ' + Math.floor(b.t) + 's'; } },
        onEnd: onBattleEnd
      }
    });
    battle.start();
  }
  function autoLabel() { return lab('AUTO-ADVANCE ', 'AUTO ') + (run && run.autoAdvance ? 'ON' : 'OFF'); }
  function markSpeed() { document.querySelectorAll('[data-act=speed]').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-v') === speed); }); }
  function onBattleEnd(res) {
    if (!run || screen !== 'battle') return;
    var wrap = document.getElementById('cwrap');
    if (wrap) { var m = document.createElement('div'); m.className = 'overlay-msg'; m.style.color = res.victory ? '#39FF14' : '#FF2A55'; m.textContent = res.victory ? 'VICTORY' : 'DEFEAT'; wrap.appendChild(m); }
    setTimeout(function () { if (screen === 'battle') goRecap(res); }, 1300);
  }

  /* ---------------- recap ---------------- */
  function goRecap(res) {
    var w = waveDef(run.wave);
    if (battle) { battle.stop(); }
    screen = 'recap';
    var inc = null;
    if (res.victory) {
      var base = bounty(run.wave), surv = res.survivingRegiments * get(ECON, 'survivingRegimentBonus', 1);
      var saved = run.goldAtStart, interest = Math.min(interestCap(), Math.floor(saved / get(ECON, 'interest.perGold', 10)) * get(ECON, 'interest.payout', 1));
      inc = { base: base, surv: surv, interest: interest, profiteer: res.profiteerGold, total: base + surv + interest + res.profiteerGold };
      run.gold += base + surv + interest; // profiteer already paid live
      meta.highestWave = Math.max(meta.highestWave, run.wave);
      if (run.wave > 15) { meta.highestEndless = Math.max(meta.highestEndless, run.wave); if ((run.wave - 15) % 10 === 0 && (run.endlessTokens || 0) < get(ECON, 'warTokens.endlessCapPerRun', 5)) { run.endlessTokens = (run.endlessTokens || 0) + get(ECON, 'warTokens.endlessPer10Waves', 1); meta.warTokens += get(ECON, 'warTokens.endlessPer10Waves', 1); toast('+1 War Token (Endless)', 'gold'); } }
      if (w.isBoss && run.wave <= 15) {
        var tk = run.wave === 5 ? get(ECON, 'warTokens.act1Boss', 1) : run.wave === 10 ? get(ECON, 'warTokens.act2Boss', 2) : get(ECON, 'warTokens.act3BossRunWin', 3);
        meta.warTokens += tk; if (meta.bossesDefeated.indexOf(run.wave) < 0) meta.bossesDefeated.push(run.wave);
        inc.tokens = tk;
      }
      saveMeta();
    }
    run.lastIncome = inc; renderTop();
    var regs = res.regiments.filter(function (r) { return r.startCount > 0; });
    var maxD = Math.max(1, Math.max.apply(null, regs.map(function (r) { return r.damageDealt; }))), maxK = Math.max(1, Math.max.apply(null, regs.map(function (r) { return r.kills; })));
    var mvp = regs.slice().sort(function (a, b) { return b.damageDealt - a.damageDealt; })[0];
    var h = '<div class="scr recap"><div class="panel col" style="gap:12px"><div class="rc-head"><h2 style="font-family:var(--mono);letter-spacing:4px;color:' + (res.victory ? 'var(--green)' : 'var(--red)') + '">' + (res.victory ? 'VICTORY' : 'DEFEAT') + ' · WAVE ' + run.wave + '</h2><div class="spacer"></div><div class="stat"><em>TIME</em>' + res.duration.toFixed(1) + 's' + (res.timeout ? ' (timeout)' : '') + '</div><div class="stat"><em>ENEMIES SLAIN</em>' + res.enemyKills + '</div></div>';
    h += '<div class="quip">“' + esc(NL.Copy && NL.Copy.randomMvpLine ? NL.Copy.randomMvpLine(res.victory) : '') + '”</div>';
    h += '<div class="ptitle">MVP Recap — Damage Dealt · Kills</div><div class="bars">';
    regs.forEach(function (r) {
      var u = U[r.unitId] || {}, col = fcol(u.factionId);
      h += '<div class="barrow"><div><span class="fdot" style="background:' + col + '"></span><b>' + esc(r.name) + '</b>' + (r.veteran ? ' <span class="pips">★</span>' : '') + (r === mvp ? ' <span class="mvp">MVP</span>' : '') + '<div style="font-size:10px;color:var(--dim);font-family:var(--mono)">' + (r.routed ? 'ROUTED' : r.alive > 0 ? r.alive + '/' + r.startCount + ' alive' : 'WIPED OUT') + '</div></div>' +
        '<div class="bartrack"><div class="barfill" style="width:0;background:' + col + '" data-w="' + (r.damageDealt / maxD * 100).toFixed(1) + '"></div><span>' + r.damageDealt + ' dmg</span></div>' +
        '<div class="bartrack"><div class="barfill" style="width:0;background:#FF00FF" data-w="' + (r.kills / maxK * 100).toFixed(1) + '"></div><span>' + r.kills + ' kills</span></div></div>';
    });
    h += '</div>';
    if (inc) {
      h += '<div class="rc-acts"><div class="rc-chest"><div class="ptitle">War Chest</div><div class="ledger"><span>Base Wave Bounty</span><span>+$' + inc.base + '</span><span>Surviving Regiments (' + res.survivingRegiments + ')</span><span>+$' + inc.surv + '</span><span>Interest ($' + run.goldAtStart + ' saved, cap $' + interestCap() + ')</span><span>+$' + inc.interest + '</span><span>War Profiteer</span><span>+$' + inc.profiteer + '</span><span class="tot">TOTAL</span><span class="tot">+$' + inc.total + '</span></div>' + (inc.tokens ? '<div class="chip b" style="margin-top:6px">BOSS DEFEATED · +' + inc.tokens + ' WAR TOKENS</div>' : '') + '</div><div class="spacer"></div>';
      h += '<button class="btn sm' + (run.autoAdvance ? ' on' : '') + '" data-act="auto">AUTO-ADVANCE ' + (run.autoAdvance ? 'ON' : 'OFF') + '</button>';
      if (run.wave === 15 && !run.endless) h += '<button class="btn gold" data-act="runwin">CLAIM VICTORY ▶</button>';
      else h += '<button class="btn pri" data-act="toshop">WAR CAMP ▶</button>';
      h += '</div><div id="autoNote" style="color:var(--dim);font-size:12px;font-family:var(--mono)"></div>';
    } else {
      h += '<div class="rc-acts" style="align-items:center"><div style="color:var(--red)">Your warband has fallen at Wave ' + run.wave + '.</div><div class="spacer"></div><button class="btn mag" data-act="gameover">END RUN</button></div>';
    }
    h += '</div></div>';
    $s.innerHTML = h; resetScroll();
    requestAnimationFrame(function () { document.querySelectorAll('.barfill').forEach(function (b) { b.style.width = b.getAttribute('data-w') + '%'; }); });
    if (res.victory && run.autoAdvance && !(run.wave === 15 && !run.endless)) scheduleAuto();
  }
  function scheduleAuto() {
    clearTimeout(autoTimer);
    var next = waveDef(run.wave + 1), note = document.getElementById('autoNote');
    if (next.isBoss) { if (note) note.textContent = 'Auto-Advance paused: BOSS WAVE next. Visit the War Camp.'; return; }
    if (note) note.textContent = 'Auto-Advance: next wave in 3s (skipping shop)…';
    autoTimer = setTimeout(function () { if (screen === 'recap' && run && run.autoAdvance) { run.wave++; goDeploy(); } }, 3000);
  }

  /* ---------------- shop ---------------- */
  function goShop() {
    clearTimeout(autoTimer); stopBattle(); run.wave++; screen = 'shop';
    run.rerollCost = get(ECON, 'reroll.baseCost', 2); run.freeRerolls = has('cursed_ledger') ? get(B, 'cursed_ledger.params.freeRerolls', 1) : 0;
    rollShop(true); renderTop(); renderShop(); resetScroll();
  }
  function rollShop(fresh) {
    var old = run.shop || { regs: [], banners: [] };
    var nR = get(ECON, 'shopLayout.regimentOffers', 3), nB = get(ECON, 'shopLayout.bannerOffers', 2);
    var regs = [], bans = [], i;
    for (i = 0; i < nR; i++) { var o = old.regs[i]; if (o && o.frozen && !o.sold) { regs.push({ id: o.id, frozen: fresh ? false : true, carried: true }); } else regs.push({ id: rollUnit(), frozen: false }); }
    for (i = 0; i < nB; i++) { var ob = old.banners[i]; if (ob && ob.frozen && !ob.sold && run.banners.indexOf(ob.id) < 0) bans.push({ id: ob.id, frozen: fresh ? false : true }); else { var bid = rollBanner(bans.map(function (x) { return x.id; })); bans.push(bid ? { id: bid, frozen: false } : { id: null, sold: true }); } }
    run.shop = { regs: regs, banners: bans, crates: run.shop && !fresh ? run.shop.crates : [{ type: 'faction', factionId: rnd(PACK.factions).id, sold: false }, { type: 'monsterRelic', sold: false }] };
  }
  function sellValue(a) { var mult = a.veteran ? get(ECON, 'veteranMerge.copiesRequired', 3) : a.copies; return Math.max(1, Math.floor(priceOf(a.unitId) * mult * get(ECON, 'sellRefund.regiment', 0.5))); }
  function renderShop() {
    var s = run.shop, h = '<div class="scr shop"><div class="col shop-main">';
    var w = waveDef(run.wave);
    h += '<div class="shop-top"><div class="shop-head"><h2 style="font-family:var(--mono);letter-spacing:4px;color:var(--gold)">WAR CAMP</h2><div class="stat"><em>NEXT</em>Wave ' + run.wave + ' · ' + esc((T[w.terrainId] || {}).name || '') + (w.isBoss ? ' · <span style="color:var(--red)">BOSS: ' + esc(w.bossName) + '</span>' : '') + '</div></div><div class="spacer"></div><div class="shop-actions">' +
      '<button class="btn" data-act="reroll"' + (run.freeRerolls > 0 || run.gold >= run.rerollCost ? '' : ' disabled') + '>⟳ REROLL ' + (run.freeRerolls > 0 ? '(FREE)' : '$' + run.rerollCost) + '</button>' +
      '<button class="btn pri" data-act="nextwave">DEPLOY WAVE ' + run.wave + ' ▶</button></div></div>';
    // top shelf
    h += '<div class="panel"><div class="ptitle">' + lab('Top Shelf — War Banners (' + run.banners.length + '/5 slots · sell 50%) &nbsp;|&nbsp; For Sale', 'War Banners · ' + run.banners.length + '/5 slots · tap to inspect / sell') + '</div><div class="shelf top"><div class="slots">';
    for (var i = 0; i < 5; i++) {
      var bid = run.banners[i];
      if (bid) h += '<div class="card banner" data-act="binspect" data-id="' + bid + '"><span class="r" style="color:var(--gold)">OWNED</span><h4>⚑ ' + esc(B[bid].name) + '</h4><div class="d">' + esc(B[bid].desc) + '</div><button class="btn sm" data-act="sellban" data-id="' + bid + '">SELL $' + Math.floor(priceOf(bid) * get(ECON, 'sellRefund.banner', 0.5)) + '</button></div>';
      else h += '<div class="card slot">EMPTY SLOT</div>';
    }
    h += '</div><div class="shelf-div"></div><div class="offers"><div class="ptitle m-only">For Sale</div>';
    s.banners.forEach(function (o, j) {
      if (!o.id || o.sold) { h += '<div class="card slot">SOLD OUT</div>'; return; }
      var bb = B[o.id];
      h += '<div class="card banner offer' + (o.frozen ? ' frozen' : '') + '" data-act="binspect" data-id="' + o.id + '"><span class="price">$' + priceOf(o.id) + '</span><h4>⚑ ' + esc(bb.name) + '</h4><div class="d">' + esc(bb.desc) + '</div><div class="acts"><button class="btn sm gold" data-act="buyban" data-i="' + j + '"' + (run.gold >= priceOf(o.id) && run.banners.length < 5 ? '' : ' disabled') + '>BUY</button><button class="btn sm" data-act="freeze" data-k="banners" data-i="' + j + '">' + (o.frozen ? 'UNFREEZE' : 'FREEZE') + '</button></div></div>';
    });
    h += '</div></div></div>';
    // middle shelf
    h += '<div class="panel"><div class="ptitle">' + lab('Middle Shelf — Regiments (3 copies = Veteran: 1.8× HP/DMG, +25% squad)', 'Regiments · 3 copies = ★ Veteran (1.8× HP/DMG)') + '</div><div class="shelf regs">';
    s.regs.forEach(function (o, j) {
      if (o.sold) { h += '<div class="card sold"></div>'; return; }
      var u = U[o.id], own = run.army.find(function (a) { return a.unitId === o.id && !a.veteran; });
      h += '<div class="card reg' + (o.frozen ? ' frozen' : '') + '" data-act="sinspect" data-id="' + o.id + '" style="border-color:' + fcol(u.factionId) + '55">' + (own ? '<span class="merge-own">' + own.copies + '/3' + lab('', ' OWNED') + '</span>' : '') + '<div class="rp" style="display:flex;justify-content:space-between"><span class="r ' + u.rarity + '">' + u.rarity + '</span><span class="price">$' + priceOf(o.id) + '</span></div><img class="th" src="' + thumb(o.id, 'player') + '" alt=""><h4 style="color:' + fcol(u.factionId) + '">' + esc(u.name) + '</h4><div class="d">' + esc(u.role) + ' · ×' + u.squadSize + '<br><b style="color:#ff8cff">' + esc(u.traitName) + '</b></div><div class="acts"><button class="btn sm pri" data-act="buyreg" data-i="' + j + '"' + (run.gold >= priceOf(o.id) && canAdd(o.id) ? '' : ' disabled') + '>BUY</button><button class="btn sm" data-act="freeze" data-k="regs" data-i="' + j + '">' + (o.frozen ? 'UNFREEZE' : 'FREEZE') + '</button></div></div>';
    });
    h += '</div></div>';
    // bottom shelf
    h += '<div class="panel"><div class="ptitle">' + lab('Bottom Shelf — Sealed Booster Crates', 'Sealed Booster Crates · pick 1 of 3') + '</div><div class="shelf crates">';
    s.crates.forEach(function (c, j) {
      if (c.sold) { h += '<div class="card crate slot">OPENED</div>'; return; }
      var cost = c.type === 'faction' ? get(ECON, 'prices.factionCrate', 6) : get(ECON, 'prices.monsterRelicCrate', 10);
      var f = F[c.factionId] || {};
      h += '<div class="card crate"><div class="ic">' + (c.type === 'faction' ? '<span style="display:inline-block;width:34px;height:34px">' + factionIcon(c.factionId) + '</span>' : '☠') + '</div><h4>' + (c.type === 'faction' ? esc(f.name || c.factionId) + ' Faction Crate' : 'Monster &amp; Relic Crate') + '</h4><div class="d">' + (c.type === 'faction' ? 'Pick 1 of 3 ' + esc(f.name || '') + ' regiments.' : 'High odds of a Mythic unit or a rare War Banner. Pick 1 of 3.') + '</div><button class="btn sm mag" data-act="crate" data-i="' + j + '"' + (run.gold >= cost ? '' : ' disabled') + '>OPEN · $' + cost + '</button></div>';
    });
    h += '</div></div></div>';
    // side
    h += '<div class="col shop-side"><div class="panel col" style="flex:1;min-height:0"><div class="ptitle">Army · ' + run.army.length + '/' + armyCap() + ' slots</div><div class="army-list">';
    run.army.forEach(function (a) { h += unitCard(a, { shop: true }); });
    h += '</div></div><div class="panel insp" id="insp">' + inspector(inspectId) + '</div></div></div>';
    $s.innerHTML = h;
  }
  function celebrate(res, id) {
    if (res === 'veteran') { audio('merge'); toast('★ VETERAN MERGE: ' + U[id].name + ' — 1.8× HP/DMG, +25% squad!', 'gold'); setTimeout(function () { document.querySelectorAll('.ucard.vet').forEach(function (e) { e.classList.add('vetfx'); }); }, 30); }
    else audio('buy');
  }
  function buyReg(i) {
    var o = run.shop.regs[i]; if (!o || o.sold) return; var p = priceOf(o.id);
    if (run.gold < p) return; if (!canAdd(o.id)) { toast('Army full — sell a regiment first'); return; }
    run.gold -= p; var r = addUnit(o.id); o.sold = true; o.frozen = false; inspectId = o.id; celebrate(r, o.id); renderTop(); renderShop();
  }
  function openCrate(i) {
    var c = run.shop.crates[i]; if (!c || c.sold) return;
    var cost = c.type === 'faction' ? get(ECON, 'prices.factionCrate', 6) : get(ECON, 'prices.monsterRelicCrate', 10);
    if (run.gold < cost) return; run.gold -= cost; c.sold = true; audio('crate');
    var opts = [], act = Math.min(3, actOf(run.wave));
    if (c.type === 'faction') { var odds = get(ECON, 'crates.faction.odds.' + act, null); for (var k = 0; k < 3; k++) opts.push({ unit: rollUnit(odds, c.factionId) }); }
    else {
      var o2 = get(ECON, 'crates.monsterRelic.odds', { mythicUnit: 0.45, banner: 0.4, rareUnit: 0.15 }), used = [];
      for (k = 0; k < 3; k++) {
        var r = Math.random(), bid;
        if (r < o2.banner && (bid = rollBanner(used))) { used.push(bid); opts.push({ banner: bid }); }
        else if (r < o2.banner + o2.mythicUnit) opts.push({ unit: rnd(PACK.units.filter(function (u) { return u.rarity === 'mythic'; })).id });
        else opts.push({ unit: rnd(PACK.units.filter(function (u) { return u.rarity === 'rare'; })).id });
      }
    }
    renderTop(); renderShop(); showPick(opts, c.type === 'faction' ? ((F[c.factionId] || {}).name || '') + ' Faction Crate' : 'Monster & Relic Crate');
  }
  function showPick(opts, title) {
    var h = '<div class="mbox"><h2>' + esc(title) + ' — PICK 1</h2><div class="pick">';
    opts.forEach(function (o, i) {
      if (o.banner) { var b = B[o.banner]; h += '<div class="card banner pickcard"><span class="r" style="color:var(--gold)">WAR BANNER</span><h4>⚑ ' + esc(b.name) + '</h4><div class="d">' + esc(b.desc) + '</div><button class="btn sm gold" data-act="pickopt" data-i="' + i + '"' + (run.banners.length < 5 ? '' : ' disabled') + '>' + (run.banners.length < 5 ? 'TAKE' : 'SLOTS FULL') + '</button></div>'; }
      else { var u = U[o.unit], ok = canAdd(o.unit); h += '<div class="card pickcard" style="border-color:' + fcol(u.factionId) + '77"><span class="r ' + u.rarity + '">' + u.rarity + '</span><img class="th" src="' + thumb(o.unit, 'player') + '" alt=""><h4 style="color:' + fcol(u.factionId) + '">' + esc(u.name) + '</h4><div class="d">' + esc(u.role) + ' · ×' + u.squadSize + '<br>' + esc(u.traitDesc) + '</div><button class="btn sm pri" data-act="pickopt" data-i="' + i + '"' + (ok ? '' : ' disabled') + '>' + (ok ? 'TAKE' : 'ARMY FULL') + '</button></div>'; }
    });
    h += '</div><div class="m-acts" style="justify-content:center"><button class="btn sm" data-act="closemodal">SKIP</button></div></div>';
    $modal.innerHTML = h; $modal.classList.add('open'); $modal._opts = opts;
  }
  function closeModal() { $modal.classList.remove('open'); $modal.innerHTML = ''; }
  function modalMsg(title, body, buttons) {
    $modal.innerHTML = '<div class="mbox"><h2>' + title + '</h2><div style="line-height:1.5">' + body + '</div><div class="m-acts" style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">' + buttons + '</div></div>';
    $modal.classList.add('open');
  }

  /* ---------------- run end ---------------- */
  function runWin() {
    meta.runsWon++; meta.endlessUnlocked = true; saveMeta();
    modalMsg('★ THE SPIRE HAS FALLEN ★', 'You conquered all 15 waves with <b>' + esc((WB[run.warband] || {}).name) + '</b>.<br>War Tokens: <b style="color:var(--gold)">' + meta.warTokens + '</b> · Endless Mode is now unlocked.<br><br>Take your broken army into the infinite arena? Auto-Advance farms waves (and War Tokens) until you hit the wall.',
      '<button class="btn" data-act="retire">RETIRE TO TITLE</button><button class="btn gold" data-act="endless">ENTER ENDLESS MODE ▶</button>');
  }
  function gameOver() {
    var wv = run.wave, endless = run.wave > 15;
    if (endless) meta.highestEndless = Math.max(meta.highestEndless, wv - 1);
    saveMeta();
    modalMsg(endless ? 'ENDLESS RUN OVER' : 'WARBAND DESTROYED', (endless ? 'Your legion finally hit the wall at <b>Endless Wave ' + wv + '</b>. Highest Endless: <b>' + meta.highestEndless + '</b>.' : 'Fallen at <b>Wave ' + wv + '</b>. Best wave: <b>' + meta.highestWave + '</b>.') + '<br>War Tokens: <b style="color:var(--gold)">' + meta.warTokens + '</b> · Mythics discovered: ' + meta.discoveredMythics.length + ' · Banners discovered: ' + meta.discoveredBanners.length,
      '<button class="btn pri" data-act="retire">BACK TO TITLE</button>');
  }

  /* ---------------- events ---------------- */
  function onClick(e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var act = el.getAttribute('data-act'), id = el.getAttribute('data-id'), i = +el.getAttribute('data-i');
    try { if (NL.Audio && NL.Audio.init) NL.Audio.init(); } catch (er) {}
    if (el.tagName === 'BUTTON') e.stopPropagation();
    switch (act) {
      case 'mute': meta.muted = !meta.muted; saveMeta(); try { NL.Audio && NL.Audio.setMuted(meta.muted); } catch (er) {} renderTop(); document.querySelectorAll('.bbar [data-act=mute]').forEach(function (b) { b.textContent = meta.muted ? 'MUTED' : 'SOUND'; b.classList.toggle('on', !meta.muted); }); break;
      case 'abandon': modalMsg('ABANDON RUN?', 'Your current run will be lost.', '<button class="btn" data-act="closemodal">CANCEL</button><button class="btn mag" data-act="retire">ABANDON</button>'); break;
      case 'wb': selWarband = id; audio('click'); renderTitle(); break;
      case 'unlock': var w = WB[id], c = get(w, 'unlockCondition.tokenCost', 0); if (meta.warTokens >= c) { meta.warTokens -= c; meta.unlocked.push(id); saveMeta(); audio('merge'); toast('Unlocked ' + w.name + '!', 'gold'); selWarband = id; renderTop(); renderTitle(); } break;
      case 'start': audio('horn'); newRun(selWarband); break;
      case 'pick': var a = run.army.find(function (x) { return x.uid === el.getAttribute('data-uid'); }); if (a) { sel = sel === a.uid ? null : a.uid; inspectId = a.unitId; audio('click'); renderDeploy(); } break;
      case 'cell':
        var cc = +el.getAttribute('data-c'), rr = +el.getAttribute('data-r'), occ = slotOf(cc, rr);
        if (sel) { if (occ && occ.uid === sel) { sel = null; renderDeploy(); } else placeUid(sel, cc, rr); }
        else if (occ) { sel = occ.uid; inspectId = occ.unitId; audio('click'); renderDeploy(); }
        else { var hn = document.querySelector('.hint'); if (hn) { hn.classList.remove('nudge'); void hn.offsetWidth; hn.classList.add('nudge'); } }
        break;
      case 'desel': sel = null; renderDeploy(); break;
      case 'info': openSheet(); break;
      case 'closeinsp': closeSheet(); break;
      case 'einspect': case 'sinspect': case 'ainspect':
        inspectId = id || (run.army.find(function (x) { return x.uid === el.getAttribute('data-uid'); }) || {}).unitId; var ins = document.getElementById('insp'); if (ins) ins.innerHTML = inspector(inspectId); openSheet(); break;
      case 'binspect': var ownedB = run && screen === 'shop' && run.banners.indexOf(id) >= 0; modalMsg('⚑ ' + esc(B[id].name), esc(B[id].desc) + '<br><br><i style="color:var(--dim)">' + esc(copy('bannerQuips', id)) + '</i>', (ownedB ? '<button class="btn mag" data-act="sellban" data-id="' + id + '">SELL $' + Math.floor(priceOf(id) * get(ECON, 'sellRefund.banner', 0.5)) + '</button>' : '') + '<button class="btn" data-act="closemodal">CLOSE</button>'); break;
      case 'autodeploy': autoDeploy(true); audio('click'); renderDeploy(); break;
      case 'cleargrid': run.army.forEach(function (x) { x.col = null; x.row = null; }); renderDeploy(); break;
      case 'fight': clearTimeout(autoTimer); startBattle(); break;
      case 'speed': speed = +el.getAttribute('data-v'); if (battle) battle.setSpeed(speed); markSpeed(); break;
      case 'pause': if (battle) { if (battle.paused) { battle.resume(); el.textContent = 'PAUSE'; } else { battle.pause(); el.textContent = 'RESUME'; } } break;
      case 'fs': toggleFullscreen(); break;
      case 'auto': run.autoAdvance = !run.autoAdvance; el.classList.toggle('on', run.autoAdvance); if (screen === 'battle') el.innerHTML = autoLabel(); else el.textContent = 'AUTO-ADVANCE ' + (run.autoAdvance ? 'ON' : 'OFF'); if (screen === 'recap') { if (run.autoAdvance && run.lastIncome) scheduleAuto(); else { clearTimeout(autoTimer); var n = document.getElementById('autoNote'); if (n) n.textContent = ''; } } break;
      case 'toshop': goShop(); break;
      case 'runwin': runWin(); break;
      case 'gameover': gameOver(); break;
      case 'retire': closeModal(); goTitle(); break;
      case 'endless': closeModal(); run.endless = true; run.autoAdvance = !!get(ECON, 'endless.autoAdvance', true); goShop(); break;
      case 'nextwave': goDeploy(); break;
      case 'reroll':
        if (run.freeRerolls > 0) run.freeRerolls--; else { if (run.gold < run.rerollCost) return; run.gold -= run.rerollCost; run.rerollCost += get(ECON, 'reroll.increment', 1); }
        audio('reroll'); rollShop(false); renderTop(); renderShop(); break;
      case 'freeze': var o = run.shop[el.getAttribute('data-k')][i]; if (o) { o.frozen = !o.frozen; audio('click'); renderShop(); } break;
      case 'buyreg': buyReg(i); break;
      case 'buyban': var ob = run.shop.banners[i]; if (ob && !ob.sold && run.gold >= priceOf(ob.id) && run.banners.length < 5) { run.gold -= priceOf(ob.id); run.banners.push(ob.id); discover(ob.id); ob.sold = true; ob.frozen = false; audio('buy'); toast('⚑ ' + B[ob.id].name + ' raised!', 'gold'); renderTop(); renderShop(); } break;
      case 'sellban': closeModal(); var bi = run.banners.indexOf(id); if (bi >= 0) { run.banners.splice(bi, 1); run.gold += Math.floor(priceOf(id) * get(ECON, 'sellRefund.banner', 0.5)); audio('sell'); renderTop(); renderShop(); } break;
      case 'sellreg': var ai = run.army.findIndex(function (x) { return x.uid === el.getAttribute('data-uid'); }); if (ai >= 0) { if (run.army.length <= 1) { toast('Keep at least one regiment'); break; } run.gold += sellValue(run.army[ai]); run.army.splice(ai, 1); audio('sell'); renderTop(); renderShop(); } break;
      case 'crate': openCrate(i); break;
      case 'pickopt': var op = $modal._opts && $modal._opts[i]; if (!op) break; closeModal();
        if (op.banner) { run.banners.push(op.banner); discover(op.banner); audio('buy'); toast('⚑ ' + B[op.banner].name + ' raised!', 'gold'); }
        else { var res = addUnit(op.unit); if (res) { inspectId = op.unit; celebrate(res, op.unit); } }
        renderTop(); renderShop(); break;
      case 'closemodal': closeModal(); break;
    }
  }
  function bindDrag() {
    var dragUid = null;
    $s.addEventListener('dragstart', function (e) { var el = e.target.closest('[data-uid]'); if (!el || screen !== 'deploy') return; dragUid = el.getAttribute('data-uid'); try { e.dataTransfer.setData('text/plain', dragUid); e.dataTransfer.effectAllowed = 'move'; } catch (er) {} });
    $s.addEventListener('dragover', function (e) { var c = e.target.closest('.cell[data-act=cell]'); if (c && dragUid) { e.preventDefault(); c.classList.add('over'); } });
    $s.addEventListener('dragleave', function (e) { var c = e.target.closest('.cell'); if (c) c.classList.remove('over'); });
    $s.addEventListener('drop', function (e) { var c = e.target.closest('.cell[data-act=cell]'); if (c && dragUid) { e.preventDefault(); placeUid(dragUid, +c.getAttribute('data-c'), +c.getAttribute('data-r')); } dragUid = null; });
    $s.addEventListener('dragend', function () { dragUid = null; });
  }

  /* ---------------- boot ---------------- */
  function boot() {
    if (NL.UI._booted) return; NL.UI._booted = true;
    var packs = root.CONTENT_PACKS && root.CONTENT_PACKS.length ? root.CONTENT_PACKS : (NL.CORE_PACK ? [NL.CORE_PACK] : []);
    PACK = mergePacks(packs); index();
    $s = document.getElementById('screen'); $top = document.getElementById('topbar'); $modal = document.getElementById('modal');
    if (!PACK.units.length) { $s.innerHTML = '<div class="scr title-wrap"><h2>Content pack missing</h2></div>'; return; }
    meta = loadMeta();
    try { if (NL.Sprites && NL.Sprites.init) NL.Sprites.init(PACK.factions, PACK.units); } catch (e) { if (root.console) console.warn('Sprites.init failed', e); }
    try { if (NL.Audio && NL.Audio.setMuted) NL.Audio.setMuted(!!meta.muted); } catch (e) {}
    document.addEventListener('click', onClick);
    $modal.addEventListener('click', function (e) { if (e.target === $modal && !$modal.querySelector('[data-act=retire]')) closeModal(); });
    bindDrag();
    root.addEventListener('resize', function () { if (battle) battle.resize(true); });
    root.addEventListener('orientationchange', function () { setTimeout(function () { if (battle) battle.resize(true); resetScroll(); }, 120); });
    document.addEventListener('fullscreenchange', syncFs); document.addEventListener('webkitfullscreenchange', syncFs);
    goTitle();
  }

  NL.UI = { boot: boot, _booted: false, get state() { return { screen: screen, run: run, meta: meta }; }, _debug: { startBattle: function () { startBattle(); }, battle: function () { return battle; }, goShop: function () { goShop(); }, newRun: function (id) { newRun(id); } } };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(); });
    else setTimeout(boot, 0);
  }
})(typeof window !== 'undefined' ? window : this);
