# NEON LEGIONS v1.0 — 01 Systems Design & Balance Spec

Owner: Systems & Data Architect · Data source of truth: `src/core-pack.js` (`CORE_PACK`, id `core_v1`) · Canonical IDs: `docs/00-canonical-ids.md`

**Conventions used everywhere below**
- Distances in **px** (battlefield logical size 1280×720), speed in **px/sec**, time in **seconds**, simulation tick 1/60 s.
- Speed bands: Slow **42**, Med **60**, Fast **82**, Very Fast **105** (DESIGN.md units use these exactly; new units sit on or near a band).
- Deployment grid per side: **col 0 = Frontline**, **col 1 = Midline / flank staging**, **col 2 = Backline**; **row 0 = top flank edge**, rows 1–2 centre lanes, **row 3 = bottom flank edge**. The enemy grid is mirrored. 3 × 4 = 12 cells, at most one regiment per cell.
- "Model" = one soldier. "Regiment" = one squad (one card / one grid cell).
- **Morale data rule:** every unit carries `morale: 100` so UI morale bars never divide by zero. Undead units (`skeleton_levy`, `necromancer_coven`, `bone_dragon`) also carry `moraleImmune: true`: their morale is pinned at 100, they never route, and they never emit Route Shock. Other optional engine flags: `aerial: true` (`gyro_bomber`), `braces: true` (`iron_shieldwall`, `aegis_colossus`).

---

## Section 1 — Design Audit: The 4 Biggest Pitfalls & Mechanical Fixes

### Pitfall 1 — Spreading the shop over 8 factions makes Veteran merges unreachable
24 units across 8 factions, with 3 regiment cards per shop, means a given Common turns up rarely. With uniform draws inside the rarity, one specific Common shows up in about 3 × 0.75 / 8 ≈ **0.28 cards per Act I shop**. Getting 3 copies by Wave 5 (5 shops plus rerolls) is mostly luck, so the 1.8× Veteran hook rarely fires and drafting feels random.

**Fixes (all in `economy`):**
1. **Duplicate bias:** `duplicateBias.ownedUnitWeightMult = 1.5`. When a shop slot rolls a unit inside a rarity, any Common or Rare you already own gets 1.5× draw weight. Mythics get no bias. An owned Common's per-card chance rises from 1/8 to 1.5/8.5 of the Common roll.
2. **Freeze is free** (`freeze.cost = 0`). A frozen card stays for the next shop, so a player can hold the second copy while hunting for the third.
3. **Faction Crate ($6) is a merge tool:** it shows 3 regiments from **one faction**, and the faction it picks is weighted ×2 toward factions you own. Its Act I odds are 60/35/5.
4. **Starter Warbands pre-seed pairs:** `goblin_swarm` starts with 2× `goblin_spearmen`, so one more copy makes a Veteran.
5. **Veteran tier cap:** `veteranMerge.maxTier = 1`. A 4th copy is a new base regiment, so merges never compound into 3.24× monsters.

### Pitfall 2 — Kiting and stalemate loops (ranged vs ranged, Fae blink, Glamour Veil)
Ranged units kite backward and Fae blink away. Two backline-heavy armies can then hold position at max range forever, or a single melee regiment can chase a kiting archer to the map edge.

**Fixes:**
1. **Kite budget:** a Ranged regiment may kite at most **3 times per battle**, plus **1 more per 10 s** of battle time. Each kite is a 40 px retreat. Glade Archers' Skirmish Step uses the same 40 px hop with a 2 s internal cooldown and draws from the same budget.
2. **Backline wall:** no unit may retreat past x = 40 px from its own map edge. A pinned ranged unit then **fights in melee at 50% of its dmg**.
3. **Glamour Veil caps:** the melee blink fires **once per regiment per battle** (`blinksPerRegiment: 1`). Projectile dodge is 35% and never applies to AoE splash or chain-lightning jumps.
4. **Sudden Death:** `battleTimeLimitSec = 75`. From **t = 45 s**, every non-Undead regiment loses **2 morale/s**, and all ranged attacks gain **+3% range per second**, up to +60%. At 75 s, the side with more **remaining total HP %** wins. Ties go to the player.
5. **Advance trigger:** a Ranged regiment that has not dealt damage for **6 s** advances 80 px toward the nearest enemy.

### Pitfall 3 — Infinite summon lag and snowballing (Necromancer, Necrotic Standard, Reinforcement Horn)
Raise Dead revives 3 models every 4 s, and Necrotic Standard raises every 4th death on the whole battlefield. Each new Skeleton creates more deaths, which is runaway growth. It kills 60 FPS and makes Undead the dominant build.

**Fixes:**
1. **Global Summon Budget:** `summonBudget.maxActiveSummonsPerSide = 60` and `maxTotalModels = 420` across both sides. When the budget is full, summon triggers are skipped. They do not queue.
2. **Summons don't feed summons:** Necrotic Standard counts only non-summoned deaths (`countsSummons: false`). War Profiteer ignores summoned kills.
3. **Summoned Skeletons are weak:** 18 HP / 5 DMG / mass 1. They are never Veteran, and they **crumble after 20 s**.
4. **Reinforcement Horn** spawns exactly one non-Veteran copy that does not count toward the Army Cap.
5. **Render budget:** the engine draws at most 420 models. Raised Skeletons reuse the `skeleton_levy` sprite cache.

### Pitfall 4 — Morale chain-routs vs Undead immunity (all-or-nothing morale)
Route Shock can cascade: one rout breaks three neighbours, and the battle is decided in 4 s. Undead ignore morale completely, which makes morale damage (Doom Diver, T-Rex Terror, Pestilent Breath) worthless against them.

