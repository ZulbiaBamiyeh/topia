# NEON LEGIONS v1.0 — Phase 5 QA & Playtest Report

**VERDICT: SHIP IT** ✅

No blocking issues. I found **0 console/page errors**, **0 external network requests**, and **0 canonical ID mismatches**. Every core mechanic (deploy, auto-battle, MVP recap, shop, Veteran Merge, both crates, reroll, freeze, the Wave 5/10/15 bosses, Endless, Auto-Advance and localStorage persistence) worked in a real headless-Chrome playthrough at 1280×800. One small copy typo and a few cosmetic issues are listed under **Optional Polish Notes**. They are safe to fix after tagging v1.0, or before it if Engineering has five minutes.

- **Build under test:** `/workspace/topia/index.html` (227,081 bytes, mtime 2026-12-14 00:22 AEST), assembled from `src/core-pack.js`, `src/sprites.js`, `src/copy-audio.js`, `src/sim-engine.js` and `src/ui-app.js`. I modified none of these files.
- **Harness:** `google-chrome --headless=new --no-sandbox --disable-gpu` at 1280×800 with DPR 1, driven over CDP by Node 24's built-in `WebSocket`. Clicks are real `Input.dispatchMouseEvent` events. Drag-and-drop uses real `Input.dispatchDragEvent` events after `setInterceptDrags`. The harness listened to `Runtime.exceptionThrown`, `Runtime.consoleAPICalled`, `Log.entryAdded`, `Network.requestWillBeSent` and `Network.loadingFailed` for the whole session. Scripts ran from `/tmp/neon-qa/` (outside the repo).
- **QA test aids (disclosed):** All mechanics were exercised through real UI clicks. To reach late waves quickly I sometimes topped up `run.gold` with a debug grant before using the shop UI. I also used one test setup that put six veteran Mythics into the army and jumped from Wave 9 to the Wave 10 shop (`NL.UI._debug.goShop()`). For the merge test I set two shop slots to `glade_archers` and then bought both through the UI. Waves 1–8 were played legitimately with no state edits apart from the gold grants.

---

## 1. Static & Canonical Integrity Audit

| Check | Expected (`docs/00-canonical-ids.md`) | Found in build | Result |
|---|---|---|---|
| Content packs | 1 (`core_v1`) | 1 | ✅ |
| Factions | 8 | 8 (exact IDs, exact order, all colours match) | ✅ |
| Units | 24 (3 per faction, Common/Rare/Mythic) | 24: 8 common / 8 rare / 8 mythic, every faction has c+r+m | ✅ |
| Unit roles | per canon list | all 24 match (anvil/flanker/ranged/juggernaut) | ✅ |
| Unit fields | id, factionId, name, rarity, role, cost, squadSize, hp, dmg, speed, range, attackCd, mass, morale, traitId, traitName, traitDesc, spriteKey | all present; all numeric fields finite and ≥0; `NL.Sim.normUnit` resolves all 24 | ✅ |
| Unit sprites | 24 × {player, enemy} × {normal, flash, veteran, veteran_flash} | 192/192 non-empty canvases | ✅ |
| War Banners | 15 | 15 (exact IDs and order); each has name, cost ($8), desc, triggerEvent hook, quip | ✅ |
| Terrains | 4 | 4 (exact); each has desc and tip, and `drawBattlefield` renders non-blank for all 4 | ✅ |
| Starter Warbands | 4 | 4 (exact); every unit/banner ref resolves (see below) | ✅ |
| Campaign Waves | 15, bosses at 5/10/15 | 15 sequential; `isBoss` only on 5/10/15; all enemy unitIds and col/row valid; boss intros present | ✅ |
| Endless generator | Waves 16+ | `generateEndlessWave(16…60)`: 0 throws, 0 NaN/undefined, 0 bad unit IDs, valid terrain and positions; army 6→12 (capped), hpMult 1.12→16.7, dmgMult 1.08→10.7; endless bosses every 5 waves (20, 25, 30…) | ✅ |
| Copy keys | unitBlurbs, bannerQuips, bossIntros, mvpLines, terrainTips, warbandTaglines | 24/15/3/8+8/4/4, with no missing and no orphan keys | ✅ |
| Audio SFX | 15 names | `NL.Audio` API complete; all 15 `play()` calls are safe | ✅ |
| Faction icon SVGs | 8 | 8 non-empty inline SVGs | ✅ |
| External URLs / CDNs / fonts / scripts | 0 | 0; the only `http` strings are 8 `http://www.w3.org/2000/svg` XML namespaces. CSP is `default-src 'none'` | ✅ |
| Placeholders (`TODO`, `TBD`, `FIXME`, `placeholder`, `Lorem`) | 0 | 0 | ✅ |

