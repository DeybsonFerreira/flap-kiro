# Requirements Document

## Introduction

Flappy Kiro is a retro browser-based endless side-scroller game inspired by Flappy Bird. The player controls a ghost character (Ghosty) that must navigate through gaps between green pipes. The game features a hand-drawn aesthetic with a light blue sky background, floating clouds, score tracking, and sound effects. The game runs entirely in the browser using HTML, CSS, and JavaScript with no external dependencies.

## Glossary

- **Game_Canvas**: The HTML5 Canvas element where the game is rendered
- **Ghosty**: The player-controlled ghost character sprite rendered from `assets/ghosty.png`
- **Pipe**: A green vertical obstacle that appears in pairs (top and bottom) with a gap between them
- **Gap**: The vertical space between a top Pipe and a bottom Pipe through which Ghosty must pass
- **Game_Loop**: The main animation loop that updates game state and renders frames
- **Score_Display**: The UI element at the bottom of the screen showing current score and high score
- **Ground**: The dark footer area at the bottom of the game screen
- **Cloud**: A white rounded-rectangle decorative element floating in the background
- **Game_Engine**: The core module responsible for coordinating game state, physics, rendering, and input handling
- **High_Score**: The highest score achieved across all play sessions, persisted in browser local storage

## Requirements

### Requirement 1: Game Initialization

**User Story:** As a player, I want the game to load in my browser and display a start screen, so that I can begin playing when ready.

#### Acceptance Criteria

1. WHEN the page loads, THE Game_Engine SHALL render the Game_Canvas with a light blue sky background, Ground area, and at least 3 floating Clouds scrolling slowly from right to left
2. WHEN the page loads, THE Game_Engine SHALL display Ghosty at a starting position of approximately 20% from the left edge and 50% from the top of the Game_Canvas, held stationary with no gravity applied
3. WHEN the page loads, THE Game_Engine SHALL display a prompt instructing the player to press Space, click, or tap to start
4. WHEN the player presses Space, clicks, or taps on the start screen, THE Game_Engine SHALL transition to the active gameplay state and begin the Game_Loop
5. IF the Ghosty sprite image fails to load, THEN THE Game_Engine SHALL display an error message indicating the asset could not be loaded and SHALL NOT transition to the active gameplay state

### Requirement 2: Player Input and Ghosty Movement

**User Story:** As a player, I want to control Ghosty by pressing Space, clicking, or tapping, so that I can navigate through the pipes.

#### Acceptance Criteria

1. WHEN the player presses Space, clicks, or taps during active gameplay, THE Game_Engine SHALL apply an upward velocity impulse to Ghosty proportional to the Game_Canvas height
2. WHEN the player presses Space, clicks, or taps during active gameplay, THE Game_Engine SHALL play the jump sound effect from `assets/jump.wav`
3. WHILE the game is in active gameplay state, THE Game_Engine SHALL apply gravity to Ghosty, increasing downward velocity each frame by a constant proportional to the Game_Canvas height
4. WHILE the game is in active gameplay state, THE Game_Engine SHALL update Ghosty's vertical position based on current velocity each frame
5. WHILE the game is in active gameplay state, THE Game_Engine SHALL constrain Ghosty's vertical position so that Ghosty cannot move above the top edge of the Game_Canvas
6. WHEN Ghosty's vertical position reaches or exceeds the top edge of the Ground area, THE Game_Engine SHALL trigger a ground collision

### Requirement 3: Pipe Generation and Movement

**User Story:** As a player, I want pipes to appear and scroll toward me, so that I have obstacles to navigate through.

#### Acceptance Criteria

1. WHILE the game is in active gameplay state, THE Game_Engine SHALL generate new Pipe pairs at regular intervals off the right edge of the Game_Canvas
2. WHEN a Pipe pair is generated, THE Game_Engine SHALL randomize the vertical position of the Gap within a playable range ensuring the Gap does not overlap with the Ground or extend above the top of the Game_Canvas
3. WHEN a Pipe pair is generated, THE Game_Engine SHALL ensure the Gap height is at least 3 times the height of Ghosty
4. WHILE the game is in active gameplay state, THE Game_Engine SHALL scroll all Pipes from right to left at a constant horizontal speed proportional to the Game_Canvas width
5. WHEN a Pipe pair scrolls completely off the left edge of the Game_Canvas, THE Game_Engine SHALL remove that Pipe pair from memory

### Requirement 4: Collision Detection

**User Story:** As a player, I want the game to detect when Ghosty hits a pipe or the ground, so that the game ends appropriately.

#### Acceptance Criteria

1. WHILE the game is in active gameplay state, THE Game_Engine SHALL check for collision between Ghosty's axis-aligned bounding box and each visible Pipe's bounding box every frame
2. WHEN Ghosty's bounding box overlaps with any Pipe bounding box, THE Game_Engine SHALL transition to the game-over state and halt Ghosty's movement
3. WHEN Ghosty's bounding box reaches or overlaps the top edge of the Ground area, THE Game_Engine SHALL transition to the game-over state and halt Ghosty's movement
4. WHEN a collision is detected, THE Game_Engine SHALL play the game-over sound effect from `assets/game_over.wav`

### Requirement 5: Scoring

**User Story:** As a player, I want to see my score increase as I pass through pipes, so that I can track my progress.