**Fixes:**
1. **Route Shock cap and cooldown:** a regiment can take Route Shock at most **once per 4 s**. The shock is **−15 morale** within **140 px** (−30 if the routing regiment was Veteran). It is never doubled by flanking. `goblin_spearmen` (Expendable) emit none.
2. **Rally:** morale regenerates at **+3/s** after 3 s without taking damage. A routing regiment that climbs back to 30 morale before leaving the screen rallies.
3. **Morale damage converts to Decay vs Undead:** any morale damage applied to a `moraleImmune` regiment becomes **Decay HP damage = 25% of the morale value**, spread over its models. Morale builds keep a real (smaller) answer to Undead, and Undead stay unbreakable.
4. **Undead pay for immunity:** Skeleton Levy and Necromancer Coven are Slow (42 px/s) and low-damage, so flankers and AoE punish them. Bone Dragon has the lowest Squad DPS of any Mythic (27.5).

---

## Section 2 — Combat Math & Core Systems

### 2.1 Damage pipeline (per hit)
```
final = dmg × vetMult(1.8 if Veteran) × statScale.dmgMult × terrainMult × bannerMults × traitMults × flankDmg × (1 − frontalReduction) × (1 − linkedPlating)
```
- **flankDmg:** an attack from the side or rear does **+25% HP damage**, on top of the 2× morale damage below.
- Shields (Resonant Grid, Aegis Field) absorb damage before HP. Shields from different sources take the larger value. They do not add together.
- Overkill carries over to the next model in the same regiment only for AoE, pierce, and cleave hits.

### 2.2 Morale, Routing & Flanking
- **Base morale:** `100` for every regiment. A regiment **routes at 0**: it stops attacking, flees toward its own map edge at 1.2× speed, and is removed when it leaves the screen. It does **not** count as surviving for the +$1 bonus.
- **Flanking cone:** each regiment's facing is its movement or attack vector. An attacker is **Flanking** when the angle between the defender's facing and the vector from the defender to the attacker is **> 60°** (outside the 120° frontal cone). From the side or rear = **2× morale damage**.
- **Casualty-rate drain:** each tick, `moraleLoss = 40 × (modelsLostInLast2s / startingModels) × flankMult`. In addition:
  - **Mass casualty spike:** losing ≥ 20% of starting models within 2 s gives an extra **−10** (at most once per 3 s).
  - **Charge Shock (first strike):** the first time a regiment is hit in melee by a Flanker or Juggernaut: **−10** (−20 if flanked).
- **Route Shock:** when an allied regiment routes, every allied regiment within **140 px** loses **15** morale. Each regiment has a **4 s** shock cooldown.
- **Regeneration / Rally:** +3 morale/s after 3 s without taking damage. A routing regiment that regenerates to 30 rallies.
- **Undead immunity:** `moraleImmune: true`. Morale is pinned at 100. Incoming morale damage becomes Decay (25% of the value as HP damage). No Route Shock is emitted.
- **Expendable (`goblin_spearmen`):** emits no Route Shock when it routes or is wiped out.
- **Cold-Blooded (`saurus_warriors`):** ignores Charge Shock and all morale loss during the **first 4 s** after first entering melee.
- **Frenzied Mob (banner):** regiments with ≥ 25 starting models ignore all morale loss for the first **5 s** of battle and get +35% move speed. Eligible: Goblin Spearmen (40), Skeleton Levy (32, speed only, since already immune), and Veteran Blood Thralls (24 × 1.25 = 30).
- **Last Stand (banner):** below **25%** models remaining, the regiment becomes Fearless (morale locked, cannot route) and deals **2× damage for 5 s**. Once per regiment per battle. When it ends, morale is set to max(current, 25).
- **Terror (`apex_trex`):** −4 morale/s to every enemy regiment within 140 px (Decay on Undead).
- **Living Ammo (`doom_diver`):** −12 flat morale to every regiment struck.
- **Pestilent Breath (`bone_dragon`):** struck regiments take 1.5× morale damage and −50% healing for 5 s.

### 2.3 Mass, Knockback & Trample
- **Mass tiers 1..10:** 1 = Light Swarm, 2 = Light Cavalry or Skirmisher, 3 = Heavy Infantry, 4–5 = Siege or Elite, 8–10 = Giant Monster.
- **Collision:** a unit can push through a model with mass ≤ (own mass − 2). Otherwise it stops and fights.
- **Knockback impulse** (on each Juggernaut or charge hit against a lighter target):
  ```
  impulsePx = 18 × (attackerMass − targetMass) / targetMass × stampedeMult     (0 if attackerMass ≤ targetMass; clamp 0..90 px)
  ```
  The impulse is applied over 0.25 s. A knocked-back model cannot attack for 0.5 s. Example: T-Rex (10) hits a Goblin (1): 18 × 9 = 162, clamped to 90 px. T-Rex hits Saurus (3): 42 px.
- **Trample (attackers with mass ≥ 8):** while moving at ≥ 50% speed, deals **AoE trample damage = 0.4 × dmg** to every enemy model with mass ≤ 2 inside a **36 px** radius in front of it. **Cooldown:** each target can be trampled once per **0.6 s**. Trample adds micro screen-shake.
- **Brace (`iron_shieldwall`, `aegis_colossus`):** braced regiments take no knockback and no trample damage from the front 180° arc. The trampler stops dead and must melee. Shieldwall also takes −40% damage from the front.
- **Apex Stampede (banner):** Juggernauts get +40% move speed and `stampedeMult = 2.0`. The 90 px knockback clamp and Brace still apply.

