/* NEON LEGIONS v1.0 — src/sim-engine.js
 * 60 FPS Canvas tactical battle simulation. Attaches window.NL.Sim.
 * Plain browser script (no import/export). Consumes window.NL.Sprites / window.NL.Audio when present.
 */
(function (global) {
  'use strict';
  var root = global || window;
  root.NL = root.NL || {};
  var NL = root.NL;

  /* ---------------- constants & geometry ---------------- */
  var W = 1200, H = 640;
  var STEP = 1 / 60;
  var MAX_TIME = 75;            // sim seconds before timeout resolution
  var COLS = 3, ROWS = 4;       // deploy grid: col 0 = Frontline, 1 = Midline, 2 = Backline; rows 0 & 3 = Flank lanes
  var COL_X = [0.345, 0.275, 0.125];
  var ROW_Y = [0.15, 0.383, 0.617, 0.85];
  var TERRAIN = {
    bridge: { x0: W * 0.38, x1: W * 0.62, y0: H * 0.31, y1: H * 0.69 },
    ridge: { playerX1: W * 0.26, enemyX0: W * 0.74 },
    mire: { cx: W * 0.5, cy: H * 0.5, rx: W * 0.25, ry: H * 0.3, y0: H * 0.2, y1: H * 0.8, mult: 0.6 }
  };
  var FACTION_COLORS = { goblins: '#39FF14', vampires: '#FF2A55', lizardmen: '#00F0D0', dwarves: '#FFB800', undead: '#E8EEF5', fae: '#00E5FF', chaos: '#FF00FF', clockwork: '#B8C7D9' };
  var RARITY_COST = { common: 4, rare: 7, mythic: 12 };
  var SPEED_WORDS = { 'very slow': 26, slow: 34, med: 46, medium: 46, normal: 46, fast: 60, 'very fast': 78, 'blazing': 90 };
  var UNDEAD_FEARLESS = { skeleton_levy: 1, necromancer_coven: 1, bone_dragon: 1 };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lower(s) { return String(s == null ? '' : s).toLowerCase(); }
  function safeAudio(name) { try { if (NL.Audio && NL.Audio.play) NL.Audio.play(name); } catch (e) {} }

  function slotToXY(side, col, row) {
    col = clamp(col | 0, 0, COLS - 1); row = clamp(row | 0, 0, ROWS - 1);
    var fx = COL_X[col];
    return { x: side === 'player' ? fx * W : (1 - fx) * W, y: ROW_Y[row] * H };
  }

  /* Normalizes a unit definition into engine numbers (robust to string or numeric stat encodings). */
  function normUnit(def, veteran) {
    def = def || {};
    var role = lower(def.role) || 'anvil';
    var sp = def.speed, speedPx;
    if (typeof sp === 'string') speedPx = SPEED_WORDS[lower(sp).replace(/[_-]/g, ' ')] || 46;
    else if (typeof sp === 'number') speedPx = sp <= 6 ? 22 + sp * 11 : (sp <= 12 ? 20 + sp * 5.5 : clamp(sp * 0.72, 18, 120));
    else speedPx = 46;
    var rg = def.range, rangePx;
    var isRanged = role === 'ranged';
    if (typeof rg === 'number') rangePx = rg <= 1.5 ? (isRanged ? 260 : 6) : (rg < 20 ? rg * 32 : (isRanged || rg > 50 ? rg : Math.max(4, rg - 20)));
    else rangePx = isRanged ? 260 : 6;
    if (def.id === 'gyro_bomber') rangePx = Math.max(rangePx, 70);
    var cd = typeof def.attackCd === 'number' ? def.attackCd : (isRanged ? 2.2 : 1.1);
    if (cd > 20) cd = cd / 1000;
    cd = clamp(cd, 0.25, 8);
    var mass = typeof def.mass === 'number' ? def.mass : 2;
    var vm = veteran ? 1.8 : 1;
    var squad = Math.max(1, Math.round((def.squadSize || 10) * (veteran ? 1.25 : 1)));
    return {
      hp: (def.hp || 30) * vm, dmg: (def.dmg || 8) * vm, speed: speedPx, range: rangePx,
      cd: cd, mass: mass, morale: typeof def.morale === 'number' ? def.morale : 100,
      squad: squad, role: role, ranged: isRanged, aerial: !!def.aerial || def.id === 'gyro_bomber', braces: !!def.braces || def.id === 'iron_shieldwall', moraleImmune: !!def.moraleImmune
    };
  }

  function drawSizeFor(mass) {
    if (mass >= 8) return 54; if (mass >= 5) return 34; if (mass >= 4) return 25;
    if (mass >= 3) return 22; if (mass >= 2) return 20; return 16;
  }

  /* seeded RNG for deterministic outcomes */
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  /* fallback sprite cache when NL.Sprites misses */
  var fallbackCache = {};
  function fallbackSprite(def, side, variant) {
    var key = (def.id || '?') + '|' + side + '|' + variant;
    if (fallbackCache[key]) return fallbackCache[key];
    var mass = def.mass || 2, s = drawSizeFor(mass) + 4;
    var c = document.createElement('canvas'); c.width = s; c.height = s;
    var g = c.getContext('2d');
    var col = /flash/.test(variant) ? '#FFFFFF' : (FACTION_COLORS[def.factionId] || '#9AF');
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2; g.globalAlpha = 1;
    var m = s / 2, rr = s * 0.36, role = lower(def.role);
    g.beginPath();
    if (role === 'juggernaut') { for (var i = 0; i < 6; i++) { var an = i / 6 * Math.PI * 2; g.lineTo(m + Math.cos(an) * rr, m + Math.sin(an) * rr); } }
    else if (role === 'flanker') { g.moveTo(m + rr, m); g.lineTo(m - rr, m - rr * 0.8); g.lineTo(m - rr * 0.4, m); g.lineTo(m - rr, m + rr * 0.8); }
    else if (role === 'ranged') { g.moveTo(m, m - rr); g.lineTo(m + rr, m + rr); g.lineTo(m - rr, m + rr); }
    else { g.rect(m - rr * 0.8, m - rr, rr * 1.6, rr * 2); }
    g.closePath(); g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; g.stroke();
    if (/veteran/.test(variant)) { g.strokeStyle = '#FFD700'; g.lineWidth = 1.5; g.strokeRect(1, 1, s - 2, s - 2); }
    if (side === 'enemy') { var c2 = document.createElement('canvas'); c2.width = s; c2.height = s; var g2 = c2.getContext('2d'); g2.translate(s, 0); g2.scale(-1, 1); g2.drawImage(c, 0, 0); c = c2; }
    fallbackCache[key] = c; return c;
  }

  function resolveSprite(cache, def, side, variant) {
    var key = def.id + '|' + side + '|' + variant;
    var hit = cache[key];
    if (hit !== undefined) return hit;
    var img = null;
    try {
      if (NL.Sprites && NL.Sprites.getSprite) {
        var r = NL.Sprites.getSprite(def.id, side, variant);
        if (r && r.canvas && r.canvas.width) img = r.canvas;
        else if (r && (r.width || r.naturalWidth)) img = r;
      }
    } catch (e) { img = null; }
    if (!img) img = fallbackSprite(def, side, variant);
    cache[key] = img; return img;
  }

  /* ---------------- Battle ---------------- */
  function Battle(opts) {
    var self = this;
    this.opts = opts;
    this.pack = opts.pack || {};
    this.unitsById = opts.unitsById || indexBy(this.pack.units || []);
    this.terrainId = opts.terrainId || 'open_plains';
    this.banners = (opts.banners || []).slice();
    this.bset = {}; for (var i = 0; i < this.banners.length; i++) this.bset[this.banners[i]] = true;
    this.cb = opts.callbacks || {};
    this.rand = rng(opts.seed || 1337);
    this.t = 0; this.speed = opts.speed || 1; this.paused = false; this.running = false; this.ended = false;
    this.regs = []; this.units = []; this.projectiles = []; this.particles = []; this.effects = []; this.texts = [];
    this.graveyard = []; this.deathCount = 0; this.enemyKills = 0; this.profiteerGold = 0; this.summonRegs = {};
    this.shake = 0; this.accum = 0; this.lastFrame = 0; this.endT = -1; this.result = null;
    this.spriteCache = {}; this.bgCache = null; this.bgCacheT = -1;
    this.hornDone = false; this.nextSecondT = 1;
    this.cellSize = 40; this.gw = Math.ceil(W / 40) + 1; this.gh = Math.ceil(H / 40) + 1; this.grid = [];
    for (var gi = 0; gi < this.gw * this.gh; gi++) this.grid.push([]);
    this.bossMod = opts.bossMod || null;
    this.setCanvas(opts.canvas || null);
    var pa = opts.playerArmy || [], ea = opts.enemyArmy || [];
    for (i = 0; i < pa.length; i++) this.addRegiment('player', pa[i]);
    for (i = 0; i < ea.length; i++) this.addRegiment('enemy', ea[i]);
    this.applyStartTraits();
    this._loop = function (ts) { self.frame(ts); };
  }

  function indexBy(arr) { var o = {}; for (var i = 0; i < arr.length; i++) o[arr[i].id] = arr[i]; return o; }

  var P = Battle.prototype;

  P.hasB = function (side, id) { return side === 'player' && !!this.bset[id]; };

  P.setCanvas = function (canvas) {
    if (this._ro) { try { this._ro.disconnect(); } catch (e) {} this._ro = null; }
    this.canvas = canvas; this.ctx = canvas ? canvas.getContext('2d') : null; this.resize();
    var self = this;
    if (canvas && root.ResizeObserver) {
      try { this._ro = new root.ResizeObserver(function () { if (!self.destroyed) self.resize(true); }); this._ro.observe(canvas.parentNode || canvas); } catch (e) { this._ro = null; }
    }
  };
  /* Full-bleed view: the canvas backing store always matches clientSize * dpr (no letterboxing).
   * World (W x H) positions are mapped across the whole canvas; on portrait screens the world is
   * rotated 90deg (player at the bottom, enemy at the top) so the lanes spread down the tall screen.
   * Sprites, projectiles, banners and bars are drawn with ONE uniform scale factor k (never stretched). */
  P.resize = function (redraw) {
    if (!this.canvas) return;
    var c = this.canvas, dpr = Math.min(2, root.devicePixelRatio || 1);
    var cw = c.clientWidth || (c.width / dpr) || W, ch = c.clientHeight || (c.height / dpr) || H;
    var pw = Math.max(1, Math.round(cw * dpr)), ph = Math.max(1, Math.round(ch * dpr));
    var changed = c.width !== pw || c.height !== ph;
    if (changed) { c.width = pw; c.height = ph; }
    var rot = cw / ch < 1;
    var sx = rot ? pw / H : pw / W, sy = rot ? ph / W : ph / H;
    var lo = Math.min(sx, sy), hi = Math.max(sx, sy);
    var k = lo * Math.min(1.15, Math.sqrt(hi / lo));
    var old = this.view;
    this.view = { rot: rot, sx: sx, sy: sy, k: k, s: k, ku: Math.max(k, 0.6 * dpr), dpr: dpr, pw: pw, ph: ph, cw: cw, ch: ch };
    if (changed || !old || old.rot !== rot) this.bgCache = null;
    if (redraw && changed && this.ctx && !this.destroyed) { try { this.render(); } catch (e) {} }
  };
  /* world -> device-pixel screen coordinates */
  P.mapX = function (x, y) { var v = this.view; return v.rot ? y * v.sx : x * v.sx; };
  P.mapY = function (x, y) { var v = this.view; return v.rot ? (W - x) * v.sy : y * v.sy; };

  P.addRegiment = function (side, entry, override) {
    var def = this.unitsById[entry.unitId];
    if (!def) return null;
    var vet = !!entry.veteran;
    var n = normUnit(def, vet);
    var mods = this.bossMod && side === 'enemy' ? this.bossMod : null;
    var ss = side === 'enemy' ? this.opts.statScale : null;
    if (ss) { if (typeof ss.hpMult === 'number') n.hp *= ss.hpMult; if (typeof ss.dmgMult === 'number') n.dmg *= ss.dmgMult; }
    if (mods && typeof mods === 'object') { if (typeof mods.hpMult === 'number') n.hp *= mods.hpMult; if (typeof mods.dmgMult === 'number') n.dmg *= mods.dmgMult; }
    if (side === 'enemy' && typeof this.opts.enemyScale === 'number') { n.hp *= this.opts.enemyScale; n.dmg *= Math.sqrt(this.opts.enemyScale); }
    var count = override && override.count ? override.count : n.squad;
    var pos = override && override.pos ? override.pos : slotToXY(side, entry.col, entry.row);
    var reg = {
      id: this.regs.length, uid: entry.uid || (side + '_' + this.regs.length), side: side, def: def, n: n, veteran: vet,
      unitId: def.id, factionId: def.factionId, role: n.role, color: FACTION_COLORS[def.factionId] || '#9AF',
      units: [], startCount: count, alive: 0, morale: 100, routing: false, routedAt: -1, summoned: !!(override && override.summoned),
      stats: { damageDealt: 0, kills: 0 }, recentLosses: [], engagedAt: -1, lastEngageT: -10, lastStandUntil: -1, lastStandUsed: false,
      btMult: 1, bloodlust: 0, nextBloodlustT: 0, nextAbilityT: def.id === 'briar_tricksters' ? 1 : 2 + this.rand() * 1.5, cx: pos.x, cy: pos.y, startX: pos.x, startY: pos.y,
      bannerFlash: 0, frenzy: false, coldBloodUntil: -1, pestUntil: -1, cost: def.cost || RARITY_COST[lower(def.rarity)] || 4, laneTop: pos.y < H / 2,
      lastHitT: -10
    };
    reg.frenzy = (this.hasB(side, 'frenzied_mob') && reg.startCount >= 25) || (side === 'enemy' && this.bossMod === 'tide_surge' && def.factionId === 'goblins');
    reg.stampede = (this.hasB(side, 'apex_stampede') || (side === 'enemy' && this.bossMod === 'apex_coalition')) && n.role === 'juggernaut';
    // formation
    var cols = count <= 1 ? 1 : Math.max(1, Math.round(Math.sqrt(count * 0.55)));
    var rows = Math.ceil(count / cols);
    var spacing = Math.max(9, drawSizeFor(n.mass) * 0.62);
    var fwd = side === 'player' ? 1 : -1;
    for (var i = 0; i < count; i++) {
      var c = i % cols, r = Math.floor(i / cols);
      var x = pos.x - fwd * (c - (cols - 1) / 2) * spacing + (this.rand() - 0.5) * 3;
      var y = pos.y + (r - (rows - 1) / 2) * spacing * 0.9 + (this.rand() - 0.5) * 3;
      this.spawnUnit(reg, clamp(x, 8, W - 8), clamp(y, 10, H - 10));
    }
    this.regs.push(reg);
    return reg;
  };

  P.spawnUnit = function (reg, x, y) {
    var n = reg.n;
    var u = {
      reg: reg, side: reg.side, x: x, y: y, vx: 0, vy: 0, kx: 0, ky: 0, hp: n.hp, maxHp: n.hp, r: drawSizeFor(n.mass) * 0.33,
      mass: n.mass, alive: true, fled: false, cd: this.rand() * n.cd, flashT: 0, lungeT: 0, lx: 0, ly: 0, target: null, retargetT: this.rand() * 0.3,
      phase: this.rand() * 6.28, shield: 0, lastMoveT: 0, moving: false, invis: reg.unitId === 'raptor_skirmishers', blinkUsed: false,
      engagedDwarfT: -10, trampleCd: 0, flankPhase: reg.role === 'flanker' ? 'swing' : null, thirstUntil: -1, shots: 0, aerial: n.aerial,
      laneY: reg.laneTop ? 38 : H - 38, fullHp: true
    };
    reg.units.push(u); reg.alive++; this.units.push(u);
    return u;
  };

  P.getSummonReg = function (side) {
    if (this.summonRegs[side]) return this.summonRegs[side];
    var def = this.unitsById.skeleton_levy; if (!def) return null;
    var reg = this.addRegiment(side, { unitId: 'skeleton_levy', uid: 'risen_' + side }, { count: 0, summoned: true, pos: slotToXY(side, 1, 1) });
    if (reg) reg.name = 'Risen Skeletons';
    this.summonRegs[side] = reg; return reg;
  };
  P.raiseSkeleton = function (side, x, y) {
    var reg = this.getSummonReg(side); if (!reg) return;
    if (reg.alive >= 60 || this.units.length > 1400) return;
    var u = this.spawnUnit(reg, x, y); reg.startCount++; reg.routing = false; reg.morale = 100;
    u.flashT = 0.3; this.burst(x, y, '#E8EEF5', 8);
  };

  P.applyStartTraits = function () {
    var i, reg;
    for (i = 0; i < this.regs.length; i++) {
      reg = this.regs[i];
      if (reg.unitId === 'crimson_dreadlord') reg.stepAt = 0.5;
    }
  };

  P.shadowstep = function (reg) {
    var best = null, i, o;
    for (i = 0; i < this.regs.length; i++) { o = this.regs[i]; if (o.side === reg.side || o.alive <= 0) continue;
      var back = reg.side === 'player' ? o.cx : -o.cx;
      var score = back * 2 - o.alive * o.n.hp * 0.02; if (!best || score > best.s) best = { r: o, s: score }; }
    if (!best) return;
    var bx = clamp(best.r.cx + (reg.side === 'player' ? 34 : -34), 10, W - 10), by = clamp(best.r.cy, 20, H - 20);
    for (var k = 0; k < reg.units.length; k++) { var u = reg.units[k]; if (!u.alive) continue; this.burst(u.x, u.y, '#FF2A55', 10); u.x = bx; u.y = by; u.flankPhase = 'dive'; u.retargetT = 0; }
    this.burst(bx, by, '#FF2A55', 18); this.text(bx, by - 24, 'SHADOWSTEP', '#FF2A55');
  };

  /* ---------------- helpers ---------------- */
  P.isFearless = function (reg) {
    return !!UNDEAD_FEARLESS[reg.unitId] || reg.n.moraleImmune || reg.factionId === 'undead' || reg.lastStandUntil > this.t;
  };
  P.flash = function (side, bannerId, info) {
    if (side !== 'player') return;
    var now = this.t; this._bannerLast = this._bannerLast || {};
    if (this._bannerLast[bannerId] && now - this._bannerLast[bannerId] < 0.6) return;
    this._bannerLast[bannerId] = now;
    try { if (this.cb.onBannerTrigger) this.cb.onBannerTrigger(bannerId, info || {}); } catch (e) {}
  };
  P.text = function (x, y, s, col) { if (this.texts.length < 40) this.texts.push({ x: x, y: y, s: s, col: col || '#fff', life: 1.1 }); };
  P.burst = function (x, y, col, n) {
    for (var i = 0; i < n && this.particles.length < 1600; i++) {
      var a = Math.random() * 6.283, sp = 30 + Math.random() * 110;
      this.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.6 + Math.random() * 0.6, col: col, s: 1.5 + Math.random() * 2.5 });
    }
  };
  P.addShake = function (v) { this.shake = Math.min(9, this.shake + v); };

  P.rebuildGrid = function () {
    var g = this.grid, i;
    for (i = 0; i < g.length; i++) g[i].length = 0;
    for (i = 0; i < this.units.length; i++) {
      var u = this.units[i]; if (!u.alive) continue;
      var cx = clamp((u.x / this.cellSize) | 0, 0, this.gw - 1), cy = clamp((u.y / this.cellSize) | 0, 0, this.gh - 1);
      g[cy * this.gw + cx].push(u);
    }
  };
  P.query = function (x, y, rad, fn) {
    var cs = this.cellSize, x0 = clamp(((x - rad) / cs) | 0, 0, this.gw - 1), x1 = clamp(((x + rad) / cs) | 0, 0, this.gw - 1);
    var y0 = clamp(((y - rad) / cs) | 0, 0, this.gh - 1), y1 = clamp(((y + rad) / cs) | 0, 0, this.gh - 1);
    for (var gy = y0; gy <= y1; gy++) for (var gx = x0; gx <= x1; gx++) {
      var cell = this.grid[gy * this.gw + gx];
      for (var i = 0; i < cell.length; i++) fn(cell[i]);
    }
  };
  P.targetable = function (v) { return v.alive && !v.invis && !v.fled; };
  P.nearestEnemy = function (u, rad, pref) {
    var best = null, bd = Infinity, side = u.side, self = this;
    this.query(u.x, u.y, rad, function (v) {
      if (v.side === side || !self.targetable(v)) return;
      var dx = v.x - u.x, dy = v.y - u.y, d = dx * dx + dy * dy;
      if (pref && pref(v)) d *= 0.35;
      if (d < bd && d <= rad * rad) { bd = d; best = v; }
    });
    return best;
  };
  P.nearestEnemyGlobal = function (u, pref) {
    var near = this.nearestEnemy(u, 140, pref); if (near) return near;
    var best = null, bd = Infinity, i, r;
    for (i = 0; i < this.regs.length; i++) {
      r = this.regs[i]; if (r.side === u.side || r.alive <= 0) continue;
      var dx = r.cx - u.x, dy = r.cy - u.y, d = dx * dx + dy * dy;
      if (pref && r.units.length && pref(r.units[0])) d *= 0.35;
      if (d < bd) { bd = d; best = r; }
    }
    if (!best) return null;
    var bu = null; bd = Infinity;
    for (i = 0; i < best.units.length; i++) {
      var v = best.units[i]; if (!this.targetable(v)) continue;
      var d2 = (v.x - u.x) * (v.x - u.x) + (v.y - u.y) * (v.y - u.y);
      if (d2 < bd) { bd = d2; bu = v; }
    }
    return bu;
  };
  P.onRidge = function (u) {
    if (this.terrainId !== 'high_ground') return false;
    return u.side === 'player' ? u.x <= TERRAIN.ridge.playerX1 : u.x >= TERRAIN.ridge.enemyX0;
  };
  P.inMire = function (u) { if (this.terrainId !== 'cursed_mire' || u.aerial) return false; var m = TERRAIN.mire, ex = (u.x - m.cx) / m.rx, ey = (u.y - m.cy) / m.ry; return ex * ex + ey * ey < 1; };
  P.unitRange = function (u) { return u.reg.n.range * (this.onRidge(u) ? 1.3 : 1); };

  P.moveSpeed = function (u) {
    var reg = u.reg, s = reg.n.speed;
    if (reg.frenzy) s *= 1.35;
    if (reg.stampede) s *= 1.4;
    if (this.inMire(u)) s *= TERRAIN.mire.mult;
    if (reg.btMult > 1 && reg.factionId === 'vampires') s *= 1 + (reg.btMult - 1) * 0.3;
    if (reg.routing) s *= 1.25;
    return s;
  };

  /* flank check: attacker relative to target's facing */
  P.flankDot = function (att, tgt) {
    var facing = tgt.side === 'player' ? 1 : -1;
    if (tgt.reg.routing) facing = -facing;
    var dx = att.x - tgt.x, dy = att.y - tgt.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    return (dx * facing) / d;
  };

  P.damageMult = function (att, tgt, kind) {
    var areg = att.reg, m = 1;
    if (this.onRidge(att) && (areg.n.ranged || kind === 'proj')) m *= 1.2;
    if (areg.unitId === 'wolf_riders' && (tgt.reg.routing || tgt.reg.n.ranged)) m *= 1.5;
    if (areg.btMult > 1) m *= areg.btMult;
    if (areg.lastStandUntil > this.t) m *= 2;
    if (areg.bloodlust > 0) m *= 1 + areg.bloodlust * 0.12;
    if (areg.unitId === 'hellborn_reavers' && areg.engagedAt >= 0) m *= 1 + Math.min(6, Math.floor((this.t - areg.engagedAt) / 3)) * 0.08;
    if (areg.unitId === 'abyssal_behemoth') m *= 1 + Math.min(0.45, Math.floor((1 - att.hp / att.maxHp) * 10) * 0.05);
    if (att.ambushStrike) { m *= 1.5; att.ambushStrike = false; }
    if (att.blinkStrike) { m *= 2; att.blinkStrike = false; }
    if (this.hasB(areg.side, 'anvil_and_hammer') && (areg.role === 'flanker' || areg.role === 'juggernaut') && this.t - tgt.engagedDwarfT < 1) { m *= 2; if (this.rand() < 0.05) this.flash(areg.side, 'anvil_and_hammer', {}); }
    if (this.bossMod && areg.side === 'enemy' && typeof this.bossMod.enemyDmgMult === 'number') m *= this.bossMod.enemyDmgMult;
    // defender side
    var treg = tgt.reg;
    if (treg.unitId === 'iron_shieldwall' && kind !== 'banner' && this.flankDot(att, tgt) > 0.34) m *= 0.6;
    if (treg.linkedT > this.t) m *= 0.85;
    return m;
  };

  P.hurt = function (att, tgt, base, kind, opt) {
    if (!tgt.alive || tgt.fled) return 0;
    opt = opt || {};
    var t = this.t;
    if (att && att.side === tgt.side) return 0;
    // dodge: glamour veil / briar illusion
    if (tgt.side === 'player' && this.hasB('player', 'glamour_veil') && (tgt.reg.factionId === 'fae' || tgt.reg.n.ranged)) {
      if (kind === 'proj' && this.rand() < 0.35) { this.text(tgt.x, tgt.y - 10, 'DODGE', '#00E5FF'); return 0; }
      if (kind === 'melee' && !tgt.blinkUsed && att) {
        tgt.blinkUsed = true; var bx = tgt.side === 'player' ? -60 : 60; tgt.x = clamp(tgt.x + bx, 10, W - 10);
        this.burst(tgt.x, tgt.y, '#00E5FF', 6); this.flash('player', 'glamour_veil', { unitId: tgt.reg.unitId }); return 0;
      }
    }
    if (tgt.reg.unitId === 'briar_tricksters' && kind === 'melee' && this.rand() < 0.25) return 0;
    var d = base * (att ? this.damageMult(att, tgt, kind) : 1);
    if (d <= 0) return 0;
    if (tgt.shield > 0 && tgt.shieldUntil < t) tgt.shield = 0;
    if (tgt.shield > 0) { var ab = Math.min(tgt.shield, d); tgt.shield -= ab; d -= ab; if (d <= 0) { tgt.flashT = 0.06; return 0; } }
    var dealt = Math.min(tgt.hp, d);
    tgt.hp -= d; tgt.flashT = 0.1; tgt.fullHp = false;
    tgt.reg.lastHitT = t;
    if (att) {
      att.reg.stats.damageDealt += dealt;
      if (att.reg.unitId === 'blood_thralls') this.heal(att, dealt * 0.2);
      if (att.reg.factionId === 'dwarves' && kind === 'melee') tgt.engagedDwarfT = t;
      if (kind === 'melee' || kind === 'trample') {
        if (att.reg.engagedAt < 0) this.engage(att.reg);
        if (tgt.reg.engagedAt < 0) this.engage(tgt.reg);
        att.reg.lastEngageT = t; tgt.reg.lastEngageT = t;
      }
      // flank morale shock while alive (2x if side/rear)
      if (kind === 'melee' && this.flankDot(att, tgt) < 0.34) { tgt.reg._flankedT = t; this.moraleHit(tgt.reg, 0.25); }
    }
    if (tgt.hp <= 0) this.kill(tgt, att, opt);
    return dealt;
  };

  P.heal = function (u, amt) {
    if (!u.alive || amt <= 0) return;
    if (u.reg.pestUntil > this.t) amt *= 0.5;
    var was = u.hp; u.hp = Math.min(u.maxHp, u.hp + amt);
    if (u.reg.factionId === 'vampires' && was < u.maxHp && u.hp >= u.maxHp && this.hasB(u.side, 'crimson_feast') && !(u.feastT > this.t)) {
      u.feastT = this.t + 2;
      var self = this; this.flash(u.side, 'crimson_feast', { unitId: u.reg.unitId });
      this.effects.push({ kind: 'ring', x: u.x, y: u.y, r0: 4, r1: 34, life: 0.35, max: 0.35, col: '#FF2A55' });
      this.query(u.x, u.y, 36, function (v) { if (v.side !== u.side && v.alive) u.reg.stats.damageDealt += self.hurt(null, v, 20, 'banner'); });
      u.reg.stats.damageDealt += 0;
    }
  };

  P.engage = function (reg) {
    reg.engagedAt = this.t;
    if (reg.unitId === 'saurus_warriors') reg.coldBloodUntil = this.t + 4;
  };

  P.moraleHit = function (reg, amt) {
    if (reg.routing || reg.alive <= 0 || amt <= 0) return;
    if (this.isFearless(reg)) return;
    if (reg.frenzy && this.t < 5) return;
    if (reg.coldBloodUntil > this.t) return;
    if (reg.pestUntil > this.t) amt *= 1.5;
    reg.morale -= amt;
    if (reg.morale <= 0) this.route(reg);
  };

  P.route = function (reg) {
    if (reg.routing) return;
    reg.routing = true; reg.morale = 0; reg.routedAt = this.t; reg.bannerFlash = 1.2;
    safeAudio('route');
    this.text(reg.cx, reg.cy - 30, 'ROUTED!', '#FFFFFF');
    var i, o;
    if (reg.unitId !== 'goblin_spearmen') {
      for (i = 0; i < this.regs.length; i++) {
        o = this.regs[i]; if (o === reg || o.side !== reg.side || o.routing || o.alive <= 0) continue;
        var dx = o.cx - reg.cx, dy = o.cy - reg.cy;
        if (dx * dx + dy * dy < 250 * 250) this.moraleHit(o, 18);
      }
    }
    if (this.hasB(reg.side, 'blood_tribute')) {
      var any = false;
      for (i = 0; i < this.regs.length; i++) { o = this.regs[i]; if (o.side === reg.side && o.factionId === 'vampires' && !o.routing && o.alive > 0) { if ((o.btStacks || 0) < 3) { o.btStacks = (o.btStacks || 0) + 1; o.btMult *= 1.5; any = true; } o.bannerFlash = 0.6; } }
      if (any) this.flash(reg.side, 'blood_tribute', { routed: reg.unitId });
    }
  };

  P.kill = function (u, att, opt) {
    if (!u.alive) return;
    u.alive = false; u.hp = 0;
    var reg = u.reg, t = this.t, self = this;
    reg.alive--;
    this.burst(u.x, u.y, reg.color, u.mass >= 8 ? 40 : 7);
    if (u.mass >= 8) this.addShake(4);
    this.graveyard.push({ x: u.x, y: u.y });
    if (this.graveyard.length > 200) this.graveyard.shift();
    if (att) {
      att.reg.stats.kills++;
      if (att.reg.unitId === 'crimson_flankers') att.thirstUntil = t + 4;
      if (att.reg.unitId === 'crimson_dreadlord') this.heal(att, att.maxHp * 0.35);
    }
    if (reg.unitId === 'cinder_hounds') {
      this.effects.push({ kind: 'ring', x: u.x, y: u.y, r0: 3, r1: 40, life: 0.3, max: 0.3, col: '#FF6A00' });
      this.query(u.x, u.y, 40, function (v) { if (v.side !== u.side && v.alive) reg.stats.damageDealt += self.hurt(null, v, 10, 'banner'); });
    }
    if (u.side === 'enemy' && att && att.side === 'player' && !reg.summoned) {
      this.enemyKills++;
      if (this.hasB('player', 'war_profiteer') && this.enemyKills % 15 === 0 && this.profiteerGold < 8) {
        this.profiteerGold++; this.text(att.x, att.y - 14, '+$1', '#FFD700');
        this.flash('player', 'war_profiteer', { gold: this.profiteerGold });
        try { if (this.cb.onGold) this.cb.onGold(1, this.profiteerGold); } catch (e) {}
      }
    }
    // morale: casualties (rapid casualties amplify, flanked doubles)
    reg.recentLosses.push(t);
    while (reg.recentLosses.length && t - reg.recentLosses[0] > 2.5) reg.recentLosses.shift();
    var base = 70 / Math.max(4, reg.startCount);
    if (reg.recentLosses.length / Math.max(1, reg.startCount) > 0.15) base *= 1.6;
    if (reg._flankedT && t - reg._flankedT < 1) base *= 2;
    this.moraleHit(reg, base);
    // last stand
    if (this.hasB(reg.side, 'last_stand') && !reg.lastStandUsed && reg.alive > 0 && reg.alive < reg.startCount * 0.25 && reg.startCount > 1) {
      reg.lastStandUsed = true; reg.lastStandUntil = t + 5; reg.bannerFlash = 0.8;
      this.flash(reg.side, 'last_stand', { unitId: reg.unitId });
    }
    // volatile sapper
    if (reg.factionId === 'goblins' && this.hasB(reg.side, 'volatile_sapper')) {
      this.effects.push({ kind: 'ring', x: u.x, y: u.y, r0: 3, r1: 32, life: 0.3, max: 0.3, col: '#39FF14' });
      this.query(u.x, u.y, 32, function (v) { if (v.side !== u.side && v.alive) { var d = self.hurt(null, v, 15, 'banner'); reg.stats.damageDealt += d; } });
      this.flash(reg.side, 'volatile_sapper', {}); safeAudio('explosion');
    }
    // necrotic standard (global death counter)
    if (!reg.summoned) this.deathCount++;
    if (this.bset.necrotic_standard && !reg.summoned && this.deathCount % 4 === 0) {
      this.graveyard.pop();
      this.raiseSkeleton('player', u.x, u.y);
      this.flash('player', 'necrotic_standard', {});
    }
    if (opt && opt.silent) return;
  };

  /* ---------------- per-step logic ---------------- */
  P.updateRegs = function () {
    var t = this.t, i, j;
    for (i = 0; i < this.regs.length; i++) {
      var reg = this.regs[i], sx = 0, sy = 0, n = 0;
      for (j = 0; j < reg.units.length; j++) { var u = reg.units[j]; if (u.alive) { sx += u.x; sy += u.y; n++; } }
      reg.alive = n;
      if (n) { reg.cx = sx / n; reg.cy = sy / n; }
      if (reg.bannerFlash > 0) reg.bannerFlash -= STEP;
      if (n === 0 || reg.routing) continue;
      if (t - reg.lastHitT > 3 && reg.morale < 100 && reg.pestUntil < t) reg.morale = Math.min(100, reg.morale + 2 * STEP);
      // bloodlust engine
      if (this.hasB(reg.side, 'bloodlust_engine') && t >= reg.nextBloodlustT) {
        reg.nextBloodlustT = t + 2;
        var inCombat = reg.engagedAt >= 0 && t - reg.lastEngageT < 1.5;
        if (reg.factionId === 'chaos' || (inCombat && t - reg.engagedAt > 6)) if (reg.bloodlust < 8) { reg.bloodlust++; if (reg.bloodlust % 3 === 1) this.flash(reg.side, 'bloodlust_engine', { stacks: reg.bloodlust }); }
      }
      if (reg.engagedAt >= 0 && t - reg.lastEngageT > 4) reg.engagedAt = -1;
    }
  };

  P.abilities = function () {
    var t = this.t, self = this, i, reg;
    // per-second effects
    var second = t >= this.nextSecondT; if (second) this.nextSecondT += 1;
    // resonant grid every 5s
    var grid = this.bset.resonant_grid && (Math.floor(t / 5) !== Math.floor((t - STEP) / 5)) && t > 1;
    for (i = 0; i < this.regs.length; i++) {
      reg = this.regs[i]; if (reg.alive <= 0 || reg.routing) continue;
      var id = reg.unitId;
      if (grid && reg.side === 'player' && (reg.factionId === 'clockwork' || reg.role === 'anvil')) {
        this.pulseShield(reg, 120, 20, '#B8C7D9', 20, 5); this.flash('player', 'resonant_grid', {});
      }
      if (second && id === 'apex_trex') {
        for (var k = 0; k < this.regs.length; k++) {
          var o = this.regs[k]; if (o.side === reg.side || o.alive <= 0) continue;
          var dx = o.cx - reg.cx, dy = o.cy - reg.cy; if (dx * dx + dy * dy < 140 * 140) this.moraleHit(o, 4);
        }
      }
      if (id === 'brass_phalanx') {
        for (var k2 = 0; k2 < this.regs.length; k2++) { var o2 = this.regs[k2]; if (o2.side !== reg.side) continue; var ddx = o2.cx - reg.cx, ddy = o2.cy - reg.cy; if (ddx * ddx + ddy * ddy < 90 * 90) o2.linkedT = t + 0.2; }
      }
      if (id === 'fae_monarch' && second) {
        for (var k3 = 0; k3 < this.regs.length; k3++) { var o3 = this.regs[k3]; if (o3.side === reg.side && o3.factionId === 'fae') { var fx = o3.cx - reg.cx, fy = o3.cy - reg.cy; if (fx * fx + fy * fy < 160 * 160) o3.faeHasteT = t + 1.1; } }
      }
      if (t < reg.nextAbilityT) continue;
      if (id === 'necromancer_coven') {
        reg.nextAbilityT = t + 4;
        var raised = 0;
        var near = this.graveyard.filter(function (g) { return (g.x - reg.cx) * (g.x - reg.cx) + (g.y - reg.cy) * (g.y - reg.cy) < 200 * 200; });
        near.sort(function (a, b) { return ((a.x - reg.cx) * (a.x - reg.cx) + (a.y - reg.cy) * (a.y - reg.cy)) - ((b.x - reg.cx) * (b.x - reg.cx) + (b.y - reg.cy) * (b.y - reg.cy)); });
        while (raised < 3 && near.length) { var gv = near.shift(); this.graveyard.splice(this.graveyard.indexOf(gv), 1); this.raiseSkeleton(reg.side, gv.x, gv.y); raised++; }
        if (raised) this.effects.push({ kind: 'ring', x: reg.cx, y: reg.cy, r0: 6, r1: 40, life: 0.5, max: 0.5, col: '#B48CFF' });
      } else if (id === 'bone_dragon') {
        reg.nextAbilityT = t + 3; this.breath(reg);
      } else if (id === 'aegis_colossus') {
        reg.nextAbilityT = t + 6; this.pulseShield(reg, 140, 60, '#FFD27A', 60, 6);
      } else if (id === 'crimson_dreadlord' && this.bossMod === 'apex_coalition' && reg.side === 'enemy' && !reg.secondStep) {
        if (t < 20) { reg.nextAbilityT = 20; } else { reg.secondStep = true; reg.nextAbilityT = t + 999; this.shadowstep(reg); }
      } else if (id === 'briar_tricksters') {
        reg.nextAbilityT = t + (t < 1.5 ? 8 : 8);
        for (var q = 0; q < reg.units.length; q++) {
          var bu = reg.units[q]; if (!bu.alive) continue;
          var tgt = this.nearestEnemyGlobal(bu, function (v) { return v.reg.n.ranged; });
          if (tgt && Math.abs(tgt.x - bu.x) < 160 + 40) { this.burst(bu.x, bu.y, '#00E5FF', 3); bu.x = clamp(tgt.x + (bu.side === 'player' ? 14 : -14), 8, W - 8); bu.y = clamp(tgt.y + (this.rand() - 0.5) * 16, 8, H - 8); bu.target = tgt; bu.blinkStrike = true; }
        }
      } else {
        reg.nextAbilityT = t + 999;
      }
    }
    for (i = 0; i < this.regs.length; i++) { reg = this.regs[i]; if (reg.stepAt && t >= reg.stepAt) { reg.stepAt = 0; if (reg.alive > 0) this.shadowstep(reg); } }
    // reinforcement horn
    if (!this.hornDone && t >= 10 && this.bset.reinforcement_horn) {
      this.hornDone = true;
      var cheapest = null;
      for (i = 0; i < this.regs.length; i++) { reg = this.regs[i]; if (reg.side === 'player' && !reg.summoned && (!cheapest || reg.cost < cheapest.cost)) cheapest = reg; }
      if (cheapest) {
        var top = this.rand() < 0.5;
        var nr = this.addRegiment('player', { unitId: cheapest.unitId, uid: 'horn_' + cheapest.uid, veteran: cheapest.veteran }, { summoned: true, pos: slotToXY('player', 1, top ? 0 : 3) });
        if (nr) { nr.name = 'Horn Reinforcements'; nr.laneTop = top; }
        safeAudio('horn'); this.flash('player', 'reinforcement_horn', { unitId: cheapest.unitId });
      }
    }
  };

  P.pulseShield = function (reg, rad, amt, col, cap, dur) {
    var side = reg.side, until = this.t + (dur || 5);
    this.effects.push({ kind: 'ring', x: reg.cx, y: reg.cy, r0: 10, r1: rad, life: 0.45, max: 0.45, col: col });
    this.query(reg.cx, reg.cy, rad, function (v) { if (v.side === side && v.alive) { v.shield = Math.max(v.shield, Math.min(cap || amt, amt)); v.shieldUntil = Math.max(v.shieldUntil || 0, until); } });
  };

  P.breath = function (reg) {
    var d = reg.units[0]; if (!d || !d.alive) return;
    var tgt = this.nearestEnemy(d, 120); if (!tgt) { reg.nextAbilityT = this.t + 0.5; return; }
    var ang = Math.atan2(tgt.y - d.y, tgt.x - d.x), self = this, hitRegs = {};
    this.effects.push({ kind: 'cone', x: d.x, y: d.y, a: ang, r: 120, life: 0.5, max: 0.5, col: '#B4FF6A' });
    this.query(d.x, d.y, 120, function (v) {
      if (v.side === d.side || !v.alive) return;
      var a2 = Math.atan2(v.y - d.y, v.x - d.x), da = Math.abs(((a2 - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (da < 0.53) { self.hurt(d, v, reg.n.dmg * 0.5, 'aoe'); hitRegs[v.reg.id] = v.reg; }
    });
    for (var k in hitRegs) { hitRegs[k].pestUntil = this.t + 5; this.moraleHit(hitRegs[k], 8); }
  };

  P.fire = function (u, tgt) {
    var reg = u.reg, id = reg.unitId, dmg = reg.n.dmg, t = this.t;
    u.shots++;
    if (id === 'voltaic_teslas') {
      var chain = [tgt], last = tgt, self = this;
      for (var c = 0; c < 3; c++) {
        var nx = null, nd = 70 * 70;
        this.query(last.x, last.y, 70, function (v) { if (v.side !== u.side && self.targetable(v) && chain.indexOf(v) < 0) { var dd = (v.x - last.x) * (v.x - last.x) + (v.y - last.y) * (v.y - last.y); if (dd < nd) { nd = dd; nx = v; } } });
        if (!nx) break; chain.push(nx); last = nx;
      }
      var px = u.x, py = u.y;
      for (var k = 0; k < chain.length; k++) {
        this.effects.push({ kind: 'zap', x0: px, y0: py, x1: chain[k].x, y1: chain[k].y, life: 0.18, max: 0.18, col: '#9FE8FF' });
        px = chain[k].x; py = chain[k].y; this.hurt(u, chain[k], dmg * Math.max(0.25, 1 - 0.25 * k), 'proj');
      }
      safeAudio('hit'); return;
    }
    var kind = 'arrow', aoe = 0, pierce = 0, arc = 0.28, col = '#FFFFFF', spd = 420, morale = 0;
    if (id === 'runic_cannoneers') { kind = 'cannon'; pierce = (u.side === 'enemy' && this.bossMod === 'fortress_ridge') ? 4 : 3; arc = 0.12; col = '#FFB800'; spd = 380; safeAudio('cannon'); }
    else if (id === 'doom_diver') { kind = 'goblin'; aoe = 60; arc = 0.45; col = '#39FF14'; spd = 300; morale = 12; safeAudio('cannon'); }
    else if (id === 'gyro_bomber') { kind = 'bomb'; aoe = 50; arc = 0.05; col = '#FF8A00'; spd = 260; }
    else if (id === 'fae_monarch') { kind = 'lance'; pierce = 99; arc = 0.06; col = '#00E5FF'; spd = 640; safeAudio('arrow'); }
    else if (id === 'necromancer_coven') { kind = 'bolt'; arc = 0.15; col = '#B48CFF'; spd = 360; }
    else { col = reg.color; safeAudio('arrow'); }
    var dx = tgt.x - u.x, dy = tgt.y - u.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
    var lead = dist / spd;
    var tx = tgt.x + tgt.vx * lead * 0.6, ty = tgt.y + tgt.vy * lead * 0.6;
    this.projectiles.push({ x0: u.x, y0: u.y - 4, x1: tx, y1: ty, t: 0, dur: Math.max(0.12, dist / spd), arc: dist * arc, kind: kind,
      col: col, src: u, side: u.side, target: tgt, dmg: dmg, aoe: aoe, pierce: pierce, morale: morale, trail: [], x: u.x, y: u.y });
    // glade archers volley: every 3rd shot spreads 2 extra arrows
    if (id === 'glade_archers' && u.shots % 3 === 0) {
      for (var s = -1; s <= 1; s += 2) this.projectiles.push({ x0: u.x, y0: u.y - 4, x1: tx, y1: ty + s * 16, t: 0, dur: Math.max(0.12, dist / spd), arc: dist * arc, kind: 'arrow', col: col, src: u, side: u.side, target: null, dmg: dmg * 0.6, aoe: 10, pierce: 0, morale: 0, trail: [], x: u.x, y: u.y });
    }
  };

  P.impact = function (p) {
    var self = this, src = p.src, side = p.side;
    var attacker = src && src.reg ? src : null;
    if (p.aoe > 0) {
      var hitRegs = {};
      this.effects.push({ kind: 'ring', x: p.x1, y: p.y1, r0: 4, r1: p.aoe, life: 0.35, max: 0.35, col: p.col });
      this.query(p.x1, p.y1, p.aoe, function (v) {
        if (v.side === side || !v.alive) return;
        var dx = v.x - p.x1, dy = v.y - p.y1; if (dx * dx + dy * dy > p.aoe * p.aoe) return;
        if (v.aerial && p.kind !== 'arrow') return;
        self.hurt(attacker, v, p.dmg * (p.kind === 'arrow' ? 1 : 0.8), 'aoe'); hitRegs[v.reg.id] = v.reg;
        if (p.kind === 'bomb') { v.burnUntil = self.t + 3; v.burnDps = 4; v.burnSrc = attacker; }
      });
      if (p.morale) for (var k in hitRegs) this.moraleHit(hitRegs[k], p.morale);
      if (p.kind !== 'arrow') { this.addShake(p.kind === 'goblin' ? 3 : 1.5); safeAudio('explosion'); this.burst(p.x1, p.y1, p.col, 10); }
      return;
    }
    if (p.pierce > 0) {
      var dx0 = p.x1 - p.x0, dy0 = p.y1 - p.y0, L = Math.sqrt(dx0 * dx0 + dy0 * dy0) || 1, ux = dx0 / L, uy = dy0 / L;
      var hits = 0, cands = [];
      var lance = p.kind === 'lance', ax = lance ? p.x0 : p.x1, ay = lance ? p.y0 : p.y1, len = lance ? 340 : 90;
      this.query(ax + ux * len / 2, ay + uy * len / 2, len / 2 + 20, function (v) {
        if (v.side === side || !self.targetable(v)) return;
        var rx = v.x - ax, ry = v.y - ay, along = rx * ux + ry * uy, perp = Math.abs(rx * uy - ry * ux);
        if (along > -14 && along < len && perp < 9 + v.r) cands.push({ v: v, a: along });
      });
      cands.sort(function (a, b) { return a.a - b.a; });
      for (var c = 0; c < cands.length && hits < p.pierce; c++) { this.hurt(attacker, cands[c].v, p.dmg * (lance ? Math.max(0.4, 1 - 0.2 * hits) : Math.max(0.6, 1 - 0.2 * hits)), 'proj'); hits++; }
      if (lance) this.effects.push({ kind: 'zap', x0: p.x0, y0: p.y0, x1: p.x0 + ux * len, y1: p.y0 + uy * len, life: 0.15, max: 0.15, col: '#00E5FF' });
      if (p.kind === 'cannon') { this.burst(p.x1, p.y1, '#FFB800', 6); this.addShake(1); }
      return;
    }
    var tgt = p.target;
    if (tgt && tgt.alive && Math.abs(tgt.x - p.x1) < 22 && Math.abs(tgt.y - p.y1) < 22) this.hurt(attacker, tgt, p.dmg, 'proj');
    else {
      var best = null, bd = 14 * 14;
      this.query(p.x1, p.y1, 14, function (v) { if (v.side !== side && self.targetable(v)) { var d = (v.x - p.x1) * (v.x - p.x1) + (v.y - p.y1) * (v.y - p.y1); if (d < bd) { bd = d; best = v; } } });
      if (best) this.hurt(attacker, best, p.dmg, 'proj');
    }
  };

  P.desired = function (u) {
    // returns target point {x,y} and whether to hold position
    var reg = u.reg, fwd = u.side === 'player' ? 1 : -1, t = this.t, role = reg.role;
    if (reg.routing) return { x: u.side === 'player' ? -60 : W + 60, y: u.y, hold: false };
    u.retargetT -= STEP;
    var tgt = u.target;
    if (tgt && (!tgt.alive || tgt.invis || tgt.fled)) { tgt = null; u.target = null; }
    if (u.retargetT <= 0) {
      u.retargetT = 0.3 + this.rand() * 0.15;
      if (role === 'ranged') tgt = this.nearestEnemyGlobal(u);
      else if (role === 'flanker') {
        var close = this.nearestEnemy(u, 55);
        if (close) tgt = close;
        else if (u.flankPhase === 'dive') tgt = this.nearestEnemyGlobal(u, function (v) { return v.reg.n.ranged; });
        else tgt = null;
      } else if (role === 'juggernaut') {
        tgt = this.nearestEnemy(u, u.r + 26) || null;
        if (!this._dense || this._denseT !== Math.floor(t)) this.computeDense();
      } else {
        tgt = this.nearestEnemy(u, 240) || null;
      }
      u.target = tgt;
    }
    if (role === 'flanker' && u.flankPhase === 'swing') {
      var foeX = this.foeCenterX(u.side);
      var lane = this.terrainId === 'narrow_bridge' ? (u.laneY < H / 2 ? TERRAIN.bridge.y0 + 14 : TERRAIN.bridge.y1 - 14) : u.laneY;
      if ((u.x - foeX) * fwd > -10 || t > 7) u.flankPhase = 'dive';
      if (!tgt) return { x: u.x + fwd * 120, y: lane, hold: false };
    }
    if (role === 'juggernaut') {
      if (tgt && this.inReach(u, tgt)) return { x: tgt.x, y: tgt.y, hold: false, attack: tgt };
      var dz = this._dense && this._dense[u.side];
      if (dz) return { x: dz.x, y: dz.y, hold: false, attack: tgt };
      return { x: u.x + fwd * 100, y: u.y, hold: false };
    }
    if (role === 'ranged') {
      if (!tgt) return { x: u.x + fwd * 60, y: u.y, hold: false };
      var dx = tgt.x - u.x, dy = tgt.y - u.y, d = Math.sqrt(dx * dx + dy * dy), rng = this.unitRange(u);
      var kite = reg.unitId === 'glade_archers' || reg.unitId === 'fae_monarch' ? 110 : 80;
      var roomBack = u.side === 'player' ? u.x > 30 : u.x < W - 30;
      if (d < kite && roomBack && reg.unitId !== 'glade_archers') return { x: u.x - dx * 2, y: u.y - dy * 2, hold: false, attack: d <= rng ? tgt : null, kite: true };
      if (d <= rng) return { x: u.x, y: u.y, hold: true, attack: tgt };
      return { x: tgt.x, y: tgt.y, hold: false };
    }
    if (tgt) return { x: tgt.x, y: tgt.y, hold: this.inReach(u, tgt), attack: tgt };
    if (role === 'flanker') return { x: u.x + fwd * 120, y: u.y, hold: false };
    return { x: u.x + fwd * 100, y: u.y + (reg.startY - u.y) * 0.05, hold: false };
  };

  P.foeCenterX = function (side) {
    var sx = 0, n = 0;
    for (var i = 0; i < this.regs.length; i++) { var r = this.regs[i]; if (r.side !== side && r.alive > 0) { sx += r.cx * r.alive; n += r.alive; } }
    return n ? sx / n : (side === 'player' ? W : 0);
  };
  P.computeDense = function () {
    this._denseT = Math.floor(this.t); this._dense = {};
    for (var s = 0; s < 2; s++) {
      var side = s ? 'enemy' : 'player', best = null;
      for (var i = 0; i < this.regs.length; i++) { var r = this.regs[i]; if (r.side !== side && r.alive > 0 && !r.routing && (!best || r.alive * r.n.mass > best.alive * best.n.mass)) best = r; }
      this._dense[side] = best ? { x: best.cx, y: best.cy } : null;
    }
  };
  P.inReach = function (u, v) {
    var reach = u.r + v.r + Math.max(6, u.reg.n.ranged ? 0 : u.reg.n.range);
    var dx = v.x - u.x, dy = v.y - u.y; return dx * dx + dy * dy <= reach * reach;
  };

  P.bridgeWaypoint = function (u, tx, ty) {
    if (this.terrainId !== 'narrow_bridge' || u.aerial) return null;
    var b = TERRAIN.bridge;
    var crossing = (u.x < b.x0 && tx > b.x0) || (u.x > b.x1 && tx < b.x1);
    var inBand = u.x >= b.x0 - 4 && u.x <= b.x1 + 4;
    if ((crossing || inBand) && (u.y < b.y0 + 8 || u.y > b.y1 - 8)) {
      var ey = clamp(u.y, b.y0 + 16, b.y1 - 16);
      var ex = inBand ? u.x : (u.x < b.x0 ? b.x0 - 6 : b.x1 + 6);
      if (inBand) ex = u.x + (tx > u.x ? 1 : -1) * 4;
      return { x: ex, y: ey };
    }
    return null;
  };

  P.stepUnits = function () {
    var t = this.t, i, self = this;
    for (i = 0; i < this.units.length; i++) {
      var u = this.units[i]; if (!u.alive) continue;
      var reg = u.reg;
      if (u.flashT > 0) u.flashT -= STEP; if (u.lungeT > 0) u.lungeT -= STEP;
      if (u.burnUntil > t) { this.hurt(u.burnSrc && u.burnSrc.alive !== undefined ? u.burnSrc : null, u, u.burnDps * STEP, 'burn'); if (!u.alive) continue; }
      if (u.invis && this.nearestEnemy(u, 90)) { u.invis = false; u.ambushReady = true; this.burst(u.x, u.y, '#00F0D0', 5); }
      var des = this.desired(u);
      var wp = this.bridgeWaypoint(u, des.x, des.y);
      var tx = wp ? wp.x : des.x, ty = wp ? wp.y : des.y;
      var spd = this.moveSpeed(u);
      var dx = tx - u.x, dy = ty - u.y, d = Math.sqrt(dx * dx + dy * dy);
      var mvx = 0, mvy = 0;
      if (!des.hold && d > 1.5) { mvx = dx / d * spd; mvy = dy / d * spd; }
      if (des.attack && !des.kite && reg.role !== 'juggernaut' && this.inReach(u, des.attack)) { mvx = 0; mvy = 0; }
      u.vx = mvx; u.vy = mvy;
      var ox = u.x, oy = u.y;
      u.x += (mvx + u.kx) * STEP; u.y += (mvy + u.ky) * STEP;
      u.kx *= 0.86; u.ky *= 0.86;
      u.moving = Math.abs(mvx) + Math.abs(mvy) > 4;
      if (u.moving) u.lastMoveT = t;
      // walls
      if (this.terrainId === 'narrow_bridge' && !u.aerial) {
        var b = TERRAIN.bridge;
        if (u.x > b.x0 && u.x < b.x1 && (u.y < b.y0 || u.y > b.y1)) {
          if (!(ox > b.x0 && ox < b.x1)) u.x = ox; else u.y = clamp(u.y, b.y0 + 2, b.y1 - 2);
        }
      }
      if (reg.routing) {
        if (u.x < -30 || u.x > W + 30) { u.alive = false; u.fled = true; reg.alive--; continue; }
      } else { u.x = clamp(u.x, 6, W - 6); }
      u.y = clamp(u.y, 8, H - 8);
      // attack
      u.cd -= STEP;
      var at = des.attack;
      if (at && u.cd <= 0 && !reg.routing && at.alive) {
        var ranged = reg.n.ranged || reg.unitId === 'gyro_bomber';
        var canHit = ranged ? (Math.sqrt((at.x - u.x) * (at.x - u.x) + (at.y - u.y) * (at.y - u.y)) <= this.unitRange(u) + at.r) : this.inReach(u, at);
        if (canHit) {
          var cd = reg.n.cd;
          if (u.thirstUntil > t) cd /= 1.25;
          if (reg.faeHasteT > t && reg.unitId !== 'fae_monarch') cd /= 1.2;
          if (reg.btMult > 1 && reg.factionId === 'vampires') cd /= reg.btMult;
          if (reg.n.ranged && this.hasB(u.side, 'artillery_calibration') && t - u.lastMoveT >= 3) { cd /= 1.35; if (this.rand() < 0.08) this.flash(u.side, 'artillery_calibration', {}); }
          u.cd = cd * (0.9 + this.rand() * 0.2);
          if (u.ambushReady) { u.ambushStrike = true; u.ambushReady = false; }
          if (ranged) {
            this.fire(u, at);
            if (reg.unitId === 'glade_archers' && !(u.hopT > t)) { var hx = at.x - u.x, hy = at.y - u.y, hd = Math.sqrt(hx * hx + hy * hy) || 1; if (hd < 110) { u.hopT = t + 2; u.x = clamp(u.x - hx / hd * 40, 8, W - 8); u.y = clamp(u.y - hy / hd * 40, 8, H - 8); } }
          }
          else {
            u.lungeT = 0.14; var ldx = at.x - u.x, ldy = at.y - u.y, ll = Math.sqrt(ldx * ldx + ldy * ldy) || 1; u.lx = ldx / ll; u.ly = ldy / ll;
            this.hurt(u, at, reg.n.dmg, 'melee');
            if (reg.unitId === 'cinder_hounds') { at.burnUntil = t + 3; at.burnDps = 3; at.burnSrc = u; }
            if (reg.unitId === 'abyssal_behemoth') this.query(u.x, u.y, u.r + 34, function (v) { if (v === at || v.side === u.side || !v.alive) return; var ca = Math.atan2(v.y - u.y, v.x - u.x) - Math.atan2(at.y - u.y, at.x - u.x); ca = Math.abs(((ca + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (ca < 1.05) self.hurt(u, v, reg.n.dmg * 0.6, 'aoe'); });
            if (this.rand() < 0.25) safeAudio('hit');
          }
        }
      }
    }
  };

  P.collisions = function () {
    var self = this, t = this.t;
        for (var i = 0; i < this.units.length; i++) {
      var u = this.units[i]; if (!u.alive) continue;
      var uj = u.reg.role === 'juggernaut' && u.mass >= 5;
      this.query(u.x, u.y, u.r + 24, function (v) {
        if (v === u || !v.alive || v.aerial !== u.aerial) return;
        var dx = v.x - u.x, dy = v.y - u.y, rr = u.r + v.r, d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 < 0.0001) { if (d2 < 0.0001) { v.x += (self.rand() - 0.5); } return; }
        var d = Math.sqrt(d2), ov = (rr - d), nx = dx / d, ny = dy / d;
        if (uj && v.side !== u.side && v.mass <= 4) {
          if (v.reg.n.braces) {
            // Brace: giant is physically stopped
            u.x -= nx * ov; u.y -= ny * ov; u.kx = 0; u.ky = 0; v.engagedDwarfT = t;
            if (u.trampleCd <= t) { u.trampleCd = t + 0.8; self.text(v.x, v.y - 12, 'BRACED', '#FFB800'); }
            return;
          }
          var kb = 160 * (u.mass / (v.mass + 1)) * (u.reg.stampede ? 2 : 1);
          v.kx += nx * kb * 0.12; v.ky += ny * kb * 0.12; v.x += nx * ov; v.y += ny * ov;
          if (v.trampleCd <= t) {
            v.trampleCd = t + 0.5;
            self.hurt(u, v, u.reg.n.dmg * 0.25, 'trample');
            if (self.rand() < 0.3) { self.addShake(1.2); safeAudio('trample'); }
          }
          return;
        }
        var w = v.mass / (u.mass + v.mass);
        if (u.reg.role === 'juggernaut' && v.reg.role === 'juggernaut') w = 0.5;
        u.x -= nx * ov * w * 0.5; u.y -= ny * ov * w * 0.5;
        v.x += nx * ov * (1 - w) * 0.5; v.y += ny * ov * (1 - w) * 0.5;
      });
    }
  };

  P.stepProjectiles = function () {
    var arr = this.projectiles;
    for (var i = arr.length - 1; i >= 0; i--) {
      var p = arr[i]; p.t += STEP;
      var k = Math.min(1, p.t / p.dur);
      p.x = p.x0 + (p.x1 - p.x0) * k; p.y = p.y0 + (p.y1 - p.y0) * k - Math.sin(k * Math.PI) * p.arc;
      if (k >= 1) { this.impact(p); arr.splice(i, 1); }
    }
  };

  P.step = function () {
    this.t += STEP;
    this.rebuildGrid();
    this.updateRegs();
    this.abilities();
    this.stepUnits();
    this.rebuildGrid();
    this.collisions();
    this.stepProjectiles();
    this.checkEnd();
  };

  P.effective = function (side) {
    var n = 0, hp = 0, max = 0;
    for (var i = 0; i < this.regs.length; i++) {
      var r = this.regs[i]; if (r.side !== side) continue;
      for (var j = 0; j < r.units.length; j++) { var u = r.units[j]; max += u.maxHp; if (u.alive && !r.routing) { n++; hp += u.hp; } }
    }
    return { n: n, frac: max ? hp / max : 0 };
  };

  P.checkEnd = function () {
    if (this.endT >= 0) {
      if (this.t >= this.endT && !this.ended) this.finish();
      return;
    }
    var p = this.effective('player'), e = this.effective('enemy');
    var victory = null;
    if (e.n === 0 && p.n === 0) victory = false;
    else if (e.n === 0) victory = true;
    else if (p.n === 0) victory = false;
    else if (this.t >= MAX_TIME) victory = p.frac > e.frac;
    if (victory !== null) { this.pendingVictory = victory; this.endT = this.t + 1.4; }
  };

  P.getStats = function () {
    var out = [];
    for (var i = 0; i < this.regs.length; i++) {
      var r = this.regs[i]; if (r.side !== 'player') continue;
      out.push({ uid: r.uid, unitId: r.unitId, name: r.name || r.def.name, veteran: r.veteran, summoned: r.summoned, damageDealt: Math.round(r.stats.damageDealt), kills: r.stats.kills,
        alive: r.alive, startCount: r.startCount, routed: r.routing, survived: !r.routing && r.alive > 0, morale: Math.round(r.morale) });
    }
    return out;
  };
  P.liveCounts = function () {
    var p = 0, e = 0;
    for (var i = 0; i < this.regs.length; i++) { var r = this.regs[i]; if (r.routing) continue; if (r.side === 'player') p += r.alive; else e += r.alive; }
    return { player: p, enemy: e };
  };

  P.finish = function () {
    this.ended = true; this.running = false;
    var stats = this.getStats(), surv = 0;
    for (var i = 0; i < stats.length; i++) if (stats[i].survived && !stats[i].summoned) surv++;
    this.result = { victory: !!this.pendingVictory, regiments: stats, survivingRegiments: surv, enemyKills: this.enemyKills, profiteerGold: this.profiteerGold, duration: this.t, timeout: this.t >= MAX_TIME };
    safeAudio(this.result.victory ? 'victory' : 'defeat');
    var cb = this.cb.onEnd, res = this.result;
    if (cb) setTimeout(function () { try { cb(res); } catch (e) { if (root.console) console.error(e); } }, 0);
  };

  /* ---------------- render ---------------- */
  P.drawBackground = function (ctx, shx, shy) {
    var v = this.view;
    var now = this.t;
    if (!this.bgCache || now - this.bgCacheT > 0.25) {
      if (!this.bgCache) { this.bgCache = document.createElement('canvas'); this.bgCache.width = v.pw; this.bgCache.height = v.ph; }
      var g = this.bgCache.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0B0D14'; g.fillRect(0, 0, v.pw, v.ph);
      // full world affine (terrain fills 100% of the canvas and lines up with the sim's terrain hitboxes)
      if (v.rot) g.setTransform(0, -v.sy, v.sx, 0, 0, W * v.sy); else g.setTransform(v.sx, 0, 0, v.sy, 0, 0);
      var drawn = false;
      try { if (NL.Sprites && NL.Sprites.drawBattlefield) { g.fillStyle = '#0B0D14'; g.fillRect(0, 0, W, H); NL.Sprites.drawBattlefield(g, W, H, this.terrainId, now * 1000); drawn = true; } } catch (e) { drawn = false; }
      if (!drawn) { drawFallbackField(g, now); drawTerrainOverlay(g, this.terrainId, now); }
      g.setTransform(1, 0, 0, 1, 0, 0);
      this.bgCacheT = now;
    }
    ctx.setTransform(1, 0, 0, 1, shx, shy);
    ctx.drawImage(this.bgCache, 0, 0);
  };

  function drawFallbackField(g, time) {
    g.fillStyle = '#0B0D14'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(0,229,255,0.08)'; g.lineWidth = 1;
    for (var x = 0; x <= W; x += 40) { g.beginPath(); for (var y = 0; y <= H; y += 20) { var o = Math.sin(x * 0.02 + y * 0.015 + time * 0.3) * 3; if (y === 0) g.moveTo(x + o, y); else g.lineTo(x + o, y); } g.stroke(); }
    for (var yy = 0; yy <= H; yy += 40) { g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); }
  }
  function drawTerrainOverlay(g, id, time) {
    g.save(); g.lineWidth = 2; g.setLineDash([8, 6]);
    var pulse = 0.55 + Math.sin(time * 2) * 0.15;
    if (id === 'narrow_bridge') {
      var b = TERRAIN.bridge;
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(b.x0, 0, b.x1 - b.x0, b.y0); g.fillRect(b.x0, b.y1, b.x1 - b.x0, H - b.y1);
      g.strokeStyle = 'rgba(255,90,90,' + pulse + ')'; g.setLineDash([]);
      g.strokeRect(b.x0, -2, b.x1 - b.x0, b.y0 + 2); g.strokeRect(b.x0, b.y1, b.x1 - b.x0, H - b.y1 + 2);
      g.strokeStyle = 'rgba(0,229,255,' + pulse + ')';
      for (var k = b.x0 + 10; k < b.x1; k += 14) { g.beginPath(); g.moveTo(k, b.y0 + 3); g.lineTo(k, b.y1 - 3); g.stroke(); }
    } else if (id === 'high_ground') {
      var grd = g.createLinearGradient(0, 0, TERRAIN.ridge.playerX1, 0); grd.addColorStop(0, 'rgba(255,184,0,0.14)'); grd.addColorStop(1, 'rgba(255,184,0,0.02)');
      g.fillStyle = grd; g.fillRect(0, 0, TERRAIN.ridge.playerX1, H);
      var grd2 = g.createLinearGradient(W, 0, TERRAIN.ridge.enemyX0, 0); grd2.addColorStop(0, 'rgba(255,184,0,0.14)'); grd2.addColorStop(1, 'rgba(255,184,0,0.02)');
      g.fillStyle = grd2; g.fillRect(TERRAIN.ridge.enemyX0, 0, W - TERRAIN.ridge.enemyX0, H);
      g.strokeStyle = 'rgba(255,184,0,' + pulse + ')';
      g.beginPath(); g.moveTo(TERRAIN.ridge.playerX1, 0); g.lineTo(TERRAIN.ridge.playerX1, H); g.stroke();
      g.beginPath(); g.moveTo(TERRAIN.ridge.enemyX0, 0); g.lineTo(TERRAIN.ridge.enemyX0, H); g.stroke();
    } else if (id === 'cursed_mire') {
      var m = TERRAIN.mire;
      g.fillStyle = 'rgba(140,60,255,0.12)'; g.strokeStyle = 'rgba(180,120,255,' + pulse + ')';
      g.beginPath(); g.ellipse(m.cx, m.cy, m.rx, m.ry, 0, 0, 6.283); g.fill(); g.stroke();
      g.setLineDash([]); g.strokeStyle = 'rgba(180,120,255,0.18)';
      for (var bx = 30; bx < W; bx += 90) { var by = m.y0 + 20 + ((bx * 37) % Math.max(1, (m.y1 - m.y0 - 40))); g.beginPath(); g.arc(bx, by, 4 + Math.sin(time * 3 + bx) * 2, 0, 6.283); g.stroke(); }
    }
    g.restore();
  }

  P.render = function () {
    var ctx = this.ctx, v = this.view; if (!ctx || !v) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#07080D'; ctx.fillRect(0, 0, v.pw, v.ph);
    var k = v.k, R = v.rot, SX = v.sx, SY = v.sy;
    function mx(x, y) { return R ? y * SX : x * SX; }
    function my(x, y) { return R ? (W - x) * SY : y * SY; }
    var shx = 0, shy = 0;
    if (this.shake > 0.05) { shx = (Math.random() - 0.5) * this.shake * 2 * k; shy = (Math.random() - 0.5) * this.shake * 2 * k; }
    this.drawBackground(ctx, shx, shy);
    var t = this.t, i, u;
    // units sorted by screen y (ground first, aerial last)
    var list = this._drawList || (this._drawList = []); list.length = 0;
    for (i = 0; i < this.units.length; i++) if (this.units[i].alive) list.push(this.units[i]);
    if (R) list.sort(function (a, b) { return (a.aerial - b.aerial) || (b.x - a.x); });
    else list.sort(function (a, b) { return (a.aerial - b.aerial) || (a.y - b.y); });
    for (i = 0; i < list.length; i++) {
      u = list[i];
      var reg = u.reg, def = reg.def;
      var variant = reg.veteran ? (u.flashT > 0 ? 'veteran_flash' : 'veteran') : (u.flashT > 0 ? 'flash' : 'normal');
      var img = resolveSprite(this.spriteCache, def, u.side, variant);
      var size = drawSizeFor(u.mass), iw = img.width || size, ih = img.height || size, sc = size / Math.max(iw, ih);
      var dw = iw * sc, dh = ih * sc;
      var bob = u.moving ? Math.abs(Math.sin(t * 11 + u.phase)) * -2.2 : 0;
      var lx = 0, ly = 0;
      if (u.lungeT > 0) { var lk = Math.sin((u.lungeT / 0.14) * Math.PI) * 5; var dlx = u.lx || 0, dly = u.ly || 0; lx = (R ? dly : dlx) * lk; ly = (R ? -dlx : dly) * lk; }
      // uniform transform per unit: screen position from the world map, sprite at scale k
      ctx.setTransform(k, 0, 0, k, mx(u.x, u.y) + shx, my(u.x, u.y) + shy);
      var px = lx, py = bob + ly;
      if (u.aerial) { ctx.globalAlpha = 0.3; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(0, 14, dw * 0.35, 4, 0, 0, 6.283); ctx.fill(); py -= 12; }
      ctx.globalAlpha = u.invis ? 0.22 : (reg.routing ? 0.65 : 1);
      ctx.drawImage(img, px - dw / 2, py - dh / 2, dw, dh);
      if (u.shield > 0) { ctx.globalAlpha = 0.5; ctx.strokeStyle = '#B8C7D9'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, size * 0.55, 0, 6.283); ctx.stroke(); }
      if (u.mass >= 5 && u.hp < u.maxHp) { ctx.globalAlpha = 0.9; ctx.fillStyle = '#300'; ctx.fillRect(px - 16, py - dh / 2 - 6, 32, 3); ctx.fillStyle = reg.color; ctx.fillRect(px - 16, py - dh / 2 - 6, 32 * Math.max(0, u.hp / u.maxHp), 3); }
    }
    ctx.globalAlpha = 1;
    // everything below is drawn in device pixels (identity + shake) with sizes scaled by k
    ctx.setTransform(1, 0, 0, 1, shx, shy);
    // projectiles (additive glow)
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < this.projectiles.length; i++) {
      var p = this.projectiles[i];
      p.trail.push(p.x, p.y); if (p.trail.length > 16) p.trail.splice(0, 2);
      ctx.strokeStyle = p.col; ctx.lineWidth = (p.kind === 'cannon' || p.kind === 'goblin' ? 3 : 1.5) * k; ctx.globalAlpha = 0.5;
      ctx.beginPath(); for (var q2 = 0; q2 < p.trail.length; q2 += 2) { var tx0 = mx(p.trail[q2], p.trail[q2 + 1]), ty0 = my(p.trail[q2], p.trail[q2 + 1]); if (q2 === 0) ctx.moveTo(tx0, ty0); else ctx.lineTo(tx0, ty0); } ctx.stroke();
      var ppx = mx(p.x, p.y), ppy = my(p.x, p.y);
      ctx.globalAlpha = 0.25; ctx.fillStyle = p.col; var gr = (p.kind === 'arrow' ? 4 : 8) * k; ctx.beginPath(); ctx.arc(ppx, ppy, gr, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = p.kind === 'arrow' || p.kind === 'lance' ? '#FFFFFF' : p.col;
      var ps = (p.kind === 'arrow' ? 1.6 : (p.kind === 'goblin' ? 4 : 3.2)) * k; ctx.fillRect(ppx - ps / 2, ppy - ps / 2, ps, ps);
    }
    // effects
    for (i = 0; i < this.effects.length; i++) {
      var e = this.effects[i], f = e.life / e.max; ctx.globalAlpha = f; ctx.strokeStyle = e.col; ctx.fillStyle = e.col;
      if (e.kind === 'ring') { ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.arc(mx(e.x, e.y), my(e.x, e.y), Math.max(0, e.r1 - (e.r1 - e.r0) * f) * k, 0, 6.283); ctx.stroke(); }
      else if (e.kind === 'zap') {
        ctx.lineWidth = 2 * k; var zx0 = mx(e.x0, e.y0), zy0 = my(e.x0, e.y0), zx1 = mx(e.x1, e.y1), zy1 = my(e.x1, e.y1);
        ctx.beginPath(); ctx.moveTo(zx0, zy0); ctx.lineTo((zx0 + zx1) / 2 + (Math.random() - 0.5) * 14 * k, (zy0 + zy1) / 2 + (Math.random() - 0.5) * 14 * k); ctx.lineTo(zx1, zy1); ctx.stroke();
      }
      else if (e.kind === 'cone') {
        var ca = Math.cos(e.a), sa = Math.sin(e.a), ang = R ? Math.atan2(-ca * SY, sa * SX) : Math.atan2(sa * SY, ca * SX);
        var cx0 = mx(e.x, e.y), cy0 = my(e.x, e.y);
        ctx.globalAlpha = f * 0.35; ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.arc(cx0, cy0, e.r * k, ang - 0.53, ang + 0.53); ctx.closePath(); ctx.fill();
      }
    }
    // particles (confetti): spawn point mapped to screen, flight offset in screen space so gravity always falls down
    for (i = 0; i < this.particles.length; i++) {
      var q = this.particles[i]; if (q.ox === undefined) { q.ox = q.x; q.oy = q.y; }
      var qs = q.s * k;
      ctx.globalAlpha = Math.min(1, q.life * 1.5); ctx.fillStyle = q.col; ctx.fillRect(mx(q.ox, q.oy) + (q.x - q.ox) * k, my(q.ox, q.oy) + (q.y - q.oy) * k, qs, qs);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // regiment banners + morale bars
    for (i = 0; i < this.regs.length; i++) this.drawBanner(ctx, this.regs[i], shx, shy);
    // floating texts (rise straight up the screen, readable minimum size)
    ctx.setTransform(1, 0, 0, 1, shx, shy);
    var fs = Math.max(9 * v.dpr, 11 * k);
    ctx.font = 'bold ' + fs.toFixed(1) + 'px ui-monospace, Menlo, Consolas, monospace'; ctx.textAlign = 'center';
    for (i = 0; i < this.texts.length; i++) {
      var tx = this.texts[i]; if (tx.oy === undefined) tx.oy = tx.y;
      ctx.globalAlpha = Math.min(1, tx.life); ctx.fillStyle = tx.col; ctx.fillText(tx.s, mx(tx.x, tx.oy), my(tx.x, tx.oy) + (tx.y - tx.oy) * k);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  P.drawBanner = function (ctx, reg, shx, shy) {
    if (reg.alive <= 0) return;
    if (reg.summoned && reg.alive < 2 && reg.unitId === 'skeleton_levy') return;
    var v = this.view, k = v.k, ku = v.ku;
    var cX = this.mapX(reg.cx, reg.cy), cY = this.mapY(reg.cx, reg.cy), top = Infinity, near = 80 * k;
    for (var j = 0; j < reg.units.length; j++) {
      var u = reg.units[j]; if (!u.alive) continue;
      var ux = this.mapX(u.x, u.y); if (Math.abs(ux - cX) >= near) continue;
      var uy = this.mapY(u.x, u.y); if (uy < top) top = uy;
    }
    if (top === Infinity) top = cY;
    var bx = clamp(cX, 14 * ku, v.pw - 14 * ku), by = clamp(top - drawSizeFor(reg.n.mass) * 0.7 * k - 16 * ku, 16 * ku, v.ph - 16 * ku);
    var col = reg.color, white = reg.routing && Math.floor(this.t * 8) % 2 === 0;
    if (reg.bannerFlash > 0 && Math.floor(this.t * 12) % 2 === 0) white = true;
    ctx.setTransform(ku, 0, 0, ku, bx + (shx || 0), by + (shy || 0));
    ctx.save();
    if (reg.routing) ctx.rotate(Math.PI);
    ctx.strokeStyle = white ? '#FFFFFF' : col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -10); ctx.stroke();
    ctx.fillStyle = white ? '#FFFFFF' : col; ctx.globalAlpha = 0.9;
    var wave = Math.sin(this.t * 6 + reg.id) * 1.5;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(13, -8 + wave); ctx.lineTo(10, -4); ctx.lineTo(13, 0 + wave); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
    if (reg.veteran) { ctx.strokeStyle = '#FFD700'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
    if (!reg.routing) {
      var mw = 26, fr = clamp(reg.morale / 100, 0, 1);
      ctx.globalAlpha = 0.85; ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(-mw / 2 - 1, 10, mw + 2, 4);
      ctx.fillStyle = this.isFearless(reg) ? '#E8EEF5' : (fr > 0.5 ? '#39FF14' : (fr > 0.25 ? '#FFB800' : '#FF2A55'));
      ctx.fillRect(-mw / 2, 11, mw * (this.isFearless(reg) ? 1 : fr), 2);
      ctx.globalAlpha = 1;
    }
    if (reg.side === 'player' && reg.btMult > 1 || reg.lastStandUntil > this.t) { ctx.fillStyle = '#FF2A55'; ctx.fillRect(14, -9, 3, 3); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  P.updateFx = function (dt) {
    var i;
    for (i = this.particles.length - 1; i >= 0; i--) { var q = this.particles[i]; q.life -= dt; if (q.life <= 0) { this.particles[i] = this.particles[this.particles.length - 1]; this.particles.pop(); continue; } q.vy += 220 * dt; q.vx *= 0.98; q.x += q.vx * dt; q.y += q.vy * dt; }
    for (i = this.effects.length - 1; i >= 0; i--) { this.effects[i].life -= dt; if (this.effects[i].life <= 0) this.effects.splice(i, 1); }
    for (i = this.texts.length - 1; i >= 0; i--) { this.texts[i].life -= dt; this.texts[i].y -= 18 * dt; if (this.texts[i].life <= 0) this.texts.splice(i, 1); }
    this.shake *= Math.pow(0.02, dt);
  };

  /* ---------------- loop & control ---------------- */
  P.frame = function (ts) {
    if (this.destroyed) return;
    if (!this.lastFrame) this.lastFrame = ts;
    var dt = Math.min(0.1, (ts - this.lastFrame) / 1000); this.lastFrame = ts;
    if (this.running && !this.paused && !this.ended) {
      this.accum += dt * this.speed;
      var steps = 0;
      while (this.accum >= STEP && steps < 16 && !this.ended) { this.step(); this.accum -= STEP; steps++; }
      if (steps >= 16) this.accum = 0;
    }
    if (!this.paused) this.updateFx(dt * (this.running ? Math.min(this.speed, 2) : 1));
    this.render();
    try { if (this.cb.onTick && !this.paused) this.cb.onTick(this); } catch (e) {}
    if (!this.destroyed && (this.running || !this.ended || this.particles.length)) this.raf = root.requestAnimationFrame(this._loop);
    else this.raf = 0;
  };
  P.start = function () { if (this.destroyed) return this; this.running = true; this.paused = false; this.lastFrame = 0; if (!this.raf) this.raf = root.requestAnimationFrame(this._loop); return this; };
  P.preview = function () { this.render(); return this; };
  P.pause = function () { this.paused = true; };
  P.resume = function () { this.paused = false; this.lastFrame = 0; if (!this.raf && !this.destroyed) this.raf = root.requestAnimationFrame(this._loop); };
  P.setSpeed = function (s) { this.speed = s === 2 || s === 4 ? s : 1; };
  P.stop = function () { this.running = false; if (this.raf) root.cancelAnimationFrame(this.raf); this.raf = 0; };
  P.destroy = function () { this.stop(); this.destroyed = true; if (this._ro) { try { this._ro.disconnect(); } catch (e) {} this._ro = null; } this.units = []; this.regs = []; this.projectiles = []; this.particles = []; this.bgCache = null; };
  /* Headless fast-forward (tests / auto-resolve). Returns result. */
  P.simulate = function (maxSeconds) {
    var lim = (maxSeconds || MAX_TIME + 5) / STEP; this.running = true;
    for (var i = 0; i < lim && !this.ended; i++) this.step();
    if (!this.ended) this.finish();
    return this.result;
  };

  NL.Sim = {
    W: W, H: H, STEP: STEP, MAX_TIME: MAX_TIME, COLS: COLS, ROWS: ROWS, TERRAIN: TERRAIN,
    COL_LABELS: ['Frontline', 'Midline', 'Backline'], ROW_LABELS: ['Top Flank', 'Center', 'Center', 'Bottom Flank'],
    FACTION_COLORS: FACTION_COLORS,
    slotToXY: slotToXY, normUnit: normUnit,
    create: function (opts) { return new Battle(opts || {}); },
    Battle: Battle
  };
})(typeof window !== 'undefined' ? window : this);
