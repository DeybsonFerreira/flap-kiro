# Visual Design

## Sprite Rendering Patterns

### Sprite Sheet Structure

The Ghosty sprite sheet (`assets/ghosty.png`) is a 128×96 pixel PNG with transparency, organized in a grid of 32×32 frames:

```
Row 0 (y=0):   [Idle 0] [Idle 1]
Row 1 (y=32):  [Flap 0] [Flap 1] [Flap 2] [Flap 3]
Row 2 (y=64):  [Death 0] [Death 1] [Death 2]
```

### Drawing a Sprite Frame

Use the 9-argument `drawImage` overload to extract a single frame from the sheet:

```javascript
ctx.drawImage(
  spriteSheet,
  frameX, frameY, 32, 32,           // source rectangle (sheet coordinates)
  Math.round(destX), Math.round(destY), destW, destH  // destination (canvas)
);
```

- Always `Math.round()` destination coordinates to avoid sub-pixel blurring.
- Set `ctx.imageSmoothingEnabled = false` before drawing to preserve pixel-art crispness.
- Destination size is derived from `GHOSTY_SIZE_RATIO * canvasHeight` — never hardcode pixel sizes.

### Sprite Fallback

If the sprite sheet fails to load, render a filled white circle with a simple face:

```javascript
if (!ghosty.sprite) {
  const cx = ghosty.x + ghosty.width / 2;
  const cy = ghosty.y + ghosty.height / 2;
  const r = ghosty.width / 2;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CCCCCC';
  ctx.lineWidth = 2;
  ctx.stroke();
}
```

### Scaling Rules

- All sprite dimensions scale proportionally to canvas height via `GHOSTY_SIZE_RATIO`.
- Hitbox radius (12px at native 32×32) scales with the same ratio: `radius = 12/32 * destSize`.
- Never use CSS scaling on the canvas element — always resize via `canvas.width`/`canvas.height`.

## Animation Systems

### Animation State Machine

Ghosty has three animation states, each with its own frame sequence:

| State | Frames | Duration per Frame | Loop | Trigger |
|-------|--------|-------------------|------|---------|
| Idle | 2 (row 0) | 400ms | Yes | START screen, after flap completes |
| Flap | 4 (row 1) | 80ms | No | Jump input |
| Death | 3 (row 2) | 120ms, 120ms, 200ms | No | Collision |

### Animation Controller Pattern

```javascript
const AnimationController = {
  currentAnim: 'idle',
  frameIndex: 0,
  elapsed: 0,

  // Frame definitions per animation
  animations: {
    idle:  { row: 0, frames: [0, 1], durations: [400, 400], loop: true },
    flap:  { row: 1, frames: [0, 1, 2, 1], durations: [80, 80, 80, 80], loop: false },
    death: { row: 2, frames: [0, 1, 2], durations: [120, 120, 200], loop: false }
  },

  play(animName) {
    if (this.currentAnim !== animName) {
      this.currentAnim = animName;
      this.frameIndex = 0;
      this.elapsed = 0;
    }
  },

  update(deltaTime) {
    const anim = this.animations[this.currentAnim];
    this.elapsed += deltaTime;

    if (this.elapsed >= anim.durations[this.frameIndex]) {
      this.elapsed -= anim.durations[this.frameIndex];
      this.frameIndex++;

      if (this.frameIndex >= anim.frames.length) {
        if (anim.loop) {
          this.frameIndex = 0;
        } else {
          this.frameIndex = anim.frames.length - 1; // hold last frame
          if (this.currentAnim === 'flap') {
            this.play('idle'); // return to idle after flap
          }
        }
      }
    }
  },

  getSourceRect() {
    const anim = this.animations[this.currentAnim];
    const col = anim.frames[this.frameIndex];
    return { x: col * 32, y: anim.row * 32, w: 32, h: 32 };
  }
};
```

### Animation Timing Rules

- Animation elapsed time uses the same capped `deltaTime` as physics (max 50ms).
- Frame durations are absolute milliseconds — not tied to frame rate.
- On tab refocus (large delta), cap prevents skipping entire animations.
- Death animation holds its last frame indefinitely until restart.

### Ghosty Rotation

Apply a slight rotation based on velocity to convey movement direction:

```javascript
const angle = Math.max(-0.4, Math.min(0.6, ghosty.velocity * 0.08));
ctx.save();
ctx.translate(cx, cy);
ctx.rotate(angle);
ctx.drawImage(sprite, srcX, srcY, 32, 32, -hw, -hh, destW, destH);
ctx.restore();
```

- Negative velocity (rising) → nose tilts up (negative angle, capped at -0.4 rad).
- Positive velocity (falling) → nose tilts down (positive angle, capped at 0.6 rad).
- Use `save()`/`restore()` only for this rotation — avoid in other hot-path draws.

## Particle Effect Guidelines

### Design Philosophy

Particles are lightweight, decorative, and never affect gameplay. They add visual feedback (juice) without impacting performance. Keep particle counts low (< 30 active at any time).

### Particle Object Shape

```javascript
{
  x: Number,        // current x position (pixels)
  y: Number,        // current y position (pixels)
  vx: Number,       // horizontal velocity (pixels/frame)
  vy: Number,       // vertical velocity (pixels/frame)
  life: Number,     // remaining life (ms)
  maxLife: Number,  // initial life (ms) — for alpha fade calculation
  size: Number,     // radius or side length (pixels)
  color: String     // fill color (hex or rgba)
}
```

### Particle Pool Pattern

Pre-allocate a fixed-size array to avoid GC pressure:

```javascript
const MAX_PARTICLES = 30;
const particles = new Array(MAX_PARTICLES);
let activeCount = 0;

// Initialize pool
for (let i = 0; i < MAX_PARTICLES; i++) {
  particles[i] = { x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 0, color: '', active: false };
}

function emitParticle(x, y, vx, vy, life, size, color) {
  if (activeCount >= MAX_PARTICLES) return; // pool exhausted, skip
  for (let i = 0; i < MAX_PARTICLES; i++) {
    if (!particles[i].active) {
      const p = particles[i];
      p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.maxLife = life; p.size = size;
      p.color = color; p.active = true;
      activeCount++;
      return;
    }
  }
}
```

### Particle Update

```javascript
function updateParticles(deltaTime) {
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = particles[i];
    if (!p.active) continue;

    p.x += p.vx;
    p.y += p.vy;
    p.life -= deltaTime;

    if (p.life <= 0) {
      p.active = false;
      activeCount--;
    }
  }
}
```

### Particle Rendering

```javascript
function drawParticles(ctx) {
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = particles[i];
    if (!p.active) continue;

    const alpha = Math.max(0, p.life / p.maxLife); // fade out over lifetime
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  ctx.globalAlpha = 1.0; // reset alpha
}
```

- Draw particles in the layer between Ghosty and UI text.
- Use `fillRect` for square particles (fastest) or `arc` for circular ones.
- Always reset `globalAlpha` to 1.0 after the particle pass.

### Recommended Particle Effects

| Event | Particle Count | Color | Velocity | Lifetime | Notes |
|-------|---------------|-------|----------|----------|-------|
| Jump/Flap | 3–5 | `#FFFFFF` (white wisps) | Random spread downward | 200–400ms | Emit from Ghosty's center-bottom |
| Score | 5–8 | `#FFD700` (gold) | Burst upward + spread | 300–500ms | Emit from score text position |
| Death/Collision | 8–12 | `#FF6666` (red) | Radial burst from Ghosty | 400–600ms | Larger particles, slower fade |

### Performance Constraints

- Maximum 30 active particles at any time.
- No `new` allocations in the emit/update/render loop — reuse pool objects.
- No `ctx.save()`/`ctx.restore()` for particles — only change `globalAlpha` and `fillStyle`.
- Skip particle rendering entirely if `activeCount === 0`.
- Particles do not interact with physics or collision — purely visual.

## Wall (Pipe) Textures

### Pipe Visual Structure

Each pipe pair consists of a body and a cap. The cap is wider than the body and sits at the pipe opening (gap edge).

```
┌──────────┐  ← cap (wider, darker shade)
│          │
│   body   │  ← main pipe rectangle
│          │
└──────────┘
```

### Procedural Texture Pattern

Add subtle horizontal stripe detail to pipe bodies for a retro/hand-drawn feel. Draw stripes as slightly darker lines over the base fill:

```javascript
function drawPipeTexture(ctx, x, y, width, height) {
  // Base fill already drawn — add stripe overlay
  ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
  const stripeSpacing = Math.max(4, Math.round(height * 0.04));

  for (let sy = y + stripeSpacing; sy < y + height; sy += stripeSpacing * 2) {
    ctx.fillRect(x, sy, width, Math.max(1, stripeSpacing * 0.4));
  }
}
```

### Cap Rendering

Caps use a slightly darker green with a highlight line at the top edge:

```javascript
function drawPipeCap(ctx, x, y, width, height) {
  // Darker cap fill
  ctx.fillStyle = '#27ae35';
  ctx.fillRect(x, y, width, height);

  // Top highlight (1px lighter line)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(x, y, width, Math.max(1, height * 0.15));

  // Border
  ctx.strokeStyle = '#1a7a1a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);
}
```

### Pipe Dimension Constants

| Property | Value | Derivation |
|----------|-------|-----------|
| Body width | `canvasWidth * 0.08` | `PIPE_WIDTH_RATIO` |
| Cap width | `bodyWidth + 2 * (bodyWidth * 0.15)` | 15% overhang each side |
| Cap height | `canvasHeight * 0.02` | Fixed proportion |
| Cap x offset | `pipeX - bodyWidth * 0.15` | Centered over body |

### Performance Notes

- Stripe rendering uses only `fillRect` — no paths, no gradients.
- Stripe spacing is pre-calculated per pipe on spawn (stored in pipe object if needed).
- Cap overhang is computed once per frame batch, not per-pipe.
- Avoid `createPattern()` or `createLinearGradient()` inside the game loop.

## Background Parallax Effects

### Parallax Layer System

The background uses multiple layers scrolling at different speeds to create depth perception. Layers closer to the viewer scroll faster.

| Layer | Content | Speed Ratio | Z-Depth |
|-------|---------|-------------|---------|
| 0 (farthest) | Sky gradient | 0 (static) | Background |
| 1 | Distant hills/horizon | 0.1× pipe speed | Far |
| 2 | Clouds | 0.4× pipe speed | Mid-far |
| 3 | Pipes + Ghosty | 1.0× pipe speed | Foreground |
| 4 | Ground | 1.0× pipe speed | Foreground |

### Parallax Scroll Implementation

Each parallax layer tracks an `offsetX` that wraps when it exceeds the tile width:

```javascript
const parallaxLayers = [
  { speedRatio: 0.0, offsetX: 0, draw: drawSkyGradient },
  { speedRatio: 0.1, offsetX: 0, draw: drawDistantHills },
  { speedRatio: 0.4, offsetX: 0, draw: drawCloudsLayer }
];

function updateParallax(layers, pipeSpeed, canvasWidth) {
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    if (layer.speedRatio === 0) continue; // static layer

    layer.offsetX -= pipeSpeed * canvasWidth * layer.speedRatio;

    // Wrap offset to prevent floating-point drift over long sessions
    if (layer.offsetX <= -canvasWidth) {
      layer.offsetX += canvasWidth;
    }
  }
}
```

### Sky Gradient (Layer 0 — Static)

A subtle vertical gradient from lighter blue at the top to slightly darker blue near the horizon:

```javascript
function drawSkyGradient(ctx, canvas) {
  // Pre-create gradient on resize, cache it — never create in the loop
  // Fallback: solid fill if gradient is not cached
  ctx.fillStyle = '#87CEEB';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
```

For a cached gradient approach (created on resize only):

```javascript
// On resize:
const skyGradient = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.7);
skyGradient.addColorStop(0, '#A8DEFF');   // lighter at top
skyGradient.addColorStop(1, '#87CEEB');   // standard sky at horizon
```

### Distant Hills (Layer 1 — Slow Scroll)

Simple silhouette shapes drawn as filled arcs or bezier curves:

```javascript
function drawDistantHills(ctx, canvas, offsetX) {
  const w = canvas.width;
  const h = canvas.height;
  const groundY = h - h * GAME_CONSTANTS.GROUND_HEIGHT_RATIO;
  const hillHeight = h * 0.12;

  ctx.fillStyle = '#6BB86B'; // muted green, behind pipes

  // Draw two copies for seamless wrap
  for (let copy = 0; copy < 2; copy++) {
    const baseX = offsetX + copy * w;

    ctx.beginPath();
    ctx.moveTo(baseX, groundY);

    // Gentle rolling hills using quadratic curves
    const segments = 4;
    const segW = w / segments;
    for (let s = 0; s < segments; s++) {
      const peakX = baseX + s * segW + segW / 2;
      const peakY = groundY - hillHeight * (0.5 + 0.5 * Math.sin(s * 1.8));
      ctx.quadraticCurveTo(peakX, peakY, baseX + (s + 1) * segW, groundY);
    }

    ctx.lineTo(baseX + w, groundY);
    ctx.closePath();
    ctx.fill();
  }
}
```

### Cloud Layer (Layer 2 — Medium Scroll)

Clouds already exist as individual entities. For parallax consistency:

- Cloud speed = `CLOUD_SPEED_RATIO * PIPE_SPEED * canvasWidth` (0.4× pipe speed).
- Clouds spawn off-screen right and despawn off-screen left.
- Maintain 2–5 clouds on screen at all times.
- Clouds are drawn as white rounded rectangles with `roundRect()`.

### Seamless Wrapping Rules

- Each scrolling layer draws its content twice (at `offsetX` and `offsetX + canvasWidth`) to ensure no gaps during wrap.
- `offsetX` resets when it reaches `-canvasWidth` to prevent floating-point precision loss over long play sessions.
- Wrapping logic runs in the update pass, not the render pass.

### Ground Scrolling Detail

The ground can optionally include a scrolling texture line to reinforce movement:

```javascript
function drawGroundDetail(ctx, canvas, offsetX) {
  const groundY = canvas.height - canvas.height * GAME_CONSTANTS.GROUND_HEIGHT_RATIO;
  const lineY = groundY + 4;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.setLineDash([8, 12]);
  ctx.beginPath();
  ctx.moveTo(offsetX % 20, lineY);
  ctx.lineTo(canvas.width, lineY);
  ctx.stroke();
  ctx.setLineDash([]); // reset dash
}
```

### Performance Constraints for Parallax

- Never call `createLinearGradient()` or `createPattern()` inside the game loop — cache on resize.
- Hills use a single `beginPath()` + `fill()` per copy — no per-segment paths.
- Cloud layer reuses the existing cloud entity system (no duplication).
- Total parallax draw calls per frame: ≤ 6 (sky fill + 2 hill copies + clouds + ground + ground detail).
- All parallax layers are purely decorative — they never affect collision or gameplay logic.

## Rendering Layer Order

Draw back-to-front every frame:

1. **Sky gradient** — static vertical gradient (or solid `#87CEEB` fallback)
2. **Distant hills** — muted green silhouettes, 0.1× scroll speed
3. **Clouds** — white rounded rectangles, 0.4× scroll speed
4. **Pipes** — green textured rectangles with caps and borders
5. **Particles** — decorative effects (between entities and UI)
6. **Ghosty** — animated sprite with velocity-based rotation
7. **Ground** — dark bar with optional scrolling detail line
8. **UI** — score bar, start/game-over overlays (always on top)

## Color Palette

| Element | Color | Hex |
|---------|-------|-----|
| Sky | Light blue | `#87CEEB` |
| Ground | Dark brown | `#3B2F2F` |
| Pipe body | Green | `#2ecc40` |
| Pipe border | Dark green | `#1a7a1a` |
| Clouds | White | `#FFFFFF` |
| Score text | White | `#FFFFFF` |
| High score text | Gold | `#FFD700` |
| Game Over title | Red | `#FF4444` |
| UI shadow | Black 50% | `rgba(0,0,0,0.5)` |

## Typography

- Font family: `Arial, Helvetica, sans-serif` (system sans-serif)
- All font sizes scale proportionally: `fontSize = baseSize * (canvasHeight / 600)`
- Minimum font size: 12px (enforced with `Math.max`)
- Text readability: dark shadow offset (+1px or +2px) behind light text
- Use `textAlign: 'center'` and `textBaseline: 'middle'` for centered UI elements
