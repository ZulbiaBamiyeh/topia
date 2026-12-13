/*
 * NEON LEGIONS v1.0 — CORE_PACK (src/core-pack.js)
 * Owner: Systems & Data Architect (Narrative Systems Architect).
 * Plain browser script — no import/export. Attaches CORE_PACK to
 * global.CONTENT_PACKS and global.NL.CORE_PACK.
 * Full math spec: docs/01-systems-design.md
 *
 * Grid convention (both sides, mirrored for the enemy):
 *   col 0 = Frontline (closest to the enemy), col 1 = Midline/Flank staging, col 2 = Backline.
 *   row 0 = top flank edge, rows 1-2 = centre lanes, row 3 = bottom flank edge.
 */
(function (global) {
  "use strict";

  global.NL = global.NL || {};
  global.CONTENT_PACKS = global.CONTENT_PACKS || [];

  // ---------------------------------------------------------------------------
  // Speed / range reference bands (px, px/sec, seconds)
  // ---------------------------------------------------------------------------
  var SPD = { SLOW: 42, MED: 60, FAST: 82, VERY_FAST: 105 };
  var COST = { common: 4, rare: 7, mythic: 12 };

  // ---------------------------------------------------------------------------
  // 1. FACTIONS (8)
  // ---------------------------------------------------------------------------
  var factions = [
    { id: "goblins",   name: "Goblins",   color: "#39FF14", colorName: "Neon Green",     identity: "Cheap 40-model swarms, expendable bodies, explosive attrition." },
    { id: "vampires",  name: "Vampires",  color: "#FF2A55", colorName: "Crimson",        identity: "Lifesteal skirmishers that snowball off kills and allied routs." },
    { id: "lizardmen", name: "Lizardmen", color: "#00F0D0", colorName: "Teal",           identity: "Cold-blooded line holders, ambush raptors, apex trample monsters." },
    { id: "dwarves",   name: "Dwarves",   color: "#FFB800", colorName: "Burnished Gold", identity: "Braced shieldwalls that stop trample, piercing artillery, aerial bombers." },
    { id: "undead",    name: "Undead",    color: "#E8EEF5", colorName: "Bone White",     identity: "Morale-immune hordes that recycle the dead into fresh Skeletons." },
    { id: "fae",       name: "Fae",       color: "#00E5FF", colorName: "Neon Cyan",      identity: "Agile kiting archers, blink tricksters, piercing volleys." },
    { id: "chaos",     name: "Chaos",     color: "#FF00FF", colorName: "Magenta",        identity: "Reckless AoE berserkers that scale the longer a brawl lasts." },
    { id: "clockwork", name: "Clockwork", color: "#B8C7D9", colorName: "Chrome Silver",  identity: "Heavy constructs sharing shields and damage reduction with adjacent squads." }
  ];

  // ---------------------------------------------------------------------------
  // 2. UNITS (24) — all units carry morale: 100 so UI morale bars never divide
  // by zero. Undead carry moraleImmune: true (morale never decreases, never route).
  // ---------------------------------------------------------------------------
  function U(o) { o.cost = COST[o.rarity]; o.spriteKey = o.id; if (o.morale === undefined) o.morale = 100; return o; }

  var units = [
    // ---- GOBLINS ----
    U({ id: "goblin_spearmen", factionId: "goblins", name: "Goblin Spearmen", rarity: "common", role: "anvil",
        squadSize: 40, hp: 12, dmg: 4, speed: SPD.FAST, range: 26, attackCd: 0.9, mass: 1,
        traitId: "expendable", traitName: "Expendable",
        traitDesc: "Routing or being wiped out does not lower nearby allies' morale (no Route Shock emitted)." }),
    U({ id: "wolf_riders", factionId: "goblins", name: "Wolf Riders", rarity: "rare", role: "flanker",
        squadSize: 16, hp: 28, dmg: 9, speed: SPD.VERY_FAST, range: 28, attackCd: 0.8, mass: 2,
        traitId: "pack_hunt", traitName: "Pack Hunt",
        traitDesc: "Deals +50% damage to routing units and to Ranged-role units." }),
    U({ id: "doom_diver", factionId: "goblins", name: "Doom Diver Catapult", rarity: "mythic", role: "ranged",
        squadSize: 3, hp: 90, dmg: 45, speed: SPD.SLOW, range: 360, attackCd: 2.4, mass: 4,
        traitId: "living_ammo", traitName: "Living Ammo",
        traitDesc: "Each shot is an exploding goblin: 45 dmg in a 60px AoE plus 12 flat morale damage to every regiment hit." }),

    // ---- DWARVES ----
    U({ id: "iron_shieldwall", factionId: "dwarves", name: "Iron Shieldwall", rarity: "common", role: "anvil",
        squadSize: 20, hp: 55, dmg: 6, speed: SPD.SLOW, range: 24, attackCd: 1.2, mass: 4, braces: true,
        traitId: "brace", traitName: "Brace",
        traitDesc: "Takes -40% damage from the front 180-degree arc and blocks Giant Trample (no knockback, no trample damage) while stationary or advancing." }),
    U({ id: "runic_cannoneers", factionId: "dwarves", name: "Runic Cannoneers", rarity: "rare", role: "ranged",
        squadSize: 6, hp: 40, dmg: 28, speed: SPD.SLOW, range: 320, attackCd: 2.2, mass: 3,
        traitId: "armor_piercer", traitName: "Armor Piercer",
        traitDesc: "Cannonballs travel in a line and hit up to 3 targets (100% / 80% / 60% damage)." }),
    U({ id: "gyro_bomber", factionId: "dwarves", name: "Gyro-Bomber Wing", rarity: "mythic", role: "flanker",
        squadSize: 4, hp: 110, dmg: 35, speed: SPD.FAST, range: 60, attackCd: 1.6, mass: 3, aerial: true,
        traitId: "aerial", traitName: "Aerial",
        traitDesc: "Ignores terrain and collision; drops burning bombs (35 dmg in 50px + 4 dmg/s burn for 3s) on the densest enemy frontline cluster." }),

    // ---- LIZARDMEN ----
    U({ id: "saurus_warriors", factionId: "lizardmen", name: "Saurus Warriors", rarity: "common", role: "anvil",
        squadSize: 18, hp: 48, dmg: 11, speed: SPD.MED, range: 26, attackCd: 1.0, mass: 3,
        traitId: "cold_blooded", traitName: "Cold-Blooded",
        traitDesc: "Immune to first-strike morale shock: ignores all morale damage during the first 4s after first entering melee, and the Charge Shock spike." }),
    U({ id: "raptor_skirmishers", factionId: "lizardmen", name: "Raptor Skirmishers", rarity: "rare", role: "flanker",
        squadSize: 12, hp: 35, dmg: 14, speed: SPD.VERY_FAST, range: 26, attackCd: 0.8, mass: 2,
        traitId: "ambush", traitName: "Ambush",
        traitDesc: "Invisible and untargetable until within 90px of an enemy or after attacking; first strike out of stealth deals +50% damage." }),
    U({ id: "apex_trex", factionId: "lizardmen", name: "Apex T-Rex", rarity: "mythic", role: "juggernaut",
        squadSize: 1, hp: 650, dmg: 85, speed: SPD.MED, range: 40, attackCd: 1.8, mass: 10,
        traitId: "trample_terror", traitName: "Trample & Terror",
        traitDesc: "Plows through mass <= 2 models with full trample; every enemy regiment within 140px loses 4 morale per second." }),

    // ---- VAMPIRES ----
    U({ id: "blood_thralls", factionId: "vampires", name: "Blood Thralls", rarity: "common", role: "anvil",
        squadSize: 24, hp: 25, dmg: 8, speed: SPD.MED, range: 24, attackCd: 1.0, mass: 1,
        traitId: "siphon", traitName: "Siphon",
        traitDesc: "Heals for 20% of damage dealt (cannot exceed max HP; dead models are not revived)." }),
    U({ id: "crimson_flankers", factionId: "vampires", name: "Crimson Flankers", rarity: "rare", role: "flanker",
        squadSize: 10, hp: 45, dmg: 18, speed: SPD.VERY_FAST, range: 28, attackCd: 0.85, mass: 2,
        traitId: "thirst", traitName: "Thirst",
        traitDesc: "Gains +25% Attack Speed for 4s after scoring a kill (refreshes, does not stack)." }),
    U({ id: "crimson_dreadlord", factionId: "vampires", name: "Crimson Dreadlord", rarity: "mythic", role: "flanker",
        squadSize: 1, hp: 420, dmg: 65, speed: SPD.VERY_FAST, range: 30, attackCd: 1.0, mass: 5,
        traitId: "shadowstep", traitName: "Shadowstep",
        traitDesc: "At battle start (t = 0.5s) teleports directly behind the enemy backline regiment with the lowest HP; heals 35% max HP on each kill." }),

    // ---- UNDEAD (moraleImmune) ----
    U({ id: "skeleton_levy", factionId: "undead", name: "Skeleton Levy", rarity: "common", role: "anvil",
        squadSize: 32, hp: 18, dmg: 5, speed: SPD.SLOW, range: 24, attackCd: 1.1, mass: 1, moraleImmune: true,
        traitId: "fearless", traitName: "Fearless",
        traitDesc: "Immune to morale loss; never routes; fights to the last bone." }),
    U({ id: "necromancer_coven", factionId: "undead", name: "Necromancer Coven", rarity: "rare", role: "ranged",
        squadSize: 6, hp: 35, dmg: 10, speed: SPD.SLOW, range: 240, attackCd: 1.6, mass: 2, moraleImmune: true,
        traitId: "raise_dead", traitName: "Raise Dead",
        traitDesc: "Every 4s, revives 3 fallen models (friend or foe) within 200px as friendly Skeletons (18 HP / 5 DMG, mass 1). Capped by the global Summon Budget." }),
    U({ id: "bone_dragon", factionId: "undead", name: "Bone Dragon", rarity: "mythic", role: "juggernaut",
        squadSize: 1, hp: 520, dmg: 55, speed: SPD.FAST, range: 70, attackCd: 2.0, mass: 8, moraleImmune: true,
        traitId: "pestilent_breath", traitName: "Pestilent Breath",
        traitDesc: "Breath hits a 70px / 60-degree cone; struck regiments receive -50% healing and take 1.5x morale damage for 5s." }),

    // ---- FAE (new) ----
    U({ id: "glade_archers", factionId: "fae", name: "Glade Archers", rarity: "common", role: "ranged",
        squadSize: 18, hp: 16, dmg: 6, speed: 64, range: 300, attackCd: 1.2, mass: 1,
        traitId: "skirmish_step", traitName: "Skirmish Step",
        traitDesc: "After each volley, if any enemy is within 110px, hops 40px directly away (no attack delay). Max 1 hop per 2s." }),
    U({ id: "briar_tricksters", factionId: "fae", name: "Briar Tricksters", rarity: "rare", role: "flanker",
        squadSize: 10, hp: 34, dmg: 15, speed: 100, range: 26, attackCd: 0.9, mass: 2,
        traitId: "briar_blink", traitName: "Briar Blink",
        traitDesc: "At 1s and every 8s, blinks up to 160px to the rear of the nearest Ranged enemy; the first hit after a blink deals 2x damage." }),
    U({ id: "fae_monarch", factionId: "fae", name: "Fae Monarch", rarity: "mythic", role: "ranged",
        squadSize: 1, hp: 380, dmg: 48, speed: 60, range: 340, attackCd: 1.6, mass: 5,
        traitId: "piercing_starfall", traitName: "Piercing Starfall",
        traitDesc: "Bolts pierce every model on a 340px line (-20% per target, min 40%). Allied Fae within 160px gain +20% attack speed." }),

    // ---- CHAOS (new) ----
    U({ id: "hellborn_reavers", factionId: "chaos", name: "Hellborn Reavers", rarity: "common", role: "anvil",
        squadSize: 22, hp: 30, dmg: 7, speed: 64, range: 26, attackCd: 1.0, mass: 2,
        traitId: "blood_frenzy", traitName: "Blood Frenzy",
        traitDesc: "Every 3s spent in melee: +8% damage (max 6 stacks = +48%). Stacks decay one per 2s out of melee." }),
    U({ id: "cinder_hounds", factionId: "chaos", name: "Cinder Hounds", rarity: "rare", role: "flanker",
        squadSize: 12, hp: 32, dmg: 12, speed: 100, range: 24, attackCd: 0.85, mass: 2,
        traitId: "cinder_trail", traitName: "Cinder Trail",
        traitDesc: "Leaves a burning trail (3 dmg/s for 3s to enemies crossing it); each hound bursts for 10 AoE damage in 40px on death." }),
    U({ id: "abyssal_behemoth", factionId: "chaos", name: "Abyssal Behemoth", rarity: "mythic", role: "juggernaut",
        squadSize: 1, hp: 600, dmg: 70, speed: 48, range: 40, attackCd: 2.0, mass: 9,
        traitId: "abyssal_cleave", traitName: "Abyssal Cleave",
        traitDesc: "Attacks cleave a 120-degree arc; gains +5% damage per 10% max HP lost (max +45%)." }),

    // ---- CLOCKWORK (new) ----
    U({ id: "brass_phalanx", factionId: "clockwork", name: "Brass Phalanx", rarity: "common", role: "anvil",
        squadSize: 16, hp: 50, dmg: 6, speed: 44, range: 32, attackCd: 1.3, mass: 3,
        traitId: "linked_plating", traitName: "Linked Plating",
        traitDesc: "Allied regiments whose centre is within 90px take -15% damage (does not stack with other Linked Plating)." }),
    U({ id: "voltaic_teslas", factionId: "clockwork", name: "Voltaic Teslas", rarity: "rare", role: "ranged",
        squadSize: 4, hp: 45, dmg: 20, speed: 46, range: 240, attackCd: 1.8, mass: 3,
        traitId: "chain_lightning", traitName: "Chain Lightning",
        traitDesc: "Bolts arc to 3 additional models within 70px of the previous target (-25% damage per jump)." }),
    U({ id: "aegis_colossus", factionId: "clockwork", name: "Aegis Colossus", rarity: "mythic", role: "juggernaut",
        squadSize: 1, hp: 720, dmg: 50, speed: SPD.SLOW, range: 36, attackCd: 2.2, mass: 10, braces: true,
        traitId: "aegis_field", traitName: "Aegis Field",
        traitDesc: "Every 6s grants a 60-HP shield (lasts 6s, no stacking) to every allied regiment within 140px. Braced: immune to enemy trample knockback." })
  ];

  // ---------------------------------------------------------------------------
  // 3. WAR BANNERS (15) — cost 8, sell refund 50%. params = engine numbers + safety caps.
  // ---------------------------------------------------------------------------
  var banners = [
    { id: "volatile_sapper", name: "Volatile Sapper Banner", cost: 8, triggerEvent: "onUnitDeath", factionHint: "goblins",
      desc: "Whenever an allied Goblin model dies, it explodes for 15 AoE damage to enemies within 40px.",
      params: { dmg: 15, radius: 40, maxExplosionsPerSec: 30 } },
    { id: "necrotic_standard", name: "Necrotic Standard", cost: 8, triggerEvent: "onUnitDeath", factionHint: "undead",
      desc: "Every 4th model that dies anywhere on the battlefield (friend or foe) immediately rises as a friendly Skeleton.",
      params: { everyNth: 4, summonUnitId: "skeleton_levy", countsSummons: false } },
    { id: "blood_tribute", name: "Blood Tribute", cost: 8, triggerEvent: "onRegimentRoute", factionHint: "vampires",
      desc: "Whenever an allied regiment routes, all allied Vampires gain +50% Attack Speed and Damage for the rest of the battle.",
      params: { atkSpdPct: 50, dmgPct: 50, maxStacks: 3 } },
    { id: "anvil_and_hammer", name: "Anvil & Hammer", cost: 8, triggerEvent: "onDamageDealt", factionHint: "dwarves",
      desc: "Enemies currently engaged in melee with a Dwarf regiment take 2x damage from allied Flankers and Juggernauts.",
      params: { mult: 2.0, engagedWindowSec: 1.0 } },
    { id: "apex_stampede", name: "Apex Stampede", cost: 8, triggerEvent: "onBattleStart", factionHint: "lizardmen",
      desc: "Allied Juggernauts gain +40% Movement Speed and deal double Trample knockback.",
      params: { speedPct: 40, knockbackMult: 2.0 } },
    { id: "war_profiteer", name: "War Profiteer", cost: 8, triggerEvent: "onEnemyKill", factionHint: "neutral",
      desc: "Earn +$1 Gold during battle for every 15 enemy models killed (max +$8 per wave).",
      params: { killsPerGold: 15, maxGoldPerWave: 8, countsSummons: false } },
    { id: "frenzied_mob", name: "Frenzied Mob", cost: 8, triggerEvent: "onBattleStart", factionHint: "goblins",
      desc: "Any allied regiment with 25+ starting models gains +35% Movement Speed and ignores the first 5 seconds of morale loss.",
      params: { minModels: 25, speedPct: 35, moraleGraceSec: 5 } },
    { id: "artillery_calibration", name: "Artillery Calibration", cost: 8, triggerEvent: "onAttackReady", factionHint: "dwarves",
      desc: "Allied Ranged units fire 35% faster if they have not moved in the last 3 seconds.",
      params: { atkSpdPct: 35, stillSec: 3 } },
    { id: "crimson_feast", name: "Crimson Feast", cost: 8, triggerEvent: "onHealToFull", factionHint: "vampires",
      desc: "Every time an allied Vampire model heals to full HP, it emits a shockwave dealing 20 damage to enemies within 36px.",
      params: { dmg: 20, radius: 36, perModelCooldownSec: 2 } },
    { id: "cursed_ledger", name: "Cursed Ledger", cost: 8, triggerEvent: "onShopOpen", factionHint: "neutral",
      desc: "Start every shop with 1 Free Reroll and increase your Interest cap from $5 to $8.",
      params: { freeRerolls: 1, interestCap: 8 } },
    { id: "last_stand", name: "Last Stand", cost: 8, triggerEvent: "onModelThreshold", factionHint: "neutral",
      desc: "When any allied regiment drops below 25% models remaining, it becomes Fearless and deals 2x damage for 5 seconds (once per regiment per battle).",
      params: { thresholdPct: 25, dmgMult: 2.0, durationSec: 5, oncePerRegiment: true } },
    { id: "reinforcement_horn", name: "Reinforcement Horn", cost: 8, triggerEvent: "onBattleTime", factionHint: "neutral",
      desc: "At 10 seconds into battle, summon a free copy of your cheapest regiment on the flanks (non-Veteran, does not count toward Army Cap).",
      params: { atSec: 10, copies: 1, veteran: false, spawnRows: [0, 3] } },
    { id: "glamour_veil", name: "Glamour Veil", cost: 8, triggerEvent: "onHitTaken", factionHint: "fae",
      desc: "Allied Fae and Ranged units gain 35% dodge against projectiles and blink 60px backward when first hit in melee.",
      params: { projectileDodgePct: 35, blinkPx: 60, blinksPerRegiment: 1 } },
    { id: "bloodlust_engine", name: "Bloodlust Engine", cost: 8, triggerEvent: "onBattleTick", factionHint: "chaos",
      desc: "Allied Chaos units, and any allied regiment in continuous combat for over 6s, gain +12% Damage every 2s (stacking, max +96%).",
      params: { combatSec: 6, dmgPctPerStack: 12, intervalSec: 2, maxStacks: 8 } },
    { id: "resonant_grid", name: "Resonant Grid", cost: 8, triggerEvent: "onBattleTick", factionHint: "clockwork",
      desc: "Every 5s, allied Clockwork and Anvil regiments pulse a 20-HP neon shield to all allies within 120px (shields do not stack; max 20).",
      params: { shieldHp: 20, radius: 120, intervalSec: 5, maxShield: 20 } }
  ];

  // ---------------------------------------------------------------------------
  // 4. TERRAINS (4)
  // ---------------------------------------------------------------------------
  var terrains = [
    { id: "open_plains", name: "Open Plains", desc: "Standard movement; wide flanking lanes.",
      effects: { moveMult: 1.0, flankArcMult: 1.25 } },
    { id: "narrow_bridge", name: "The Narrow Bridge", desc: "Central chokepoint walls; only the middle 40% of the field height is passable. Aerial ignores.",
      effects: { passableBandPct: 40, flankArcMult: 0.0, aerialIgnores: true } },
    { id: "high_ground", name: "High Ground Ridge", desc: "Glowing backline ridge (deploy col 2): +30% Range and +20% Damage while standing on it.",
      effects: { ridgeCol: 2, rangePct: 30, dmgPct: 20, appliesToBothSides: true } },
    { id: "cursed_mire", name: "Cursed Mire", desc: "Center lane (middle 50% of field height) slows movement by 40%; dry edges are full speed. Aerial ignores.",
      effects: { mireBandPct: 50, moveMult: 0.6, aerialIgnores: true } }
  ];

  // ---------------------------------------------------------------------------
  // 5. STARTER WARBANDS (4)
  // ---------------------------------------------------------------------------
  var warbands = [
    { id: "vanguard_pact", name: "The Vanguard Pact", unlocked: true,
      unitIds: ["iron_shieldwall", "glade_archers", "goblin_spearmen"], bannerIds: [], startGold: 8,
      unlockCondition: { type: "default" }, unlockText: "Unlocked by default.",
      desc: "Balanced starter: a braced Dwarf line, Fae archers, and a Goblin screen, plus $8." },
    { id: "goblin_swarm", name: "The Goblin Swarm", unlocked: false,
      unitIds: ["goblin_spearmen", "goblin_spearmen", "wolf_riders"], bannerIds: ["volatile_sapper"], startGold: 2,
      unlockCondition: { type: "boss_or_tokens", bossWave: 5, tokenCost: 3 },
      unlockText: "Defeat The Endless Tide (Wave 5) or spend 3 War Tokens.",
      desc: "Two Spearmen (2/3 of a Veteran merge) + Wolf Riders + Volatile Sapper Banner." },
    { id: "iron_guard", name: "The Iron Guard", unlocked: false,
      unitIds: ["iron_shieldwall", "brass_phalanx", "runic_cannoneers"], bannerIds: [], startGold: 4,
      unlockCondition: { type: "boss_or_tokens", bossWave: 10, tokenCost: 6 },
      unlockText: "Defeat The Iron Fortress (Wave 10) or spend 6 War Tokens.",
      desc: "Double heavy line + piercing artillery, plus $4." },
    { id: "blood_court", name: "The Blood Court", unlocked: false,
      unitIds: ["blood_thralls", "crimson_flankers", "skeleton_levy"], bannerIds: ["blood_tribute"], startGold: 0,
      unlockCondition: { type: "boss_or_tokens", bossWave: 15, tokenCost: 10 },
      unlockText: "Defeat The Apex Coalition (win a run) or spend 10 War Tokens.",
      desc: "Lifesteal line + Thirst flankers + fearless Skeleton anchor + Blood Tribute Banner." }
  ];

  // ---------------------------------------------------------------------------
  // 6. ECONOMY
  // ---------------------------------------------------------------------------
  var economy = {
    startGoldDefault: 8,
    baseWaveBounty: { 1: 6, 2: 8, 3: 10, 4: 10 },        // by act (act 4 = Endless)
    survivingRegimentBonus: 1,                           // +$1 per regiment neither routed nor dead
    interest: { perGold: 10, payout: 1, cap: 5, capWithCursedLedger: 8 },
    reroll: { baseCost: 2, increment: 1, resetsEachWave: true },
    freeze: { cost: 0, persistsOneShop: true },
    armyCap: { 1: 4, 2: 6, 3: 8, 4: 8 },
    bannerSlotsMax: 5,
    shopLayout: { bannerOffers: 2, regimentOffers: 3, crateOffers: 2 },
    prices: { common: 4, rare: 7, mythic: 12, banner: 8, factionCrate: 6, monsterRelicCrate: 10 },
    sellRefund: { banner: 0.5, regiment: 0.5, veteranRegiment: 0.5 },   // floor(price paid * ratio); veteran = 3x base cost basis
    veteranMerge: { copiesRequired: 3, hpMult: 1.8, dmgMult: 1.8, squadSizeMult: 1.25, maxTier: 1 },
    rarityOdds: {
      1: { common: 0.75, rare: 0.22, mythic: 0.03 },
      2: { common: 0.50, rare: 0.38, mythic: 0.12 },
      3: { common: 0.30, rare: 0.45, mythic: 0.25 },
      4: { common: 0.30, rare: 0.45, mythic: 0.25 }
    },
    duplicateBias: { ownedUnitWeightMult: 1.5, appliesTo: ["common", "rare"] },
    crates: {
      faction: { cost: 6, choices: 3, odds: { 1: { common: 0.6, rare: 0.35, mythic: 0.05 }, 2: { common: 0.4, rare: 0.45, mythic: 0.15 }, 3: { common: 0.25, rare: 0.5, mythic: 0.25 } } },
      monsterRelic: { cost: 10, choices: 3, odds: { mythicUnit: 0.45, banner: 0.40, rareUnit: 0.15 } }
    },
    warTokens: { act1Boss: 1, act2Boss: 2, act3BossRunWin: 3, endlessPer10Waves: 1, endlessCapPerRun: 5 },
    endless: { bountyBase: 10, bountyPer5Waves: 1, metaShardsPerWave: 1, autoAdvance: true },
    summonBudget: { maxActiveSummonsPerSide: 60, maxTotalModels: 420 },
    battleTimeLimitSec: 75
  };

  // ---------------------------------------------------------------------------
  // 7. CAMPAIGN WAVES (15)
  // ---------------------------------------------------------------------------
  function E(unitId, col, row, veteran) { return { unitId: unitId, col: col, row: row, veteran: !!veteran }; }
  function W(waveNo, terrainId, army, boss) {
    return {
      waveNo: waveNo, act: waveNo <= 5 ? 1 : (waveNo <= 10 ? 2 : 3),
      isBoss: !!boss, bossName: boss ? boss.name : null, bossMod: boss ? boss.mod : null,
      bossModDesc: boss ? boss.desc : null, terrainId: terrainId,
      statScale: { hpMult: 1, dmgMult: 1 }, enemyArmy: army
    };
  }

  var waves = [
    W(1, "open_plains", [E("goblin_spearmen", 0, 1), E("skeleton_levy", 0, 2)]),
    W(2, "open_plains", [E("blood_thralls", 0, 1), E("saurus_warriors", 0, 2), E("glade_archers", 2, 1)]),
    W(3, "cursed_mire", [E("skeleton_levy", 0, 1), E("hellborn_reavers", 0, 2), E("cinder_hounds", 1, 3)]),
    W(4, "narrow_bridge", [E("iron_shieldwall", 0, 1), E("brass_phalanx", 0, 2), E("raptor_skirmishers", 1, 0), E("glade_archers", 2, 1)]),
    W(5, "open_plains", [E("goblin_spearmen", 0, 0), E("goblin_spearmen", 0, 1), E("goblin_spearmen", 0, 2), E("wolf_riders", 1, 3)],
      { name: "The Endless Tide", mod: "tide_surge",
        desc: "120 Goblins (3x40 Spearmen) gain Frenzied Mob (+35% speed, ignore first 5s of morale loss); Wolf Riders sweep the bottom flank." }),

    W(6, "high_ground", [E("saurus_warriors", 0, 1), E("saurus_warriors", 0, 2), E("raptor_skirmishers", 1, 0), E("glade_archers", 2, 1), E("necromancer_coven", 2, 2)]),
    W(7, "cursed_mire", [E("blood_thralls", 0, 1), E("blood_thralls", 0, 2), E("crimson_flankers", 1, 0), E("crimson_flankers", 1, 3), E("voltaic_teslas", 2, 1)]),
    W(8, "narrow_bridge", [E("hellborn_reavers", 0, 1, true), E("hellborn_reavers", 0, 2), E("cinder_hounds", 1, 0), E("briar_tricksters", 1, 3), E("doom_diver", 2, 1)]),
    W(9, "open_plains", [E("brass_phalanx", 0, 1), E("iron_shieldwall", 0, 2), E("wolf_riders", 1, 0), E("gyro_bomber", 1, 3), E("voltaic_teslas", 2, 1), E("glade_archers", 2, 2)]),
    W(10, "high_ground", [E("iron_shieldwall", 0, 0), E("iron_shieldwall", 0, 1, true), E("iron_shieldwall", 0, 2, true), E("iron_shieldwall", 0, 3),
                          E("runic_cannoneers", 2, 0), E("runic_cannoneers", 2, 1), E("runic_cannoneers", 2, 2)],
      { name: "The Iron Fortress", mod: "fortress_ridge",
        desc: "Shieldwalls hold position (Brace always active, -40% frontal damage); the 3 Runic Cannoneers stand on the ridge (+30% range, +20% dmg) and pierce 4 targets instead of 3." }),

    W(11, "cursed_mire", [E("skeleton_levy", 0, 1, true), E("skeleton_levy", 0, 2), E("bone_dragon", 1, 1), E("cinder_hounds", 1, 3), E("necromancer_coven", 2, 1), E("necromancer_coven", 2, 2)]),
    W(12, "narrow_bridge", [E("brass_phalanx", 0, 1, true), E("brass_phalanx", 0, 2), E("aegis_colossus", 1, 1), E("voltaic_teslas", 2, 0), E("glade_archers", 2, 1, true), E("voltaic_teslas", 2, 3)]),
    W(13, "open_plains", [E("hellborn_reavers", 0, 1, true), E("hellborn_reavers", 0, 2, true), E("cinder_hounds", 1, 0), E("abyssal_behemoth", 1, 2), E("cinder_hounds", 1, 3), E("fae_monarch", 2, 1), E("briar_tricksters", 2, 2)]),
    W(14, "high_ground", [E("saurus_warriors", 0, 1, true), E("saurus_warriors", 0, 2, true), E("raptor_skirmishers", 1, 0, true), E("apex_trex", 1, 1), E("raptor_skirmishers", 1, 3),
                          E("runic_cannoneers", 2, 1), E("doom_diver", 2, 2), E("gyro_bomber", 2, 3)]),
    W(15, "open_plains", [E("blood_thralls", 0, 0, true), E("skeleton_levy", 0, 1, true), E("skeleton_levy", 0, 2, true), E("crimson_dreadlord", 1, 0),
                          E("apex_trex", 1, 1), E("apex_trex", 1, 2), E("necromancer_coven", 2, 1), E("necromancer_coven", 2, 2)],
      { name: "The Apex Coalition", mod: "apex_coalition",
        desc: "Both Apex T-Rexes have Apex Stampede (+40% speed, 2x knockback); the Crimson Dreadlord Shadowsteps at 0.5s and again at 20s; the Necromancers' Skeletons are free of the Summon Budget for the first 15s." })
  ];

  // ---------------------------------------------------------------------------
  // 8. ENDLESS MODE — deterministic generator for waveNo >= 16
  // ---------------------------------------------------------------------------
  var TERRAIN_CYCLE = ["open_plains", "narrow_bridge", "high_ground", "cursed_mire"];
  var POOLS = {
    anvil:      ["goblin_spearmen", "iron_shieldwall", "saurus_warriors", "blood_thralls", "skeleton_levy", "hellborn_reavers", "brass_phalanx"],
    flanker:    ["wolf_riders", "raptor_skirmishers", "crimson_flankers", "briar_tricksters", "cinder_hounds"],
    ranged:     ["glade_archers", "runic_cannoneers", "necromancer_coven", "voltaic_teslas"],
    mythicMid:  ["apex_trex", "bone_dragon", "abyssal_behemoth", "aegis_colossus", "crimson_dreadlord", "gyro_bomber"],
    mythicBack: ["doom_diver", "fae_monarch"]
  };
  var ENDLESS_BOSSES = [
    { name: "The Undying Host",      mod: "undying_host",     desc: "All Undead revive once at 50% HP; Necromancer Raise Dead every 3s.", core: [["bone_dragon", 1, 1], ["necromancer_coven", 2, 1], ["necromancer_coven", 2, 2]] },
    { name: "The Clockwork Bastion", mod: "clockwork_bastion", desc: "Resonant Grid active for the enemy; Aegis shields are 90 HP.",       core: [["aegis_colossus", 1, 1], ["voltaic_teslas", 2, 1], ["voltaic_teslas", 2, 2]] },
    { name: "The Abyssal Rift",      mod: "abyssal_rift",     desc: "Bloodlust Engine active for the enemy from second 0.",                 core: [["abyssal_behemoth", 1, 1], ["abyssal_behemoth", 1, 2], ["cinder_hounds", 1, 3]] },
    { name: "The Wild Court",        mod: "wild_court",       desc: "Glamour Veil active for the enemy; Fae Monarch pierce has no falloff.", core: [["fae_monarch", 2, 1], ["briar_tricksters", 1, 0], ["briar_tricksters", 1, 3]] }
  ];

  function makeRng(seed) {           // mulberry32 — deterministic per waveNo
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateEndlessWave(waveNo) {
    var w = Math.max(16, Math.floor(Number(waveNo) || 16));
    var n = w - 15;                                     // endless depth 1, 2, 3...
    var rng = makeRng(Math.imul(w, 2654435761) ^ 0x9E3779B9);
    var pick = function (arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; };
    var hpMult  = Math.round((1 + 0.12 * n + 0.004 * n * n) * 1000) / 1000;
    var dmgMult = Math.round((1 + 0.08 * n + 0.003 * n * n) * 1000) / 1000;
    var vetChance = Math.min(0.9, 0.25 + 0.03 * n);
    var mythicChance = Math.min(0.75, 0.2 + 0.02 * n);
    var regimentCount = Math.min(12, 6 + Math.floor(n / 3));
    var isBoss = (w % 5 === 0);
    var boss = isBoss ? ENDLESS_BOSSES[Math.floor(w / 5) % ENDLESS_BOSSES.length] : null;

    var used = {};
    var army = [];
    function place(unitId, col, row, vet) {
      var key = col + "," + row;
      if (used[key] || col < 0 || col > 2 || row < 0 || row > 3) return false;
      used[key] = true;
      army.push({ unitId: unitId, col: col, row: row, veteran: !!vet });
      return true;
    }
    if (boss) {
      for (var b = 0; b < boss.core.length; b++) place(boss.core[b][0], boss.core[b][1], boss.core[b][2], true);
    }
    // Slot fill order: centre front, flanks, backline, then remaining.
    var order = [[0,1],[0,2],[2,1],[1,0],[1,3],[2,2],[0,0],[0,3],[1,1],[1,2],[2,0],[2,3]];
    for (var i = 0; i < order.length && army.length < regimentCount; i++) {
      var c = order[i][0], r = order[i][1];
      if (used[c + "," + r]) continue;
      var id;
      if (c === 0) id = pick(POOLS.anvil);
      else if (c === 2) id = (rng() < mythicChance * 0.5) ? pick(POOLS.mythicBack) : pick(POOLS.ranged);
      else if (r === 0 || r === 3) id = pick(POOLS.flanker);
      else id = (rng() < mythicChance) ? pick(POOLS.mythicMid) : pick(POOLS.flanker);
      place(id, c, r, rng() < vetChance);
    }
    return {
      waveNo: w, act: 4, isBoss: isBoss,
      bossName: boss ? boss.name : null, bossMod: boss ? boss.mod : null, bossModDesc: boss ? boss.desc : null,
      terrainId: TERRAIN_CYCLE[w % TERRAIN_CYCLE.length],
      statScale: { hpMult: isBoss ? Math.round(hpMult * 1.15 * 1000) / 1000 : hpMult, dmgMult: dmgMult },
      enemyArmy: army
    };
  }

  // ---------------------------------------------------------------------------
  // 9. ASSEMBLE + REGISTER
  // ---------------------------------------------------------------------------
  var CORE_PACK = {
    id: "core_v1",
    version: "1.0.0",
    factions: factions,
    units: units,
    banners: banners,
    terrains: terrains,
    warbands: warbands,
    economy: economy,
    waves: waves,
    generateEndlessWave: generateEndlessWave
  };

  global.CONTENT_PACKS.push(CORE_PACK);
  global.NL.CORE_PACK = CORE_PACK;
})(typeof window !== "undefined" ? window : globalThis);
