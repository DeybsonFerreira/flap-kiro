# Product Overview

Flappy Kiro is a browser-based Flappy Bird clone featuring "Ghosty" as the player character. The game runs entirely client-side using HTML5 Canvas with no server dependencies.

## Core Gameplay

- Player controls Ghosty, navigating through gaps between scrolling pipes
- Input: Space key, mouse click, or touch/tap
- Scoring: +1 point for each pipe pair successfully passed
- Game ends on collision with pipes or ground
- High score persists across sessions (localStorage)

## Game States

1. **START** — Main menu with idle Ghosty animation, title, and high score display
2. **PLAYING** — Active gameplay with HUD showing current and high score
3. **GAME_OVER** — Score panel with restart prompt (500ms input delay to prevent accidental restart)

## Visual Style

Retro/hand-drawn aesthetic with pixel-art sprites, simple geometric shapes, and system sans-serif fonts. All rendering is done on Canvas — no DOM overlays during gameplay.
