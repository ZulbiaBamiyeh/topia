# NEON LEGIONS v1.0 — Shared Canonical IDs & Module Contracts

All modules are plain ES5/ES6 browser scripts (NO `import`/`export` syntax required; they attach cleanly to `window.NL` or global `CONTENT_PACKS`) so `tools/assemble.js` can inline them directly into `/workspace/topia/index.html` with zero bundler and zero external assets.

## 1. Locked 8 Factions (`factionId` & Neon Colors)
1. `goblins` — **Goblins** (`#39FF14` Neon Green)
2. `vampires` — **Vampires** (`#FF2A55` Crimson)
3. `lizardmen` — **Lizardmen** (`#00F0D0` Teal)
4. `dwarves` — **Dwarves** (`#FFB800` Burnished Gold)
5. `undead` — **Undead** (`#E8EEF5` Bone White)
6. `fae` — **Fae** (`#00E5FF` Neon Cyan) — *Replaces Wood Elves: agile kiting archers, illusion/blink tricksters, piercing volleys*
7. `chaos` — **Chaos** (`#FF00FF` Magenta) — *Reckless AoE berserkers scaling in prolonged brawls*
8. `clockwork` — **Clockwork** (`#B8C7D9` Chrome Silver) — *Heavy constructs sharing shields/buffs with adjacent squads*

## 2. Locked 24 Units (`unit.id` — 3 per faction: Common / Rare / Mythic)
- **Goblins:** `goblin_spearmen` (Common, anvil), `wolf_riders` (Rare, flanker), `doom_diver` (Mythic, ranged)
- **Dwarves:** `iron_shieldwall` (Common, anvil), `runic_cannoneers` (Rare, ranged), `gyro_bomber` (Mythic, flanker)
- **Lizardmen:** `saurus_warriors` (Common, anvil), `raptor_skirmishers` (Rare, flanker), `apex_trex` (Mythic, juggernaut)
- **Vampires:** `blood_thralls` (Common, anvil), `crimson_flankers` (Rare, flanker), `crimson_dreadlord` (Mythic, flanker)
- **Undead:** `skeleton_levy` (Common, anvil), `necromancer_coven` (Rare, ranged), `bone_dragon` (Mythic, juggernaut)
- **Fae:** `glade_archers` (Common, ranged), `briar_tricksters` (Rare, flanker), `fae_monarch` (Mythic, ranged)
- **Chaos:** `hellborn_reavers` (Common, anvil), `cinder_hounds` (Rare, flanker), `abyssal_behemoth` (Mythic, juggernaut)
- **Clockwork:** `brass_phalanx` (Common, anvil), `voltaic_teslas` (Rare, ranged), `aegis_colossus` (Mythic, juggernaut)

## 3. Locked 15 War Banners (`banner.id`)
1. `volatile_sapper` — Goblins explode for 15 AoE damage on death.
2. `necrotic_standard` — Every 4th unit that dies (friend or foe) rises as a friendly Skeleton.
3. `blood_tribute` — When an allied regiment routes, all Vampires gain +50% permanent Attack Speed & Damage for the battle.
4. `anvil_and_hammer` — Enemies engaged with a Dwarf regiment take 2x damage from Flankers & Juggernauts.
5. `apex_stampede` — Juggernauts gain +40% Move Speed and double Trample knockback.
6. `war_profiteer` — Earn +$1 Gold during battle per 15 enemy units killed (max +$8/wave).
7. `frenzied_mob` — Regiments with 25+ starting units gain +35% Move Speed & ignore first 5s of morale loss.
8. `artillery_calibration` — Ranged units fire 35% faster if they haven't moved in the last 3s.
9. `crimson_feast` — When a Vampire heals to full HP, emits a 20-damage shockwave to adjacent enemies.
10. `cursed_ledger` — Start every shop with 1 Free Reroll and raise Interest cap from $5 to $8.
11. `last_stand` — Below 25% models remaining, a regiment becomes Fearless & deals 2x damage for 5s.
12. `reinforcement_horn` — At 10s into battle, summon a free copy of your cheapest regiment on the flanks.
13. `glamour_veil` — Fae & Ranged units gain 35% dodge against projectiles and blink backward when first hit in melee.
14. `bloodlust_engine` — Chaos units & any regiment in combat >6s gain +12% Damage every 2s (stacking).
15. `resonant_grid` — Clockwork & Anvil regiments pulse a 20-HP neon shield to all allies within 120px every 5s.