### 2.4 The 4 AI Roles
| Role | Target selection (in priority order) | Pathing / lane arcs | Special triggers |
|---|---|---|---|
| **anvil** | 1) enemy currently engaging the nearest allied anvil · 2) nearest enemy in its own lane (±1 row) · 3) nearest enemy | Straight march along its row lane at full speed; holds formation width 90 px | Stops and locks in melee; never retreats unless routed |
| **flanker** | 1) Ranged-role enemies · 2) routing enemies · 3) the enemy regiment with the lowest current HP · 4) nearest | **Lane arc:** rows 0–1 swing along the top edge (y = 60 px), rows 2–3 along the bottom (y = 660 px). It follows a quadratic Bézier from its spawn to a point 120 px behind the enemy backline, then dives. Aerial units fly straight. | Re-targets after each kill; Briar Blink, Ambush, and Shadowstep skip or shorten the arc |
| **ranged** | 1) artillery (Cannoneers, Doom Diver, Teslas, Monarch): the highest-mass enemy in range; archers (Glade, Necromancer): the nearest enemy · 2) whoever is engaging an allied ranged unit | Advances until the first enemy is in range, then holds | **Kite trigger:** an enemy within 110 px → retreat 40 px (kite budget per Section 1). **Advance trigger** after 6 s without dealing damage. **Artillery Calibration** needs 3 s without moving. |
| **juggernaut** | The densest enemy cluster: the point with the most enemy models within 100 px (re-evaluated every 1.5 s) | Straight line, ignoring collision with mass ≤ own − 2; trample applies | Stops on a Braced regiment; Terror and Aegis auras are always on |

**Terrain modifiers (`terrains[].effects`):**
- `open_plains`: standard movement. The flanker arc radius is ×1.25, so lanes run wider.
- `narrow_bridge`: in the middle third of the map, only the central **40%** of field height (y 216–504) can be crossed. Flanker arcs collapse into the bridge (`flankArcMult 0`). Rewards Brace, pierce, and trample. **Aerial ignores.**
- `high_ground`: the ridge covers deploy **col 2** for both sides. Units standing on it get **+30% range and +20% damage**. Ranged units won't leave the ridge until the 6 s advance trigger fires.
- `cursed_mire`: the central **50%** of field height has movement ×0.6. Flankers use dry-edge arcs (y < 180 or y > 540) at full speed. **Aerial ignores.**

---

## Section 3 — Balatro Shop Economy & Meta-Progression

### 3.1 Gold per wave (paid after the MVP Recap)
```
income = baseWaveBounty[act] + 1 × survivingRegiments + min(cap, floor(goldHeld / 10)) + warProfiteerGold
baseWaveBounty = { Act I: $6, Act II: $8, Act III: $10, Endless: $10 + floor((wave−15)/5) }
cap = $5  ($8 with Cursed Ledger)
```
Interest is calculated on gold held **before** that wave's income is added. The default starting gold (Vanguard Pact) is $8.

### 3.2 Shop
- **Layout:** 2 War Banner offers (top shelf, beside your **5 owned Banner slots**), 3 Regiment cards, 2 Sealed Crates.
- **Prices:** Common $4 · Rare $7 · Mythic $12 · War Banner $8 · Faction Crate $6 · Monster & Relic Crate $10.
- **Reroll:** costs `$2 + $1 × rerollsThisShop`, so $2, $3, $4… The count resets each wave. Cursed Ledger makes the first reroll free, and the count still increments after it.
- **Freeze:** free. Click a card to lock it for exactly the next shop.
- **Sell:** Banners refund 50% (floor). Regiments refund 50% of the price paid. A Veteran's cost basis is 3× the base cost.
- **Army Cap:** 4 in Act I, 6 in Act II, 8 in Act III and Endless. The grid holds 12 cells, so the cap always fits.
- **Veteran Merge:** 3 copies of the same `unit.id` merge automatically into one Veteran: **HP ×1.8, DMG ×1.8, squadSize ×1.25** (rounded half up: 40→50, 6→8, 1→1). Veteran is the maximum tier.
- **Rarity odds per Regiment card:** Act I 75/22/3 · Act II 50/38/12 · Act III 30/45/25 · Endless = Act III. The unit inside the rarity is uniform, with the duplicate bias (×1.5 for owned Commons and Rares).
- **Faction Crate ($6):** pick 1 of 3 regiments from one faction (the faction is weighted ×2 toward factions you own). Odds per card: Act I 60/35/5, Act II 40/45/15, Act III 25/50/25.
- **Monster & Relic Crate ($10):** pick 1 of 3. Each option rolls Mythic unit 45% / War Banner 40% / Rare unit 15%. No duplicate Banners you already own.

### 3.3 Meta-progression (`localStorage`)
- **War Tokens:** Act I boss +1, Act II boss +2, Act III boss (run win) +3, plus +1 per 10 Endless waves (at most +5 from Endless per run). A full winning run pays 6.
- **4 Starter Warbands:**

| id | Contents | Start gold | Unlock |
|---|---|---|---|
| `vanguard_pact` | Iron Shieldwall + Glade Archers + Goblin Spearmen | $8 | Default |
| `goblin_swarm` | 2× Goblin Spearmen + Wolf Riders + Volatile Sapper Banner | $2 | Beat The Endless Tide (W5) **or** spend 3 War Tokens |
| `iron_guard` | Iron Shieldwall + Brass Phalanx + Runic Cannoneers | $4 | Beat The Iron Fortress (W10) **or** spend 6 War Tokens |
| `blood_court` | Blood Thralls + Crimson Flankers + Skeleton Levy + Blood Tribute Banner | $0 | Beat The Apex Coalition (W15) **or** spend 10 War Tokens |

