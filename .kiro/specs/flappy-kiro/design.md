# Design Document: Flappy Kiro

## Overview

Flappy Kiro is a browser-based endless side-scroller game implemented entirely with vanilla HTML5, CSS, and JavaScript. The player controls a ghost character (Ghosty) that must navigate through gaps between pairs of green pipes. The game features a retro hand-drawn aesthetic with a light blue sky, floating clouds, score tracking with local storage persistence, and sound effects.

The architecture follows a single-page application pattern with a game loop driven by `requestAnimationFrame`. All game logic, rendering, physics, and input handling are coordinated by a central Game Engine module. The game requires no build tools, external libraries, or package managers — it runs as a static site served from any HTTP server.

### Key Design Decisions

1. **Single HTML file with separate JS module**: The game uses one `index.html` that loads a single `game.js` script. This keeps deployment simple while maintaining readable code.
2. **State machine pattern**: The game transitions between discrete states (START, PLAYING, GAME_OVER) with clear entry/exit behaviors.
3. **Proportional scaling**: All game element dimensions and physics constants are expressed as ratios of canvas dimensions, enabling responsive behavior across screen sizes.
4. **Canvas-only rendering**: All visuals are drawn on a single HTML5 Canvas element — no DOM manipulation during gameplay for maximum performance.

## Architecture

The game follows a layered architecture with clear separation of concerns:

```mermaid
graph TD
    A[index.html] --> B[game.js]
    B --> C[Game Engine]
    C --> D[State Manager]
    C --> E[Input Handler]
    C --> F[Physics Engine]
    C --> G[Renderer]
    C --> H[Audio Manager]
    C --> I[Score Manager]
    
    D --> J[START State]
    D --> K[PLAYING State]
    D --> L[GAME_OVER State]
    
    F --> M[Gravity]
    F --> N[Collision Detection]
    
    G --> O[Background Layer]
    G --> P[Pipe Layer]
    G --> Q[Ghosty Layer]
    G --> R[UI Layer]
    
    I --> S[Local Storage]
```

### Game Loop Flow

```mermaid
sequenceDiagram
    participant RAF as requestAnimationFrame
    participant GE as Game Engine
    participant SM as State Manager
    participant PH as Physics
    participant RN as Renderer

    RAF->>GE: frame callback(timestamp)
    GE->>SM: getCurrentState()
    GE->>PH: update(deltaTime)
    PH->>PH: applyGravity()
    PH->>PH: movePipes()
    PH->>PH: checkCollisions()
    PH-->>GE: collision event (if any)
    GE->>RN: render(gameState)
    RN->>RN: drawBackground()
    RN->>RN: drawClouds()
    RN->>RN: drawPipes()
    RN->>RN: drawGhosty()
    RN->>RN: drawUI()
    GE->>RAF: requestAnimationFrame(callback)
```

## Components and Interfaces

### 1. Game Engine (Main Controller)

The central coordinator that initializes all subsystems and runs the game loop.

```javascript
// GameEngine interface
{
  init(): void              // Initialize canvas, load assets, set up event listeners
  start(): void             // Begin the game loop
  update(timestamp): void   // Main loop: update physics, check state, render
  reset(): void             // Reset game state for a new round
  resize(): void            // Handle canvas resize
}
```

### 2. State Manager

Manages game state transitions with a finite state machine.

```javascript
// States enum
const GameState = {
  START: 'START',
  PLAYING: 'PLAYING',
  GAME_OVER: 'GAME_OVER'
}

// StateManager interface
{
  currentState: GameState
  gameOverTimestamp: number | null
  transition(newState): void
  canRestart(): boolean     // Checks 500ms delay after game over
}
```

### 3. Input Handler

Captures and normalizes player input from keyboard, mouse, and touch.

```javascript
// InputHandler interface
{
  init(canvas): void                    // Attach event listeners
  onAction(callback): void              // Register action callback
  destroy(): void                       // Remove event listeners
}
```

