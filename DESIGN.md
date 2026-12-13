# DESIGN.md — NEON LEGIONS: A Roguelike Tactical Auto-Battler (v1.0)

## 1. High Concept & Core Loop
A snappy, 15-minute **roguelike lite *Total War* auto-battler** combining *Total War*'s positioning and morale, *Balatro*'s addictive shop economy, and *Darwinia*'s retro-neon wireframe battlefield. You draft fantasy regiments, position them against terrain chokepoints, and watch swarms of 200+ stylized neon soldiers clash at 60 FPS.

* **Core Campaign Loop (Active Roguelike):**
  1. **Deploy:** Drag your Regiments onto a tactical deployment grid (Frontline, Flanks, Backline) while reading the enemy formation and the current wave's **Terrain Modifier**.
  2. **Auto-Battle:** Watch the armies clash (`1x / 2x / 4x` speed toggle). Regiments execute distinct AI roles, flank, trample, break morale, and shatter into pixel-confetti.
  3. **MVP Recap:** A crisp 1-screen breakdown showing **Damage Dealt** and **Kills** per regiment so you immediately see what carried and what failed.
  4. **War Camp Shop (*Balatro*-Style):** Spend War Chest Gold on Regiment cards, passive **War Banners** (Jokers), and **Sealed Booster Crates**, managing Interest, Rerolls, and Freezes.
* **Endless Mode (The Idle Hook):** Unlocked immediately after beating Wave 15. Your finished, broken army enters an infinite scaling arena with an **Auto-Advance** toggle, farming meta-currency automatically until it hits an impossible wall.

---

## 2. Visual Direction & Readability (Zero External Assets)
* **Battlefield Aesthetic:** Dark obsidian background (`#0B0D14`) with a glowing, low-poly *Darwinia*-style wireframe contour grid.
* **Procedural Sprite Caching (60 FPS):** Units are **stylized neon geometric micro-silhouettes** (slightly more detailed than *Darwinia*—recognizable pointy-eared goblins, cloaked vampires, stout bearded dwarves with tower shields, giant polygonal T-Rexes). At startup, the engine pre-renders each unit's vector drawing (4–6 crisp shapes) to tiny offscreen canvases and stamps them during combat.
* **Anti-Visual-Soup Readability:**
  * Every Regiment has a single floating **Faction Banner + Morale Bar** above its center of mass.
  * When a squad breaks morale, its banner flashes white and flips upside down as units flee.
  * **Juice:** Marching bob animation, attack lunges, glowing arrow arcs, cannonball trails, white hit-flashes, micro screen-shake on giant monster tramples, and neon pixel-confetti on death.
* **Post-Battle MVP Recap:** A compact horizontal bar chart after every wave showing each regiment's Damage Dealt and Kills so players always know *why* they won or lost.

---

## 3. Tactical Combat, AI Roles & Terrain

### A. Explicit AI Roles (Solving the "Center-Map Blob" Problem)
Units do not blindly sprint into a center mosh pit. Every regiment follows one of four strict tactical behaviors:
* **Anvil (Frontline):** Marches directly forward to lock enemy frontlines in melee.
* **Flanker (Cavalry / Assassins):** Deliberately swings wide around the top or bottom edges of the map before diving into enemy rear lines and archers.
* **Ranged (Archers / Artillery):** Holds position at maximum range, fires arcing projectiles, and kites backward if enemies close in.
* **Juggernaut (Monsters):** Ignores light collision and plows straight toward the densest cluster of enemies.

### B. Morale, Flanking & Mass
* **Morale & Routing:** Every regiment starts at `100 Morale`. Morale drops when taking rapid casualties, being **Flanked** (attacked from the side/rear = `2x` morale damage), or watching an adjacent allied regiment route. At `0 Morale`, the squad **Routes** (stops fighting and flees off-screen). *Undead are immune to Morale.*
* **Mass & Trample:** Units have a `Mass` stat (`1` = Light Swarm, `3` = Heavy Infantry, `10` = Giant Monster). High-mass units knock back and trample low-mass units, dealing AoE impact damage and breaking formations—but get physically stopped by high-mass Dwarf shield walls.

