# Rendering Optimization & Visual Feedback

## Canvas Drawing Optimization

### Batch by Style

Group draw calls that share the same `fillStyle` or `strokeStyle` to minimize context state changes. Each style switch has a cost — batching eliminates redundant switches.

```javascript
// Good — all pipes drawn together with one style set
ctx.fillStyle = '#2ecc40';
for (let i = 0; i < pipes.length; i++) {
  const pipe = pipes[i];
  ctx.fillRect(pipe.x, 0, pipe.width, pipe.gapY);
  ctx.fillRect(pipe.x, pipe.gapY + pipe.gapHeight, pipe.width, bottomHeight);
}

// Then borders in a second pass
ctx.strokeStyle = '#1a7a1a';
ctx.lineWidth = 2;
for (let i = 0; i < pipes.length; i++) {
  const pipe = pipes[i];
  ctx.strokeRect(pipe.x, 0, pipe.width, pipe.gapY);
  ctx.strokeRect(pipe.x, pipe.gapY + pipe.gapHeight, pipe.width, bottomHeight);
}
```

### Avoid Redundant State Changes

Track the current style and skip setting it if unchanged:

```javascript
let currentFill = null;

function setFill(ctx, color) {
  if (currentFill !== color) {
    ctx.fillStyle = color;
    currentFill = color;
  }
}

// Reset tracker at frame start
function beginFrame() {
  currentFill = null;
}
```

Use this pattern only if profiling shows style changes as a bottleneck. For this project's entity count, the overhead is minimal — prefer readability over micro-optimization.

### Off-Screen Canvas Caching

For complex static or semi-static visuals (pipe textures, ground pattern), render once to an off-screen canvas and blit the cached result each frame:

```javascript
// Create cache on init or resize
const pipeCache = document.createElement('canvas');
const pipeCacheCtx = pipeCache.getContext('2d');

function cachePipeTexture(width, height) {
  pipeCache.width = Math.ceil(width);
  pipeCache.height = Math.ceil(height);
  pipeCacheCtx.imageSmoothingEnabled = false;

  // Draw pipe body + stripes + cap once
  pipeCacheCtx.fillStyle = '#2ecc40';
  pipeCacheCtx.fillRect(0, 0, width, height);
  drawPipeTexture(pipeCacheCtx, 0, 0, width, height);
}

// In render loop — single drawImage call per pipe segment
ctx.drawImage(pipeCache, 0, 0, pipeCache.width, pipeCache.height,
  Math.round(pipe.x), Math.round(y), width, height);
```

**When to cache:**
- Element has procedural detail (stripes, gradients) that doesn't change per frame
- Element is drawn multiple times per frame (pipe bodies)
- Canvas dimensions are stable (invalidate cache on resize)

**When NOT to cache:**
- Simple `fillRect` calls (caching overhead exceeds draw cost)
- Elements that change every frame (Ghosty position, score text)
- Very large areas (sky background — a single `fillRect` is faster than blitting)

### Invalidate Caches on Resize

```javascript
function handleResize() {
  // ... update canvas dimensions ...

  // Invalidate all off-screen caches
  cachePipeTexture(newPipeWidth, maxPipeHeight);
  cacheGroundTexture(canvas.width, groundHeight);
  cachedSkyGradient = null; // force re-creation
}
```

### Minimize Path Operations

Paths (`beginPath`, `moveTo`, `lineTo`, `closePath`, `fill`) are more expensive than `fillRect`. Use paths only when shapes require curves or complex geometry.

```javascript
// Prefer fillRect for rectangles
ctx.fillRect(x, y, w, h); // fast

// Use paths only for non-rectangular shapes
ctx.beginPath();
ctx.arc(cx, cy, r, 0, Math.PI * 2);
ctx.fill(); // necessary for circles
```

### Draw Call Budget

Target per frame for this project:

