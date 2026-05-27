# Game Mechanics

## Physics Constants

All physics values are proportional to canvas dimensions. This ensures consistent feel across screen sizes.

| Constant | Value | Unit | Purpose |
|----------|-------|------|---------|
| GRAVITY | 0.0012 | canvas height / frame² | Downward acceleration |
| JUMP_VELOCITY | -0.018 | canvas height / frame | Upward impulse (negative = up) |
| PIPE_SPEED | 0.004 | canvas width / frame | Horizontal scroll speed |
| GHOSTY_SIZE_RATIO | 0.05 | canvas height | Character dimensions |
| GHOSTY_X_RATIO | 0.2 | canvas width | Fixed horizontal position |
| GROUND_HEIGHT_RATIO | 0.08 | canvas height | Ground bar height |
| GAP_HEIGHT_MULTIPLIER | 3.5 | × ghosty height | Minimum passable gap |

### Scaling Formula

To convert a proportional constant to pixels:

```javascript
// Vertical values scale with canvas height
const gravityPx = GRAVITY * canvasHeight;        // ~0.72 px/frame² at 600px
const jumpPx = JUMP_VELOCITY * canvasHeight;     // ~-10.8 px/frame at 600px

// Horizontal values scale with canvas width
const pipeSpeedPx = PIPE_SPEED * canvasWidth;    // ~3.2 px/frame at 800px
```

## Ghosty Movement

### Gravity Simulation

Gravity is applied every frame as a constant acceleration added to velocity:

```javascript
function applyGravity(ghosty, canvasHeight) {
  ghosty.velocity += GAME_CONSTANTS.GRAVITY * canvasHeight;
}
```

- Velocity accumulates each frame (simulates free-fall)
- No terminal velocity cap — Ghosty accelerates until collision or jump
- Gravity is always active during PLAYING state

### Jump Mechanics

Jump replaces velocity entirely (not additive):

```javascript
function applyJump(ghosty, canvasHeight) {
  ghosty.velocity = GAME_CONSTANTS.JUMP_VELOCITY * canvasHeight;
}
```

- Negative velocity = upward movement
- Each jump resets velocity regardless of current speed
- No jump cooldown — rapid tapping produces rapid flaps (matches Flappy Bird)
- Jump is instantaneous (single frame velocity change)

### Position Update

Position updates are applied after gravity:

```javascript
function updatePosition(ghosty) {
  ghosty.y += ghosty.velocity;
}
```

Frame order: `applyGravity → updatePosition → constrainToCanvas → checkCollision`

### Boundary Constraints

```javascript
function constrainToCanvas(ghosty, canvasHeight) {
  if (ghosty.y < 0) {
    ghosty.y = 0;
    // Note: velocity is NOT zeroed — Ghosty "slides" along ceiling
  }
}
```

- Top boundary: position clamped to 0, velocity unchanged
- Bottom boundary: handled by ground collision (triggers game over)

## Obstacle Spawning

### Pipe Generation Algorithm

```javascript
function generatePipePair(canvasWidth, canvasHeight, groundHeight, ghostyHeight) {
  const width = canvasWidth * PIPE_WIDTH_RATIO;           // 8% of canvas width
  const gapHeight = GAP_HEIGHT_MULTIPLIER * ghostyHeight; // 3.5× ghosty height
  const capHeight = 0.02 * canvasHeight;                  // decorative cap

  // Playable range for gap top position
  const minGapY = 0;
  const maxGapY = canvasHeight - groundHeight - gapHeight;

  // Randomize within range
  const gapY = minGapY + Math.random() * (maxGapY - minGapY);

  return { x: canvasWidth, width, gapY, gapHeight, scored: false, capHeight };
}
```

### Spawn Timing

- Pipes spawn every `PIPE_SPAWN_INTERVAL` (1800ms)
- Timer is frame-independent (uses elapsed milliseconds, not frame count)
- First pipe spawns after the interval elapses from game start

```javascript
timeSinceLastSpawn += deltaTime;
if (timeSinceLastSpawn >= GAME_CONSTANTS.PIPE_SPAWN_INTERVAL) {
  pipes.push(generatePipePair(...));
  timeSinceLastSpawn = 0;
}
```