### C. Wave Terrain Modifiers (1 Active Per Wave)
Each wave rolls 1 simple, clearly drawn terrain feature on the wireframe grid:
1. **Open Plains:** Standard movement; ideal for wide flanking maneuvers.
2. **The Narrow Bridge:** A central chokepoint; rewards Dwarf shield walls, AoE artillery, and giant trample monsters.
3. **High Ground Ridge:** Backline units placed on the glowing ridge gain `+30% Range` and `+20% Damage`.
4. **Cursed Mire:** Center lane slows movement by `40%`; rewards Flankers swinging around the dry edges.

---

## 4. The *Balatro*-Style War Camp Shop & Economy
* **Gold Income:**
  * **Base Wave Bounty:** `$6` (Act I), `$8` (Act II), `$10` (Act III).
  * **Surviving Regiments Bonus:** `+$1` per regiment that did not route or die.
  * **Interest:** `+$1` for every `$10` saved (capped at `+$5` per wave).
* **Shop Layout:**
  * **Top Shelf — 5 War Banner Slots:** Passive, rule-breaking relics. Selling a Banner refunds `50%` cost.
  * **Middle Shelf — 3 Regiment Cards:** Buy to add to your army, or buy duplicates to **Veteran Merge** (3 copies of the same regiment automatically merge into a gold-trimmed **Veteran** with `1.8x` HP/Damage and `+25%` Squad Size).
  * **Bottom Shelf — 2 Sealed Booster Crates:**
    * *Faction Crate (`$6`):* Open to pick 1 of 3 regiments from a specific faction.
    * *Monster & Relic Crate (`$10`):* High odds of pulling a **Mythic** unit or a rare **War Banner**.
  * **Controls:** **Reroll** (starts at `$2`, increases by `+$1` per click each shop visit, resets next wave) and **Freeze** (click any card to lock it for the next shop).
* **Army Cap:** Start with **4 Regiment Slots**, automatically expanding to **6** in Act II and **8** in Act III.
* **Shop Pricing & Odds:**
  * **Common Regiment:** `$4` | **Rare Regiment:** `$7` | **Mythic Regiment:** `$12` | **War Banner:** `$8`
  * *Act I Odds:* 75% Common / 22% Rare / 3% Mythic
  * *Act II Odds:* 50% Common / 38% Rare / 12% Mythic
  * *Act III Odds:* 30% Common / 45% Rare / 25% Mythic

---

## 5. The v1.0 5-Faction Roster (15 Units)
Trimmed to 5 hyper-distinct factions for v1.0 so shop duplicates, Veteran merges, and cross-faction synergies hit reliably.

| Faction | Unit Name | Rarity | Role | Squad Size | Stats (HP/DMG/SPD/MASS) | Unique Combat Trait |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Goblins** *(Neon Green)* | **Goblin Spearmen** | Common | Anvil | 40 | 12 / 4 / Fast / 1 | **Expendable:** Routing does not lower nearby allies' morale. |
| | **Wolf Riders** | Rare | Flanker | 16 | 28 / 9 / Very Fast / 2 | **Pack Hunt:** Deals `+50%` damage to routing or ranged units. |
| | **Doom Diver Catapult** | Mythic | Ranged | 3 | 90 / 45 / Slow / 4 | **Living Ammo:** Launches exploding goblins that deal massive AoE morale damage. |
| **Dwarves** *(Gold)* | **Iron Shieldwall** | Common | Anvil | 20 | 55 / 6 / Slow / 4 | **Brace:** Takes `-40%` damage from the front and blocks Giant Trample. |
| | **Runic Cannoneers** | Rare | Ranged | 6 | 40 / 28 / Slow / 3 | **Armor Piercer:** Cannonballs pierce through 3 targets in a line. |
| | **Gyro-Bomber Wing** | Mythic | Flanker | 4 | 110 / 35 / Fast / 3 | **Aerial:** Ignores terrain and drops burning bombs on clustered frontlines. |
| **Lizardmen** *(Teal)* | **Saurus Warriors** | Common | Anvil | 18 | 48 / 11 / Med / 3 | **Cold-Blooded:** Immune to first-strike morale shock. |
| | **Raptor Skirmishers** | Rare | Flanker | 12 | 35 / 14 / Very Fast / 2 | **Ambush:** Starts invisible until within short range of an enemy. |
| | **Apex T-Rex** | Mythic | Juggernaut | 1 | 650 / 85 / Med / 10 | **Trample & Terror:** Plows through light swarms; enemies within range lose Morale every second. |
| **Vampires** *(Crimson)* | **Blood Thralls** | Common | Anvil | 24 | 25 / 8 / Med / 1 | **Siphon:** Heals for `20%` of damage dealt. |
| | **Crimson Flankers** | Rare | Flanker | 10 | 45 / 18 / Very Fast / 2 | **Thirst:** Gains `+25%` Attack Speed for 4s after scoring a kill. |
| | **Crimson Dreadlord** | Mythic | Flanker | 1 | 420 / 65 / Very Fast / 5 | **Shadowstep:** Teleports directly into the enemy backline at battle start; heals `35%` on kill. |
| **Undead** *(Bone White)* | **Skeleton Levy** | Common | Anvil | 32 | 18 / 5 / Slow / 1 | **Fearless:** Immune to Morale loss; fights to the last bone. |
| | **Necromancer Coven** | Rare | Ranged | 6 | 35 / 10 / Slow / 2 | **Raise Dead:** Every 4 seconds, revives 3 fallen units (friend or foe) as Skeletons. |
| | **Bone Dragon** | Mythic | Juggernaut | 1 | 520 / 55 / Fast / 8 | **Pestilent Breath:** Sweeps a cone of decay that halves enemy healing and morale. |

