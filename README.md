# Battlefield RPS

A tactical Rock-Paper-Scissors arena built with zero runtime dependencies for both the **browser** and **Electron desktop** app.

## Features
- **Game Modes:** Free Play, Best of 5, Sudden Death, Story Mode (2 chapters, 4 missions), and local pass-and-play **vs Friend**
- **Tactical HUD:** Custom SVG weapons, shield HP pips, live W/L/T bar, gold streak badge, **Home Hub**, and **Match Paused** dock
- **Progression & Power-Ups:** Infinite tiered CPU difficulty, XP/ranks, achievements, Shield (blocks full loss), Double Win, Peek (reveals CPU's next move), Freeze Time, and Streak Protection
- **Stats & Social:** All-time stats, match history, weekly & all-time leaderboards, Undo round, and shareable results (Copy / WhatsApp)
- **Audio & Accessibility:** Synthesized Web Audio music/SFX, 8 themes, soldier skins, keyboard shortcuts, gamepad support, reduced motion, high contrast, light mode, and font scaling

## Controls
| Key | Action |
|---|---|
| `R` / `1` | Rock |
| `P` / `2` | Paper |
| `S` / `3` | Scissors |
| `Space` / `K` | Pause / Resume |
| `Esc` | Close modal / Resume |

## Running Locally

**Browser:** Open `index.html` directly or serve the folder:
```bash
python3 -m http.server 8000
```

**Electron Desktop:**
```bash
npm install
npm start
```

**Build Installer (Windows NSIS):**
```bash
npm run dist
```

## Project Structure
```text
assets/          Arena backdrop artwork
src/styles/      Modular CSS (base, layout, battlefield, gameplay, hub, overlays, feedback, themes)
src/js/
  audio/         Web Audio music & SFX
  core/          Constants, shared state, utilities
  features/      Progression, storage, story mode
  game/          Auth, CPU AI, round loop, timer
  ui/            Battlefield, effects, Home Hub, modals, theme
  main.js        Keyboard, gamepad & bootstrap
index.html       App shell & SVG icon sprite
main.js          Electron main process
package.json     Electron & builder configuration
```