Supported inputs:
- `keydown` → Space key
- `mousedown` / `click` on canvas
- `touchstart` on canvas

### 4. Physics Engine

Handles Ghosty movement, pipe scrolling, and collision detection.

```javascript
// PhysicsEngine interface
{
  applyGravity(ghosty, canvasHeight): void
  applyJump(ghosty, canvasHeight): void
  updatePosition(ghosty): void
  constrainToCanvas(ghosty, canvasHeight): void
  movePipes(pipes, speed): void
  checkCollision(ghosty, pipes, groundY): CollisionResult
}

// CollisionResult
{
  collided: boolean
  type: 'pipe' | 'ground' | null
}
```

### 5. Renderer

Draws all visual elements to the canvas each frame.

```javascript
// Renderer interface
{
  clear(ctx, canvas): void
  drawBackground(ctx, canvas): void
  drawClouds(ctx, clouds, canvas): void
  drawPipes(ctx, pipes, canvas): void
  drawGhosty(ctx, ghosty, spriteImage): void
  drawGround(ctx, canvas, groundHeight): void
  drawScore(ctx, canvas, score, highScore, groundHeight): void
  drawStartScreen(ctx, canvas): void
  drawGameOverScreen(ctx, canvas, score): void
}
```

### 6. Audio Manager

Handles loading and playing sound effects.

```javascript
// AudioManager interface
{
  init(): Promise<void>     // Preload audio files
  playJump(): void          // Play jump.wav
  playGameOver(): void      // Play game_over.wav
}
```

### 7. Score Manager

Manages current score, high score, and local storage persistence.

```javascript
// ScoreManager interface
{
  currentScore: number
  highScore: number
  init(): void              // Load high score from localStorage
  increment(): void         // Increment current score, update high score if needed
  reset(): void             // Reset current score to 0
  persist(): void           // Save high score to localStorage
}
```

### 8. Pipe Generator

Creates pipe pairs at regular intervals with randomized gap positions.

```javascript
// PipeGenerator interface
{
  spawnInterval: number     // Frames or time between spawns
  generate(canvasWidth, canvasHeight, groundHeight, ghostyHeight): PipePair
  shouldSpawn(elapsed): boolean
}
```

## Data Models

### Ghosty (Player Character)

```javascript
{
  x: number,           // Horizontal position (fraction of canvas width, ~0.2)
  y: number,           // Vertical position (pixels from top)
  width: number,       // Rendered width (proportional to canvas)
  height: number,      // Rendered height (proportional to canvas)
  velocity: number,    // Current vertical velocity (pixels/frame)
  sprite: Image | null // Loaded sprite image or null (fallback to circle)
}
```

### Pipe Pair

```javascript
{
  x: number,           // Horizontal position of pipe pair (pixels from left)
  width: number,       // Pipe width (proportional to canvas)
  gapY: number,        // Top of the gap (pixels from top)
  gapHeight: number,   // Height of the gap (pixels)
  scored: boolean,     // Whether this pipe has been scored
  capHeight: number    // Height of the pipe cap decoration
}
```

### Cloud

```javascript
{
  x: number,           // Horizontal position (pixels)
  y: number,           // Vertical position (pixels)
  width: number,       // Cloud width
  height: number,      // Cloud height
  speed: number        // Horizontal scroll speed (pixels/frame)
}
```

### Game Constants (Proportional)

