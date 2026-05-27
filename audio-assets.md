# Audio Assets Specifications

## Overview

All sound effects are short, retro-styled audio clips designed to provide immediate feedback without overwhelming the player. Sounds should feel lightweight and consistent with the hand-drawn aesthetic of the game.

## Sound Effects

### Flap Sound

- **File**: `assets/jump.wav`
- **Description**: Short whoosh — a quick burst of air suggesting upward movement
- **Duration**: 0.1 seconds
- **Trigger**: Player presses Space, clicks, or taps during active gameplay
- **Characteristics**:
  - Frequency sweep: 400Hz → 800Hz (rising pitch)
  - Waveform: Sine with slight noise overlay
  - Envelope: Instant attack, fast decay, no sustain
  - Volume: 60% of max to avoid fatigue on repeated plays
- **Playback**: Restart from beginning if triggered while already playing (allows rapid taps)

### Score Sound

- **File**: `assets/score.wav`
- **Description**: Pleasant chime — a bright, rewarding tone when passing through pipes
- **Duration**: 0.2 seconds
- **Trigger**: Ghosty's horizontal position passes beyond the trailing edge of a pipe pair
- **Characteristics**:
  - Frequency: Two-tone chord (C5 523Hz + E5 659Hz)
  - Waveform: Triangle wave (softer than square, retro feel)
  - Envelope: Instant attack, medium decay with gentle fade-out
  - Volume: 50% of max
- **Playback**: Allow overlapping if multiple pipes are scored in quick succession

### Collision Sound

- **File**: `assets/game_over.wav`
- **Description**: Soft thud — a muted impact indicating game over without being jarring
- **Duration**: 0.3 seconds
- **Trigger**: Ghosty collides with a pipe or the ground
- **Characteristics**:
  - Frequency: Low tone starting at 200Hz, dropping to 80Hz
  - Waveform: Square wave with low-pass filter
  - Envelope: Sharp attack, slow decay, slight reverb tail
  - Volume: 70% of max
- **Playback**: Play once; no overlap needed (game stops on collision)

## Technical Requirements

| Property | Value |
|----------|-------|
| Format | WAV (PCM, 16-bit) |
| Sample rate | 44100 Hz |
| Channels | Mono |
| Bit depth | 16-bit |
| Max file size | < 50KB per file |

## Implementation Notes

- Preload all audio files during game initialization using `new Audio(src)`
- Clone audio elements or use Web Audio API for overlapping playback (flap sound)
- Handle load failures gracefully — log a console warning and continue without sound
- Respect browser autoplay policies: audio context should be resumed on first user interaction
- Consider using Web Audio API `OscillatorNode` as a fallback to generate sounds programmatically if WAV files fail to load

## File Inventory

| Sound | File | Duration | Status |
|-------|------|----------|--------|
| Flap | `assets/jump.wav` | 0.1s | Existing (may need update) |
| Score | `assets/score.wav` | 0.2s | To be created |
| Collision | `assets/game_over.wav` | 0.3s | Existing (may need update) |