**Starter warbands, verified in game by starting each one:**
- `vanguard_pact`: Iron Shieldwall + Glade Archers + Goblin Spearmen, $8, unlocked by default.
- `goblin_swarm`: 2× Goblin Spearmen (merged to 2/3 copies) + Wolf Riders + Volatile Sapper, $2. Unlocks after beating the Wave 5 boss or for 3 tokens.
- `iron_guard`: Iron Shieldwall + Brass Phalanx + Runic Cannoneers, $4. Unlocks after the Wave 10 boss or for 6 tokens.
- `blood_court`: Blood Thralls + Crimson Flankers + Skeleton Levy + Blood Tribute, $0. Unlocks after the Wave 15 boss or for 10 tokens.

**Canonical ID diff:** none (0 missing, 0 extra, in every category).

---

## 2. Browser Playtest Results (real clicks, 1280×800)

| # | Mechanic | Result | Observed |
|---|---|---|---|
| 2.1 | Title: 4 warbands render | ✅ | 4 cards with chips, start gold, and lock text plus an UNLOCK-tokens button on the locked ones |
| 2.1 | Selecting each warband | ✅ | `.wb.sel` follows each click. MUSTER is disabled for locked warbands and enabled for unlocked ones |
| 2.1 | Start → Deploy | ✅ | screen `deploy`, gold $8, 3 regiments auto-placed |
| 2.2 | Terrain badge + description | ✅ | e.g. "◆ Open Plains — Wide open lanes. Send your Flankers around the edges…" |
| 2.2 | Enemy preview | ✅ | enemy grid shows Goblin Spearmen and Skeleton Levy; the Enemy Roster list and inspector (`einspect`) work |
| 2.2 | Click placement | ✅ | roster card → empty cell moved `iron_shieldwall` from 0,1 to 1,0 |
| 2.2 | Drag placement (HTML5 DnD) | ✅ | dragging Glade Archers onto cell 2,3 moved it from 2,1 to 2,3 |
| 2.2 | Drag swap / Auto-Deploy / Clear | ✅ | grid-to-grid drag repositions; AUTO-DEPLOY restores the preferred slots |
| 2.3 | Launch battle | ✅ | 150 models spawned, counter "▲ 78 vs 72 ▼" |
| 2.3 | 1x / 2x / 4x | ✅ | sim time per wall-second measured at 1.00 / 2.03 / 4.07; the `.on` state follows the active button |
| 2.3 | Pause / Resume | ✅ | 0.00 s sim time passed while paused; the label toggles PAUSE/RESUME |
| 2.3 | Units move/fight, projectiles, morale, VFX | ✅ | live samples showed projectiles (up to 36), particles (up to 444), morale dropping (100→11→0 with ROUTED), and pixel bursts and floating text |
| 2.3 | Clean resolution | ✅ | 25+ battles ended in 11–27 s of sim time, all under the 75 s cap. Every battle had **0 NaN** positions or HP |
| 2.4 | MVP Damage & Kills bars | ✅ | horizontal bars with real numbers, e.g. W1: Glade Archers 456 dmg / 31 kills (MVP), Spearmen 356/22, Shieldwall 150/9; W20: 9 regiments, Behemoth 3178 dmg / 47 kills |
| 2.4 | Gold breakdown = gold awarded | ✅ | Every victory checked `gold_after == gold_at_start + base + survivors + interest + profiteer`: **goldOK=true on all 22 victories**. Example W10: base 8 + survivors 3 + interest 5 + profiteer 6 = +$22, plus "+2 War Tokens" |
| 2.5 | Buy War Banner | ✅ | −$8, slot count 1/5 → 2/5, toast shown, top bar updated |
| 2.5 | Sell War Banner | ✅ | refund +$4 (50%), slot freed |
| 2.5 | Banner effects in next battle | ✅ | the trigger-flash observer on `.bchip` recorded resonant_grid (2–5×/battle), necrotic_standard (up to 9×), war_profiteer (live ticker, capped +$8 at W15), last_stand and artillery_calibration |
| 2.5 | Buy Regiment | ✅ | −$4, copy added (`iron_shieldwall` 1→2 copies) |
| 2.5 | 3-copy Veteran Merge | ✅ | Glade Archers 1→2→3 copies became ★ VETERAN, with toast "★ VETERAN MERGE … 1.8× HP/DMG, +25% squad". The army card shows the gold `.vet` border and "★ VETERAN". Stats go from squad 18 / HP 16 / DMG 6 to 23 / 28.8 / 10.8. Merging used no extra army slot |
| 2.5 | Faction Crate pick-1-of-3 | ✅ | −$6. Modal "Dwarves Faction Crate — PICK 1" offered 3 Dwarf units; TAKE added Runic Cannoneers and the modal closed |
| 2.5 | Monster & Relic Crate pick-1-of-3 | ✅ | −$10. Modal offered Gyro-Bomber Wing (correctly "ARMY FULL"), ⚑ Resonant Grid and ⚑ Artillery Calibration. TAKE added the banner and the modal closed |
| 2.5 | Reroll scaling | ✅ | $2 → $3 → $4 → $5 (+1 per reroll). Resets to $2 in the next wave's shop |
| 2.5 | Freeze persistence | ✅ | Froze `blood_thralls` and the `blood_tribute` banner, then rerolled: both stayed (`*`). After the Wave 2 battle, the Wave 3 shop still offered `blood_thralls (carried)` and `blood_tribute`. This matches `economy.freeze.persistsOneShop:true` |