| Category | Max Draw Calls | Notes |
|----------|---------------|-------|
| Background | 2–3 | Sky fill + gradient (cached) + hills |
| Clouds | 5 | One `roundRect` per cloud |
| Pipes | 12–16 | 2 bodies + 2 caps + 2 borders per visible pair |
| Ghosty | 1–2 | Sprite draw + rotation transform |
| Particles | 0–30 | `fillRect` per active particle |
| Ground | 2 | Fill + detail line |
| UI text | 4–6 | Score, high score, prompts |
| **Total** | **~50–60** | Well within 60fps budget |

## Sprite Atlas Usage

### Atlas Concept

A sprite atlas (or sprite sheet) packs multiple visual elements into a single image. Drawing from one atlas avoids texture-switching overhead and reduces HTTP requests.

For this project, `assets/ghosty.png` serves as the primary atlas (128×96, 32×32 frames). If additional visual elements are added (icons, UI elements), they should be packed into the same sheet or a second atlas.

### Atlas Lookup Table

Define frame coordinates as a frozen lookup object for fast access without computation:

```javascript
const SPRITE_ATLAS = Object.freeze({
  ghosty: {
    idle: [
      { x: 0, y: 0, w: 32, h: 32 },
      { x: 32, y: 0, w: 32, h: 32 }
    ],
    flap: [
      { x: 0, y: 32, w: 32, h: 32 },
      { x: 32, y: 32, w: 32, h: 32 },
      { x: 64, y: 32, w: 32, h: 32 },
      { x: 96, y: 32, w: 32, h: 32 }
    ],
    death: [
      { x: 0, y: 64, w: 32, h: 32 },
      { x: 32, y: 64, w: 32, h: 32 },
      { x: 64, y: 64, w: 32, h: 32 }
    ]
  }
});
```

### Drawing from Atlas

```javascript
function drawFromAtlas(ctx, atlas, frame, destX, destY, destW, destH) {
  ctx.drawImage(
    atlas,
    frame.x, frame.y, frame.w, frame.h,
    Math.round(destX), Math.round(destY), destW, destH
  );
}

// Usage
const frame = SPRITE_ATLAS.ghosty.flap[animController.frameIndex];
drawFromAtlas(ctx, spriteSheet, frame, ghosty.x, ghosty.y, ghosty.width, ghosty.height);
```

### Atlas Loading Pattern

```javascript
function loadAtlas(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load atlas: ${src}`));
    img.src = src;
  });
}

// At init
let spriteSheet = null;
loadAtlas('assets/ghosty.png')
  .then(img => { spriteSheet = img; })
  .catch(err => {
    console.warn(err.message);
    spriteSheet = null; // triggers fallback rendering
  });
```

### Atlas Best Practices

- Pack frames tightly with no padding (32×32 grid, no gaps)
- Use power-of-two atlas dimensions when possible (128×96 is close enough)
- Keep atlas under 512×512 for mobile GPU texture limits
- One `drawImage` call per entity per frame — never split a single sprite across multiple draws
- Pre-validate atlas dimensions on load: `img.naturalWidth === 128 && img.naturalHeight === 96`

## Visual Feedback Patterns

### Screen Shake

A brief camera offset on collision to communicate impact. Apply a random offset to all draw calls for a few frames:

```javascript
const screenShake = {
  intensity: 0,
  duration: 0,
  elapsed: 0,
  offsetX: 0,
  offsetY: 0,

  trigger(intensity, duration) {
    this.intensity = intensity;
    this.duration = duration;
    this.elapsed = 0;
  },

  update(deltaTime) {
    if (this.elapsed >= this.duration) {
      this.offsetX = 0;
      this.offsetY = 0;
      return;
    }

    this.elapsed += deltaTime;
    const decay = 1 - (this.elapsed / this.duration); // linear decay
    const magnitude = this.intensity * decay;

    this.offsetX = (Math.random() * 2 - 1) * magnitude;
    this.offsetY = (Math.random() * 2 - 1) * magnitude;
  }
};

// Apply before rendering
ctx.save();
ctx.translate(Math.round(screenShake.offsetX), Math.round(screenShake.offsetY));
// ... draw all game entities ...
ctx.restore();
```

**Trigger values:**
- Collision: `intensity = 6, duration = 200` (strong, short)
- Score milestone (every 10 points): `intensity = 2, duration = 100` (subtle)

### Hit Freeze (Frame Pause)

Pause the game loop for a few frames on collision to emphasize the moment of impact:

```javascript
let freezeFrames = 0;

