# Ghosty Character Specifications

## Sprite Dimensions

- **Frame size**: 32×32 pixels
- **Source file**: `assets/ghosty.png` (sprite sheet)
- **Format**: PNG with transparency

## Hitbox

- **Type**: Circle
- **Radius**: 12px
- **Origin**: Centered on sprite (offset 16px, 16px from top-left corner)

## Animation States

### Idle

Used on the start screen when Ghosty is stationary.

| Frame | X offset | Y offset | Duration |
|-------|----------|----------|----------|
| 0     | 0        | 0        | 400ms    |
| 1     | 32       | 0        | 400ms    |

- **Loop**: Yes
- **Description**: Gentle floating bob — slight vertical oscillation to indicate the character is alive and waiting for input.

### Flap

Used during active gameplay when the player triggers a jump.

| Frame | X offset | Y offset | Duration |
|-------|----------|----------|----------|
| 0     | 0        | 32       | 80ms     |
| 1     | 32       | 32       | 80ms     |
| 2     | 64       | 32       | 80ms     |
| 3     | 32       | 32       | 80ms     |

- **Loop**: No (plays once per jump, then holds frame 0 until next input or gravity takes over)
- **Description**: Quick wing/body flap animation triggered on each jump input. Returns to frame 0 of idle row when animation completes.

### Death

Used when Ghosty collides with a pipe or the ground.

| Frame | X offset | Y offset | Duration |
|-------|----------|----------|----------|
| 0     | 0        | 64       | 120ms    |
| 1     | 32       | 64       | 120ms    |
| 2     | 64       | 64       | 200ms    |

- **Loop**: No (holds last frame until restart)
- **Description**: Ghosty reacts to impact — a brief squish/spin followed by a faded/transparent final frame indicating game over.

## Sprite Sheet Layout

```
Row 0 (y=0):   [Idle 0] [Idle 1]
Row 1 (y=32):  [Flap 0] [Flap 1] [Flap 2] [Flap 3]
Row 2 (y=64):  [Death 0] [Death 1] [Death 2]
```

**Total sheet size**: 128×96 pixels (4 columns × 3 rows)

## Rendering Notes

- Scale sprite proportionally to canvas using `GHOSTY_SIZE_RATIO` from game config.
- Hitbox circle (12px radius at native 32×32) scales with the same ratio.
- Use nearest-neighbor interpolation (`imageSmoothingEnabled = false`) to preserve pixel-art crispness when scaling up.
- Fallback: If sprite sheet fails to load, render a filled white circle with radius equal to the scaled hitbox radius.
