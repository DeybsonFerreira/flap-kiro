# Implementation Plan: Flappy Kiro

## Overview

This plan implements a browser-based Flappy Bird clone using vanilla HTML5, CSS, and JavaScript. The implementation follows a modular approach: first setting up the project structure and core engine, then building out physics, rendering, pipes, scoring, and finally wiring everything together with input handling and game state management.

## Tasks

- [x] 1. Set up project structure and core game engine
  - [x] 1.1 Create index.html with canvas element and basic CSS
    - Create `index.html` with a full-viewport HTML5 Canvas element
    - Add inline CSS for full-screen canvas (no scrollbars, margin/padding reset)
    - Enforce minimum canvas size of 300x400px via CSS min-width/min-height
    - Load `game.js` as a deferred script
    - _Requirements: 9.1, 9.5, 10.1, 10.2_

  - [x] 1.2 Create game.js with Game Engine skeleton and state machine
    - Define `GameState` enum (START, PLAYING, GAME_OVER)
    - Implement `StateManager` with `currentState`, `transition()`, `canRestart()` (500ms delay)
    - Implement `GameEngine` with `init()`, `start()`, `update()`, `reset()`, `resize()` methods
    - Set up `requestAnimationFrame` loop in `update()` with timestamp-based delta time
    - Add canvas resize listener that adjusts canvas dimensions on window resize
    - _Requirements: 1.1, 1.4, 7.1, 7.3, 8.6, 9.2_

  - [x] 1.3 Implement game constants as proportional ratios
    - Define all game constants (GRAVITY, JUMP_VELOCITY, PIPE_SPEED, etc.) as documented in design
    - Ensure all values are proportional to canvas dimensions
    - _Requirements: 2.1, 2.3, 3.4, 9.3_

- [x] 2. Implement physics engine and Ghosty movement
  - [x] 2.1 Implement gravity, jump, and position update functions
    - Implement `applyGravity(ghosty, canvasHeight)` — adds GRAVITY * canvasHeight to velocity
    - Implement `applyJump(ghosty, canvasHeight)` — sets velocity to JUMP_VELOCITY * canvasHeight
    - Implement `updatePosition(ghosty)` — adds velocity to y position
    - Implement `constrainToCanvas(ghosty, canvasHeight)` — clamps y >= 0
    - _Requirements: 2.1, 2.3, 2.4, 2.5_

  - [ ]* 2.2 Write property tests for physics (Properties 1-4)
    - **Property 1: Jump velocity is proportional to canvas height**
    - **Property 2: Gravity acceleration is proportional to canvas height**
    - **Property 3: Position updates by velocity**
    - **Property 4: Ghosty position is clamped to canvas top**
    - **Validates: Requirements 2.1, 2.3, 2.4, 2.5**

  - [x] 2.3 Implement ground collision detection
    - Implement collision check: `(ghosty.y + ghosty.height) >= groundY` triggers ground collision
    - Return `CollisionResult` object with `collided` and `type` fields
    - _Requirements: 2.6, 4.3_

  - [ ]* 2.4 Write property test for ground collision (Property 5)
    - **Property 5: Ground collision detection**
    - **Validates: Requirements 2.6**