---

## 6. The 12 Rule-Breaking War Banners (5 Slots Max)
Zero "+10% damage" filler. Every Banner warps combat rules to enable broken cross-faction builds:

1. **Volatile Sapper Banner:** Whenever a Goblin dies, it explodes for `15` AoE damage to nearby enemies.
2. **Necrotic Standard:** Every 4th unit that dies anywhere on the battlefield (friend or foe) immediately rises as a friendly Skeleton.
3. **Blood Tribute:** Whenever an allied regiment routes, all Vampires gain `+50%` permanent Attack Speed and Damage for the rest of the battle.
4. **Anvil & Hammer:** Enemies currently engaged with a Dwarf regiment take `2x` damage from all Flankers and Juggernauts.
5. **Apex Stampede:** Juggernauts gain `+40%` Movement Speed and deal double Trample knockback.
6. **War Profiteer:** Earn `+$1` Gold during battle for every 15 enemy units killed (capped at `+$8` per wave).
7. **Frenzied Mob:** Any regiment with `25+` starting units gains `+35%` Movement Speed and ignores the first 5 seconds of morale loss.
8. **Artillery Calibration:** Ranged units fire `35%` faster if they have not moved in the last 3 seconds.
9. **Crimson Feast:** Every time a Vampire heals to full HP, it emits a shockwave that deals `20` damage to adjacent enemies.
10. **Cursed Ledger:** Start every shop with `1 Free Reroll` and increase your Interest cap from `$5` to `$8`.
11. **Last Stand:** When any regiment drops below `25%` models remaining, it becomes Fearless and deals `2x` damage for 5 seconds.
12. **Reinforcement Horn:** At `10 seconds` into battle, summon a free copy of your cheapest regiment on the flanks.

---

## 7. Campaign Progression, Boss Walls & Meta-Unlocks
* **3 Acts (15 Waves Total):**
  * **Act I (Waves 1–5) — The Ashen Crater:** Boss at Wave 5: **The Endless Tide** (120 Goblins + Wolf Riders; tests your AoE and frontline stability).
  * **Act II (Waves 6–10) — The Iron Bastion:** Boss at Wave 10: **The Iron Fortress** (Dwarf Shieldwalls + 3 Runic Cannons on High Ground; tests your Flankers and Trample monsters).
  * **Act III (Waves 11–15) — The Obsidian Spire:** Boss at Wave 15: **The Apex Coalition** (2 Apex T-Rexes + Crimson Dreadlord + Necromancers; tests your complete broken Banner engine).
* **Meta-Progression (`localStorage`):**
  * Winning a run or defeating an Act Boss earns **War Tokens** and permanently unlocks **3 Starter Warbands** (e.g., *The Goblin Swarm*, *The Iron Guard*, *The Blood Court*) plus tracks **Highest Endless Wave** and **Discovered Mythics/Banners**.

---

## 8. Technical Architecture & v1.1 Expansion Roadmap
* **Single-File Web App:** Self-contained HTML/CSS/JS using HTML5 `<canvas>` and zero external assets.
* **Modular Data Schema:** `const CONTENT_PACKS = [ CORE_PACK ];`
