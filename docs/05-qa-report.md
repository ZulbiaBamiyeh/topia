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

---

## v1.0.1 Mobile QA Addendum

**VERDICT: SHIP IT** ✅

No blocking issues. The mobile overhaul works across the full core loop at 390×844, and 844×390 and 1280×800 show no regressions. I found **0 console/page errors or warnings**, **0 uncaught exceptions**, and **0 external network requests**. Every screen at every viewport measured `document.documentElement.scrollWidth <= clientWidth`. There are a few non-blocking mobile polish items, listed below.

- **Build under test:** `/workspace/topia/index.html` (243,635 bytes, mtime 2026-12-14 00:56 AEST). It is byte-identical to a fresh `node tools/assemble.js` of `tools/template.html` + `src/*.js`. I modified no game files.
- **Harness:** `google-chrome --headless=new` driven over CDP with Node 24's built-in `WebSocket`. Mobile viewports used `Emulation.setDeviceMetricsOverride` (DPR 2, `mobile: true`) plus `Emulation.setTouchEmulationEnabled`, and input was real `Input.dispatchTouchEvent` taps. Desktop 1280×800 used DPR 1 and mouse clicks. The harness listened to `Runtime.exceptionThrown`, `Runtime.consoleAPICalled`, `Log.entryAdded`, `Network.loadingFailed` and `Network.requestWillBeSent`.
- **Test aids (disclosed):** I gave a debug gold grant (`run.gold = 30`) before the crate tests, because buying, freezing and rerolling had left too little gold. To reach the Wave 15 run-win modal, I set `run.wave = 15` and swapped in 8 veteran Mythics.

### Mobile portrait: 390×844, DPR 2, touch

| Screen | Result | Observed |
|---|---|---|
| Title / Warband Select | ✅ | 4 warband cards stack in one column, and the meta stats sit in a 3×2 grid. Tapping a locked warband selects it, and MUSTER stays disabled. The sticky **▶ MUSTER WARBAND** bar is full width and 52 px tall. `scrollWidth` 390/390. `mobile-01-title.png` |
| Deploy: tap to select, place and swap | ✅ | Tapping the Glade Archers roster card selects it: the card and its cell highlight, 11 cells glow as drop targets, and the hint reads "Glade Archers → tap a glowing cell ⓘ INFO CANCEL". Tapping cell 1,0 moved it from 2,1 to 1,0. Tapping Iron Shieldwall on the grid, then the Goblin Spearmen cell, swapped the two (0,1 ↔ 0,2). |
| Deploy: Inspector bottom sheet | ✅ | ⓘ INFO opens the sheet (`#insp.open`, visible, y 497–770, sitting above the pinned bar) with stats, trait and blurb. The ✕ close button is 44×38 and closes it cleanly. Tapping an enemy cell opens the enemy's sheet, and ✕ closes it. |
| Deploy: pinned BEGIN BATTLE | ✅ | The `.dep-actions` bar is `position: sticky` at y 779–844 and stays in view while scrolling. AUTO-DEPLOY is 119×48, CLEAR 67×48 and BEGIN BATTLE 162×48, and all three receive taps. `mobile-02-deploy.png` |
| Battle | ✅ | The canvas backing store is 780×412 for 390×206 CSS px (DPR 2), so it renders sharply. Pause holds sim time at 0. Speed measured 1.0× / 2.0× / 4.0× sim-seconds per wall-second, and the `.on` state follows the tapped button. The banner strip is readable at 14 px; with banners equipped it showed "⚑ Artillery Calibration" and "⚑ Reinforcement Horn" chips. `mobile-03-battle.png` shows the mid-battle clash with projectile arcs and pixel bursts. |
| MVP Recap | ✅ | VICTORY · WAVE 1 shows horizontal Damage and Kills bars for 3 regiments with an MVP tag. The War Chest reads base +$6, survivors +$2, interest +$0, profiteer +$0, total +$8, and gold goes $8 → $16. `scrollWidth` 390/390. `mobile-04-mvp.png` |
| War Camp Shop | ✅ | Buying a regiment cost $4 (gold 16 → 12) and added a copy. Buying a banner cost $8 and filled a slot. FREEZE toggles to UNFREEZE and shows a FROZEN badge, and the frozen offer survived a reroll, which went $2 → $3. Both booster crates open a pick-1-of-3 modal that fits the screen (Faction: box y 65–779; Monster & Relic: y 125–719). TAKE adds the pick and closes the modal. "ARMY FULL" disables correctly. The pinned **⟳ REROLL / DEPLOY WAVE ▶** bar is `sticky` at y 779–844, with buttons 142×48 and 214×48. `mobile-05-shop.png` |
| Victory copy fix (v1.0 P1) | ✅ | The run-win modal reads **"You conquered all 15 waves with The Vanguard Pact."** `src/ui-app.js:454` and `index.html:3977` both use `'with '`. |
| localStorage | ✅ | After the run win, a reload shows War Tokens 3, Best Wave 15 and Runs Won 1 on the title screen. |