## 4. Locked 4 Terrains (`terrain.id`)
1. `open_plains` — Open Plains (standard movement; wide flanking lanes)
2. `narrow_bridge` — The Narrow Bridge (central chokepoint walls; Aerial ignores)
3. `high_ground` — High Ground Ridge (glowing backline ridge: +30% Range, +20% Damage)
4. `cursed_mire` — Cursed Mire (center lane -40% move speed; Aerial ignores)

## 5. Locked 4 Starter Warbands (`warband.id`)
1. `vanguard_pact` — Default unlocked (Iron Shieldwall + Glade Archers + Goblin Spearmen, $8)
2. `goblin_swarm` — Unlockable: The Goblin Swarm (2x Goblin Spearmen + Wolf Riders + Volatile Sapper Banner)
3. `iron_guard` — Unlockable: The Iron Guard (Iron Shieldwall + Brass Phalanx + Runic Cannoneers)
4. `blood_court` — Unlockable: The Blood Court (Blood Thralls + Crimson Flankers + Skeleton Levy + Blood Tribute Banner)

## 6. Module File Ownership & Global Contracts
All scripts assume `window.NL = window.NL || {};` and `window.CONTENT_PACKS = window.CONTENT_PACKS || [];`.

1. **`src/core-pack.js`** (Narrative Systems Architect):
   - Defines `const CORE_PACK = { id: "core_v1", factions, units, banners, terrains, warbands, economy, waves, generateEndlessWave(waveNo) };`
   - Pushes `CORE_PACK` onto `window.CONTENT_PACKS` and sets `window.NL.CORE_PACK = CORE_PACK`.
   - Unit fields: `{ id, factionId, name, rarity, role, cost, squadSize, hp, dmg, speed, range, attackCd, mass, morale, traitId, traitName, traitDesc, spriteKey }`
   - Banner fields: `{ id, name, cost, desc, triggerEvent, factionHint }`
   - Wave fields: `{ waveNo, act, isBoss, bossName, bossMod, terrainId, enemyArmy: [{ unitId, col, row, veteran }] }`
2. **`src/sprites.js`** (Worldbuilder & Lore Master):
   - Sets `window.NL.Sprites = { init(factions, units), getSprite(unitId, side, variant), drawBattlefield(ctx, w, h, terrainId, time), getFactionIconSvg(factionId) }`
   - `side`: `'player' | 'enemy'`
   - `variant`: `'normal' | 'flash' | 'veteran' | 'veteran_flash'`
   - Pre-renders crisp offscreen `<canvas>` sprites at startup for all 24 units (size ~28–56px depending on unit mass/giant status).
3. **`src/copy-audio.js`** (Dialogue & Comedy Writer):
   - Sets `window.NL.Copy = { unitBlurbs: { [unitId]: str }, bannerQuips: { [bannerId]: str }, bossIntros: { [waveNo]: str }, mvpLines: { victory: [str], defeat: [str] }, terrainTips: { [terrainId]: str }, warbandTaglines: { [warbandId]: str } }`
   - Sets `window.NL.Audio = { init(), setMuted(bool), isMuted(), play(sfxName) }` where `sfxName` supports: `'hit'`, `'arrow'`, `'cannon'`, `'explosion'`, `'trample'`, `'route'`, `'buy'`, `'sell'`, `'reroll'`, `'merge'`, `'crate'`, `'victory'`, `'defeat'`, `'click'`, `'horn'`. Safe no-op if AudioContext unavailable/suspended.
4. **`src/sim-engine.js`, `src/ui-app.js`, `tools/assemble.js`** (Lead Engineer & Art Designer):
   - Consumes `window.CONTENT_PACKS`, `window.NL.Sprites`, `window.NL.Copy`, `window.NL.Audio`.
   - `node tools/assemble.js` compiles `index.html` into `/workspace/topia/index.html`.