- Also tracked: Highest Endless Wave, Discovered Mythics and Banners. Endless pays +1 meta shard per wave cleared. Auto-Advance is on by default.

---

## Section 4 — Complete 24-Unit Roster & Balance Table
The 15 DESIGN.md units keep their exact Squad / HP / DMG / Mass and traits. The 9 new Fae, Chaos, and Clockwork units are tuned to sit inside the **Total HP** and **Squad DPS** bands of existing units with the same rarity. Squad DPS = squadSize × dmg / attackCd, before traits.

| Faction | id | Name | Rarity | Role | Cost | Squad | HP | DMG | Speed px/s | Range px | AtkCd s | Mass | Morale | Trait (traitId) | Total HP | Squad DPS |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| goblins | `goblin_spearmen` | Goblin Spearmen | common | anvil | $4 | 40 | 12 | 4 | 82 | 26 | 0.9 | 1 | 100 | **Expendable** (`expendable`): Routing or being wiped out does not lower nearby allies' morale (no Route Shock emitted). | 480 | 177.8 |
| goblins | `wolf_riders` | Wolf Riders | rare | flanker | $7 | 16 | 28 | 9 | 105 | 28 | 0.8 | 2 | 100 | **Pack Hunt** (`pack_hunt`): Deals +50% damage to routing units and to Ranged-role units. | 448 | 180.0 |
| goblins | `doom_diver` | Doom Diver Catapult | mythic | ranged | $12 | 3 | 90 | 45 | 42 | 360 | 2.4 | 4 | 100 | **Living Ammo** (`living_ammo`): Each shot is an exploding goblin: 45 dmg in a 60px AoE plus 12 flat morale damage to every regiment hit. | 270 | 56.3 |
| dwarves | `iron_shieldwall` | Iron Shieldwall | common | anvil | $4 | 20 | 55 | 6 | 42 | 24 | 1.2 | 4 | 100 | **Brace** (`brace`): Takes -40% damage from the front 180-degree arc and blocks Giant Trample (no knockback, no trample damage) while stationary or advancing. | 1100 | 100.0 |
| dwarves | `runic_cannoneers` | Runic Cannoneers | rare | ranged | $7 | 6 | 40 | 28 | 42 | 320 | 2.2 | 3 | 100 | **Armor Piercer** (`armor_piercer`): Cannonballs travel in a line and hit up to 3 targets (100% / 80% / 60% damage). | 240 | 76.4 |
| dwarves | `gyro_bomber` | Gyro-Bomber Wing | mythic | flanker | $12 | 4 | 110 | 35 | 82 | 60 | 1.6 | 3 | 100 | **Aerial** (`aerial`): Ignores terrain and collision; drops burning bombs (35 dmg in 50px + 4 dmg/s burn for 3s) on the densest enemy frontline cluster. | 440 | 87.5 |
| lizardmen | `saurus_warriors` | Saurus Warriors | common | anvil | $4 | 18 | 48 | 11 | 60 | 26 | 1 | 3 | 100 | **Cold-Blooded** (`cold_blooded`): Immune to first-strike morale shock: ignores all morale damage during the first 4s after first entering melee, and the Charge Shock spike. | 864 | 198.0 |
| lizardmen | `raptor_skirmishers` | Raptor Skirmishers | rare | flanker | $7 | 12 | 35 | 14 | 105 | 26 | 0.8 | 2 | 100 | **Ambush** (`ambush`): Invisible and untargetable until within 90px of an enemy or after attacking; first strike out of stealth deals +50% damage. | 420 | 210.0 |
| lizardmen | `apex_trex` | Apex T-Rex | mythic | juggernaut | $12 | 1 | 650 | 85 | 60 | 40 | 1.8 | 10 | 100 | **Trample & Terror** (`trample_terror`): Plows through mass <= 2 models with full trample; every enemy regiment within 140px loses 4 morale per second. | 650 | 47.2 |
| vampires | `blood_thralls` | Blood Thralls | common | anvil | $4 | 24 | 25 | 8 | 60 | 24 | 1 | 1 | 100 | **Siphon** (`siphon`): Heals for 20% of damage dealt (cannot exceed max HP; dead models are not revived). | 600 | 192.0 |
| vampires | `crimson_flankers` | Crimson Flankers | rare | flanker | $7 | 10 | 45 | 18 | 105 | 28 | 0.85 | 2 | 100 | **Thirst** (`thirst`): Gains +25% Attack Speed for 4s after scoring a kill (refreshes, does not stack). | 450 | 211.8 |
| vampires | `crimson_dreadlord` | Crimson Dreadlord | mythic | flanker | $12 | 1 | 420 | 65 | 105 | 30 | 1 | 5 | 100 | **Shadowstep** (`shadowstep`): At battle start (t = 0.5s) teleports directly behind the enemy backline regiment with the lowest HP; heals 35% max HP on each kill. | 420 | 65.0 |
| undead | `skeleton_levy` | Skeleton Levy | common | anvil | $4 | 32 | 18 | 5 | 42 | 24 | 1.1 | 1 | 100 (immune) | **Fearless** (`fearless`): Immune to morale loss; never routes; fights to the last bone. | 576 | 145.5 |
| undead | `necromancer_coven` | Necromancer Coven | rare | ranged | $7 | 6 | 35 | 10 | 42 | 240 | 1.6 | 2 | 100 (immune) | **Raise Dead** (`raise_dead`): Every 4s, revives 3 fallen models (friend or foe) within 200px as friendly Skeletons (18 HP / 5 DMG, mass 1). Capped by the global Summon Budget. | 210 | 37.5 |
| undead | `bone_dragon` | Bone Dragon | mythic | juggernaut | $12 | 1 | 520 | 55 | 82 | 70 | 2 | 8 | 100 (immune) | **Pestilent Breath** (`pestilent_breath`): Breath hits a 70px / 60-degree cone; struck regiments receive -50% healing and take 1.5x morale damage for 5s. | 520 | 27.5 |
| fae | `glade_archers` | Glade Archers | common | ranged | $4 | 18 | 16 | 6 | 64 | 300 | 1.2 | 1 | 100 | **Skirmish Step** (`skirmish_step`): After each volley, if any enemy is within 110px, hops 40px directly away (no attack delay). Max 1 hop per 2s. | 288 | 90.0 |
| fae | `briar_tricksters` | Briar Tricksters | rare | flanker | $7 | 10 | 34 | 15 | 100 | 26 | 0.9 | 2 | 100 | **Briar Blink** (`briar_blink`): At 1s and every 8s, blinks up to 160px to the rear of the nearest Ranged enemy; the first hit after a blink deals 2x damage. | 340 | 166.7 |
| fae | `fae_monarch` | Fae Monarch | mythic | ranged | $12 | 1 | 380 | 48 | 60 | 340 | 1.6 | 5 | 100 | **Piercing Starfall** (`piercing_starfall`): Bolts pierce every model on a 340px line (-20% per target, min 40%). Allied Fae within 160px gain +20% attack speed. | 380 | 30.0 |
| chaos | `hellborn_reavers` | Hellborn Reavers | common | anvil | $4 | 22 | 30 | 7 | 64 | 26 | 1 | 2 | 100 | **Blood Frenzy** (`blood_frenzy`): Every 3s spent in melee: +8% damage (max 6 stacks = +48%). Stacks decay one per 2s out of melee. | 660 | 154.0 |
| chaos | `cinder_hounds` | Cinder Hounds | rare | flanker | $7 | 12 | 32 | 12 | 100 | 24 | 0.85 | 2 | 100 | **Cinder Trail** (`cinder_trail`): Leaves a burning trail (3 dmg/s for 3s to enemies crossing it); each hound bursts for 10 AoE damage in 40px on death. | 384 | 169.4 |
| chaos | `abyssal_behemoth` | Abyssal Behemoth | mythic | juggernaut | $12 | 1 | 600 | 70 | 48 | 40 | 2 | 9 | 100 | **Abyssal Cleave** (`abyssal_cleave`): Attacks cleave a 120-degree arc; gains +5% damage per 10% max HP lost (max +45%). | 600 | 35.0 |
| clockwork | `brass_phalanx` | Brass Phalanx | common | anvil | $4 | 16 | 50 | 6 | 44 | 32 | 1.3 | 3 | 100 | **Linked Plating** (`linked_plating`): Allied regiments whose centre is within 90px take -15% damage (does not stack with other Linked Plating). | 800 | 73.8 |
| clockwork | `voltaic_teslas` | Voltaic Teslas | rare | ranged | $7 | 4 | 45 | 20 | 46 | 240 | 1.8 | 3 | 100 | **Chain Lightning** (`chain_lightning`): Bolts arc to 3 additional models within 70px of the previous target (-25% damage per jump). | 180 | 44.4 |
| clockwork | `aegis_colossus` | Aegis Colossus | mythic | juggernaut | $12 | 1 | 720 | 50 | 42 | 36 | 2.2 | 10 | 100 | **Aegis Field** (`aegis_field`): Every 6s grants a 60-HP shield (lasts 6s, no stacking) to every allied regiment within 140px. Braced: immune to enemy trample knockback. | 720 | 22.7 |

