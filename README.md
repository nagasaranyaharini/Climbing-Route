# Climbing Route

A single-screen 2D climbing game built with HTML5 Canvas, CSS, and modular JavaScript.

## Phase 1: Foundation

- Responsive HiDPI HTML5 Canvas supporting desktop and mobile viewports
- `requestAnimationFrame` main game loop with delta-time management
- Centralized `GameState` for stamina, reach, score, progress, and level tracking
- 9 progressive climbing levels (`V0` to `V8`) with increasing difficulty parameters
- Modular placeholders for `ClimbingWall`, `HoldSystem`, and `Player`
- Climbing-themed HUD displaying stamina, level, route progress, and score

## Project Structure

```text
├── index.html
├── css/
│   └── styles.css
└── js/
    ├── main.js
    ├── config/
    │   └── levels.js
    ├── core/
    │   ├── CanvasManager.js
    │   ├── GameLoop.js
    │   └── GameState.js
    ├── entities/
    │   ├── ClimbingWall.js
    │   ├── HoldSystem.js
    │   └── Player.js
    └── ui/
        └── HudManager.js
```

## Running Locally

Because the project uses native ES modules (`<script type="module">`), serve the directory over a local HTTP server rather than opening `index.html` via `file://`:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
