# UI Mockups & Interface Designs

## Overview

All UI elements are rendered directly on the HTML5 Canvas. No DOM overlays are used during gameplay. The visual style is retro/hand-drawn with pixel-friendly fonts and simple geometric shapes.

---

## 1. Main Menu (START State)

### Layout

```
┌─────────────────────────────────────────┐
│              (sky background)            │
│                                         │
│           ╔═══════════════╗             │
│           ║  FLAPPY KIRO  ║             │
│           ╚═══════════════╝             │
│                                         │
│              [Ghosty idle]              │
│               (animated)                │
│                                         │
│                                         │
│       Press Space, Click, or Tap        │
│              to Start                   │
│                                         │
│          High Score: 42                 │
│                                         │
├─────────────────────────────────────────┤
│▓▓▓▓▓▓▓▓▓▓▓▓ GROUND ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
└─────────────────────────────────────────┘
```

### Specifications

| Element | Position | Style |
|---------|----------|-------|
| Title "FLAPPY KIRO" | Center X, 20% from top | Font: bold 48px, color: white, shadow: 2px dark gray |
| Ghosty sprite | Center X, 45% from top | Idle animation (2 frames, bobbing) |
| Start prompt | Center X, 65% from top | Font: 20px, color: white, pulsing opacity (fade in/out) |
| High score | Center X, 78% from top | Font: 16px, color: #FFD700 (gold) |
| Clouds | Background layer | Scrolling slowly right to left |
| Ground | Bottom 8% of canvas | Dark brown/green bar |

### Behavior

- Ghosty bobs gently up and down (idle animation)
- Start prompt text pulses opacity between 0.4 and 1.0 (1s cycle)
- Clouds continue scrolling in background
- Any input (Space/click/tap) transitions to PLAYING state

---

## 2. In-Game HUD (PLAYING State)

### Layout

```
┌─────────────────────────────────────────┐
│                                         │
│                  12                     │
│                                         │
│                                         │
│     ┌──┐                    ┌──┐        │
│     │  │                    │  │        │
│     │  │    [Ghosty]        │  │        │
│     │  │       →            │  │        │
│     │  │                    │  │        │
│     └──┘                    └──┘        │
│                                         │
│                                         │
├─────────────────────────────────────────┤
│  Score: 12              High: 42        │
├─────────────────────────────────────────┤
│▓▓▓▓▓▓▓▓▓▓▓▓ GROUND ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
└─────────────────────────────────────────┘
```

### Specifications

| Element | Position | Style |
|---------|----------|-------|
| Current score (large) | Center X, 8% from top | Font: bold 64px, color: white, shadow: 2px black |
| Score bar | Above ground, full width | Background: rgba(0,0,0,0.4), height: 30px |
| "Score: N" | Score bar, left-aligned (10px padding) | Font: 16px, color: white |
| "High: N" | Score bar, right-aligned (10px padding) | Font: 16px, color: #FFD700 |
| Pipes | Scrolling left | Green with darker border, caps at openings |
| Ghosty | 20% from left | Flap animation on jump, affected by gravity |
| Clouds | Background layer | Scrolling at half pipe speed |

### Behavior

- Large score at top updates immediately when passing a pipe
- Score bar at bottom shows running score and session high score
- Score increments trigger a brief scale-up animation (1.2x for 100ms, then back to 1.0x)
- HUD elements do not interfere with gameplay visibility

---

## 3. Game Over Screen (GAME_OVER State)

### Layout

```
┌─────────────────────────────────────────┐
│              (sky background)            │
│                                         │
│           ╔═══════════════╗             │
│           ║   GAME OVER   ║             │
│           ╚═══════════════╝             │
│                                         │
│         ┌───────────────────┐           │
│         │                   │           │
│         │   Score:    12    │           │
│         │   Best:     42    │           │
│         │                   │           │
│         │   ★ NEW BEST! ★   │  (if new) │
│         │                   │           │
│         └───────────────────┘           │
│                                         │
│       Press Space, Click, or Tap        │
│              to Restart                 │
│                                         │
├─────────────────────────────────────────┤
│▓▓▓▓▓▓▓▓▓▓▓▓ GROUND ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
└─────────────────────────────────────────┘
```

### Specifications

| Element | Position | Style |
|---------|----------|-------|
| "GAME OVER" title | Center X, 18% from top | Font: bold 42px, color: #FF4444 (red), shadow: 2px dark |
| Score panel | Center X/Y, 40% from top | Background: rgba(0,0,0,0.7), border-radius: 8px, padding: 20px |
| "Score: N" | Inside panel, left-aligned | Font: 24px, color: white |
| "Best: N" | Inside panel, below score | Font: 24px, color: #FFD700 |
| "NEW BEST!" badge | Inside panel, below best | Font: 18px, color: #FFD700, only shown if new high score |
| Restart prompt | Center X, 75% from top | Font: 18px, color: white, pulsing opacity |
| Ghosty | Frozen at collision position | Death animation (final frame held) |
| Pipes | Frozen in place | No movement |

### Behavior

- Screen appears immediately on collision
- Semi-transparent dark overlay (rgba(0,0,0,0.3)) covers the gameplay area
- "NEW BEST!" text only appears if current score > previous high score
- Restart prompt begins pulsing after 500ms delay (matches restart input delay)
- Input is ignored for first 500ms to prevent accidental restart
- After 500ms, any input (Space/click/tap) resets and starts a new game

---

## Typography

| Usage | Font | Size | Weight |
|-------|------|------|--------|
| Game title | System sans-serif | 48px | Bold |
| Large score (in-game) | System sans-serif | 64px | Bold |
| Panel scores | System sans-serif | 24px | Normal |
| Prompts | System sans-serif | 18-20px | Normal |
| HUD bar text | System sans-serif | 16px | Normal |

**Note**: Using system sans-serif (`Arial, Helvetica, sans-serif`) avoids external font dependencies. All text is rendered via `ctx.fillText()` with appropriate `textAlign` and `textBaseline` settings.

---

## Color Palette

| Element | Color | Hex |
|---------|-------|-----|
| Sky background | Light blue | #87CEEB |
| Ground | Dark brown | #4A3728 |
| Pipes (body) | Green | #2ECC40 |
| Pipes (border) | Dark green | #1B7A28 |
| Pipe caps | Green | #3DD651 |
| Score text | White | #FFFFFF |
| High score text | Gold | #FFD700 |
| Game over title | Red | #FF4444 |
| Panel background | Semi-transparent black | rgba(0,0,0,0.7) |
| Overlay | Semi-transparent black | rgba(0,0,0,0.3) |
| Clouds | White | #FFFFFF |

---

## Responsive Scaling

- All font sizes scale proportionally with canvas height (base reference: 600px height)
- Panel dimensions use percentage-based sizing relative to canvas
- Minimum readable font size: 12px (enforced even on small viewports)
- Touch targets (implicit via full-canvas tap): no minimum size needed since entire canvas is interactive