**Balance notes for the 9 new units**
- **Commons** (existing band: Total HP 480–1100, DPS 100–198). `glade_archers` (288 / 90) is the only Common ranged unit, so it trades bulk for 300 px of safety. `hellborn_reavers` (660 / 154) rises to 228 DPS at 6 Blood Frenzy stacks (18 s in melee), which pays off in long brawls. `brass_phalanx` (800 / 74) is the lowest-damage Common, and its −15% Linked Plating aura makes up the value.
- **Rares** (band: HP 210–450, DPS 38–212). `briar_tricksters` (340 / 167) bursts on each blink and counters enemy backlines. `cinder_hounds` (384 / 169) add area denial with their trail and death bursts. `voltaic_teslas` (180 / 44 base) reach about 121 effective DPS when all 3 chain jumps land (×1 + 0.75 + 0.56 + 0.42), which makes them the swarm counter.
- **Mythics** (band: Total HP 270–650, DPS 27–88). `fae_monarch` (380 / 30 base) pierces every model on a line and works as a line breaker. `abyssal_behemoth` (600 / 35) rises to 51 DPS at low HP with a 120° cleave. `aegis_colossus` (720 / 23) has the most HP and least damage: a support Juggernaut that braces and shields allies within 140 px for 60 HP every 6 s.

---

## Section 5 — All 15 War Banners & Broken Cross-Faction Archetypes
Every Banner costs **$8**, you can hold **5** at once, and a sale refunds **50%**. `triggerEvent` values are engine hooks: `onUnitDeath`, `onRegimentRoute`, `onDamageDealt`, `onBattleStart`, `onEnemyKill`, `onAttackReady`, `onHealToFull`, `onShopOpen`, `onModelThreshold`, `onBattleTime`, `onHitTaken`, `onBattleTick`.

