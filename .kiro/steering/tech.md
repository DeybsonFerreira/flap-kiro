# Tech Stack

## Runtime

- **Platform**: Browser (client-side only)
- **Rendering**: HTML5 Canvas 2D API
- **Audio**: Web Audio API / HTML5 Audio elements
- **Storage**: localStorage for high score persistence

## Languages

- **JavaScript** (vanilla, ES6+) — no framework, no bundler
- **HTML5** — single `index.html` entry point
- **CSS** — inline styles in HTML (minimal, canvas-only layout)

## Build System

None. The project is a static site with no build step, no package manager, and no transpilation. Open `index.html` directly in a browser or serve with any static file server.

## Development

```bash
# Serve locally (any static server works)
npx serve .
# or
python -m http.server 8000
```

No tests, linters, or CI pipelines are currently configured.

## Key Conventions

- Game constants are defined in a frozen `GAME_CONSTANTS` object at the top of `game.js`
- All physics/sizing values are proportional to canvas dimensions for responsive scaling
- `game-config.json` holds an alternative physics config (absolute pixel values)
- Sprite rendering uses `imageSmoothingEnabled = false` for pixel-art crispness
- Audio files are preloaded at init; failures are handled gracefully (console warning, continue without sound)