- [x] 3. Implement pipe generation and movement
  - [x] 3.1 Implement pipe pair generator
    - Create `generate(canvasWidth, canvasHeight, groundHeight, ghostyHeight)` function
    - Randomize gap vertical position within playable range (gap doesn't overlap ground or extend above canvas)
    - Ensure gap height >= 3 * ghostyHeight
    - Position new pipes off the right edge of canvas
    - Include pipe cap height in pipe pair data
    - _Requirements: 3.1, 3.2, 3.3_

  - [ ]* 3.2 Write property test for pipe generation (Property 6)
    - **Property 6: Pipe generation produces valid gaps**
    - **Validates: Requirements 3.2, 3.3**

  - [x] 3.3 Implement pipe movement and cleanup
    - Move all pipes left by `PIPE_SPEED * canvasWidth` each frame
    - Remove pipes that have scrolled completely off the left edge (`x + width < 0`)
    - Implement spawn timing based on `PIPE_SPAWN_INTERVAL` (1800ms)
    - _Requirements: 3.4, 3.5_

  - [ ]* 3.4 Write property tests for pipe movement and cleanup (Properties 7-8)
    - **Property 7: Pipe movement is constant per frame**
    - **Property 8: Off-screen pipes are removed**
    - **Validates: Requirements 3.4, 3.5**

- [x] 4. Implement collision detection (AABB)
  - [x] 4.1 Implement AABB collision detection between Ghosty and pipes
    - Check all four overlap conditions: ax < bx+bw, ax+aw > bx, ay < by+bh, ay+ah > by
    - Iterate over all visible pipes, checking both top and bottom pipe rectangles
    - Return `CollisionResult` with type 'pipe' or 'ground'
    - _Requirements: 4.1, 4.2_

  - [ ]* 4.2 Write property test for AABB collision (Property 9)
    - **Property 9: AABB collision detection correctness**
    - **Validates: Requirements 4.1**

- [x] 5. Checkpoint - Core mechanics verification
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement scoring system
  - [x] 6.1 Implement score increment and high score logic
    - Increment score when Ghosty passes trailing edge of pipe pair (`ghosty.x > pipe.x + pipe.width`)
    - Mark pipe as `scored = true` to prevent double-scoring
    - Update high score when current score exceeds it
    - Reset current score to 0 on new game
    - _Requirements: 5.1, 5.2, 6.1_

  - [ ]* 6.2 Write property tests for scoring (Properties 10, 12)
    - **Property 10: Scoring increments exactly once per pipe**
    - **Property 12: High score updates when exceeded**
    - **Validates: Requirements 5.1, 5.2, 6.1**

  - [x] 6.3 Implement high score persistence with localStorage
    - Load high score from localStorage on init, parse as non-negative integer
    - Default to 0 if value is invalid, NaN, negative, null, or undefined
    - Persist high score on update, wrapped in try/catch
    - Handle localStorage unavailability gracefully (in-memory fallback)
    - _Requirements: 6.2, 6.3, 6.4, 6.5_

  - [ ]* 6.4 Write property test for high score parsing (Property 13)
    - **Property 13: High score parsing from storage**
    - **Validates: Requirements 6.3, 6.4**

- [x] 7. Implement renderer
  - [x] 7.1 Implement background, ground, and cloud rendering
    - Draw light blue sky background filling entire canvas
    - Draw dark-colored ground bar at bottom (GROUND_HEIGHT_RATIO of canvas height)
    - Draw clouds as white rounded rectangles scrolling right to left
    - Maintain 2-5 clouds on screen, spawn new ones off right edge
    - Cloud speed <= 0.5 * pipe speed
    - _Requirements: 8.1, 8.2, 8.4, 8.8_

  - [ ]* 7.2 Write property tests for cloud constraints (Properties 15-16)
    - **Property 15: Cloud speed constraint**
    - **Property 16: Cloud count invariant**
    - **Validates: Requirements 8.2, 8.8**

  - [x] 7.3 Implement pipe rendering
    - Draw pipes as green rectangles with darker green borders
    - Draw wider rectangular cap at each pipe opening
    - _Requirements: 8.3_

  - [x] 7.4 Implement Ghosty rendering with sprite and fallback
    - Load `assets/ghosty.png` sprite image
    - Draw sprite at Ghosty's position and dimensions
    - If sprite fails to load, render as filled circle of equivalent dimensions
    - _Requirements: 8.5, 8.7_

  - [x] 7.5 Implement UI overlays (start screen, game over screen, score display)
    - Draw start screen with prompt text ("Press Space, click, or tap to start")
    - Draw game-over screen with final score and restart prompt
    - Draw score display ("Score: N" and "High: N") above ground area
    - _Requirements: 1.3, 5.3, 5.4, 5.5, 7.2_

  - [ ]* 7.6 Write property test for score display formatting (Property 11)
    - **Property 11: Score display formatting**
    - **Validates: Requirements 5.3, 5.4**

- [x] 8. Implement input handling and audio
  - [x] 8.1 Implement input handler for keyboard, mouse, and touch
    - Listen for `keydown` (Space), `mousedown`/`click`, and `touchstart` on canvas
    - Use `event.preventDefault()` on touch to prevent duplicate mouse events
    - Route input through action callback based on current game state
    - _Requirements: 1.4, 2.1, 7.3_

  - [x] 8.2 Implement audio manager for sound effects
    - Preload `assets/jump.wav` and `assets/game_over.wav`
    - Play jump sound on player input during gameplay
    - Play game-over sound on collision
    - Silently handle audio load failures (log warning, continue without sound)
    - _Requirements: 2.2, 4.4_

- [x] 9. Implement responsive canvas scaling
  - [x] 9.1 Implement proportional scaling on resize
    - Scale all game elements proportionally when canvas resizes
    - Maintain relative positions (x/W, y/H fractions) for Ghosty, pipes, clouds
    - Preserve score and game state during resize
    - Enforce minimum canvas dimensions (300x400)
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_

  - [ ]* 9.2 Write property tests for responsive scaling (Properties 17-18)
    - **Property 17: Proportional scaling preserves relative positions on resize**
    - **Property 18: Minimum canvas size enforcement**
    - **Validates: Requirements 9.3, 9.4, 9.5**

- [x] 10. Wire everything together and implement game flow
  - [x] 10.1 Integrate all modules into the game loop
    - Wire physics, pipes, scoring, rendering, input, and audio into `GameEngine.update()`
    - Implement START state: show start screen, Ghosty stationary at 20%/50%, no gravity
    - Implement PLAYING state: full game loop with physics, pipes, scoring, collision
    - Implement GAME_OVER state: stop loop, show game-over screen, enforce 500ms restart delay
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 7.1, 7.2, 7.3, 7.4_

  - [ ]* 10.2 Write property test for restart delay (Property 14)
    - **Property 14: Restart delay enforcement**
    - **Validates: Requirements 7.3**

  - [x] 10.3 Implement asset loading with error handling
    - Display error message if Ghosty sprite fails to load (block game start)
    - Handle canvas context unavailability
    - Fallback to `setTimeout` if `requestAnimationFrame` unavailable
    - _Requirements: 1.5, 8.7, 10.3_

- [x] 11. Final checkpoint - Full integration verification
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The game uses no external dependencies for production code; fast-check (or a custom PBT harness) is acceptable as a dev-only testing dependency
- All physics and sizing constants are proportional to canvas dimensions for responsive behavior

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.3"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1", "3.1", "4.1", "6.1", "6.3", "7.1", "7.3", "7.4", "7.5", "8.1", "8.2"] },
    { "id": 3, "tasks": ["2.2", "2.3", "3.2", "3.3", "4.2", "6.2", "6.4", "7.2", "7.6", "9.1"] },
    { "id": 4, "tasks": ["2.4", "3.4", "9.2"] },
    { "id": 5, "tasks": ["10.1", "10.3"] },
    { "id": 6, "tasks": ["10.2"] }
  ]
}
```