| # | id | Name | triggerEvent | factionHint | Effect | Engine params / safety caps |
|---|---|---|---|---|---|---|
| 1 | `volatile_sapper` | Volatile Sapper Banner | `onUnitDeath` | goblins | Whenever an allied Goblin model dies, it explodes for 15 AoE damage to enemies within 40px. | `{"dmg":15,"radius":40,"maxExplosionsPerSec":30}` |
| 2 | `necrotic_standard` | Necrotic Standard | `onUnitDeath` | undead | Every 4th model that dies anywhere on the battlefield (friend or foe) immediately rises as a friendly Skeleton. | `{"everyNth":4,"summonUnitId":"skeleton_levy","countsSummons":false}` |
| 3 | `blood_tribute` | Blood Tribute | `onRegimentRoute` | vampires | Whenever an allied regiment routes, all allied Vampires gain +50% Attack Speed and Damage for the rest of the battle. | `{"atkSpdPct":50,"dmgPct":50,"maxStacks":3}` |
| 4 | `anvil_and_hammer` | Anvil & Hammer | `onDamageDealt` | dwarves | Enemies currently engaged in melee with a Dwarf regiment take 2x damage from allied Flankers and Juggernauts. | `{"mult":2,"engagedWindowSec":1}` |
| 5 | `apex_stampede` | Apex Stampede | `onBattleStart` | lizardmen | Allied Juggernauts gain +40% Movement Speed and deal double Trample knockback. | `{"speedPct":40,"knockbackMult":2}` |
| 6 | `war_profiteer` | War Profiteer | `onEnemyKill` | neutral | Earn +$1 Gold during battle for every 15 enemy models killed (max +$8 per wave). | `{"killsPerGold":15,"maxGoldPerWave":8,"countsSummons":false}` |
| 7 | `frenzied_mob` | Frenzied Mob | `onBattleStart` | goblins | Any allied regiment with 25+ starting models gains +35% Movement Speed and ignores the first 5 seconds of morale loss. | `{"minModels":25,"speedPct":35,"moraleGraceSec":5}` |
| 8 | `artillery_calibration` | Artillery Calibration | `onAttackReady` | dwarves | Allied Ranged units fire 35% faster if they have not moved in the last 3 seconds. | `{"atkSpdPct":35,"stillSec":3}` |
| 9 | `crimson_feast` | Crimson Feast | `onHealToFull` | vampires | Every time an allied Vampire model heals to full HP, it emits a shockwave dealing 20 damage to enemies within 36px. | `{"dmg":20,"radius":36,"perModelCooldownSec":2}` |
| 10 | `cursed_ledger` | Cursed Ledger | `onShopOpen` | neutral | Start every shop with 1 Free Reroll and increase your Interest cap from $5 to $8. | `{"freeRerolls":1,"interestCap":8}` |
| 11 | `last_stand` | Last Stand | `onModelThreshold` | neutral | When any allied regiment drops below 25% models remaining, it becomes Fearless and deals 2x damage for 5 seconds (once per regiment per battle). | `{"thresholdPct":25,"dmgMult":2,"durationSec":5,"oncePerRegiment":true}` |
| 12 | `reinforcement_horn` | Reinforcement Horn | `onBattleTime` | neutral | At 10 seconds into battle, summon a free copy of your cheapest regiment on the flanks (non-Veteran, does not count toward Army Cap). | `{"atSec":10,"copies":1,"veteran":false,"spawnRows":[0,3]}` |
| 13 | `glamour_veil` | Glamour Veil | `onHitTaken` | fae | Allied Fae and Ranged units gain 35% dodge against projectiles and blink 60px backward when first hit in melee. | `{"projectileDodgePct":35,"blinkPx":60,"blinksPerRegiment":1}` |
| 14 | `bloodlust_engine` | Bloodlust Engine | `onBattleTick` | chaos | Allied Chaos units, and any allied regiment in continuous combat for over 6s, gain +12% Damage every 2s (stacking, max +96%). | `{"combatSec":6,"dmgPctPerStack":12,"intervalSec":2,"maxStacks":8}` |
| 15 | `resonant_grid` | Resonant Grid | `onBattleTick` | clockwork | Every 5s, allied Clockwork and Anvil regiments pulse a 20-HP neon shield to all allies within 120px (shields do not stack; max 20). | `{"shieldHp":20,"radius":120,"intervalSec":5,"maxShield":20}` |

**Global safety caps:** Summon Budget 60 per side and 420 models total. Volatile Sapper allows at most 30 explosions per second. Crimson Feast has a 2 s cooldown per model. Blood Tribute stacks at most 3 times (+150%). Bloodlust Engine stacks at most 8 times (+96%). Knockback is clamped to 90 px. Last Stand fires once per regiment. War Profiteer pays at most +$8 per wave.

