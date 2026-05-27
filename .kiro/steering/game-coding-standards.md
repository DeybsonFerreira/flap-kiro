# Game Coding Standards

## Entity-Component Pattern

This project uses a lightweight data-oriented approach rather than a full ECS framework. Game entities are plain objects with well-defined shapes.

### Entity Definitions

- Define entities as plain frozen-shape objects (no classes unless behavior is complex)
- Each entity type has a documented shape at the top of `game.js`
- Use factory functions to create entities with validated defaults

```javascript
// Good — factory function with clear shape
function createGhosty(canvasWidth, canvasHeight) {
  return {
    x: canvasWidth * GAME_CONSTANTS.GHOSTY_X_RATIO,
    y: canvasHeight * 0.5,
    width: canvasHeight * GAME_CONSTANTS.GHOSTY_SIZE_RATIO,
    height: canvasHeight * GAME_CONSTANTS.GHOSTY_SIZE_RATIO,
    velocity: 0,
    sprite: null
  };
}

// Avoid — ad-hoc object creation scattered through code
```

### Component Data

- Keep entity data flat (no nested objects unless logically grouped)
- Boolean flags on entities are acceptable for simple state (`scored`, `active`)
- Avoid storing derived values — compute them in the update/render pass

## Game Loop Structure

### Frame Timing

- Use `requestAnimationFrame` for the main loop
- Calculate delta time from timestamps for frame-rate independence
- Cap delta time to prevent spiral-of-death on tab refocus (max 50ms)

```javascript
// Good — capped delta time
const deltaTime = Math.min(timestamp - lastTimestamp, 50);
lastTimestamp = timestamp;
```

### Update Order

Each frame follows this strict order:
1. **Input processing** — read buffered inputs
2. **Physics update** — gravity, velocity, position
3. **Pipe management** — spawn, move, cleanup
4. **Collision detection** — after positions are final
5. **Scoring** — after collision check passes
6. **State transitions** — based on collision/score results
7. **Render** — draw everything in layer order

### Separation of Concerns

- Update logic MUST NOT call rendering functions
- Rendering MUST NOT mutate game state
- Input handlers MUST NOT directly modify entity positions — they set flags or velocities

## Memory Management

### Object Pooling

For frequently created/destroyed objects (pipes, clouds):

- Pre-allocate arrays at init with a reasonable max capacity
- Reuse deactivated objects instead of creating new ones
- Mark objects as inactive rather than splicing from arrays during iteration

```javascript
// Good — reuse pattern
function getInactivePipe(pipes) {
  for (let i = 0; i < pipes.length; i++) {
    if (!pipes[i].active) return pipes[i];
  }
  return null; // pool exhausted, create new
}

// Avoid — splice during iteration
pipes.splice(i, 1); // causes index shifting and GC pressure
```

### Garbage Collection Avoidance

- Avoid allocating objects inside the game loop (no `{}`, `[]`, or `new` in update/render)
- Pre-allocate reusable temp objects for calculations if needed
- Use primitive return values or mutate-in-place over returning new objects
- String concatenation for score display is acceptable (browser engines optimize this)

### Array Management

- Use fixed-size arrays where possible
- Filter off-screen entities at end of frame, not mid-iteration
- Prefer `for` loops over `.filter()` / `.map()` in hot paths to avoid allocations

## Canvas Rendering

### Layer Order

Draw back-to-front:
1. Sky background (solid fill)
2. Clouds (decorative, behind pipes)
3. Pipes (obstacles)
4. Ghosty (player, always visible above pipes)
5. Ground (covers pipe bottoms)
6. UI text (score, prompts — always on top)

### Performance

- Call `ctx.save()` / `ctx.restore()` only when changing composite operations or clips
- Batch similar draw calls (all pipes together, all clouds together)
- Use `imageSmoothingEnabled = false` for pixel-art sprites
- Avoid `ctx.shadowBlur` and `ctx.filter` — they are expensive

### Coordinate System

- All positions are in canvas pixels (not CSS pixels)
- Store positions as absolute pixels internally; convert from ratios only on resize
- Origin is top-left corner; Y increases downward

## Naming Conventions

- Constants: `UPPER_SNAKE_CASE` inside `GAME_CONSTANTS`
- Functions: `camelCase` — verb-first (`applyGravity`, `drawPipes`, `checkCollision`)
- Entity factories: `create` prefix (`createGhosty`, `createPipePair`)
- Boolean variables: `is` or `has` prefix (`isColliding`, `hasScored`)
- Event handlers: `handle` prefix (`handleInput`, `handleResize`)

## Error Handling

- Asset loading failures: log warning, use fallback, never crash the loop
- localStorage failures: catch silently, use in-memory fallback
- Never throw inside the game loop — catch and degrade gracefully
- Use `console.warn` for recoverable issues, `console.error` for critical failures