---

## 3. Boss Waves, Endless Mode & Persistence

| Check | Result | Observed |
|---|---|---|
| Wave 5 boss | ✅ | Deploy showed a pulsing red "⚠ BOSS WAVE — The Endless Tide" with intro and mod text; the top bar showed BOSS and the battle bar showed the boss name. 159 models clashed. Won in 11.4 s; +1 War Token; `bossesDefeated:[5]`; `goblin_swarm` unlocked on the title screen |
| Wave 8 (legit run) | ✅ defeat path | The Narrow Bridge beat my legitimately built army. END RUN → "WARBAND DESTROYED · Fallen at Wave 8 · Best wave: 7" → BACK TO TITLE. Meta was saved |
| Wave 10 boss | ✅ | "The Iron Fortress" on High Ground Ridge, with braced shieldwalls and ridge cannons. Won in 24.1 s; +2 tokens |
| Wave 15 boss | ✅ | "The Apex Coalition" (2 T-Rex, Dreadlord, Coven). Won in 19.7 s; +3 tokens. The recap shows **CLAIM VICTORY ▶** instead of War Camp |
| Campaign completion | ✅ | "★ THE SPIRE HAS FALLEN ★" modal; `runsWon:1`, `endlessUnlocked:true`, `bossesDefeated:[5,10,15]` |
| Endless transition | ✅ | ENTER ENDLESS MODE → shop at wave 16; top bar "ENDLESS WAVE 16"; `run.endless=true`; Auto-Advance defaults to ON |
| Endless waves 16–20 | ✅ | Waves 16→19 auto-chained (deploy → battle → recap → 3 s → next wave), with enemy scaling HP ×1.12→×1.54 shown. Auto-Advance correctly **paused before the Wave 20 endless boss** ("The Undying Host", HP ×1.96 / DMG ×1.48), which was then won manually. 0 NaN |
| Auto-Advance toggle | ✅ | On the W3 recap, turning it ON showed "next wave in 3s (skipping shop)…", and wave 4 deployed and fought by itself. The W4 recap showed "Auto-Advance paused: BOSS WAVE next" and stayed on the recap. Turning it OFF cancels the timer |
| localStorage across `Page.reload` | ✅ | The `neonLegions.meta.v1` JSON was byte-identical before and after reload. The title showed War Tokens 6, Best Wave 20, Highest Endless 20, Mythics 2/8, Banners 7/15, Runs Won 1, and all 4 warbands unlocked |
| Mute persistence | ✅ | MUTED stays after reload (`NL.Audio.isMuted()===true`) |