### Named broken cross-faction archetypes (6)
1. **"Bonfire of the Expendables"** (Goblins + Undead + Neutral): Veteran `goblin_spearmen` (50 models) + `skeleton_levy` + `necromancer_coven`, with **Volatile Sapper + Necrotic Standard + Frenzied Mob + War Profiteer**. Goblins sprint in and explode on death, and every 4th death returns as a Skeleton. Expendable means the deaths never cause routs, and Profiteer pays up to +$8 per wave.
2. **"Rout Feeder"** (Goblins + Vampires): cheap `goblin_spearmen` screens are *meant* to route, alongside `crimson_flankers`, `crimson_dreadlord`, and `blood_thralls`, with **Blood Tribute + Crimson Feast + Last Stand**. Each Goblin rout gives the Vampires +50% (up to 3 stacks), and Thralls heal to full and set off feast shockwaves.
3. **"Anvil & Stampede"** (Dwarves + Lizardmen + Clockwork): `iron_shieldwall` + `brass_phalanx` lock the line, `apex_trex` + `aegis_colossus` hammer, with **Anvil & Hammer + Apex Stampede + Resonant Grid**. Engaged enemies take 2× damage from the Juggernauts, and the Grid keeps the line shielded.
4. **"Ridge Battery"** (Dwarves + Fae + Clockwork): `runic_cannoneers` + `glade_archers` + `voltaic_teslas` + `fae_monarch` behind a `brass_phalanx`, with **Artillery Calibration + Glamour Veil + Resonant Grid**. Stationary artillery fires 35% faster and dodges 35% of return projectiles. Strongest on `high_ground`.
5. **"Abyssal Grind"** (Chaos + Vampires + Undead): `hellborn_reavers` + `abyssal_behemoth` + `blood_thralls` + `skeleton_levy`, with **Bloodlust Engine + Last Stand + Crimson Feast**. Fearless Skeletons and lifesteal Thralls make fights long, Bloodlust reaches +96%, and Last Stand doubles it at the end.
6. **"Phantom Ambush"** (Fae + Lizardmen + Vampires + Dwarves): `briar_tricksters` + `raptor_skirmishers` + `crimson_dreadlord` + `gyro_bomber`, with **Glamour Veil + Reinforcement Horn + Last Stand**. Every flanker skips the arc (blink, stealth, teleport, flight) to hit the backline within the first seconds, and the Horn adds a second wave at 10 s.

---

## Section 6 — 15-Wave Campaign, 3 Act Bosses & Endless Scaling
Waves are hand-authored (`CORE_PACK.waves`). Every army uses `col 0..2` and `row 0..3` with no duplicate cells. The Models column counts Veterans at ×1.25. Enemy regiment counts follow the player's Army Cap: Act I 2–4, Act II 5–7, Act III 6–8.

| Wave | Act | Terrain | Boss | Enemy army (unitId @ col,row; ★ = Veteran) | Regiments | Models |
|---|---|---|---|---|---|---|
| 1 | 1 | `open_plains` | — | `goblin_spearmen`@0,1, `skeleton_levy`@0,2 | 2 | 72 |
| 2 | 1 | `open_plains` | — | `blood_thralls`@0,1, `saurus_warriors`@0,2, `glade_archers`@2,1 | 3 | 60 |
| 3 | 1 | `cursed_mire` | — | `skeleton_levy`@0,1, `hellborn_reavers`@0,2, `cinder_hounds`@1,3 | 3 | 66 |
| 4 | 1 | `narrow_bridge` | — | `iron_shieldwall`@0,1, `brass_phalanx`@0,2, `raptor_skirmishers`@1,0, `glade_archers`@2,1 | 4 | 66 |
| 5 | 1 | `open_plains` | **The Endless Tide** (`tide_surge`) | `goblin_spearmen`@0,0, `goblin_spearmen`@0,1, `goblin_spearmen`@0,2, `wolf_riders`@1,3 | 4 | 136 |
| 6 | 2 | `high_ground` | — | `saurus_warriors`@0,1, `saurus_warriors`@0,2, `raptor_skirmishers`@1,0, `glade_archers`@2,1, `necromancer_coven`@2,2 | 5 | 72 |
| 7 | 2 | `cursed_mire` | — | `blood_thralls`@0,1, `blood_thralls`@0,2, `crimson_flankers`@1,0, `crimson_flankers`@1,3, `voltaic_teslas`@2,1 | 5 | 72 |
| 8 | 2 | `narrow_bridge` | — | `hellborn_reavers`@0,1★, `hellborn_reavers`@0,2, `cinder_hounds`@1,0, `briar_tricksters`@1,3, `doom_diver`@2,1 | 5 | 75 |
| 9 | 2 | `open_plains` | — | `brass_phalanx`@0,1, `iron_shieldwall`@0,2, `wolf_riders`@1,0, `gyro_bomber`@1,3, `voltaic_teslas`@2,1, `glade_archers`@2,2 | 6 | 78 |
| 10 | 2 | `high_ground` | **The Iron Fortress** (`fortress_ridge`) | `iron_shieldwall`@0,0, `iron_shieldwall`@0,1★, `iron_shieldwall`@0,2★, `iron_shieldwall`@0,3, `runic_cannoneers`@2,0, `runic_cannoneers`@2,1, `runic_cannoneers`@2,2 | 7 | 108 |
| 11 | 3 | `cursed_mire` | — | `skeleton_levy`@0,1★, `skeleton_levy`@0,2, `bone_dragon`@1,1, `cinder_hounds`@1,3, `necromancer_coven`@2,1, `necromancer_coven`@2,2 | 6 | 97 |
| 12 | 3 | `narrow_bridge` | — | `brass_phalanx`@0,1★, `brass_phalanx`@0,2, `aegis_colossus`@1,1, `voltaic_teslas`@2,0, `glade_archers`@2,1★, `voltaic_teslas`@2,3 | 6 | 68 |
| 13 | 3 | `open_plains` | — | `hellborn_reavers`@0,1★, `hellborn_reavers`@0,2★, `cinder_hounds`@1,0, `abyssal_behemoth`@1,2, `cinder_hounds`@1,3, `fae_monarch`@2,1, `briar_tricksters`@2,2 | 7 | 92 |
| 14 | 3 | `high_ground` | — | `saurus_warriors`@0,1★, `saurus_warriors`@0,2★, `raptor_skirmishers`@1,0★, `apex_trex`@1,1, `raptor_skirmishers`@1,3, `runic_cannoneers`@2,1, `doom_diver`@2,2, `gyro_bomber`@2,3 | 8 | 87 |
| 15 | 3 | `open_plains` | **The Apex Coalition** (`apex_coalition`) | `blood_thralls`@0,0★, `skeleton_levy`@0,1★, `skeleton_levy`@0,2★, `crimson_dreadlord`@1,0, `apex_trex`@1,1, `apex_trex`@1,2, `necromancer_coven`@2,1, `necromancer_coven`@2,2 | 8 | 125 |