```javascript
{
  GRAVITY: 0.0012,              // Gravity acceleration (fraction of canvas height per frame²)
  JUMP_VELOCITY: -0.018,        // Jump impulse (fraction of canvas height per frame)
  PIPE_SPEED: 0.004,            // Pipe horizontal speed (fraction of canvas width per frame)
  PIPE_SPAWN_INTERVAL: 1800,    // Milliseconds between pipe spawns
  PIPE_WIDTH_RATIO: 0.08,       // Pipe width as fraction of canvas width
  GAP_HEIGHT_MULTIPLIER: 3.5,   // Gap height as multiple of Ghosty height
  GROUND_HEIGHT_RATIO: 0.08,    // Ground height as fraction of canvas height
  GHOSTY_SIZE_RATIO: 0.05,      // Ghosty size as fraction of canvas height
  GHOSTY_X_RATIO: 0.2,          // Ghosty horizontal position as fraction of canvas width
  CLOUD_SPEED_RATIO: 0.4,       // Cloud speed relative to pipe speed
  MIN_CANVAS_WIDTH: 300,        // Minimum canvas width in pixels
  MIN_CANVAS_HEIGHT: 400,       // Minimum canvas height in pixels
  RESTART_DELAY: 500            // Milliseconds before restart is allowed
}
```

### Game State Object