### Pipe Movement

```javascript
// Constant speed, proportional to canvas width
pipe.x -= GAME_CONSTANTS.PIPE_SPEED * canvasWidth;
```

- All pipes move at the same speed (no acceleration)
- Pipes are removed when fully off-screen: `pipe.x + pipe.width < 0`
- Removal happens at end of frame (after render), not mid-iteration

### Gap Constraints

The gap must satisfy:
1. `gapY >= 0` — gap doesn't extend above canvas
2. `gapY + gapHeight <= canvasHeight - groundHeight` — gap doesn't overlap ground
3. `gapHeight >= 3 * ghostyHeight` — gap is passable (actual multiplier is 3.5)

## Collision Detection

### AABB Algorithm

Two rectangles collide when all four overlap conditions are true:

```javascript
function checkAABB(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw &&   // A's left edge is left of B's right edge
         ax + aw > bx &&   // A's right edge is right of B's left edge
         ay < by + bh &&   // A's top edge is above B's bottom edge
         ay + ah > by;     // A's bottom edge is below B's top edge
}
```

### Collision Boundaries

For each pipe pair, two rectangles are checked:

| Rectangle | x | y | width | height |
|-----------|---|---|-------|--------|
| Top pipe | pipe.x | 0 | pipe.width | pipe.gapY |
| Bottom pipe | pipe.x | pipe.gapY + pipe.gapHeight | pipe.width | canvasHeight - (pipe.gapY + pipe.gapHeight) |

Ground collision is a simple threshold check:
```javascript
(ghosty.y + ghosty.height) >= (canvasHeight - groundHeight)
```

### Broad Phase Optimization

Pipes are stored left-to-right. Skip checks for pipes entirely to the right of Ghosty:

```javascript
if (pipe.x > ghosty.x + ghosty.width) break; // no further pipes can collide
```

Also skip pipes entirely to the left (already passed):
```javascript
if (pipe.x + pipe.width < ghosty.x) continue; // already passed
```

### Collision Response

Instant death — no bounce, no knockback:
1. Transition to GAME_OVER state
2. Play game-over sound
3. Freeze Ghosty at collision position
4. Record timestamp for restart delay

## Scoring System

### Score Trigger

Score increments when Ghosty's leading edge passes a pipe's trailing edge:

```javascript
if (!pipe.scored && ghosty.x > pipe.x + pipe.width) {
  pipe.scored = true;
  ScoreManager.increment();
}
```

### Idempotence

The `pipe.scored` flag ensures each pipe is scored exactly once. Subsequent frames skip already-scored pipes.

### High Score Logic

```javascript
increment() {
  this.currentScore += 1;
  if (this.currentScore > this.highScore) {
    this.highScore = this.currentScore;
    this.persist(); // localStorage write, try/catch wrapped
  }
}
```

## Input Handling

### Responsiveness

- No input debouncing — every tap/click/space triggers immediately
- Input is processed at the start of each frame (before physics)
- Touch events call `preventDefault()` to avoid duplicate mouse events

### State-Based Routing

| State | Input Effect |
|-------|-------------|
| START | Transition to PLAYING, begin game loop |
| PLAYING | Apply jump to Ghosty, play jump sound |
| GAME_OVER | Restart game (if 500ms delay elapsed) |

### Restart Delay

```javascript
canRestart() {
  return (performance.now() - this.gameOverTimestamp) >= 500;
}
```

Prevents accidental restart from the same tap that caused the final jump before death.

## Animation Smoothness

### Frame Timing

- Target: 60fps via `requestAnimationFrame`
- Delta time capped at 50ms to prevent physics explosion after tab refocus
- No interpolation — physics runs once per frame at whatever rate the browser provides

### Visual Consistency

- All draw coordinates are `Math.round()`ed to prevent sub-pixel blurring
- Sprite rendering uses `imageSmoothingEnabled = false` for pixel-art crispness
- Cloud movement is slower than pipes (0.4× speed ratio) for parallax depth effect
