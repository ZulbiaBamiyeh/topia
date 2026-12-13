(function () {
  'use strict';

  window.NL = window.NL || {};

  // Canonical fallback faction colors (matches docs/00-canonical-ids.md)
  var DEFAULT_FACTION_COLORS = {
    goblins: '#39FF14',
    vampires: '#FF2A55',
    lizardmen: '#00F0D0',
    dwarves: '#FFB800',
    undead: '#E8EEF5',
    fae: '#00E5FF',
    chaos: '#FF00FF',
    clockwork: '#B8C7D9'
  };

  // Canonical fallback unit metadata for lazy init & sizing
  var DEFAULT_UNIT_META = {
    // Goblins
    goblin_spearmen:   { factionId: 'goblins',   size: 28, mass: 1 },
    wolf_riders:       { factionId: 'goblins',   size: 36, mass: 2 },
    doom_diver:        { factionId: 'goblins',   size: 44, mass: 4 },
    // Dwarves
    iron_shieldwall:   { factionId: 'dwarves',   size: 34, mass: 4 },
    runic_cannoneers:  { factionId: 'dwarves',   size: 40, mass: 3 },
    gyro_bomber:       { factionId: 'dwarves',   size: 44, mass: 3 },
    // Lizardmen
    saurus_warriors:   { factionId: 'lizardmen', size: 34, mass: 3 },
    raptor_skirmishers:{ factionId: 'lizardmen', size: 36, mass: 2 },
    apex_trex:         { factionId: 'lizardmen', size: 56, mass: 10 },
    // Vampires
    blood_thralls:     { factionId: 'vampires',  size: 28, mass: 1 },
    crimson_flankers:  { factionId: 'vampires',  size: 36, mass: 2 },
    crimson_dreadlord: { factionId: 'vampires',  size: 46, mass: 5 },
    // Undead
    skeleton_levy:     { factionId: 'undead',    size: 28, mass: 1 },
    necromancer_coven: { factionId: 'undead',    size: 36, mass: 2 },
    bone_dragon:       { factionId: 'undead',    size: 56, mass: 8 },
    // Fae
    glade_archers:     { factionId: 'fae',       size: 30, mass: 1 },
    briar_tricksters:  { factionId: 'fae',       size: 34, mass: 2 },
    fae_monarch:       { factionId: 'fae',       size: 46, mass: 4 },
    // Chaos
    hellborn_reavers:  { factionId: 'chaos',     size: 32, mass: 2 },
    cinder_hounds:     { factionId: 'chaos',     size: 36, mass: 2 },
    abyssal_behemoth:  { factionId: 'chaos',     size: 56, mass: 10 },
    // Clockwork
    brass_phalanx:     { factionId: 'clockwork', size: 34, mass: 4 },
    voltaic_teslas:    { factionId: 'clockwork', size: 38, mass: 3 },
    aegis_colossus:    { factionId: 'clockwork', size: 56, mass: 10 }
  };

  var SIDES = ['player', 'enemy'];
  var VARIANTS = ['normal', 'flash', 'veteran', 'veteran_flash'];

  var spriteCache = {};
  var factionColors = {};
  var initialized = false;

  // Color helpers
  function hexToRgba(hex, alpha) {
    if (!hex || hex.charAt(0) !== '#') return 'rgba(255,255,255,' + alpha + ')';
    var h = hex.slice(1);
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    var n = parseInt(h, 16);
    var r = (n >> 16) & 255;
    var g = (n >> 8) & 255;
    var b = n & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function darkCore(hex) {
    if (!hex || hex.charAt(0) !== '#') return '#151926';
    var h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    var r = Math.round(((n >> 16) & 255) * 0.24) + 10;
    var g = Math.round(((n >> 8) & 255) * 0.24) + 12;
    var b = Math.round((n & 255) * 0.24) + 18;
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function poly(ctx, pts, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    if (close !== false) ctx.closePath();
  }

  function fillStroke(ctx, fill, stroke, lw) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 1.4;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // Palette object passed to each unit vector drawer
  function makePalette(baseColor, side, variant) {
    var isFlash = variant === 'flash' || variant === 'veteran_flash';
    var isVet = variant === 'veteran' || variant === 'veteran_flash';
    var isEnemy = side === 'enemy';

    if (isFlash) {
      return {
        core: '#FFFFFF',
        fill: '#FFFFFF',
        mid: '#FFFFFF',
        stroke: '#FFFFFF',
        accent: '#FFFFFF',
        eye: '#FFFFFF',
        glow: '#FFFFFF',
        isFlash: true,
        isVet: isVet,
        isEnemy: isEnemy
      };
    }

    var rimStroke = isEnemy ? '#FF4D3D' : baseColor;
    var accent = isVet ? '#FFD700' : (isEnemy ? '#FF8C42' : '#FFFFFF');
    var coreFill = isEnemy ? '#211018' : darkCore(baseColor);

    return {
      core: coreFill,
      fill: hexToRgba(baseColor, isEnemy ? 0.55 : 0.42),
      mid: baseColor,
      stroke: isVet ? '#FFD700' : rimStroke,
      accent: accent,
      eye: isEnemy ? '#FF3B30' : '#FFFFFF',
      glow: isVet ? '#FFD700' : (isEnemy ? '#FF3B30' : baseColor),
      base: baseColor,
      isFlash: false,
      isVet: isVet,
      isEnemy: isEnemy
    };
  }

  // =========================================================================
  // 24 PROCEDURAL VECTOR SILHOUETTE DRAWERS
  // Coordinate space: normalized [-1..1] around (0, 0), facing RIGHT (+X).
  // =========================================================================
  var UNIT_DRAWERS = {
    // --- GOBLINS ---
    goblin_spearmen: function (ctx, p) {
      // Spear shaft & glowing spearhead
      ctx.beginPath();
      ctx.moveTo(-0.55, 0.45);
      ctx.lineTo(0.88, -0.35);
      fillStroke(ctx, null, p.isFlash ? '#FFF' : p.mid, 1.8);
      poly(ctx, [[0.72, -0.44], [0.98, -0.41], [0.82, -0.18]]);
      fillStroke(ctx, p.accent, p.stroke, 1.1);
      // Hunched body
      poly(ctx, [[-0.36, 0.68], [-0.42, 0.05], [0.16, 0.0], [0.28, 0.68]]);
      fillStroke(ctx, p.core, p.stroke, 1.4);
      // Pointy-eared goblin head
      poly(ctx, [[-0.78, -0.58], [-0.26, -0.38], [-0.08, -0.68], [0.24, -0.42], [0.46, -0.22], [0.14, 0.02], [-0.34, -0.04]]);
      fillStroke(ctx, p.fill, p.mid, 1.4);
      // Small jagged buckler
      poly(ctx, [[0.14, 0.02], [0.46, 0.14], [0.40, 0.56], [0.10, 0.46]]);
      fillStroke(ctx, p.core, p.stroke, 1.3);
      // Eye glint
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.06, -0.34, 0.14, 0.10);
    },

    wolf_riders: function (ctx, p) {
      // Angular wolf body + tail + striding legs
      poly(ctx, [[-0.92, -0.05], [-0.52, 0.08], [0.36, 0.02], [0.68, -0.24], [0.92, -0.14], [0.62, 0.16], [0.76, 0.72], [0.46, 0.72], [0.34, 0.34], [-0.34, 0.36], [-0.52, 0.72], [-0.76, 0.72], [-0.56, 0.24]]);
      fillStroke(ctx, p.core, p.stroke, 1.5);
      // Wolf pointed ears & snout accent
      poly(ctx, [[0.38, -0.22], [0.48, -0.54], [0.62, -0.24]]);
      fillStroke(ctx, p.fill, p.mid, 1.2);
      // Goblin rider crouched on wolf
      poly(ctx, [[-0.48, -0.52], [-0.14, -0.38], [0.06, -0.62], [0.22, -0.34], [0.18, 0.05], [-0.28, 0.05]]);
      fillStroke(ctx, p.fill, p.mid, 1.3);
      // Rider jagged blade raised
      poly(ctx, [[0.14, -0.26], [0.64, -0.78], [0.48, -0.36]]);
      fillStroke(ctx, p.accent, p.stroke, 1.2);
      // Eyes
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.60, -0.14, 0.12, 0.08);
      ctx.fillRect(0.02, -0.38, 0.10, 0.08);
    },

    doom_diver: function (ctx, p) {
      // Heavy catapult frame
      poly(ctx, [[-0.82, 0.56], [-0.62, 0.06], [0.74, 0.16], [0.84, 0.56]]);
      fillStroke(ctx, p.core, p.stroke, 1.6);
      // Two angular wheels
      poly(ctx, [[-0.64, 0.52], [-0.46, 0.36], [-0.28, 0.52], [-0.46, 0.72]]);
      fillStroke(ctx, p.fill, p.mid, 1.3);
      poly(ctx, [[0.34, 0.52], [0.52, 0.36], [0.70, 0.52], [0.52, 0.72]]);
      fillStroke(ctx, p.fill, p.mid, 1.3);
      // Pulled-back sling arm
      ctx.beginPath();
      ctx.moveTo(0.24, 0.24);
      ctx.lineTo(-0.56, -0.64);
      fillStroke(ctx, null, p.accent, 2.0);
      // Winged goblin ammo strapped in bucket!
      poly(ctx, [[-0.88, -0.66], [-0.52, -0.84], [-0.24, -0.66], [-0.46, -0.44]]);
      fillStroke(ctx, p.fill, p.mid, 1.4);
      // Wing tips
      poly(ctx, [[-0.66, -0.78], [-0.14, -0.94], [-0.34, -0.64]]);
      fillStroke(ctx, p.accent, p.stroke, 1.1);
    },

    // --- DWARVES ---
    iron_shieldwall: function (ctx, p) {
      // Stout armored dwarf torso behind shield
      poly(ctx, [[-0.68, 0.68], [-0.72, -0.14], [0.06, -0.14], [0.06, 0.68]]);
      fillStroke(ctx, p.core, p.stroke, 1.5);
      // Horned dwarf helm
      poly(ctx, [[-0.66, -0.48], [-0.48, -0.74], [-0.26, -0.52], [-0.04, -0.74], [0.08, -0.42], [0.02, -0.16], [-0.62, -0.16]]);
      fillStroke(ctx, p.fill, p.mid, 1.4);
      // Thick forked geometric beard
      poly(ctx, [[-0.52, -0.16], [-0.08, -0.16], [-0.14, 0.34], [-0.30, 0.18], [-0.46, 0.34]]);
      fillStroke(ctx, p.accent, p.stroke, 1.1);
      // Massive hexagonal tower shield in front
      poly(ctx, [[0.10, -0.58], [0.58, -0.46], [0.70, 0.12], [0.52, 0.72], [0.10, 0.68]]);
      fillStroke(ctx, p.fill, p.stroke, 1.8);
      // Glowing rune chevron on shield
      ctx.beginPath();
      ctx.moveTo(0.28, -0.22);
      ctx.lineTo(0.48, 0.08);
      ctx.lineTo(0.28, 0.38);
      fillStroke(ctx, null, p.accent, 1.5);
    },

    runic_cannoneers: function (ctx, p) {
      // Stout gunner silhouette behind cannon
      poly(ctx, [[-0.86, 0.66], [-0.88, -0.26], [-0.44, -0.42], [-0.34, 0.66]]);
      fillStroke(ctx, p.core, p.stroke, 1.4);
      // Gun carriage & wheel
      poly(ctx, [[-0.44, 0.56], [-0.26, 0.18], [0.46, 0.24], [0.36, 0.62]]);
      fillStroke(ctx, p.core, p.mid, 1.4);
      poly(ctx, [[-0.18, 0.52], [0.04, 0.30], [0.26, 0.52], [0.04, 0.74]]);
      fillStroke(ctx, p.fill, p.stroke, 1.4);
      // Thick flared polygonal cannon barrel
      poly(ctx, [[-0.36, -0.06], [0.84, -0.34], [0.92, 0.08], [-0.30, 0.22]]);
      fillStroke(ctx, p.fill, p.stroke, 1.7);
      // Glowing rune bands on barrel
      ctx.beginPath();
      ctx.moveTo(0.18, -0.18);
      ctx.lineTo(0.24, 0.14);
      ctx.moveTo(0.54, -0.26);
      ctx.lineTo(0.60, 0.10);
      fillStroke(ctx, null, p.accent, 1.6);
    },

    gyro_bomber: function (ctx, p) {
      // Spinning top rotor blades
      poly(ctx, [[-0.92, -0.68], [0.92, -0.68], [0.68, -0.56], [-0.68, -0.56]]);
      fillStroke(ctx, p.accent, p.mid, 1.2);
      ctx.beginPath();
      ctx.moveTo(0.0, -0.62);
      ctx.lineTo(0.0, -0.26);
      fillStroke(ctx, null, p.stroke, 1.8);
      // Bulky geometric fuselage + tail fin
      poly(ctx, [[-0.86, -0.26], [-0.66, -0.44], [-0.52, -0.14], [0.34, -0.26], [0.84, -0.02], [0.64, 0.34], [-0.46, 0.32], [-0.82, 0.08]]);
      fillStroke(ctx, p.core, p.stroke, 1.6);
      // Domed glowing cockpit
      poly(ctx, [[0.06, -0.26], [0.44, -0.28], [0.58, -0.02], [0.06, -0.02]]);
      fillStroke(ctx, p.fill, p.accent, 1.3);
      // Slung burning bomb underneath
      poly(ctx, [[-0.14, 0.36], [0.34, 0.36], [0.48, 0.56], [0.30, 0.72], [-0.14, 0.72], [-0.26, 0.54]]);
      fillStroke(ctx, p.fill, p.mid, 1.4);
    },

    // --- LIZARDMEN ---
    saurus_warriors: function (ctx, p) {
      // Sweeping tail
      poly(ctx, [[-0.92, 0.58], [-0.46, 0.24], [-0.36, 0.54]]);
      fillStroke(ctx, p.core, p.mid, 1.3);
      // Broad reptilian torso
      poly(ctx, [[-0.48, 0.68], [-0.44, -0.12], [0.18, -0.16], [0.24, 0.68]]);
      fillStroke(ctx, p.core, p.stroke, 1.5);
      // Crested saurus head & snout
      poly(ctx, [[-0.58, -0.58], [-0.24, -0.68], [0.04, -0.48], [0.48, -0.42], [0.36, -0.16], [-0.38, -0.14]]);
      fillStroke(ctx, p.fill, p.mid, 1.4);
      // Toothed macuahuitl club
      poly(ctx, [[0.36, -0.78], [0.62, -0.68], [0.44, 0.16], [0.24, 0.08]]);
      fillStroke(ctx, p.accent, p.stroke, 1.3);
      // Tribal notched shield
      poly(ctx, [[0.18, 0.02], [0.64, 0.14], [0.54, 0.62], [0.14, 0.52]]);
      fillStroke(ctx, p.fill, p.stroke, 1.4);
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.14, -0.38, 0.12, 0.08);
    },

    raptor_skirmishers: function (ctx, p) {
      // Sleek forward-leaning theropod + balancing tail
      poly(ctx, [[-0.94, -0.14], [-0.38, 0.04], [0.34, -0.14], [0.88, -0.36], [0.68, -0.02], [0.28, 0.18], [0.34, 0.72], [0.10, 0.72], [0.04, 0.30], [-0.28, 0.32], [-0.42, 0.72], [-0.62, 0.72], [-0.38, 0.18]]);
      fillStroke(ctx, p.core, p.stroke, 1.5);
      // Feathered neon crest
      poly(ctx, [[0.24, -0.18], [0.38, -0.62], [0.58, -0.34]]);
      fillStroke(ctx, p.accent, p.mid, 1.2);
      // Skirmisher spear / dart lance
      ctx.beginPath();
      ctx.moveTo(-0.34, -0.44);
      ctx.lineTo(0.84, -0.64);
      fillStroke(ctx, null, p.accent, 1.6);
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.56, -0.26, 0.12, 0.08);
    },

    apex_trex: function (ctx, p) {
      // Giant polygonal Apex T-Rex
      // Heavy sweeping tail + muscular body + legs
      poly(ctx, [
        [-0.96, 0.18], [-0.46, -0.18], [0.14, -0.36], [0.32, 0.16],
        [0.44, 0.78], [0.14, 0.78], [0.04, 0.38],
        [-0.24, 0.42], [-0.34, 0.78], [-0.58, 0.78], [-0.46, 0.24]
      ]);
      fillStroke(ctx, p.core, p.stroke, 1.8);
      // Dorsal ridge spikes
      poly(ctx, [[-0.54, -0.14], [-0.38, -0.38], [-0.20, -0.24], [-0.04, -0.52], [0.14, -0.34]]);
      fillStroke(ctx, p.accent, p.mid, 1.3);
      // Massive open blocky jaw
      poly(ctx, [
        [0.08, -0.38], [0.36, -0.78], [0.94, -0.66], [0.88, -0.36],
        [0.48, -0.34], [0.86, -0.16], [0.76, 0.04], [0.22, -0.02]
      ]);
      fillStroke(ctx, p.fill, p.stroke, 1.8);
      // Jagged teeth
      ctx.beginPath();
      ctx.moveTo(0.56, -0.36); ctx.lineTo(0.62, -0.24); ctx.lineTo(0.68, -0.36);
      ctx.moveTo(0.74, -0.36); ctx.lineTo(0.80, -0.24); ctx.lineTo(0.86, -0.36);
      fillStroke(ctx, null, p.accent, 1.4);
      // Glowing eye
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.46, -0.62, 0.14, 0.10);
    },

    // --- VAMPIRES ---
    blood_thralls: function (ctx, p) {
      // Ragged billowing cloak
      poly(ctx, [[-0.68, 0.68], [-0.42, -0.28], [0.18, -0.24], [0.12, 0.68], [-0.18, 0.50], [-0.42, 0.70]]);
      fillStroke(ctx, p.core, p.stroke, 1.4);
      // Hunched feral head
      poly(ctx, [[-0.24, -0.58], [0.22, -0.58], [0.32, -0.22], [-0.18, -0.22]]);
      fillStroke(ctx, p.fill, p.mid, 1.3);
      // Outstretched clawed arms lunging forward
      poly(ctx, [[0.14, -0.18], [0.78, -0.24], [0.56, 0.02], [0.74, 0.16], [0.16, 0.18]]);
      fillStroke(ctx, p.accent, p.stroke, 1.3);
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.08, -0.46, 0.14, 0.09);
    },

    crimson_flankers: function (ctx, p) {
      // Sweeping aristocratic cloak & high collar
      poly(ctx, [[-0.86, 0.64], [-0.52, -0.44], [-0.18, -0.66], [0.18, -0.34], [0.26, 0.68], [-0.28, 0.54]]);
      fillStroke(ctx, p.core, p.stroke, 1.5);
      // Sleek head inside collar
      poly(ctx, [[-0.22, -0.58], [0.16, -0.62], [0.26, -0.28], [-0.14, -0.26]]);
      fillStroke(ctx, p.fill, p.mid, 1.3);
      // Twin curved crimson sabers
      poly(ctx, [[0.16, -0.12], [0.88, -0.48], [0.72, -0.14], [0.20, 0.06]]);
      fillStroke(ctx, p.accent, p.stroke, 1.3);
      poly(ctx, [[0.14, 0.14], [0.82, 0.42], [0.56, 0.48], [0.12, 0.28]]);
      fillStroke(ctx, p.fill, p.mid, 1.2);
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.06, -0.46, 0.12, 0.08);
    },

    crimson_dreadlord: function (ctx, p) {
      // Unfurled spiked bat-wing mantle
      poly(ctx, [
        [-0.96, -0.54], [-0.42, -0.78], [-0.08, -0.26],
        [0.42, -0.76], [0.82, -0.48], [0.54, 0.08],
        [-0.10, 0.20], [-0.74, 0.18]
      ]);
      fillStroke(ctx, p.fill, p.mid, 1.5);
      // Regal armored torso
      poly(ctx, [[-0.36, 0.76], [-0.28, -0.34], [0.24, -0.34], [0.34, 0.76]]);
      fillStroke(ctx, p.core, p.stroke, 1.6);
      // Horned crown & head
      poly(ctx, [[-0.24, -0.74], [-0.08, -0.54], [0.06, -0.78], [0.22, -0.54], [0.18, -0.28], [-0.20, -0.28]]);
      fillStroke(ctx, p.core, p.accent, 1.4);
      // Massive glowing crimson greatsword
      poly(ctx, [[0.24, -0.02], [0.96, -0.34], [0.82, -0.04], [0.26, 0.16]]);
      fillStroke(ctx, p.accent, p.stroke, 1.4);
      ctx.fillStyle = p.eye;
      ctx.fillRect(-0.02, -0.46, 0.16, 0.09);
    },

    // --- UNDEAD ---
    skeleton_levy: function (ctx, p) {
      // Angular skull
      poly(ctx, [[-0.26, -0.68], [0.18, -0.68], [0.26, -0.36], [0.12, -0.20], [-0.18, -0.20]]);
      fillStroke(ctx, p.fill, p.stroke, 1.4);
      // Ribcage torso & legs
      poly(ctx, [[-0.24, -0.16], [0.16, -0.16], [0.08, 0.34], [0.24, 0.70], [0.02, 0.70], [-0.06, 0.38], [-0.16, 0.70], [-0.36, 0.70], [-0.18, 0.34]]);
      fillStroke(ctx, p.core, p.stroke, 1.4);
      // Rib lines
      ctx.beginPath();
      ctx.moveTo(-0.18, -0.02); ctx.lineTo(0.12, -0.02);
      ctx.moveTo(-0.16, 0.14); ctx.lineTo(0.10, 0.14);
      fillStroke(ctx, null, p.mid, 1.3);
      // Round notched shield + jagged sword
      poly(ctx, [[0.18, -0.08], [0.56, 0.02], [0.62, 0.38], [0.34, 0.56], [0.14, 0.36]]);
      fillStroke(ctx, p.core, p.stroke, 1.4);
      poly(ctx, [[0.14, -0.22], [0.76, -0.66], [0.64, -0.36], [0.22, -0.10]]);
      fillStroke(ctx, p.accent, p.stroke, 1.2);
    },

    necromancer_coven: function (ctx, p) {
      // Pointed hooded robe
      poly(ctx, [[-0.58, 0.72], [-0.34, -0.28], [-0.46, -0.62], [0.06, -0.82], [0.28, -0.36], [0.32, 0.72], [0.04, 0.58], [-0.26, 0.72]]);
      fillStroke(ctx, p.core, p.stroke, 1.5);
      // Shadowed face with glowing eye-slits
      poly(ctx, [[-0.14, -0.56], [0.20, -0.54], [0.18, -0.26], [-0.14, -0.26]]);
      fillStroke(ctx, '#0B0D14', p.mid, 1.2);
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.02, -0.44, 0.12, 0.08);
      // Crooked skull staff
      ctx.beginPath();
      ctx.moveTo(0.46, 0.74);
      ctx.lineTo(0.56, -0.46);
      ctx.lineTo(0.76, -0.64);
      fillStroke(ctx, null, p.stroke, 1.8);
      // Floating arcane orb at staff top
      poly(ctx, [[0.62, -0.78], [0.84, -0.66], [0.68, -0.46], [0.46, -0.58]]);
      fillStroke(ctx, p.accent, p.mid, 1.3);
    },

    bone_dragon: function (ctx, p) {
      // Vast skeletal bat wings with geometric struts
      poly(ctx, [[-0.86, -0.78], [-0.18, -0.88], [0.18, -0.32], [-0.36, -0.14], [-0.74, -0.38]]);
      fillStroke(ctx, p.fill, p.mid, 1.6);
      ctx.beginPath();
      ctx.moveTo(-0.18, -0.88); ctx.lineTo(-0.36, -0.14);
      ctx.moveTo(-0.56, -0.82); ctx.lineTo(-0.54, -0.24);
      fillStroke(ctx, null, p.stroke, 1.3);
      // Segmented rib-spine & barbed tail
      poly(ctx, [[-0.96, 0.56], [-0.52, 0.16], [0.22, -0.06], [0.36, 0.42], [-0.28, 0.48], [-0.74, 0.72]]);
      fillStroke(ctx, p.core, p.stroke, 1.7);
      // Horned dragon skull
      poly(ctx, [[0.14, -0.18], [0.36, -0.56], [0.94, -0.34], [0.76, -0.04], [0.90, 0.16], [0.34, 0.18]]);
      fillStroke(ctx, p.fill, p.stroke, 1.8);
      // Horn spikes & glowing socket
      poly(ctx, [[0.18, -0.46], [-0.08, -0.74], [0.34, -0.56]]);
      fillStroke(ctx, p.accent, p.stroke, 1.3);
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.48, -0.36, 0.16, 0.11);
    },

    // --- FAE ---
    glade_archers: function (ctx, p) {
      // Swept-back delicate butterfly/leaf wings
      poly(ctx, [[-0.86, -0.58], [-0.24, -0.26], [-0.72, 0.16], [-0.24, 0.12]]);
      fillStroke(ctx, p.fill, p.mid, 1.3);
      // Slender archer body
      poly(ctx, [[-0.28, 0.68], [-0.20, -0.22], [0.16, -0.22], [0.24, 0.68]]);
      fillStroke(ctx, p.core, p.stroke, 1.4);
      // Antler-crested head
      poly(ctx, [[-0.26, -0.68], [-0.08, -0.46], [0.14, -0.68], [0.16, -0.24], [-0.18, -0.24]]);
      fillStroke(ctx, p.fill, p.stroke, 1.3);
      // Tall curved neon longbow + glowing arrow
      ctx.beginPath();
      ctx.moveTo(0.42, -0.68);
      ctx.quadraticCurveTo(0.84, 0.0, 0.42, 0.68);
      fillStroke(ctx, null, p.stroke, 1.8);
      ctx.beginPath();
      ctx.moveTo(0.10, -0.02);
      ctx.lineTo(0.94, -0.02);
      fillStroke(ctx, null, p.accent, 1.6);
    },

    briar_tricksters: function (ctx, p) {
      // Twin sharp fae butterfly wings
      poly(ctx, [[-0.90, -0.64], [-0.16, -0.18], [-0.82, 0.34], [-0.22, 0.22]]);
      fillStroke(ctx, p.fill, p.mid, 1.4);
      // Agile torso
      poly(ctx, [[-0.24, 0.68], [-0.22, -0.24], [0.22, -0.20], [0.12, 0.68]]);
      fillStroke(ctx, p.core, p.stroke, 1.4);
      // Horned fae mask
      poly(ctx, [[-0.22, -0.62], [0.02, -0.44], [0.26, -0.64], [0.20, -0.24], [-0.18, -0.24]]);
      fillStroke(ctx, p.fill, p.stroke, 1.3);
      // Dual curved thorn-daggers
      poly(ctx, [[0.18, -0.18], [0.84, -0.52], [0.56, -0.04]]);
      fillStroke(ctx, p.accent, p.stroke, 1.3);
      poly(ctx, [[0.14, 0.16], [0.82, 0.38], [0.48, 0.44]]);
      fillStroke(ctx, p.accent, p.mid, 1.2);
    },

    fae_monarch: function (ctx, p) {
      // Grand layered prism-butterfly wings
      poly(ctx, [[-0.94, -0.64], [-0.16, -0.18], [-0.86, 0.52], [-0.18, 0.32]]);
      fillStroke(ctx, p.fill, p.mid, 1.6);
      poly(ctx, [[-0.70, -0.82], [-0.08, -0.28], [-0.56, 0.10]]);
      fillStroke(ctx, p.core, p.accent, 1.3);
      // Regal monarch silhouette
      poly(ctx, [[-0.26, 0.78], [-0.20, -0.32], [0.22, -0.32], [0.28, 0.78]]);
      fillStroke(ctx, p.core, p.stroke, 1.6);
      // Grand symmetrical antler crown
      poly(ctx, [[-0.38, -0.88], [-0.18, -0.56], [0.02, -0.86], [0.22, -0.56], [0.42, -0.88], [0.22, -0.32], [-0.18, -0.32]]);
      fillStroke(ctx, p.fill, p.accent, 1.4);
      // Floating crescent moon-bow
      ctx.beginPath();
      ctx.moveTo(0.46, -0.62);
      ctx.quadraticCurveTo(0.96, 0.0, 0.46, 0.62);
      fillStroke(ctx, null, p.accent, 2.0);
    },

    // --- CHAOS ---
    hellborn_reavers: function (ctx, p) {
      // Broad spiked-pauldron berserker torso
      poly(ctx, [[-0.56, -0.22], [-0.42, 0.68], [0.26, 0.68], [0.40, -0.22], [0.18, -0.36], [-0.34, -0.36]]);
      fillStroke(ctx, p.core, p.stroke, 1.5);
      // Massive curved demon horns & head
      poly(ctx, [[-0.58, -0.78], [-0.26, -0.52], [-0.10, -0.64], [0.14, -0.52], [0.42, -0.78], [0.22, -0.28], [-0.32, -0.28]]);
      fillStroke(ctx, p.fill, p.mid, 1.4);
      // Huge jagged double-bladed cleaver raised high
      poly(ctx, [[0.34, -0.84], [0.90, -0.58], [0.76, -0.02], [0.36, -0.18]]);
      fillStroke(ctx, p.accent, p.stroke, 1.5);
      ctx.beginPath();
      ctx.moveTo(0.30, 0.44); ctx.lineTo(0.54, -0.68);
      fillStroke(ctx, null, p.stroke, 1.8);
      ctx.fillStyle = p.eye;
      ctx.fillRect(-0.08, -0.46, 0.16, 0.09);
    },

    cinder_hounds: function (ctx, p) {
      // Low-slung ferocious four-legged demonic hound
      poly(ctx, [
        [-0.90, 0.08], [-0.52, -0.10], [0.34, -0.16], [0.88, -0.32],
        [0.64, 0.04], [0.84, 0.16], [0.46, 0.24], [0.68, 0.72],
        [0.42, 0.72], [0.28, 0.34], [-0.32, 0.34], [-0.52, 0.72],
        [-0.76, 0.72], [-0.56, 0.22]
      ]);
      fillStroke(ctx, p.core, p.stroke, 1.6);
      // Spiked spine ridge + horns
      poly(ctx, [[-0.48, -0.10], [-0.28, -0.46], [-0.04, -0.14], [0.18, -0.52], [0.38, -0.16], [0.52, -0.56], [0.66, -0.24]]);
      fillStroke(ctx, p.fill, p.accent, 1.3);
      ctx.fillStyle = p.eye;
      ctx.fillRect(0.54, -0.18, 0.14, 0.09);
    },

    abyssal_behemoth: function (ctx, p) {
      // Towering horned juggernaut body
      poly(ctx, [
        [-0.74, -0.36], [-0.54, 0.78], [-0.14, 0.78], [-0.04, 0.38],
        [0.14, 0.38], [0.24, 0.78], [0.58, 0.78], [0.64, -0.32],
        [0.26, -0.54], [-0.36, -0.54]
      ]);
      fillStroke(ctx, p.core, p.stroke, 1.9);
      // Colossal outward-curving ram/demon horns
      poly(ctx, [[-0.92, -0.68], [-0.42, -0.84], [-0.14, -0.52], [0.22, -0.52], [0.52, -0.84], [0.86, -0.64], [0.36, -0.34], [-0.34, -0.34]]);
      fillStroke(ctx, p.fill, p.mid, 1.6);
      // Glowing magenta magma-rift chest core
      poly(ctx, [[-0.16, -0.16], [0.06, -0.32], [0.26, -0.16], [0.06, 0.16]]);
      fillStroke(ctx, p.accent, p.stroke, 1.4);
      // Titanic spiked war-maul
      poly(ctx, [[0.56, -0.66], [0.96, -0.52], [0.92, 0.04], [0.56, -0.06]]);
      fillStroke(ctx, p.fill, p.accent, 1.6);
      ctx.fillStyle = p.eye;
      ctx.fillRect(-0.14, -0.50, 0.14, 0.10);
      ctx.fillRect(0.10, -0.50, 0.14, 0.10);
    },

    // --- CLOCKWORK ---
    brass_phalanx: function (ctx, p) {
      // Geometric armored automaton body
      poly(ctx, [[-0.56, 0.68], [-0.52, -0.22], [0.10, -0.22], [0.14, 0.68]]);
      fillStroke(ctx, p.core, p.stroke, 1.5);
      // Toothed gear-crest helm
      poly(ctx, [[-0.48, -0.56], [-0.32, -0.74], [-0.18, -0.58], [-0.04, -0.74], [0.08, -0.54], [0.04, -0.22], [-0.46, -0.22]]);
      fillStroke(ctx, p.fill, p.mid, 1.4);
      // Hexagonal interlocking energy shield
      poly(ctx, [[0.14, -0.46], [0.56, -0.34], [0.68, 0.10], [0.54, 0.62], [0.14, 0.54]]);
      fillStroke(ctx, p.fill, p.stroke, 1.7);
      // Rigid halberd pike
      ctx.beginPath();
      ctx.moveTo(-0.08, 0.58); ctx.lineTo(0.84, -0.74);
      fillStroke(ctx, null, p.accent, 1.7);
      ctx.fillStyle = p.eye;
      ctx.fillRect(-0.28, -0.44, 0.18, 0.08);
    },

    voltaic_teslas: function (ctx, p) {
      // Angular construct chassis + biped legs
      poly(ctx, [[-0.46, 0.70], [-0.32, 0.22], [-0.54, -0.26], [0.16, -0.28], [0.22, 0.22], [0.34, 0.70], [0.10, 0.70], [-0.04, 0.30], [-0.22, 0.70]]);
      fillStroke(ctx, p.core, p.stroke, 1.5);
      // Tall coiled Tesla spire on back
      poly(ctx, [[-0.64, -0.82], [-0.36, -0.82], [-0.42, -0.24], [-0.58, -0.24]]);
      fillStroke(ctx, p.fill, p.accent, 1.4);
      ctx.beginPath();
      ctx.moveTo(-0.74, -0.66); ctx.lineTo(-0.26, -0.66);
      ctx.moveTo(-0.70, -0.46); ctx.lineTo(-0.30, -0.46);
      fillStroke(ctx, null, p.mid, 1.5);
      // Arc-emitter rifle crackling forward
      poly(ctx, [[0.06, -0.14], [0.76, -0.14], [0.76, 0.08], [0.06, 0.08]]);
      fillStroke(ctx, p.fill, p.stroke, 1.4);
      ctx.beginPath();
      ctx.moveTo(0.76, -0.04); ctx.lineTo(0.94, -0.22); ctx.lineTo(0.86, 0.02); ctx.lineTo(0.98, 0.18);
      fillStroke(ctx, null, p.accent, 1.5);
    },

    aegis_colossus: function (ctx, p) {
      // Titanic hex-plated war-golem
      poly(ctx, [
        [-0.78, -0.42], [-0.52, -0.68], [0.52, -0.68], [0.78, -0.42],
        [0.64, 0.34], [0.56, 0.78], [0.20, 0.78], [0.12, 0.38],
        [-0.12, 0.38], [-0.20, 0.78], [-0.56, 0.78], [-0.64, 0.34]
      ]);
      fillStroke(ctx, p.core, p.stroke, 1.9);
      // Gear-crest crown & twin gear pauldrons
      poly(ctx, [[-0.28, -0.86], [0.28, -0.86], [0.36, -0.64], [-0.36, -0.64]]);
      fillStroke(ctx, p.fill, p.accent, 1.5);
      // Glowing central diamond reactor core
      poly(ctx, [[0.0, -0.36], [0.26, -0.08], [0.0, 0.22], [-0.26, -0.08]]);
      fillStroke(ctx, p.accent, p.mid, 1.6);
      // Forward tower-aegis arm plate
      poly(ctx, [[0.54, -0.34], [0.92, -0.20], [0.92, 0.42], [0.56, 0.50]]);
      fillStroke(ctx, p.fill, p.stroke, 1.7);
    }
  };

  // Fallback generic silhouette if an unknown unitId is ever requested
  function drawFallbackUnit(ctx, p) {
    poly(ctx, [[0, -0.7], [0.65, 0], [0, 0.7], [-0.65, 0]]);
    fillStroke(ctx, p.fill, p.stroke, 1.6);
  }

  // Render a single offscreen sprite canvas
  function renderSpriteCanvas(unitId, baseColor, size, side, variant) {
    var w = size;
    var h = size;
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');

    var p = makePalette(baseColor, side, variant);
    var drawer = UNIT_DRAWERS[unitId] || drawFallbackUnit;

    ctx.save();
    ctx.translate(w * 0.5, h * 0.54);

    // Subtle hostile halo for enemy units so they stand out instantly against players
    if (p.isEnemy && !p.isFlash) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 42, 85, 0.16)';
      ctx.fill();
      ctx.restore();
    }

    // Subtle golden aura for veterans
    if (p.isVet && !p.isFlash) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.40, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 215, 0, 0.14)';
      ctx.fill();
      ctx.restore();
    }

    // Scale into normalized [-1..1] space with margin for glow and veteran crown
    var scale = size * 0.40;
    ctx.save();
    if (p.isEnemy) {
      ctx.scale(-scale, scale);
    } else {
      ctx.scale(scale, scale);
    }

    // Crisp neon outer glow
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = p.isFlash ? 6 : (p.isVet ? 5 : 4);

    // Wrap drawing with pixel-consistent stroke scaling
    ctx.save();
    drawer({
      beginPath: function () { ctx.beginPath(); },
      closePath: function () { ctx.closePath(); },
      moveTo: function (x, y) { ctx.moveTo(x, y); },
      lineTo: function (x, y) { ctx.lineTo(x, y); },
      quadraticCurveTo: function (a, b, c, d) { ctx.quadraticCurveTo(a, b, c, d); },
      fill: function () { ctx.fill(); },
      stroke: function () { ctx.stroke(); },
      fillRect: function (x, y, rw, rh) { ctx.fillRect(x, y, rw, rh); },
      set fillStyle(v) { ctx.fillStyle = v; },
      set strokeStyle(v) { ctx.strokeStyle = v; },
      set lineWidth(v) { ctx.lineWidth = v / scale; },
      set lineJoin(v) { ctx.lineJoin = v; },
      set lineCap(v) { ctx.lineCap = v; }
    }, p);
    ctx.restore();
    ctx.restore();

    // Veteran gleaming gold crown chevron at top
    if (p.isVet) {
      ctx.save();
      var cy = -h * 0.41;
      var cw = Math.max(5, Math.round(size * 0.16));
      var ch = Math.max(3, Math.round(size * 0.10));
      ctx.shadowColor = p.isFlash ? '#FFFFFF' : '#FFD700';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.moveTo(-cw, cy + ch);
      ctx.lineTo(-cw * 0.85, cy - ch * 0.4);
      ctx.lineTo(-cw * 0.35, cy + ch * 0.2);
      ctx.lineTo(0, cy - ch);
      ctx.lineTo(cw * 0.35, cy + ch * 0.2);
      ctx.lineTo(cw * 0.85, cy - ch * 0.4);
      ctx.lineTo(cw, cy + ch);
      ctx.closePath();
      ctx.fillStyle = p.isFlash ? '#FFFFFF' : '#FFD700';
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    return {
      canvas: canvas,
      w: w,
      h: h,
      anchorX: Math.floor(w * 0.5),
      anchorY: Math.floor(h * 0.60)
    };
  }

  function sizeForUnit(unitId, unitObj) {
    if (DEFAULT_UNIT_META[unitId]) return DEFAULT_UNIT_META[unitId].size;
    var mass = unitObj && unitObj.mass ? unitObj.mass : 2;
    if (mass >= 8) return 56;
    if (mass >= 5) return 46;
    if (mass >= 4) return 38;
    if (mass >= 2) return 34;
    return 28;
  }

  // =========================================================================
  // PUBLIC API: init(factions, units)
  // =========================================================================
  function init(factions, units) {
    spriteCache = {};
    factionColors = {};

    // Seed defaults first
    var fKey;
    for (fKey in DEFAULT_FACTION_COLORS) {
      if (Object.prototype.hasOwnProperty.call(DEFAULT_FACTION_COLORS, fKey)) {
        factionColors[fKey] = DEFAULT_FACTION_COLORS[fKey];
      }
    }

    // Ingest factions (supports Array or Object map)
    if (Array.isArray(factions)) {
      for (var i = 0; i < factions.length; i++) {
        var f = factions[i];
        if (f && f.id && f.color) factionColors[f.id] = f.color;
      }
    } else if (factions && typeof factions === 'object') {
      for (fKey in factions) {
        if (Object.prototype.hasOwnProperty.call(factions, fKey)) {
          var fv = factions[fKey];
          if (fv && fv.color) factionColors[fKey] = fv.color;
          else if (typeof fv === 'string') factionColors[fKey] = fv;
        }
      }
    }

    // Build normalized unit list
    var unitList = [];
    var seen = {};
    if (Array.isArray(units)) {
      for (var u = 0; u < units.length; u++) {
        if (units[u] && units[u].id) {
          unitList.push(units[u]);
          seen[units[u].id] = true;
        }
      }
    } else if (units && typeof units === 'object') {
      for (var uKey in units) {
        if (Object.prototype.hasOwnProperty.call(units, uKey)) {
          var uv = units[uKey];
          var id = (uv && uv.id) || uKey;
          unitList.push(uv || { id: id });
          seen[id] = true;
        }
      }
    }

    // Ensure all 24 canonical units are always cached even if omitted
    for (var defId in DEFAULT_UNIT_META) {
      if (Object.prototype.hasOwnProperty.call(DEFAULT_UNIT_META, defId) && !seen[defId]) {
        unitList.push({
          id: defId,
          factionId: DEFAULT_UNIT_META[defId].factionId,
          mass: DEFAULT_UNIT_META[defId].mass
        });
      }
    }

    // Pre-render all combinations
    for (var k = 0; k < unitList.length; k++) {
      var unit = unitList[k];
      var uid = unit.id;
      var fid = unit.factionId || (DEFAULT_UNIT_META[uid] && DEFAULT_UNIT_META[uid].factionId) || 'clockwork';
      var color = factionColors[fid] || DEFAULT_FACTION_COLORS[fid] || '#00E5FF';
      var sz = sizeForUnit(uid, unit);

      for (var s = 0; s < SIDES.length; s++) {
        for (var v = 0; v < VARIANTS.length; v++) {
          var cacheKey = uid + '|' + SIDES[s] + '|' + VARIANTS[v];
          spriteCache[cacheKey] = renderSpriteCanvas(uid, color, sz, SIDES[s], VARIANTS[v]);
        }
      }
    }

    initialized = true;
  }

  // =========================================================================
  // PUBLIC API: getSprite(unitId, side, variant)
  // =========================================================================
  function getSprite(unitId, side, variant) {
    if (!initialized) {
      init(null, null);
    }
    var s = side === 'enemy' ? 'enemy' : 'player';
    var v = variant || 'normal';
    var key = unitId + '|' + s + '|' + v;
    if (spriteCache[key]) return spriteCache[key];

    // Lazy fallback if an expansion unit is requested dynamically
    var meta = DEFAULT_UNIT_META[unitId];
    var color = (meta && (factionColors[meta.factionId] || DEFAULT_FACTION_COLORS[meta.factionId])) || '#00E5FF';
    var sz = meta ? meta.size : 32;
    spriteCache[key] = renderSpriteCanvas(unitId, color, sz, s, v);
    return spriteCache[key];
  }

  // =========================================================================
  // PUBLIC API: drawBattlefield(ctx, w, h, terrainId, time)
  // =========================================================================
  function drawBattlefield(ctx, w, h, terrainId, time) {
    var t = (time || 0) * 0.001;
    var pulse = 0.5 + 0.5 * Math.sin(t * 2.4);

    // 1. Dark Obsidian #0B0D14 backdrop
    ctx.fillStyle = '#0B0D14';
    ctx.fillRect(0, 0, w, h);

    // Subtle deep tactical radial vignette
    var grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.12, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    grad.addColorStop(0, 'rgba(20, 28, 48, 0.34)');
    grad.addColorStop(1, 'rgba(5, 6, 10, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 2. Darwinia-style glowing low-poly wireframe contour grid
    var cols = 18;
    var rows = 10;
    var dx = w / cols;
    var dy = h / rows;

    // Subtle low-poly elevation warp (deterministic contour waves)
    function gridPt(c, r) {
      var x = c * dx;
      var y = r * dy;
      var warp = Math.sin(c * 0.65 + r * 0.45) * 4.5 + Math.cos(c * 0.35 - r * 0.7) * 3.0;
      if (terrainId === 'high_ground' && (c <= 4 || c >= cols - 4)) {
        warp -= 7.0;
      }
      return { x: x, y: y + (r === 0 || r === rows ? 0 : warp) };
    }

    ctx.save();
    ctx.lineWidth = 1;

    // Horizontal & vertical contour wireframe lines
    ctx.strokeStyle = 'rgba(0, 210, 255, 0.13)';
    ctx.beginPath();
    var r, c, p0, p1;
    for (r = 0; r <= rows; r++) {
      for (c = 0; c < cols; c++) {
        p0 = gridPt(c, r);
        p1 = gridPt(c + 1, r);
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
      }
    }
    for (c = 0; c <= cols; c++) {
      for (r = 0; r < rows; r++) {
        p0 = gridPt(c, r);
        p1 = gridPt(c, r + 1);
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
      }
    }
    ctx.stroke();

    // Subtle diagonal low-poly triangulation facets
    ctx.strokeStyle = 'rgba(65, 115, 255, 0.055)';
    ctx.beginPath();
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        if ((r + c) % 2 === 0) {
          p0 = gridPt(c, r);
          p1 = gridPt(c + 1, r + 1);
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
        }
      }
    }
    ctx.stroke();

    // Center tactical battle line (dashed subtle cyan)
    ctx.save();
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 10);
    ctx.lineTo(w * 0.5, h - 10);
    ctx.stroke();
    ctx.restore();

    // Subtle glowing grid nodes
    ctx.fillStyle = 'rgba(0, 229, 255, 0.24)';
    for (r = 1; r < rows; r += 2) {
      for (c = 1; c < cols; c += 2) {
        p0 = gridPt(c, r);
        ctx.fillRect(p0.x - 1, p0.y - 1, 2, 2);
      }
    }

    // 3. Terrain-Specific Neon Overlays
    if (terrainId === 'narrow_bridge') {
      drawNarrowBridge(ctx, w, h, pulse);
    } else if (terrainId === 'high_ground') {
      drawHighGround(ctx, w, h, pulse);
    } else if (terrainId === 'cursed_mire') {
      drawCursedMire(ctx, w, h, t, pulse);
    } else {
      drawOpenPlains(ctx, w, h, pulse);
    }

    ctx.restore();
  }

  function drawOpenPlains(ctx, w, h, pulse) {
    // Clean wide flanking-lane chevrons along top and bottom + center diamond
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 229, 255, ' + (0.14 + pulse * 0.08).toFixed(3) + ')';
    ctx.lineWidth = 1.4;
    var lanes = [h * 0.12, h * 0.88];
    for (var i = 0; i < lanes.length; i++) {
      var ly = lanes[i];
      for (var k = 0; k < 5; k++) {
        var cx = w * (0.22 + k * 0.14);
        ctx.beginPath();
        ctx.moveTo(cx - 8, ly - 6);
        ctx.lineTo(cx + 4, ly);
        ctx.lineTo(cx - 8, ly + 6);
        ctx.stroke();
      }
    }
    // Center tactical diamond
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.42);
    ctx.lineTo(w * 0.5 + 36, h * 0.5);
    ctx.lineTo(w * 0.5, h * 0.58);
    ctx.lineTo(w * 0.5 - 36, h * 0.5);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.22)';
    ctx.stroke();
    ctx.restore();
  }

  function drawNarrowBridge(ctx, w, h, pulse) {
    var x1 = w * 0.38;
    var x2 = w * 0.62;
    var bridgeTop = h * 0.31;
    var bridgeBot = h * 0.69;

    ctx.save();

    // Abyssal chasm voids (top & bottom)
    ctx.fillStyle = 'rgba(4, 3, 8, 0.88)';
    ctx.fillRect(x1, 0, x2 - x1, bridgeTop);
    ctx.fillRect(x1, bridgeBot, x2 - x1, h - bridgeBot);

    // Chasm diagonal hazard wireframe lines
    ctx.strokeStyle = 'rgba(255, 42, 85, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    var step = 18;
    var x;
    for (x = x1; x < x2; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(Math.min(x2, x + 28), bridgeTop);
      ctx.moveTo(x, bridgeBot);
      ctx.lineTo(Math.min(x2, x + 28), h);
    }
    ctx.stroke();

    // Glowing chasm wall borders
    ctx.strokeStyle = 'rgba(255, 42, 85, ' + (0.65 + pulse * 0.25).toFixed(3) + ')';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x1, 1, x2 - x1, bridgeTop - 1);
    ctx.strokeRect(x1, bridgeBot, x2 - x1, h - bridgeBot - 1);

    // Glowing bridge deck
    ctx.fillStyle = 'rgba(0, 229, 255, 0.08)';
    ctx.fillRect(x1, bridgeTop, x2 - x1, bridgeBot - bridgeTop);

    // Bridge deck ribs
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.26)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (x = x1 + 16; x < x2; x += 22) {
      ctx.moveTo(x, bridgeTop + 4);
      ctx.lineTo(x, bridgeBot - 4);
    }
    ctx.stroke();

    // Bridge neon guardrails
    ctx.strokeStyle = 'rgba(255, 184, 0, ' + (0.7 + pulse * 0.25).toFixed(3) + ')';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x1 - 10, bridgeTop);
    ctx.lineTo(x2 + 10, bridgeTop);
    ctx.moveTo(x1 - 10, bridgeBot);
    ctx.lineTo(x2 + 10, bridgeBot);
    ctx.stroke();

    ctx.restore();
  }

  function drawHighGround(ctx, w, h, pulse) {
    var ridgeW = w * 0.26;
    var alphaFill = 0.08 + pulse * 0.04;
    var alphaLine = 0.45 + pulse * 0.25;

    ctx.save();

    // Left elevated ridge (Player backline)
    ctx.fillStyle = 'rgba(255, 184, 0, ' + alphaFill.toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.06);
    ctx.lineTo(ridgeW, h * 0.12);
    ctx.lineTo(ridgeW + 18, h * 0.5);
    ctx.lineTo(ridgeW, h * 0.88);
    ctx.lineTo(0, h * 0.94);
    ctx.closePath();
    ctx.fill();

    // Stacked contour step lines (Left)
    ctx.strokeStyle = 'rgba(255, 184, 0, ' + alphaLine.toFixed(3) + ')';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 184, 0, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.12);
    ctx.lineTo(ridgeW - 22, h * 0.17);
    ctx.lineTo(ridgeW - 6, h * 0.5);
    ctx.lineTo(ridgeW - 22, h * 0.83);
    ctx.lineTo(0, h * 0.88);
    ctx.stroke();

    // Right elevated ridge (Enemy backline)
    ctx.fillStyle = 'rgba(255, 184, 0, ' + alphaFill.toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(w, h * 0.06);
    ctx.lineTo(w - ridgeW, h * 0.12);
    ctx.lineTo(w - ridgeW - 18, h * 0.5);
    ctx.lineTo(w - ridgeW, h * 0.88);
    ctx.lineTo(w, h * 0.94);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 184, 0, ' + alphaLine.toFixed(3) + ')';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 184, 0, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w, h * 0.12);
    ctx.lineTo(w - ridgeW + 22, h * 0.17);
    ctx.lineTo(w - ridgeW + 6, h * 0.5);
    ctx.lineTo(w - ridgeW + 22, h * 0.83);
    ctx.lineTo(w, h * 0.88);
    ctx.stroke();

    // Subtle upward elevation chevrons on both ridges
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.36)';
    ctx.lineWidth = 1.5;
    var xs = [ridgeW * 0.45, w - ridgeW * 0.45];
    var ys = [h * 0.26, h * 0.5, h * 0.74];
    for (var i = 0; i < xs.length; i++) {
      for (var j = 0; j < ys.length; j++) {
        ctx.beginPath();
        ctx.moveTo(xs[i] - 8, ys[j] + 4);
        ctx.lineTo(xs[i], ys[j] - 5);
        ctx.lineTo(xs[i] + 8, ys[j] + 4);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawCursedMire(ctx, w, h, t, pulse) {
    var cx = w * 0.5;
    var cy = h * 0.5;
    var rx = w * 0.24;
    var ry = h * 0.28;

    ctx.save();

    // Irregular low-poly toxic-violet bog polygon across center lane
    var pts = [
      [cx - rx,       cy - ry * 0.45],
      [cx - rx * 0.5, cy - ry * 0.95],
      [cx + rx * 0.2, cy - ry],
      [cx + rx * 0.85,cy - ry * 0.65],
      [cx + rx,       cy + ry * 0.15],
      [cx + rx * 0.65,cy + ry * 0.90],
      [cx - rx * 0.15,cy + ry],
      [cx - rx * 0.85,cy + ry * 0.60]
    ];

    poly(ctx, pts, true);
    ctx.fillStyle = 'rgba(155, 0, 255, ' + (0.14 + pulse * 0.07).toFixed(3) + ')';
    ctx.fill();
    ctx.strokeStyle = 'rgba(210, 60, 255, ' + (0.55 + pulse * 0.28).toFixed(3) + ')';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Inner pulsing toxic wireframe core
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      var ix = cx + (pts[i][0] - cx) * 0.62;
      var iy = cy + (pts[i][1] - cy) * 0.62;
      if (i === 0) ctx.moveTo(ix, iy);
      else ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 0, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(57, 255, 20, ' + (0.24 + pulse * 0.18).toFixed(3) + ')';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Animated pulsing bog ripples
    var bubbles = [
      { ox: -0.35, oy: -0.22, ph: 0.0 },
      { ox:  0.28, oy:  0.18, ph: 1.7 },
      { ox: -0.10, oy:  0.40, ph: 3.1 },
      { ox:  0.42, oy: -0.30, ph: 4.5 }
    ];
    for (var b = 0; b < bubbles.length; b++) {
      var prog = ((t * 0.65 + bubbles[b].ph) % 1);
      var bx = cx + rx * bubbles[b].ox;
      var by = cy + ry * bubbles[b].oy;
      var rad = 4 + prog * 18;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(200, 80, 255, ' + ((1 - prog) * 0.45).toFixed(3) + ')';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.restore();
  }

  // =========================================================================
  // PUBLIC API: getFactionIconSvg(factionId)
  // =========================================================================
  var FACTION_SVGS = {
    goblins:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">' +
      '<polygon points="2,9 11,13 16,6 21,13 30,9 23,20 16,27 9,20" fill="rgba(57,255,20,0.2)" stroke="#39FF14" stroke-width="2" stroke-linejoin="round"/>' +
      '<polygon points="11,16 14,18 11,19" fill="#39FF14"/>' +
      '<polygon points="21,16 18,18 21,19" fill="#39FF14"/>' +
      '<polyline points="12,22 16,24 20,22" fill="none" stroke="#39FF14" stroke-width="1.6"/>' +
      '</svg>',

    vampires:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">' +
      '<polygon points="2,10 10,13 16,6 22,13 30,10 25,21 20,18 16,27 12,18 7,21" fill="rgba(255,42,85,0.22)" stroke="#FF2A55" stroke-width="2" stroke-linejoin="round"/>' +
      '<polygon points="16,12 19,17 16,22 13,17" fill="#FF2A55"/>' +
      '</svg>',

    lizardmen:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">' +
      '<polygon points="6,11 11,5 16,9 21,5 26,11 24,22 16,28 8,22" fill="rgba(0,240,208,0.2)" stroke="#00F0D0" stroke-width="2" stroke-linejoin="round"/>' +
      '<polygon points="11,15 16,19 21,15 16,13" fill="#00F0D0"/>' +
      '<line x1="16" y1="19" x2="16" y2="26" stroke="#00F0D0" stroke-width="1.8"/>' +
      '</svg>',

    dwarves:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">' +
      '<polygon points="6,6 26,6 26,19 16,28 6,19" fill="rgba(255,184,0,0.22)" stroke="#FFB800" stroke-width="2" stroke-linejoin="round"/>' +
      '<polyline points="11,12 16,17 21,12" fill="none" stroke="#FFB800" stroke-width="2" stroke-linecap="round"/>' +
      '<line x1="16" y1="10" x2="16" y2="23" stroke="#FFB800" stroke-width="2"/>' +
      '</svg>',

    undead:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">' +
      '<polygon points="8,9 16,4 24,9 25,19 20,23 20,27 12,27 12,23 7,19" fill="rgba(232,238,245,0.2)" stroke="#E8EEF5" stroke-width="2" stroke-linejoin="round"/>' +
      '<polygon points="10,14 14,14 13,18 10,17" fill="#E8EEF5"/>' +
      '<polygon points="22,14 18,14 19,18 22,17" fill="#E8EEF5"/>' +
      '<line x1="14" y1="23" x2="14" y2="27" stroke="#E8EEF5" stroke-width="1.5"/>' +
      '<line x1="18" y1="23" x2="18" y2="27" stroke="#E8EEF5" stroke-width="1.5"/>' +
      '</svg>',

    fae:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">' +
      '<polygon points="3,8 14,15 5,25 14,20" fill="rgba(0,229,255,0.22)" stroke="#00E5FF" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<polygon points="29,8 18,15 27,25 18,20" fill="rgba(0,229,255,0.22)" stroke="#00E5FF" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<polygon points="16,5 18,16 16,27 14,16" fill="#00E5FF"/>' +
      '</svg>',

    chaos:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">' +
      '<polygon points="16,2 19,11 28,6 22,14 30,16 22,18 28,26 19,21 16,30 13,21 4,26 10,18 2,16 10,14 4,6 13,11" fill="rgba(255,0,255,0.22)" stroke="#FF00FF" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="16" cy="16" r="3.5" fill="#0B0D14" stroke="#FF00FF" stroke-width="1.8"/>' +
      '</svg>',

    clockwork:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">' +
      '<polygon points="13,3 19,3 20,7 24,5 27,8 25,12 29,13 29,19 25,20 27,24 24,27 20,25 19,29 13,29 12,25 8,27 5,24 7,20 3,19 3,13 7,12 5,8 8,5 12,7" fill="rgba(184,199,217,0.2)" stroke="#B8C7D9" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<polygon points="16,10 22,16 16,22 10,16" fill="#0B0D14" stroke="#B8C7D9" stroke-width="2"/>' +
      '</svg>'
  };

  function getFactionIconSvg(factionId) {
    return FACTION_SVGS[factionId] || FACTION_SVGS.clockwork;
  }

  window.NL.Sprites = {
    init: init,
    getSprite: getSprite,
    drawBattlefield: drawBattlefield,
    getFactionIconSvg: getFactionIconSvg
  };
})();