---

## 4. Network / Console Audit (entire session, about 30 battles)

| Signal | Count |
|---|---|
| `Runtime.exceptionThrown` | **0** |
| `console.error` / `warn` / `assert` | **0** |
| `Log.entryAdded` | **0** |
| `Network.loadingFailed` | **0** |
| Requests to anything other than `file:///workspace/topia/index.html` | **0** external. The only other requests were 157 in-memory `data:image/png` unit thumbnails the UI generates itself |

---

## 5. Visual & Layout Inspection (1280×800)

The page measures `scrollWidth×scrollHeight = 1280×800` on every screen: Title, Deploy, Battle, Recap (3 and 9 regiments), Shop (3 and 8 regiments), the crate modals and the run-win modal. No element sits outside the viewport apart from one transient case (see P2).

| Screenshot | Content | Inspection |
|---|---|---|
| `docs/screenshots/01-title.png` | Logo, meta stats row, 4 warband cards (3 locked), MUSTER button | Clean, no clipping |
| `docs/screenshots/02-deploy.png` | Terrain badge, your grid, enemy formation, roster, inspector, Begin Battle | Clean |
| `docs/screenshots/03-battle.png` | Endless W20 boss "The Undying Host", 109 models clashing, neon silhouettes, projectile arcs, per-regiment flags and morale bars, pixel bursts, 5 banner chips (Necrotic Standard flashing), PROFITEER ticker | Clean |
| `docs/screenshots/04-mvp.png` | VICTORY · WAVE 20, 9 regiments with Damage and Kills bars, MVP tag, War Chest ledger +$25 | Clean |
| `docs/screenshots/05-shop.png` | War Camp: banner shelf (owned and for sale), 3 Regiment cards with merge badges, Faction and Monster/Relic crates, army sidebar, inspector | Clean |

---

## 6. Optional Polish Notes (non-blocking)

| ID | Sev | File / line | Issue | Repro | Suggested fix |
|---|---|---|---|---|---|
| P1 | Low (copy) | `src/ui-app.js:445` (`runWin`); `index.html:3775` | The run-win modal reads **"You conquered all 15 waves with the The Goblin Swarm"**. Every warband name already starts with "The" (`src/core-pack.js:231` and nearby) | Win Wave 15 → CLAIM VICTORY | Drop the literal `'with the '` and use `'with '` |
| P2 | Cosmetic | `src/ui-app.js:259/272`; CSS `.ticker.bump` (`tools/template.html:86`) | During its `bump` scale animation, the PROFITEER ticker briefly reaches x=1284, 4 px past the 1280 viewport edge. It returns once the animation ends | Battle with War Profiteer; measure at a gold tick | Add `transform-origin:right` or a few px of right padding to `.bbar` |
| P3 | Cosmetic | CSS `.shop-side .ucard .nm` (`tools/template.html:105`) | With 8 Mythic veterans, sidebar names are ellipsized ("Abyssal Behemo…", "Doom Diver Cat…"), and "★ VETERAN" wraps to a second line inside the scrolling list. This is intentional ellipsis, not broken | Endless shop with 8 veterans | Optionally shorten the meta line (e.g. "juggernaut · ★") or show the name in a `title` attribute |
| P4 | Design | `src/ui-app.js:415` (`openCrate`) | Faction Crate options can repeat (I saw "Runic Cannoneers, Runic Cannoneers, Iron Shieldwall"). The design says pick 1 of 3, so 3 distinct options would feel better | Open several Faction Crates | Re-roll duplicates when the faction pool has ≥3 units |
| P5 | Design | `src/ui-app.js:269` | The battle seed is `run.wave*7919+17`, so the same army on the same wave replays identically across runs | Replay Wave 1 with the default Vanguard: identical 13.9 s / 62 kills | Mix in a per-run random salt |
| P6 | UX | `src/ui-app.js` `goDeploy()` | Regiments bought in the shop appear unplaced on the Deploy grid until AUTO-DEPLOY or BEGIN BATTLE. `startBattle()` auto-places them, so nothing is lost | Buy a regiment → Deploy | Call `autoDeploy()` in `goDeploy()` for new units |

No soft-locks, stalls, NaN, broken references or failed mechanics were found. **SHIP IT.**