### Landscape 844×390 (DPR 2, touch) and desktop 1280×800 (DPR 1) regression

| Viewport | Loop | Console/page errors | Horizontal overflow | Layout |
|---|---|---|---|---|
| 844×390 | Title → Deploy (tap select/place/swap, sheet open/close) → Battle (pause, 1×/2×/4×) → Recap → Shop (buy, freeze, reroll, both crates, banner buy) → Deploy W2 → Battle W2 | 0 | 0 on every screen | Clean. The two grids sit side by side, the battle canvas is 822×246 CSS px, and crate modals use 3 columns. Veteran Merge fired when a crate pick made 3 Goblin Spearmen copies. |
| 1280×800 | Same loop with mouse clicks | 0 | 0 on every screen | Unchanged desktop layout. The Inspector is a static side panel, and the top bar shows the full labels. One Monster & Relic crate offered 3 units while the army was full, so all 3 showed ARMY FULL and SKIP closed the modal. That is correct behaviour, not a bug. |

### Visual inspection of the 5 mobile screenshots (780×1688 px = 390×844 @2x)

All 5 are readable on a phone. Text is legible, buttons are at least 42 px tall (the pinned bars are 48–52 px), and nothing is clipped or overlapping. Small notes:
- `mobile-03-battle.png`: in portrait the battlefield is a 390×206 strip, which leaves a large empty area below the rotate hint. See M3.
- `mobile-05-shop.png`: the Regiment shelf heading wraps so that "HP/DMG)" sits alone on a second line. Cosmetic only.

### Non-blocking polish (mobile)

| ID | Sev | File / line | Issue | Suggested fix |
|---|---|---|---|---|
| M1 | Low–Medium (UX) | `src/ui-app.js:189` (`goDeploy`), `:353` (`goShop`), `:169` (`goTitle`) | `#screen` keeps its scroll position across screen changes. If the player scrolls the shop down and taps DEPLOY WAVE, Deploy opens scrolled to the bottom: `scrollTop` 418/418 at 390×844 and 394/394 at 844×390. The terrain, roster and hint are then off-screen, which matters most when new regiments are unplaced (v1.0 P6). At 844×390, a scrolled recap also carries into the shop (`scrollTop` 358). Nothing is lost, because BEGIN BATTLE stays pinned and the player can scroll up. | Reset `document.getElementById('screen').scrollTop = 0` in `goDeploy()`, `goShop()` and `goTitle()`. |
| M2 | Low (UX) | `tools/template.html:196` (`.cta-bar`, landscape title) | At 844×390 the sticky full-width MUSTER WARBAND bar covers the lower half of the warband cards until the player scrolls. | Give the title scroll area bottom padding equal to the bar height, or make the bar non-overlapping in landscape. |
| M3 | Cosmetic | `tools/template.html` `.canvas-wrap` (portrait, aspect 1200/640) | The portrait battlefield is small (about 206 px tall), and units and morale bars are tiny. The "↻ Rotate your phone for a bigger battlefield" hint is shown. | Optional: allow a taller portrait canvas, or a camera zoom on the action. |
| M4 | Cosmetic | `tools/template.html:271` (`.shelf.top .slots .card h4`) | Owned banner names in the 5-slot strip wrap mid-word or get ellipsized ("Artillery Calibratio n", "Reinforce ment…"). | Allow 2 lines with `word-break: normal`, or use a smaller font / `title` attribute. |
| M5 | Cosmetic | `tools/template.html:125/177` (`.toast`) | Purchase and merge toasts sit over the WAR CAMP heading, or over crate cards in landscape, for 1.6 s. | Optional: move toasts below the top bar edge or shorten their duration. |

**SHIP IT.** M1 is the most worthwhile follow-up, but it does not block v1.0.1.

## v1.0.2 Full-Screen Phone QA Addendum

**VERDICT: SHIP IT** ✅

No blocking issues. The full-screen phone battle works, and the M1 and M2 fixes are verified. Across all three viewports there were **0 console errors, 0 page errors, 0 uncaught exceptions, 0 external network requests, and 0 horizontal overflow**. The only log warnings were Chrome's `Canvas2D: Multiple readback operations ... willReadFrequently` notice, which my own `getImageData` edge sampling triggered. The game did not produce it.

- **Build under test:** `/workspace/topia/index.html` (252,917 bytes, mtime 2026-12-14 02:34 AEST, md5 `621cf195…`). I modified no game files.
- **Harness:** `google-chrome --headless=new` driven over CDP with Node 24's built-in `WebSocket`. Mobile viewports used `Emulation.setDeviceMetricsOverride` (DPR 2, `mobile: true`) plus `Emulation.setTouchEmulationEnabled`, and input was real `Input.dispatchTouchEvent` taps. Desktop used DPR 1 and mouse clicks. The harness listened to `Runtime.exceptionThrown`, `Runtime.consoleAPICalled`, `Log.entryAdded`, `Network.loadingFailed` and `Network.requestWillBeSent`.
- **Test aid (disclosed):** To check Cursed Mire (Wave 3), Narrow Bridge (Wave 4) and High Ground (Wave 6) in portrait, I started a fresh run, set `NL.UI.state.run.wave` through the page's debug state, and tapped BEGIN BATTLE.