function triggerHitFreeze(frames) {
  freezeFrames = frames; // typically 3–5 frames (~50–80ms)
}

// In game loop
function update(deltaTime) {
  if (freezeFrames > 0) {
    freezeFrames--;
    return; // skip update, keep rendering the frozen frame
  }
  // ... normal update logic ...
}
```

- Keep freeze short (3–5 frames max) to avoid feeling like a stutter
- Render continues during freeze (same frame redrawn) — only logic pauses
- Combine with screen shake for maximum impact feel

### Flash Effect

A brief white or red overlay on collision:

```javascript
const flashEffect = {
  alpha: 0,
  color: '#FFFFFF',
  decayRate: 0.05, // alpha reduction per frame

  trigger(color) {
    this.color = color;
    this.alpha = 0.4; // starting opacity
  },

  update() {
    if (this.alpha > 0) {
      this.alpha = Math.max(0, this.alpha - this.decayRate);
    }
  },

  draw(ctx, canvas) {
    if (this.alpha <= 0) return;
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1.0;
  }
};
```

- Draw flash as the last layer before UI text
- White flash for score events, red flash for collision
- Decay over 6–8 frames for smooth fade-out

### Score Pop Animation

Scale up the score text briefly when it increments:

```javascript
const scorePop = {
  scale: 1.0,
  targetScale: 1.0,
  lerpSpeed: 0.15,

  trigger() {
    this.scale = 1.4; // pop up to 140%
  },

  update() {
    // Lerp back to normal
    this.scale += (this.targetScale - this.scale) * this.lerpSpeed;
    if (Math.abs(this.scale - this.targetScale) < 0.01) {
      this.scale = this.targetScale;
    }
  }
};

// In score rendering
const fontSize = baseFontSize * scorePop.scale;
ctx.font = `bold ${Math.round(fontSize)}px Arial, sans-serif`;
ctx.fillText(`Score: ${score}`, x, y);
```

### Ghosty Squash and Stretch

Apply subtle scale distortion based on velocity to convey weight and momentum:

```javascript
function getSquashStretch(velocity, canvasHeight) {
  // Normalize velocity to a -1..1 range
  const maxVel = Math.abs(GAME_CONSTANTS.JUMP_VELOCITY * canvasHeight);
  const normalized = Math.max(-1, Math.min(1, velocity / maxVel));

  // Rising (negative velocity) → stretch vertically, squash horizontally
  // Falling (positive velocity) → squash vertically, stretch horizontally
  const scaleY = 1.0 + normalized * 0.15;  // ±15% vertical
  const scaleX = 1.0 - normalized * 0.08;  // ∓8% horizontal (inverse)

  return { scaleX, scaleY };
}
```

- Apply via `ctx.scale()` inside the Ghosty rotation transform
- Keep distortion subtle (< 20%) to avoid looking broken
- Reset to 1.0 during idle/death states

### Visual Feedback Timing Summary

| Effect | Trigger | Duration | Layer |
|--------|---------|----------|-------|
| Screen shake | Collision | 200ms | Transform (all entities) |
| Hit freeze | Collision | 50–80ms | Game loop pause |
| White flash | Score | 100ms fade | Overlay (above entities, below UI) |
| Red flash | Collision | 130ms fade | Overlay (above entities, below UI) |
| Score pop | Score increment | 150ms lerp | UI text scale |
| Squash/stretch | Always (velocity) | Continuous | Ghosty transform |
| Particles | Jump/Score/Death | 200–600ms | Between entities and UI |

### Performance Rules for Visual Feedback

- All feedback effects use simple arithmetic — no trigonometry in the hot path
- Screen shake uses a single `ctx.translate()` — no per-entity offset calculation
- Flash effect is one `fillRect` call with `globalAlpha` — negligible cost
- Score pop modifies font size only — no additional draw calls
- Squash/stretch reuses the existing Ghosty rotation `save()`/`restore()` block
- Total overhead of all feedback systems: < 0.5ms per frame
