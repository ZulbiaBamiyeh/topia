# NEON LEGIONS: A Roguelike Tactical Auto-Battler (v1.0)

A self-contained, single-file HTML5 `<canvas>` roguelike tactical auto-battler combining *Total War* positioning, morale, and flanking, *Balatro*'s War Camp shop economy, and *Darwinia*'s retro-neon wireframe battlefield — zero external assets, 60 FPS swarms of 200+ units.

## Play Now

Download [`index.html`](./index.html) and double-click it to open in any modern browser. Everything (simulation engine, 192 offscreen-cached neon vector sprites, wireframe terrains, Web Audio API foley synthesizer, and the full 8-faction data pack) is bundled inside that single file and runs completely offline.

## Features (v1.0)

- **8 Factions, 24 Unique Units (Common / Rare / Mythic):** Goblins, Vampires, Lizardmen, Dwarves, Undead, **Fae** (replacing Wood Elves), Chaos, and Clockwork Golems.
- **4 Explicit AI Roles:** Anvil, Flanker, Ranged, and Juggernaut — plus Morale & Routing, Flanking (`2x` morale damage), Mass/Knockback/Trample, and Dwarf `Brace`.
- **4 Wireframe Terrains:** Open Plains, The Narrow Bridge, High Ground Ridge, and Cursed Mire.
- **15 Rule-Breaking War Banners (5 Slots):** Build-defining cross-faction synergies (Volatile Sapper, Necrotic Standard, Blood Tribute, Anvil & Hammer, Glamour Veil, Bloodlust Engine, Resonant Grid, and more).
- ***Balatro*-Style War Camp Shop:** 3 Regiment cards with automatic 3-of-a-kind **Veteran Merge** (`1.8x` HP/DMG, `+25%` Squad Size), 2 Sealed Booster Crates (*Faction* `$6`, *Monster & Relic* `$10`), Interest, scaling Rerolls, Freeze, and Army Cap (`4 -> 6 -> 8`).
- **Post-Battle MVP Recap:** Horizontal Damage Dealt & Kills bar chart + itemized War Chest Gold breakdown.
- **3 Acts (15 Waves + 3 Bosses) & Endless Mode:** Defeat *The Endless Tide* (Wave 5), *The Iron Fortress* (Wave 10), and *The Apex Coalition* (Wave 15) to unlock Endless Mode with an **Auto-Advance** toggle and persistent `localStorage` meta-unlocks.

## Repository Layout

- `index.html` — Assembled single-file v1.0 release (221.8 KB, zero external assets).
- `DESIGN.md` — Initial design brief.
- `docs/` — Full production docs & verified 1280×800 screenshots:
  - `00-canonical-ids.md` — Shared canonical IDs & module contracts.
  - `01-systems-design.md` — Design audit & balanced systems specification.
  - `05-qa-report.md` — Full automated & browser QA report (**VERDICT: SHIP IT**).
  - `sprites-preview.png`, `terrains-preview.png`, and `screenshots/` (5 verified gameplay captures).
- `src/` — Modular browser source files (`core-pack.js`, `sprites.js`, `copy-audio.js`, `sim-engine.js`, `ui-app.js`).
- `tools/` — `template.html` and `assemble.js`.

## Rebuilding from Source

```bash
node tools/assemble.js
```

Validates all 5 `src/` modules and compiles `/workspace/topia/index.html`.