```javascript
{
  state: GameState,             // Current game state
  ghosty: Ghosty,              // Player character data
  pipes: PipePair[],           // Active pipe pairs
  clouds: Cloud[],             // Active clouds
  score: number,               // Current score
  highScore: number,           // All-time high score
  gameOverTimestamp: number,    // When game over occurred (for restart delay)
  lastPipeSpawn: number,        // Timestamp of last pipe spawn
  canvasWidth: number,          // Current canvas width
  canvasHeight: number          // Current canvas height
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Jump velocity is proportional to canvas height

*For any* canvas height H > 0, when a jump is applied to Ghosty, the resulting velocity should equal JUMP_VELOCITY * H, ensuring the jump feels consistent regardless of canvas size.

**Validates: Requirements 2.1**

### Property 2: Gravity acceleration is proportional to canvas height

*For any* canvas height H > 0 and any current velocity V, after applying gravity, the new velocity should equal V + (GRAVITY * H), ensuring consistent physics across canvas sizes.

**Validates: Requirements 2.3**

### Property 3: Position updates by velocity

*For any* Ghosty position Y and velocity V, after one position update, the new position should equal Y + V.

**Validates: Requirements 2.4**

### Property 4: Ghosty position is clamped to canvas top

*For any* Ghosty position (including negative values), after constraining, the position should be >= 0. If the original position was >= 0, it should remain unchanged.

**Validates: Requirements 2.5**

### Property 5: Ground collision detection

*For any* Ghosty with position Y, height H, and ground top edge G, a ground collision is detected if and only if (Y + H) >= G.

**Validates: Requirements 2.6**

### Property 6: Pipe generation produces valid gaps

*For any* canvas height, ground height, and Ghosty height, a generated pipe pair must satisfy: (a) gapY >= 0, (b) gapY + gapHeight <= canvasHeight - groundHeight, and (c) gapHeight >= 3 * ghostyHeight.

**Validates: Requirements 3.2, 3.3**

### Property 7: Pipe movement is constant per frame

*For any* pipe with position X and canvas width W, after one frame of movement, the new position should equal X - (PIPE_SPEED * W).

**Validates: Requirements 3.4**

### Property 8: Off-screen pipes are removed

*For any* array of pipes, after cleanup, no remaining pipe should have (x + width) < 0. All pipes with (x + width) < 0 before cleanup should be absent after cleanup. All pipes with (x + width) >= 0 before cleanup should still be present.

**Validates: Requirements 3.5**

### Property 9: AABB collision detection correctness

*For any* two axis-aligned bounding boxes A(ax, ay, aw, ah) and B(bx, by, bw, bh), collision is detected if and only if all four conditions hold: ax < bx + bw, ax + aw > bx, ay < by + bh, ay + ah > by.

**Validates: Requirements 4.1**

### Property 10: Scoring increments exactly once per pipe

*For any* pipe pair and Ghosty position where Ghosty has passed the pipe's trailing edge (ghosty.x > pipe.x + pipe.width), the score should increment by exactly 1 the first time, and subsequent scoring checks on the same pipe should not change the score (idempotence).

**Validates: Requirements 5.1, 5.2**

### Property 11: Score display formatting

*For any* non-negative integer N, the score display should format it as "Score: N" and the high score display should format it as "High: N", where N is the exact integer value with no leading zeros or extra characters.

**Validates: Requirements 5.3, 5.4**

### Property 12: High score updates when exceeded

*For any* pair (currentScore, highScore) where both are non-negative integers, after the high score update check: if currentScore > highScore, the new highScore should equal currentScore; otherwise, highScore should remain unchanged.

**Validates: Requirements 6.1**

### Property 13: High score parsing from storage

*For any* string value retrieved from localStorage, parsing should produce a non-negative integer. Valid numeric strings representing non-negative integers should parse to their numeric value. Invalid strings (non-numeric, negative, floating point, null, undefined) should produce 0.

**Validates: Requirements 6.3, 6.4**

### Property 14: Restart delay enforcement

*For any* elapsed time T since game-over transition, the canRestart function should return true if and only if T >= 500 milliseconds.

**Validates: Requirements 7.3**

### Property 15: Cloud speed constraint

*For any* cloud in the game, its horizontal scroll speed should be no greater than 0.5 times the pipe horizontal scroll speed.

**Validates: Requirements 8.2**

### Property 16: Cloud count invariant

*For any* game state during active gameplay, after the cloud management function runs, the number of active clouds should be >= 2 and <= 5.

**Validates: Requirements 8.8**

### Property 17: Proportional scaling preserves relative positions on resize

*For any* game state with elements at positions (x, y) on a canvas of dimensions (W1, H1), after resizing to (W2, H2), each element's position as a fraction of canvas dimensions (x/W, y/H) should remain unchanged, and the score should remain unchanged.

**Validates: Requirements 9.3, 9.4**

### Property 18: Minimum canvas size enforcement

*For any* viewport dimensions (vw, vh), the resulting canvas dimensions should be max(vw, 300) wide and max(vh, 400) tall.

**Validates: Requirements 9.5**

## Error Handling

### Asset Loading Failures

| Error Condition | Handling Strategy |
|---|---|
| `ghosty.png` fails to load | Display error message on start screen; render Ghosty as filled circle during gameplay if image becomes null |
| `jump.wav` fails to load | Silently continue without jump sound; log warning to console |
| `game_over.wav` fails to load | Silently continue without game-over sound; log warning to console |

**Implementation**: Use the `Image.onerror` and `HTMLAudioElement.onerror` callbacks. Audio failures are non-blocking; sprite failure blocks game start but allows fallback rendering.

### Local Storage Failures

| Error Condition | Handling Strategy |
|---|---|
| `localStorage` unavailable (private browsing, disabled) | Catch exception in init; use in-memory high score only |
| `localStorage.setItem` throws (quota exceeded) | Catch exception in persist; retain in-memory value |
| Stored value is corrupted/invalid | Parse with `parseInt`; if `NaN` or negative, default to 0 |

**Implementation**: Wrap all localStorage operations in try/catch blocks. Never let storage failures propagate to game logic.

### Canvas/Rendering Errors

| Error Condition | Handling Strategy |
|---|---|
| Canvas context unavailable | Display error message in page body; do not start game |
| `requestAnimationFrame` unavailable | Fall back to `setTimeout` with 16ms interval |

### Input Edge Cases

| Edge Case | Handling Strategy |
|---|---|
| Rapid repeated inputs (key spam) | Each input applies a jump; no debouncing needed (matches Flappy Bird behavior) |
| Input during state transitions | Ignore inputs during START→PLAYING transition frame; respect 500ms delay for GAME_OVER→PLAYING |
| Touch events generating both touch and click | Use `event.preventDefault()` on touch events to prevent duplicate mouse events |

## Testing Strategy

### Unit Tests (Example-Based)

Unit tests cover specific scenarios, edge cases, and integration points:

- **Initialization**: Verify correct initial state (ghosty position, cloud count, state = START)
- **State transitions**: START → PLAYING on input, PLAYING → GAME_OVER on collision, GAME_OVER → PLAYING after delay
- **Audio integration**: Verify correct audio methods called on events (mocked)
- **Rendering**: Verify correct draw calls for each game state (mocked canvas context)
- **Asset error handling**: Verify fallback behavior when assets fail to load
- **localStorage error handling**: Verify graceful degradation when storage unavailable

### Property-Based Tests

Property-based tests verify universal correctness properties across randomized inputs. Each property test runs a minimum of 100 iterations.

**Library**: [fast-check](https://github.com/dubzzz/fast-check) — however, since the project has no external dependencies for production code, fast-check is used only as a dev dependency for testing.

**Note**: Since the project requirement states no external dependencies, property-based tests can alternatively be implemented with a minimal custom PBT harness (a simple loop generating random inputs). For a more robust approach, a `package.json` with fast-check as a devDependency is acceptable since it doesn't affect the deployed game.

**Property tests to implement:**

| Property | Test Description | Tag |
|---|---|---|
| 1 | Jump velocity proportional to canvas height | Feature: flappy-kiro, Property 1: Jump velocity is proportional to canvas height |
| 2 | Gravity acceleration proportional to canvas height | Feature: flappy-kiro, Property 2: Gravity acceleration is proportional to canvas height |
| 3 | Position updates by velocity | Feature: flappy-kiro, Property 3: Position updates by velocity |
| 4 | Position clamped to canvas top | Feature: flappy-kiro, Property 4: Ghosty position is clamped to canvas top |
| 5 | Ground collision detection | Feature: flappy-kiro, Property 5: Ground collision detection |
| 6 | Pipe generation valid gaps | Feature: flappy-kiro, Property 6: Pipe generation produces valid gaps |
| 7 | Pipe movement constant per frame | Feature: flappy-kiro, Property 7: Pipe movement is constant per frame |
| 8 | Off-screen pipe cleanup | Feature: flappy-kiro, Property 8: Off-screen pipes are removed |
| 9 | AABB collision detection | Feature: flappy-kiro, Property 9: AABB collision detection correctness |
| 10 | Scoring exactly once per pipe | Feature: flappy-kiro, Property 10: Scoring increments exactly once per pipe |
| 11 | Score display formatting | Feature: flappy-kiro, Property 11: Score display formatting |
| 12 | High score update logic | Feature: flappy-kiro, Property 12: High score updates when exceeded |
| 13 | High score parsing | Feature: flappy-kiro, Property 13: High score parsing from storage |
| 14 | Restart delay enforcement | Feature: flappy-kiro, Property 14: Restart delay enforcement |
| 15 | Cloud speed constraint | Feature: flappy-kiro, Property 15: Cloud speed constraint |
| 16 | Cloud count invariant | Feature: flappy-kiro, Property 16: Cloud count invariant |
| 17 | Proportional scaling | Feature: flappy-kiro, Property 17: Proportional scaling preserves relative positions on resize |
| 18 | Minimum canvas size | Feature: flappy-kiro, Property 18: Minimum canvas size enforcement |

**Configuration**: Each property test runs minimum 100 iterations with randomized inputs covering edge cases (zero values, very large canvas, negative positions, boundary conditions).

### Integration Tests

- **Full game flow**: Start → play → score → die → restart cycle
- **Browser compatibility**: Manual smoke test in Chrome, Firefox, Safari, Edge
- **Responsive behavior**: Resize during gameplay, verify no crashes or state loss

### Test File Structure

```
tests/
├── physics.test.js       # Properties 1-5 (physics engine)
├── pipes.test.js         # Properties 6-8 (pipe generation and movement)
├── collision.test.js     # Property 9 (AABB collision)
├── scoring.test.js       # Properties 10-13 (scoring and high score)
├── state.test.js         # Property 14 (state transitions and timing)
├── rendering.test.js     # Properties 15-16 (cloud constraints)
├── responsive.test.js    # Properties 17-18 (canvas sizing)
└── integration.test.js   # Full game flow tests
```