### Act Bosses
- **Wave 5 — The Endless Tide** (`tide_surge`, `open_plains`): 3× `goblin_spearmen` at (0,0), (0,1), (0,2) = **120 Goblins**, plus `wolf_riders` at (1,3) sweeping the bottom flank. Every Goblin regiment gets Frenzied Mob (+35% speed, ignores the first 5 s of morale loss) and stays Expendable. The fight tests AoE (Cannoneers, Teslas, Doom Diver) and a stable front (Brace, Cold-Blooded, Fearless).
- **Wave 10 — The Iron Fortress** (`fortress_ridge`, `high_ground`): 4× `iron_shieldwall` across col 0 (the two centre walls are Veterans), and 3× `runic_cannoneers` on the ridge (col 2: +30% range, +20% damage). Shieldwalls hold position with Brace always on, and cannonballs pierce **4** targets instead of 3. The fight tests Flankers that go around the wall, Aerial units, and Juggernauts. Brace stops trample, so a T-Rex has to go around or rely on Anvil & Hammer.
- **Wave 15 — The Apex Coalition** (`apex_coalition`, `open_plains`): 2× `apex_trex` at (1,1), (1,2) with Apex Stampede; `crimson_dreadlord` at (1,0) Shadowsteps at 0.5 s and again at 20 s; 2× `necromancer_coven` at (2,1), (2,2), whose Skeletons ignore the Summon Budget for the first 15 s; a Veteran screen of `blood_thralls` (0,0) + 2× `skeleton_levy` (0,1), (0,2). That is 8 regiments, matching the Act III Army Cap. The fight tests the complete Banner engine.

### Endless Mode — `generateEndlessWave(waveNo)`
Deterministic: the RNG is `mulberry32(imul(waveNo, 2654435761) ^ 0x9E3779B9)`, so the same `waveNo` always produces the same wave. Inputs below 16 are clamped to 16. With `n = waveNo − 15`:
```
hpMult        = 1 + 0.12n + 0.004n²     (×1.15 on boss waves)
dmgMult       = 1 + 0.08n + 0.003n²
regiments     = min(12, 6 + floor(n/3))
veteranChance = min(0.90, 0.25 + 0.03n)
mythicChance  = min(0.75, 0.20 + 0.02n)          (midline centre; backline uses half)
terrainId     = ["open_plains","narrow_bridge","high_ground","cursed_mire"][waveNo % 4]
isBoss        = waveNo % 5 === 0 → boss = ENDLESS_BOSSES[floor(waveNo/5) % 4]
act = 4
```
- **Placement:** boss core regiments go in first and are always Veteran. The remaining cells fill in this order: (0,1) (0,2) (2,1) (1,0) (1,3) (2,2) (0,0) (0,3) (1,1) (1,2) (2,0) (2,3). Col 0 draws from the anvil pool, col 2 from ranged or backline Mythics (`doom_diver`, `fae_monarch`), the flank rows of col 1 from flankers, and the centre of col 1 from Mythic juggernauts or flankers. A used-cell map guarantees no collisions.
- **Endless bosses (rotating):** The Undying Host (`undying_host`), The Clockwork Bastion (`clockwork_bastion`), The Abyssal Rift (`abyssal_rift`), The Wild Court (`wild_court`).
- **The wall:** by Wave 40 enemies have about 7.5× HP and 4.9× damage, which outscales a fully Veteran 8-regiment army with 5 Banners. That is the intended "impossible wall" for the Highest Endless Wave score.

| Wave | Terrain | Boss | Regiments | hpMult | dmgMult |
|---|---|---|---|---|---|
| 16 | `open_plains` | — | 6 | 1.124 | 1.083 |
| 17 | `narrow_bridge` | — | 6 | 1.256 | 1.172 |
| 18 | `high_ground` | — | 7 | 1.396 | 1.267 |
| 20 | `open_plains` | The Undying Host | 7 | 1.955 | 1.475 |
| 25 | `narrow_bridge` | The Clockwork Bastion | 9 | 2.99 | 2.1 |
| 30 | `high_ground` | The Abyssal Rift | 11 | 4.255 | 2.875 |
| 35 | `cursed_mire` | The Wild Court | 12 | 5.75 | 3.8 |
| 40 | `open_plains` | The Undying Host | 12 | 7.475 | 4.875 |
| 50 | `high_ground` | The Abyssal Rift | 12 | 11.615 | 7.475 |

---

## Appendix — Engine integration contract
- `CORE_PACK` is pushed onto `window.CONTENT_PACKS`, and `window.NL.CORE_PACK === CORE_PACK`.
- Unit fields (all 24): `id, factionId, name, rarity, role, cost, squadSize, hp, dmg, speed, range, attackCd, mass, morale, traitId, traitName, traitDesc, spriteKey` (`spriteKey === id`). Optional: `moraleImmune`, `aerial`, `braces`.
- Banner fields: `id, name, cost (8), desc, triggerEvent, factionHint`, plus `params` (the numbers and caps above).
- Wave fields: `waveNo, act, isBoss, bossName, bossMod, terrainId, enemyArmy[{unitId, col, row, veteran}]`, plus `bossModDesc` and `statScale {hpMult, dmgMult}` (1/1 for campaign waves).
- Verification script: `/workspace/nl-systems/verify-core-pack.js`.
