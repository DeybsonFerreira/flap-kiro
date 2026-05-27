# Canvas API Patterns & Game Engine Techniques

## Canvas 2D API Patterns

### Context Setup

```javascript
// Get context once at init, reuse throughout
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false; // pixel-art crispness

// After any canvas resize, re-apply context settings
canvas.width = newWidth;
canvas.height = newHeight;
ctx.imageSmoothingEnabled = false; // reset happens on dimension change
```

### Drawing Primitives

- Use `fillRect` for solid shapes (sky, ground, pipes) — fastest fill operation
- Use `strokeRect` for outlines (pipe borders, debug hitboxes)
- Use `beginPath()` + `arc()` for circles (Ghosty fallback)
- Use `roundRect()` for rounded rectangles (clouds) — supported in modern browsers
- Always set `fillStyle`/`strokeStyle` before drawing; avoid redundant style changes within a batch

### Sprite Rendering

```javascript
// Draw sprite at exact pixel coordinates (avoid sub-pixel blurring)
ctx.drawImage(sprite, Math.round(x), Math.round(y), width, height);
```

- Round coordinates to integers to prevent anti-aliasing artifacts
- Use `drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)` for sprite sheet extraction
- Check `img.complete && img.naturalWidth > 0` before drawing to avoid errors

### Text Rendering

```javascript
ctx.font = `${Math.round(fontSize)}px sans-serif`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillStyle = '#ffffff';
ctx.fillText(text, x, y);
```

- Scale font size proportionally to canvas height
- Use `textAlign` and `textBaseline` to simplify positioning math
- Add a dark stroke or shadow behind light text for readability over varying backgrounds

### Clearing and Redrawing

```javascript
// Full clear — use when redrawing entire scene each frame
ctx.clearRect(0, 0, canvas.width, canvas.height);

// Or fill with background color (avoids separate clear + fill)
ctx.fillStyle = '#87CEEB'; // sky blue
ctx.fillRect(0, 0, canvas.width, canvas.height);
```

## Animation Frame Handling

### Core Loop Pattern

```javascript
let lastTimestamp = 0;

function gameLoop(timestamp) {
  const deltaTime = Math.min(timestamp - lastTimestamp, 50); // cap at 50ms
  lastTimestamp = timestamp;

  update(deltaTime);
  render();

  requestAnimationFrame(gameLoop);
}

// Start the loop
lastTimestamp = performance.now();
requestAnimationFrame(gameLoop);
```

### Delta Time Usage

- Physics updates multiply by `deltaTime / 16.67` to normalize to 60fps baseline
- Alternatively, design constants assuming per-frame application and skip delta normalization for simplicity (this project's approach)
- Cap delta time at 50ms to prevent tunneling and state explosions after tab refocus

### Pausing and Resuming

```javascript
// Stop the loop
cancelAnimationFrame(animationFrameId);
animationFrameId = null;

// Resume — reset lastTimestamp to avoid a huge delta spike
lastTimestamp = performance.now();
animationFrameId = requestAnimationFrame(gameLoop);
```

### Frame-Independent Timers

```javascript
// Track elapsed time for spawn intervals
let timeSinceLastSpawn = 0;

function update(deltaTime) {
  timeSinceLastSpawn += deltaTime;
  if (timeSinceLastSpawn >= GAME_CONSTANTS.PIPE_SPAWN_INTERVAL) {
    spawnPipe();
    timeSinceLastSpawn = 0;
  }
}
```

## Collision Detection Algorithms

### AABB (Axis-Aligned Bounding Box)

The primary collision method for this project. Two rectangles overlap when all four conditions are true:

```javascript
function checkAABB(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw &&
         ax + aw > bx &&
         ay < by + bh &&
         ay + ah > by;
}
```

- O(1) per pair — extremely fast
- Sufficient for rectangular entities (pipes, ground)
- No rotation support needed for this game

### Ghosty vs Pipe Pair Check

```javascript
function checkPipeCollision(ghosty, pipe) {
  const pipeWidth = pipe.width;

  // Top pipe: from y=0 to y=pipe.gapY
  const hitTop = checkAABB(
    ghosty.x, ghosty.y, ghosty.width, ghosty.height,
    pipe.x, 0, pipeWidth, pipe.gapY
  );

  // Bottom pipe: from y=(pipe.gapY + pipe.gapHeight) to canvas bottom
  const hitBottom = checkAABB(
    ghosty.x, ghosty.y, ghosty.width, ghosty.height,
    pipe.x, pipe.gapY + pipe.gapHeight, pipeWidth, canvasHeight
  );

  return hitTop || hitBottom;
}
```

### Broad Phase Optimization

For this game's scale (< 10 pipes on screen), broad phase isn't necessary. But the pattern is:

```javascript
// Skip collision check if pipe is clearly not overlapping horizontally
if (pipe.x > ghosty.x + ghosty.width || pipe.x + pipe.width < ghosty.x) {
  continue; // no possible collision, skip expensive check
}
```

### Ground Collision

```javascript
function checkGroundCollision(ghosty, groundY) {
  return (ghosty.y + ghosty.height) >= groundY;
}
```

- Check after position update, before rendering
- `groundY` = `canvasHeight - (canvasHeight * GROUND_HEIGHT_RATIO)`

### Collision Response

This game uses instant-death collision response (no bounce, no pushback):

```javascript
if (collision.collided) {
  stateManager.transition(GameState.GAME_OVER);
  audioManager.playGameOver();
  // Ghosty position freezes at collision point
}
```

## Performance Tips

- Minimize state changes: group draws by fillStyle/strokeStyle
- Avoid `save()`/`restore()` in the hot loop unless using transforms or clips
- Pre-calculate derived values (groundY, pipe dimensions) on resize, not per frame
- Use integer coordinates for all draw calls to avoid sub-pixel rendering cost
- Keep the pipe array short by removing off-screen pipes promptly