### 390×844 portrait (DPR 2, touch)

| Check | Result | Observed |
|---|---|---|
| Standalone web-app meta | ✅ | `apple-mobile-web-app-capable=yes`, `mobile-web-app-capable=yes`, `viewport-fit=cover`, `apple-mobile-web-app-status-bar-style=black-translucent`, `theme-color`. |
| Full-screen battle canvas | ✅ | The canvas rect is x 0, y 0, **390×844**, which is 100% of the viewport. The backing store is 780×1688 (DPR 2). `body.in-battle` is set, and the top bar is `display:none`. The view is rotated 90° (`rot: true`). The four corner pixels and the edge midpoints are terrain colours, not a void. |
| Sprites and HUD | ✅ | Sprites are upright, crisp and proportional. The floating HUD is two slim rows at the top: wave and terrain, the live count, then 1x/2x/4x, PAUSE, AUTO OFF, ⛶ FULL and ✕, ending at y 81. The banner strip sits at the bottom (y 808–844). Neither covers the fight. Pause gives `paused=true` and the label RESUME. 4x sets speed 4. |
| `⛶ FULL` toggle | ✅ | Tapping it enters fullscreen: `document.fullscreenElement` is set and the label changes to `⛶ EXIT`. Tapping again exits and the label returns to `⛶ FULL`. The canvas stays 390×844 throughout, with no errors or toasts. |
| Mid-battle capture | ✅ | `docs/screenshots/mobile-03-battle.png` (780×1688) was taken at sim t 4.5 s with 18 projectiles and 89 particles. It shows the clash, arrow arcs, pixel bursts and morale bars. I inspected it visually: full bleed, upright sprites, readable HUD. |
| Terrains in portrait battle | ✅ | Cursed Mire (purple mire pool), Narrow Bridge (the bridge runs vertically with side rails) and High Ground Ridge (ridges at the top and bottom) all render cleanly rotated, with the canvas at 390×844 and upright sprites. Open Plains is covered by Wave 1. |
| MVP Recap → Shop | ✅ | Wave 1 was a VICTORY (13.9 s, 62 slain). The recap shows the Damage/Kills bars and the War Chest (+$8). |
| **M1 scroll reset** | ✅ | In the shop, `#screen.scrollTop` was set to **836** (max). After tapping the pinned **DEPLOY WAVE 2 ▶**, Deploy opened with `#screen.scrollTop === 0`, inner `.scr` 0, document 0 and body 0. The terrain badge is visible at y 93. |
| Horizontal overflow | ✅ | `scrollWidth <= clientWidth` on Title, Deploy, Battle, MVP, Shop, Deploy W2 and the terrain battles. |

### 844×390 landscape (DPR 2, touch)

| Check | Result | Observed |
|---|---|---|
| **M2 landscape title** | ✅ | The MUSTER bar is now `position: relative` and sits below the card area: the bar spans y 333–390 and `.title-scroll` spans y 53–333. The cards scroll inside `.title-scroll` (scrollHeight 758 / clientHeight 280), so the bar never covers them. Cards below the fold are clipped at the scroll boundary, not hidden under the bar. Scrolling to the bottom brings The Iron Guard and The Blood Court fully into view (y 28–297), clear of the bar at y 333. |
| Landscape battle | ✅ | The canvas is **844×390**, 100% of the viewport, with backing store 1688×780 and `rot: false`. The HUD is one slim row at the top (ends at y 52), and the banner strip is at the bottom. Clash captured with 127 particles and a ROUTED label. |
| Errors and overflow | ✅ | 0 errors. No overflow on Title, Deploy or Battle. |

### 1280×800 desktop regression (DPR 1)

Title → Deploy → Battle → MVP → Shop → Deploy W2 all passed with 0 errors and 0 overflow. The desktop layout is intact: the top bar is visible, the Inspector is a static side panel, and the battle canvas is the normal framed 1250×657 at (15, 102) with `rot: false`. The desktop scroll reset also works (`scrollTop` 0 after DEPLOY).

### Non-blocking polish (v1.0.2)

| ID | Sev | Where | Note |
|---|---|---|---|
| P-FS | Info | Top bar + battle HUD | The battle DOM has two `[data-act=fs]` buttons: the top bar's, which is hidden during phone battles, and the visible HUD button. The toggle works. Test scripts should target the visible `.scr.bat [data-act=fs]`. |
| P-QUIT | Cosmetic | Portrait battle HUD | The ✕ quit button is 26.5×36 px, narrower than the other 36 px-tall controls. It still works. |
| M3 | Resolved | — | The full-screen rotated battlefield replaces the small 206 px portrait strip. |

**SHIP IT.**
