# Game Architecture Standards

## Modular Systems

### Single-File Module Organization

All game logic lives in `game.js`. Organize code into clearly separated sections using comment banners:

```
1. GAME_CONSTANTS (frozen config object)
2. GameState enum
3. StateManager class
4. GameEngine class
5. Physics functions (applyGravity, applyJump, updatePosition, constrainToCanvas)
6. ScoreManager object
7. AudioManager object
8. Input Handler factory (createInputHandler)
9. Pipe Generation (generatePipePair)
10. Cloud Management (createCloud, updateClouds)
11. Collision Detection (checkAABB, checkPipeCollision)
12. Rendering functions (drawBackground, drawGround, drawClouds, drawPipes, drawGhosty, drawScore, drawStartScreen, drawGameOverScreen)
13. Responsive Scaling
14. Game Initialization (boot sequence)
```

### Module Communication

- Modules communicate through shared data objects (ghosty, pipes, clouds) passed as arguments
- No global mutable state beyond the GameEngine instance and ScoreManager
- Functions receive what they need as parameters — no reaching into other modules

```javascript
// Good — explicit dependencies
function checkPipeCollision(ghosty, pipes, canvasHeight) { ... }

// Avoid — implicit global access
function checkPipeCollision() { return aabb(game.ghosty, game.pipes); }
```

### Factory Functions Over Classes

Use factory functions for entities and lightweight managers. Reserve classes for the GameEngine and StateManager where inheritance-like structure aids readability.

```javascript
// Entities: factory functions returning plain objects
function generatePipePair(canvasWidth, canvasHeight, groundHeight, ghostyHeight) { ... }
function createCloud(canvasWidth, canvasHeight, spawnOffScreen) { ... }

// Managers: object literals with methods
const ScoreManager = { currentScore: 0, increment() { ... }, reset() { ... } };
const AudioManager = { init() { ... }, playJump() { ... } };

// Core engine: class (complex lifecycle)
class GameEngine { init() { ... } start() { ... } update(ts) { ... } }
```

## Event Handling Patterns

### Input Abstraction

All raw browser events are captured in a single input handler and normalized into a single "action" signal:

```javascript
// One callback for all input types
const destroyInput = createInputHandler(canvas, handleAction);

function handleAction() {
  // Route based on current state — no input-type branching needed
  if (stateManager.currentState === GameState.START) { startGame(); }
  else if (stateManager.currentState === GameState.PLAYING) { jump(); }
  else if (stateManager.currentState === GameState.GAME_OVER) { tryRestart(); }
}
```

### Event Flow Rules

1. **Browser events → Input Handler** — captures, normalizes, calls action callback
2. **Action callback → State Router** — decides what to do based on current state
3. **State Router → Game Logic** — triggers physics, transitions, audio
4. **Game Logic → Data Mutation** — updates entity objects in place
5. **Render pass → Canvas** — reads data, draws frame (never mutates)

### Resize Events

- Handled by `GameEngine.resize()` bound to `window.resize`
- Recalculates canvas dimensions with minimum enforcement
- Scales entity positions proportionally (preserves x/W and y/H ratios)
- Re-applies `imageSmoothingEnabled = false` (canvas reset clears context state)

### Audio Events

- Audio is fire-and-forget — never blocks game logic
- Play calls are wrapped in try/catch with `.catch(() => {})` on promises
- Audio failures are invisible to the player and game state

## State Management

### Finite State Machine

Three states with strict transition rules:

```
START ──[input]──→ PLAYING ──[collision]──→ GAME_OVER ──[input + 500ms]──→ PLAYING
                      ↑                                                        │
                      └────────────────────────────────────────────────────────┘
```

### State Transition Rules

| From | To | Trigger | Side Effects |
|------|-----|---------|-------------|
| START | PLAYING | Player input | Begin game loop, apply gravity, start pipe spawning |
| PLAYING | GAME_OVER | Collision detected | Stop loop, play game-over sound, record timestamp |
| GAME_OVER | PLAYING | Input after 500ms delay | Reset score, reposition Ghosty, clear pipes |

### State-Dependent Behavior

```javascript
// In the game loop — behavior branches by state
switch (stateManager.currentState) {
  case GameState.START:
    // Render start screen, Ghosty idle at 20%/50%, no physics
    break;
  case GameState.PLAYING:
    // Full game loop: physics, pipes, scoring, collision, render
    break;
  case GameState.GAME_OVER:
    // Freeze frame, show game-over overlay, wait for restart
    break;
}
```

### State Data Ownership

| Data | Owner | Lifecycle |
|------|-------|-----------|
| `currentState` | StateManager | Persists across frames |
| `gameOverTimestamp` | StateManager | Set on GAME_OVER, cleared on PLAYING |
| `ghosty` | GameEngine | Reset on new game |
| `pipes[]` | GameEngine | Cleared on new game, mutated each frame |
| `clouds[]` | GameEngine | Persists across games (decorative) |
| `currentScore` | ScoreManager | Reset on new game |
| `highScore` | ScoreManager | Persists across games + sessions (localStorage) |

### Restart Flow

```javascript
function restartGame() {
  if (!stateManager.canRestart()) return; // enforce 500ms delay

  ScoreManager.reset();                    // score → 0
  ghosty.y = canvas.height * 0.5;         // reposition
  ghosty.velocity = 0;                    // zero velocity
  pipes.length = 0;                       // clear all pipes
  lastPipeSpawn = performance.now();      // reset spawn timer
  stateManager.transition(GameState.PLAYING);
}
```

## Error Boundaries

### Principle: Never Crash the Loop

Every subsystem wraps its failure points so the game loop continues:

- **Audio**: try/catch + `.catch(() => {})` on play promises
- **localStorage**: try/catch with in-memory fallback
- **Sprite loading**: Promise resolves to null, fallback rendering kicks in
- **Canvas context**: checked at init, error displayed in DOM if unavailable

### Graceful Degradation Hierarchy

1. Full experience (all assets loaded, localStorage available)
2. No audio (sounds failed to load — game plays silently)
3. No sprite (ghosty.png failed — circle fallback renders)
4. No persistence (localStorage unavailable — high score is session-only)
5. No canvas (context unavailable — error message shown, game doesn't start)
