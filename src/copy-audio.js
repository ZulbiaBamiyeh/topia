/* NEON LEGIONS v1.0 — src/copy-audio.js
 * Tactical copy pack + procedural Web Audio foley. Zero assets, no import/export.
 * Attaches to window.NL.Copy and window.NL.Audio.
 */
(function (global) {
  'use strict';

  var root = global || (typeof window !== 'undefined' ? window : {});
  root.NL = root.NL || {};

  /* ------------------------------------------------------------------ *
   * COPY
   * ------------------------------------------------------------------ */
  var Copy = {
    unitBlurbs: {
      // Goblins
      goblin_spearmen: 'Forty cheap spears, zero self-preservation. Hold the line by being too numerous to kill politely.',
      wolf_riders: 'Fast, mean, and aimed at your archers. Fleeing units and ranged units take +50% damage.',
      doom_diver: 'Catapult loaded with volunteers, allegedly. Every shot is a goblin-shaped morale crater.',
      // Dwarves
      iron_shieldwall: 'A slow wall of grudges and steel. Takes 40% less from the front and stops giants cold.',
      runic_cannoneers: 'Six dwarves, one very long argument with physics. Cannonballs punch through three targets.',
      gyro_bomber: 'Rotor wings, bad ideas, good aim. Ignores terrain and sets your frontline on fire.',
      // Lizardmen
      saurus_warriors: 'Cold-blooded and unbothered. Immune to first-strike morale shock, so go ahead and try to scare them.',
      raptor_skirmishers: 'You will not see them until they are already biting. Ambush from invisibility.',
      apex_trex: 'One very large problem with teeth. Tramples swarms and drains enemy morale every second.',
      // Vampires
      blood_thralls: 'Every swing pays for itself. Siphon heals them for 20% of damage dealt.',
      crimson_flankers: 'Each kill speeds up the next one. +25% attack speed for 4 seconds after every kill.',
      crimson_dreadlord: 'Starts the fight inside your backline and heals 35% every time he finishes someone.',
      // Undead
      skeleton_levy: 'Fearless, brittle, and everywhere. They cannot rout, only get reassembled later.',
      necromancer_coven: 'Every 4 seconds, three more bodies stand up. The bodies do not care whose they were.',
      bone_dragon: 'A cone of rot that halves enemy healing and morale. The funeral comes to you.',
      // Fae
      glade_archers: 'Long-range volleys from very smug elves. Kite back and keep shooting.',
      briar_tricksters: 'Blink, stab, vanish, repeat. Great at ruining a backline before it files a complaint.',
      fae_monarch: 'A glittering sniper with a crown and a piercing volley. Punishes anyone standing in a straight line.',
      // Chaos
      hellborn_reavers: 'Armor optional, restraint absent. They get meaner the longer the brawl lasts.',
      cinder_hounds: 'Burning, fast, and zero loyalty to formation. Flank wide and leave scorch marks.',
      abyssal_behemoth: 'A walking riot with horns. Scales harder the longer the fight drags on.',
      // Clockwork
      brass_phalanx: 'Heavy plating that shares its shields with whoever stands next to it. Fear is for the unplated.',
      voltaic_teslas: 'Chain lightning on a timer. Park them behind something sturdy and let physics do the talking.',
      aegis_colossus: 'A bulwark that walks and shares buffs. Everything near it feels slightly more invincible.'
    },

    bannerQuips: {
      volatile_sapper: 'Goblins go out with a bang: 15 AoE on every death. Bring more goblins.',
      necrotic_standard: 'Every 4th death rises for your side. Friend or foe, they all work for you now.',
      blood_tribute: 'Let a squad rout; your Vampires get +50% speed and damage. Cruel, but it works.',
      anvil_and_hammer: 'Dwarves pin them, Flankers and Juggernauts double the damage. Classic metalwork.',
      apex_stampede: 'Juggernauts +40% speed and double knockback. Do not stand in the road.',
      war_profiteer: '+$1 per 15 kills, up to +$8 a wave. Slaughter is a revenue stream.',
      frenzied_mob: '25+ unit regiments run 35% faster and shrug off 5 seconds of morale loss. Quantity has a quality all its own.',
      artillery_calibration: 'Ranged units stand still for 3 seconds and fire 35% faster. Patience is firepower.',
      crimson_feast: 'Vampires healed to full pop a 20-damage shockwave. Eat, burst, repeat.',
      cursed_ledger: 'Free reroll every shop, interest cap up to $8. The books are unholy and so are the returns.',
      last_stand: 'Below 25% models, a regiment turns Fearless and hits for 2x for 5 seconds. Don\'t count them out.',
      reinforcement_horn: 'At 10 seconds, a free copy of your cheapest regiment charges the flanks. Cheap is fine.',
      glamour_veil: 'Fae and Ranged units get 35% projectile dodge and blink away on first melee hit. Untouchable, mostly.',
      bloodlust_engine: 'Chaos and long fights stack +12% damage every 2 seconds. Do not drag a fight against it.',
      resonant_grid: 'Clockwork and Anvil regiments pulse a 20-HP shield to allies in 120px every 5 seconds. Stay close.'
    },

    bossIntros: {
      5: 'THE ENDLESS TIDE: a hundred and twenty goblins and a wolf pack, and every single one thinks it is the main character.',
      10: 'THE IRON FORTRESS: shieldwalls locked, cannons set on the high ground. They have been waiting for you. They are not excited about it.',
      15: 'THE APEX COALITION: two T-Rexes, a Dreadlord, and a coven of necromancers. They arrived together, which is somehow the worst part.'
    },

    mvpLines: {
      victory: [
        'Flawless. Mostly. The paperwork for the casualties will arrive later.',
        'The enemy has been reorganized into a pile of loot and bad decisions.',
        'Your regiments did the job. Your banners did the bragging.',
        'A clean win. The other army will have time to reflect on its choices.',
        'Total domination. Please submit any survivors for processing.',
        'They brought a battle plan; you brought a better one.',
        'Victory by flanking, trample, and a mild lack of mercy. Efficient.',
        'The field is yours. The enemy is now just geometry.'
      ],
      defeat: [
        'That was not a battle plan, that was a polite suggestion.',
        'Your army has decided to rout and file a grievance.',
        'The enemy reports: thank you, and please send more.',
        'Somewhere, a goblin is celebrating. He earned it.',
        'It looks like the frontline was more of a gentle greeting.',
        'Next time try deploying units before the battle starts.',
        'Retreat was an option. You picked the more expensive one.',
        'Your regiments have been returned to the shop, in pieces.'
      ]
    },

    terrainTips: {
      open_plains: 'Wide open lanes. Send your Flankers around the edges and hit the backline first.',
      narrow_bridge: 'A single chokepoint. Park Shieldwalls and AoE in the middle and let giants do the trampling.',
      high_ground: 'Put your ranged units on the ridge for +30% range and +20% damage. Gravity is on your side.',
      cursed_mire: 'The center lane is 40% slower. Swing Flankers wide along the dry edges and skip the swamp.'
    },

    warbandTaglines: {
      vanguard_pact: 'Shields up front, arrows behind, goblins in between. A sensible start for sensible people.',
      goblin_swarm: 'Two spear mobs, wolf riders, and a banner that makes every death explosive. Subtlety was cancelled.',
      iron_guard: 'Shieldwall, Brass Phalanx, and cannons. Nothing gets through, and nothing gets back.',
      blood_court: 'Thralls, Flankers, and a pile of skeletons. Let someone else rout first, then feast.'
    },

    // Safe helpers for UI modules.
    getUnitBlurb: function (id) { return Copy.unitBlurbs[id] || ''; },
    getBannerQuip: function (id) { return Copy.bannerQuips[id] || ''; },
    getBossIntro: function (waveNo) { return Copy.bossIntros[waveNo] || ''; },
    getTerrainTip: function (id) { return Copy.terrainTips[id] || ''; },
    getWarbandTagline: function (id) { return Copy.warbandTaglines[id] || ''; },
    randomMvpLine: function (won) {
      var list = won ? Copy.mvpLines.victory : Copy.mvpLines.defeat;
      return list[Math.floor(Math.random() * list.length)];
    }
  };

  /* ------------------------------------------------------------------ *
   * AUDIO
   * ------------------------------------------------------------------ */
  var MAX_VOICES = 28;        // soft cap for ordinary combat sfx
  var HARD_VOICES = 44;       // absolute cap, even for priority stingers
  var MASTER_VOL = 0.5;

  // cooldown (ms) between triggers of same sfx; priority sfx bypass the soft cap
  var SFX_CFG = {
    hit:       { cd: 45,   prio: 0 },
    arrow:     { cd: 70,   prio: 0 },
    cannon:    { cd: 140,  prio: 1 },
    explosion: { cd: 110,  prio: 1 },
    trample:   { cd: 160,  prio: 0 },
    route:     { cd: 350,  prio: 1 },
    buy:       { cd: 60,   prio: 2 },
    sell:      { cd: 60,   prio: 2 },
    reroll:    { cd: 60,   prio: 2 },
    merge:     { cd: 200,  prio: 2 },
    crate:     { cd: 200,  prio: 2 },
    victory:   { cd: 1500, prio: 2 },
    defeat:    { cd: 1500, prio: 2 },
    click:     { cd: 30,   prio: 2 },
    horn:      { cd: 800,  prio: 2 }
  };

  var ctx = null;
  var master = null;
  var comp = null;
  var noiseWhite = null;
  var noiseBrown = null;
  var muted = false;
  var voices = 0;
  var lastPlay = {};
  var inited = false;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function jitter(p) { return 1 + (Math.random() * 2 - 1) * p; }

  function makeNoise(c, seconds, brown) {
    var len = Math.max(1, Math.floor(c.sampleRate * seconds));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else {
        d[i] = w;
      }
    }
    return buf;
  }

  function voiceDone() { voices = Math.max(0, voices - 1); }

  // Oscillator voice. opts: type, f0, f1 (end freq), t (start time), dur, vol, atk
  function tone(o) {
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    var t0 = o.t;
    var atk = o.atk || 0.004;
    var end = t0 + o.dur;
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(Math.max(20, o.f0), t0);
    if (o.f1 && o.f1 !== o.f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), end);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(o.vol, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(g);
    g.connect(master);
    voices++;
    osc.onended = function () {
      voiceDone();
      try { osc.disconnect(); g.disconnect(); } catch (e) {}
    };
    osc.start(t0);
    osc.stop(end + 0.02);
  }

  // Noise voice. opts: brown, filter type, f0, f1, q, t, dur, vol, atk
  function noise(o) {
    var src = ctx.createBufferSource();
    var f = ctx.createBiquadFilter();
    var g = ctx.createGain();
    var t0 = o.t;
    var atk = o.atk || 0.002;
    var end = t0 + o.dur;
    src.buffer = o.brown ? noiseBrown : noiseWhite;
    src.loop = true;
    f.type = o.filter || 'lowpass';
    f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(Math.max(30, o.f0), t0);
    if (o.f1 && o.f1 !== o.f0) {
      f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), end);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(o.vol, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    voices++;
    src.onended = function () {
      voiceDone();
      try { src.disconnect(); f.disconnect(); g.disconnect(); } catch (e) {}
    };
    var maxOff = Math.max(0, noiseWhite.duration - o.dur - 0.05);
    src.start(t0, Math.random() * maxOff);
    src.stop(end + 0.02);
  }

  function arp(t, notes, step, type, vol, len) {
    for (var i = 0; i < notes.length; i++) {
      tone({ type: type, f0: notes[i], t: t + i * step, dur: len || step * 1.4, vol: vol });
    }
  }

  var SFX = {
    hit: function (t) {
      var p = jitter(0.18);
      noise({ filter: 'bandpass', f0: 1800 * p, f1: 500 * p, q: 1.2, t: t, dur: 0.06, vol: 0.28 });
      tone({ type: 'square', f0: 220 * p, f1: 90 * p, t: t, dur: 0.07, vol: 0.12 });
    },
    arrow: function (t) {
      var p = jitter(0.15);
      tone({ type: 'sawtooth', f0: 900 * p, f1: 2400 * p, t: t, dur: 0.09, vol: 0.06 });
      noise({ filter: 'highpass', f0: 3000 * p, f1: 6000 * p, q: 0.7, t: t, dur: 0.09, vol: 0.1 });
    },
    cannon: function (t) {
      noise({ brown: true, filter: 'lowpass', f0: 900, f1: 120, q: 0.8, t: t, dur: 0.42, vol: 0.9, atk: 0.003 });
      tone({ type: 'sine', f0: 140, f1: 38, t: t, dur: 0.4, vol: 0.55 });
      tone({ type: 'square', f0: 520, f1: 80, t: t, dur: 0.1, vol: 0.12 });
    },
    explosion: function (t) {
      noise({ brown: true, filter: 'lowpass', f0: 1400, f1: 70, q: 0.7, t: t, dur: 0.7, vol: 1.0, atk: 0.004 });
      noise({ filter: 'bandpass', f0: 2600, f1: 300, q: 1.0, t: t, dur: 0.25, vol: 0.28 });
      tone({ type: 'sine', f0: 110, f1: 28, t: t, dur: 0.6, vol: 0.5 });
    },
    trample: function (t) {
      var p = jitter(0.1);
      tone({ type: 'sine', f0: 85 * p, f1: 42 * p, t: t, dur: 0.18, vol: 0.5 });
      noise({ brown: true, filter: 'lowpass', f0: 420, f1: 90, q: 0.9, t: t, dur: 0.2, vol: 0.5 });
    },
    route: function (t) {
      tone({ type: 'sawtooth', f0: 520, f1: 150, t: t, dur: 0.5, vol: 0.12 });
      tone({ type: 'square', f0: 390, f1: 110, t: t + 0.08, dur: 0.45, vol: 0.08 });
      noise({ filter: 'bandpass', f0: 2000, f1: 400, q: 1.0, t: t, dur: 0.35, vol: 0.1 });
    },
    buy: function (t) {
      tone({ type: 'square', f0: 988, t: t, dur: 0.07, vol: 0.12 });
      tone({ type: 'square', f0: 1319, t: t + 0.07, dur: 0.16, vol: 0.12 });
      tone({ type: 'triangle', f0: 2637, t: t + 0.07, dur: 0.18, vol: 0.06 });
    },
    sell: function (t) {
      tone({ type: 'square', f0: 1319, t: t, dur: 0.07, vol: 0.11 });
      tone({ type: 'square', f0: 784, t: t + 0.07, dur: 0.16, vol: 0.11 });
      noise({ filter: 'highpass', f0: 5000, q: 0.7, t: t, dur: 0.05, vol: 0.06 });
    },
    reroll: function (t) {
      for (var i = 0; i < 5; i++) {
        tone({ type: 'square', f0: rnd(500, 1500), t: t + i * 0.035, dur: 0.04, vol: 0.07 });
      }
      noise({ filter: 'bandpass', f0: 3000, q: 1.5, t: t, dur: 0.18, vol: 0.05 });
    },
    merge: function (t) {
      arp(t, [523.25, 659.25, 783.99, 1046.5, 1318.5], 0.065, 'square', 0.1, 0.12);
      tone({ type: 'triangle', f0: 2093, t: t + 0.32, dur: 0.3, vol: 0.08 });
      noise({ filter: 'highpass', f0: 6000, q: 0.7, t: t + 0.3, dur: 0.2, vol: 0.05 });
    },
    crate: function (t) {
      noise({ filter: 'lowpass', f0: 300, f1: 1500, q: 1.5, t: t, dur: 0.18, vol: 0.3 });
      tone({ type: 'sawtooth', f0: 220, f1: 880, t: t, dur: 0.22, vol: 0.09 });
      arp(t + 0.22, [880, 1175, 1568], 0.06, 'square', 0.09, 0.12);
    },
    victory: function (t) {
      arp(t, [392, 523.25, 659.25, 783.99, 1046.5], 0.11, 'square', 0.11, 0.2);
      tone({ type: 'square', f0: 1046.5, t: t + 0.55, dur: 0.5, vol: 0.09 });
      tone({ type: 'square', f0: 659.25, t: t + 0.55, dur: 0.5, vol: 0.07 });
      tone({ type: 'triangle', f0: 523.25, t: t + 0.55, dur: 0.6, vol: 0.1 });
    },
    defeat: function (t) {
      arp(t, [392, 349.23, 311.13, 261.63], 0.2, 'sawtooth', 0.09, 0.28);
      tone({ type: 'sine', f0: 130.81, f1: 65.4, t: t + 0.7, dur: 0.8, vol: 0.2 });
    },
    click: function (t) {
      tone({ type: 'square', f0: 1400, f1: 900, t: t, dur: 0.025, vol: 0.07 });
    },
    horn: function (t) {
      tone({ type: 'sawtooth', f0: 196, f1: 207, t: t, dur: 0.7, vol: 0.1, atk: 0.06 });
      tone({ type: 'sawtooth', f0: 294, f1: 311, t: t, dur: 0.7, vol: 0.07, atk: 0.06 });
      tone({ type: 'square', f0: 98, t: t, dur: 0.7, vol: 0.07, atk: 0.06 });
    }
  };

  var Audio = {
    init: function () {
      try {
        if (inited && ctx) {
          if (ctx.state === 'suspended' && ctx.resume) { ctx.resume(); }
          return ctx.state !== 'closed';
        }
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) { return false; }
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : MASTER_VOL;
        comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 12;
        comp.ratio.value = 14;
        comp.attack.value = 0.003;
        comp.release.value = 0.18;
        master.connect(comp);
        comp.connect(ctx.destination);
        noiseWhite = makeNoise(ctx, 2, false);
        noiseBrown = makeNoise(ctx, 2, true);
        inited = true;
        if (ctx.state === 'suspended' && ctx.resume) {
          var pr = ctx.resume();
          if (pr && pr.catch) { pr.catch(function () {}); }
        }
        return true;
      } catch (e) {
        ctx = null;
        inited = false;
        return false;
      }
    },

    setMuted: function (m) {
      muted = !!m;
      try {
        if (master && ctx) {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setTargetAtTime(muted ? 0 : MASTER_VOL, ctx.currentTime, 0.015);
        }
      } catch (e) {}
    },

    isMuted: function () { return muted; },

    play: function (name) {
      try {
        if (muted || !inited || !ctx) { return; }
        var fn = SFX[name];
        var cfg = SFX_CFG[name];
        if (!fn || !cfg) { return; }
        if (ctx.state !== 'running') {
          if (ctx.state === 'suspended' && ctx.resume) {
            var pr = ctx.resume();
            if (pr && pr.catch) { pr.catch(function () {}); }
          }
          return;
        }
        var nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        var last = lastPlay[name];
        if (last !== undefined && nowMs - last < cfg.cd) { return; }
        var cap = cfg.prio > 0 ? HARD_VOICES : MAX_VOICES;
        if (voices >= cap) { return; }
        lastPlay[name] = nowMs;
        fn(ctx.currentTime + 0.005);
      } catch (e) { /* audio must never break the game */ }
    }
  };

  root.NL.Copy = Copy;
  root.NL.Audio = Audio;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