#### Acceptance Criteria

1. WHEN Ghosty's horizontal position passes beyond the trailing edge of a Pipe pair without collision, THE Game_Engine SHALL increment the current score by one
2. WHEN a Pipe pair has already been scored, THE Game_Engine SHALL not increment the score again for that same Pipe pair
3. WHILE the game is in active gameplay state, THE Score_Display SHALL show the current score in the format "Score: N" where N is an integer starting at zero
4. WHILE the game is in active gameplay state, THE Score_Display SHALL show the High_Score in the format "High: N" where N is the highest score achieved across all sessions
5. THE Score_Display SHALL be positioned at the bottom of the Game_Canvas above the Ground area

### Requirement 6: High Score Persistence

**User Story:** As a player, I want my high score to be saved between sessions, so that I can track my best performance over time.

#### Acceptance Criteria

1. WHEN the current score exceeds the stored High_Score during active gameplay, THE Game_Engine SHALL update the High_Score to the current score value
2. WHEN the High_Score is updated, THE Game_Engine SHALL persist the new High_Score to browser local storage
3. WHEN the page loads, THE Game_Engine SHALL retrieve the stored High_Score from browser local storage and parse it as a non-negative integer
4. IF no High_Score exists in local storage or the stored value is not a valid non-negative integer, THEN THE Game_Engine SHALL initialize the High_Score to zero
5. IF browser local storage is unavailable or the write operation fails, THEN THE Game_Engine SHALL retain the High_Score in memory for the current session without interrupting gameplay

### Requirement 7: Game Over and Restart

**User Story:** As a player, I want to see my final score when the game ends and be able to restart quickly, so that I can try again.

#### Acceptance Criteria

1. WHEN the game transitions to game-over state, THE Game_Engine SHALL stop the Game_Loop
2. WHEN the game transitions to game-over state, THE Game_Engine SHALL display a game-over message showing the final score and a prompt instructing the player to press Space, click, or tap to restart
3. WHILE the game is in game-over state, WHEN the player presses Space, clicks, or taps after a minimum delay of 500 milliseconds from the game-over transition, THE Game_Engine SHALL transition to active gameplay state and start a new game
4. WHEN a new game starts, THE Game_Engine SHALL reset the current score to zero, reposition Ghosty to the default starting position with zero velocity, and remove all existing Pipes from the Game_Canvas

### Requirement 8: Visual Rendering

**User Story:** As a player, I want the game to have a retro hand-drawn aesthetic with smooth animations, so that the experience is visually appealing.

#### Acceptance Criteria

1. THE Game_Engine SHALL render the background as a light blue sky color
2. THE Game_Engine SHALL render Clouds as white rounded rectangles that scroll from right to left at a speed no greater than half the Pipe horizontal scroll speed
3. THE Game_Engine SHALL render Pipes as green rectangles with darker green borders and a wider rectangular cap at each pipe opening
4. THE Game_Engine SHALL render the Ground as a dark-colored horizontal bar occupying a fixed proportion of the Game_Canvas height at the bottom
5. THE Game_Engine SHALL render Ghosty using the sprite image from `assets/ghosty.png`
6. THE Game_Engine SHALL run the Game_Loop at a target frame rate of 60 frames per second using requestAnimationFrame
7. IF the sprite image from `assets/ghosty.png` fails to load, THEN THE Game_Engine SHALL render Ghosty as a filled circle placeholder of equivalent dimensions
8. THE Game_Engine SHALL display between 2 and 5 Clouds on screen at any given time, spawning new Clouds off the right edge as existing ones scroll off the left edge

### Requirement 9: Responsive Canvas

**User Story:** As a player, I want the game to fit my browser window, so that I can play on different screen sizes.

#### Acceptance Criteria

1. WHEN the page loads, THE Game_Canvas SHALL size itself to fill 100% of the viewport width and 100% of the viewport height with no scrollbars visible
2. WHEN the browser window is resized, THE Game_Canvas SHALL adjust its dimensions to match the new viewport width and height within one animation frame
3. WHILE the Game_Canvas is resized, THE Game_Engine SHALL scale all game elements (Ghosty, Pipes, Gap, Ground, Clouds) proportionally so that their sizes and positions remain at the same relative percentage of the canvas dimensions
4. IF the Game_Canvas is resized during active gameplay, THEN THE Game_Engine SHALL continue the current game session without resetting score, Ghosty position (relative to canvas), or Pipe positions (relative to canvas)
5. THE Game_Canvas SHALL enforce a minimum size of 300 pixels wide and 400 pixels tall, preventing further shrinking below these dimensions

### Requirement 10: No External Dependencies

**User Story:** As a developer, I want the game to run without external libraries or build tools, so that it can be deployed as a simple static site.

#### Acceptance Criteria

1. THE Game_Engine SHALL be implemented using only built-in HTML, CSS, and JavaScript with no third-party libraries, frameworks, or CDN-loaded scripts
2. THE Game_Engine SHALL run in the latest stable versions of Chrome, Firefox, Safari, and Edge without requiring a build step, transpilation, or package manager
3. THE Game_Engine SHALL load all assets from the local `assets/` directory using relative paths
4. THE Game_Engine SHALL be deployable by serving the project files from any static HTTP server with no installation or compilation steps required
