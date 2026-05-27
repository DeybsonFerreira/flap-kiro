// =============================================================================
// Flappy Kiro - Game Constants
// All values are proportional to canvas dimensions for responsive scaling
// =============================================================================

const GAME_CONSTANTS = Object.freeze({
  // Physics
  GRAVITY: 0.0008,              // Gravity acceleration (fraction of canvas height per frame²)
  JUMP_VELOCITY: -0.014,        // Jump impulse (fraction of canvas height per frame)

  // Pipes
  PIPE_SPEED: 0.004,            // Pipe horizontal speed (fraction of canvas width per frame)
  PIPE_SPAWN_INTERVAL: 1800,    // Milliseconds between pipe spawns
  PIPE_WIDTH_RATIO: 0.08,       // Pipe width as fraction of canvas width
  GAP_HEIGHT_MULTIPLIER: 3.5,   // Gap height as multiple of Ghosty height

  // Ground
  GROUND_HEIGHT_RATIO: 0.08,    // Ground height as fraction of canvas height

  // Ghosty (player character)
  GHOSTY_SIZE_RATIO: 0.05,      // Ghosty size as fraction of canvas height
  GHOSTY_X_RATIO: 0.2,          // Ghosty horizontal position as fraction of canvas width

  // Clouds
  CLOUD_SPEED_RATIO: 0.8,       // Cloud speed relative to pipe speed

  // Canvas constraints
  MIN_CANVAS_WIDTH: 300,        // Minimum canvas width in pixels
  MIN_CANVAS_HEIGHT: 400,       // Minimum canvas height in pixels

  // Game timing
  RESTART_DELAY: 500            // Milliseconds before restart is allowed
});

// =============================================================================
// Difficulty Settings
// =============================================================================

const DIFFICULTY_LEVELS = Object.freeze({
  EASY: {
    label: 'Fácil',
    gravity: 0.0005,
    jumpVelocity: -0.012,
    pipeSpeed: 0.0025,
    pipeSpawnInterval: 2200,
    gapMultiplier: 6.0
  },
  NORMAL: {
    label: 'Normal',
    gravity: 0.0008,
    jumpVelocity: -0.014,
    pipeSpeed: 0.004,
    pipeSpawnInterval: 1800,
    gapMultiplier: 4.5
  },
  HARD: {
    label: 'Difícil',
    gravity: 0.0014,
    jumpVelocity: -0.018,
    pipeSpeed: 0.006,
    pipeSpawnInterval: 1400,
    gapMultiplier: 3.5
  }
});

// Current active difficulty (mutable — set by player selection)
let currentDifficulty = DIFFICULTY_LEVELS.NORMAL;

// =============================================================================
// Game State Enum
// =============================================================================

const GameState = Object.freeze({
  START: 'START',
  PLAYING: 'PLAYING',
  GAME_OVER: 'GAME_OVER'
});

// =============================================================================
// State Manager
// =============================================================================

class StateManager {
  constructor() {
    this.currentState = GameState.START;
    this.gameOverTimestamp = null;
  }

  transition(newState) {
    this.currentState = newState;
    if (newState === GameState.GAME_OVER) {
      this.gameOverTimestamp = performance.now();
    }
    if (newState === GameState.PLAYING) {
      this.gameOverTimestamp = null;
    }
  }

  canRestart() {
    if (this.currentState !== GameState.GAME_OVER) {
      return false;
    }
    if (this.gameOverTimestamp === null) {
      return false;
    }
    return (performance.now() - this.gameOverTimestamp) >= GAME_CONSTANTS.RESTART_DELAY;
  }
}

// =============================================================================
// Collision Detection (AABB)
// =============================================================================

// Pre-allocated result object to avoid GC pressure in the game loop
const _collisionResult = { collided: false, type: null };

/**
 * Checks AABB (Axis-Aligned Bounding Box) collision between two rectangles.
 * Returns true if all four overlap conditions are met:
 *   ax < bx+bw, ax+aw > bx, ay < by+bh, ay+ah > by
 */
function aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * Alias for aabbOverlap — checks AABB collision between two rectangles.
 * @param {number} ax - Rectangle A x position
 * @param {number} ay - Rectangle A y position
 * @param {number} aw - Rectangle A width
 * @param {number} ah - Rectangle A height
 * @param {number} bx - Rectangle B x position
 * @param {number} by - Rectangle B y position
 * @param {number} bw - Rectangle B width
 * @param {number} bh - Rectangle B height
 * @returns {boolean} True if the two rectangles overlap
 */
function checkAABB(ax, ay, aw, ah, bx, by, bw, bh) {
  return aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh);
}

/**
 * Checks collision between Ghosty and all visible pipes.
 * Iterates over each pipe pair, testing both the top pipe rectangle
 * (from y=0 to y=gapY) and the bottom pipe rectangle
 * (from y=gapY+gapHeight to y=canvasHeight).
 *
 * Uses broad-phase skip: since pipes are sorted left to right,
 * if a pipe's left edge is beyond Ghosty's right edge, no further
 * pipes can collide and we break early.
 *
 * @param {Object} ghosty - The player character { x, y, width, height }
 * @param {Array} pipes - Array of pipe pairs { x, width, gapY, gapHeight, scored, capHeight }
 * @param {number} canvasHeight - Current canvas height for bottom pipe calculation
 * @returns {Object} CollisionResult { collided: boolean, type: 'pipe' | 'ground' | null }
 */
function checkPipeCollision(ghosty, pipes, canvasHeight) {
  _collisionResult.collided = false;
  _collisionResult.type = null;

  for (let i = 0; i < pipes.length; i++) {
    const pipe = pipes[i];

    // Broad-phase skip: pipes are sorted left to right, so if this pipe
    // is entirely to the right of Ghosty, no further pipes can collide.
    if (pipe.x > ghosty.x + ghosty.width) {
      break;
    }

    // Top pipe: from y=0 to y=gapY, width=pipe.width
    const topPipeX = pipe.x;
    const topPipeY = 0;
    const topPipeW = pipe.width;
    const topPipeH = pipe.gapY;

    if (aabbOverlap(ghosty.x, ghosty.y, ghosty.width, ghosty.height,
                    topPipeX, topPipeY, topPipeW, topPipeH)) {
      _collisionResult.collided = true;
      _collisionResult.type = 'pipe';
      return _collisionResult;
    }

    // Bottom pipe: from y=gapY+gapHeight to y=canvasHeight, width=pipe.width
    const bottomPipeX = pipe.x;
    const bottomPipeY = pipe.gapY + pipe.gapHeight;
    const bottomPipeW = pipe.width;
    const bottomPipeH = canvasHeight - bottomPipeY;

    if (aabbOverlap(ghosty.x, ghosty.y, ghosty.width, ghosty.height,
                    bottomPipeX, bottomPipeY, bottomPipeW, bottomPipeH)) {
      _collisionResult.collided = true;
      _collisionResult.type = 'pipe';
      return _collisionResult;
    }
  }

  return _collisionResult;
}

/**
 * Checks collision between Ghosty and the ground.
 * A ground collision occurs when Ghosty's bottom edge reaches or exceeds groundY.
 *
 * groundY = canvasHeight - (canvasHeight * GROUND_HEIGHT_RATIO)
 *
 * Reuses the pre-allocated _collisionResult object to avoid GC pressure.
 *
 * @param {Object} ghosty - The player character { x, y, width, height }
 * @param {number} groundY - The Y coordinate of the top edge of the ground
 * @returns {Object} CollisionResult { collided: boolean, type: 'ground' | null }
 */
function checkGroundCollision(ghosty, groundY) {
  _collisionResult.collided = false;
  _collisionResult.type = null;

  if ((ghosty.y + ghosty.height) >= groundY) {
    _collisionResult.collided = true;
    _collisionResult.type = 'ground';
  }

  return _collisionResult;
}

// =============================================================================
// Audio Manager
// =============================================================================

const AudioManager = {
  jumpSound: null,
  gameOverSound: null,
  coinSound: null,
  initialized: false,

  /**
   * Preloads audio files. Catches errors gracefully — logs a warning
   * and continues without sound if loading fails.
   * @returns {Promise<void>}
   */
  async init() {
    const loadAudio = (src) => {
      return new Promise((resolve) => {
        try {
          const audio = new Audio(src);
          audio.preload = 'auto';
          audio.addEventListener('canplaythrough', () => resolve(audio), { once: true });
          audio.addEventListener('error', () => {
            console.warn('AudioManager: Failed to load ' + src + ', continuing without sound.');
            resolve(null);
          }, { once: true });
          audio.load();
        } catch (e) {
          console.warn('AudioManager: Failed to create Audio for ' + src + ', continuing without sound.', e);
          resolve(null);
        }
      });
    };

    this.jumpSound = await loadAudio('assets/jump.wav');
    this.gameOverSound = await loadAudio('assets/faa-sound.mp3');
    this.coinSound = await loadAudio('assets/coin.mp3');
    this.initialized = true;
  },

  /**
   * Plays the jump sound effect. Rewinds to start if already playing.
   * Silently handles any playback errors.
   */
  playJump() {
    try {
      if (this.jumpSound) {
        this.jumpSound.currentTime = 0;
        this.jumpSound.play().catch(() => {});
      }
    } catch (e) {
      // Never crash the game due to audio
    }
  },

  /**
   * Plays the game-over sound effect.
   * Silently handles any playback errors.
   */
  playGameOver() {
    try {
      if (this.gameOverSound) {
        this.gameOverSound.currentTime = 0;
        this.gameOverSound.play().catch(() => {});
      }
    } catch (e) {
      // Never crash the game due to audio
    }
  },

  /**
   * Plays the coin/score sound effect.
   * Silently handles any playback errors.
   */
  playCoin() {
    try {
      if (this.coinSound) {
        this.coinSound.currentTime = 0;
        this.coinSound.play().catch(() => {});
      }
    } catch (e) {
      // Never crash the game due to audio
    }
  }
};

// =============================================================================
// Responsive Scaling
// =============================================================================

/**
 * Scales all game elements proportionally when the canvas is resized.
 * Maintains relative positions (x/W, y/H fractions) for Ghosty, pipes, and clouds.
 * Score and game state remain unchanged.
 *
 * Only scales if old dimensions are valid (> 0) to avoid division by zero on first call.
 *
 * @param {object|null} ghosty - The Ghosty entity { x, y, width, height, velocity, sprite } or null
 * @param {Array} pipes - Array of pipe pair objects { x, width, gapY, gapHeight, scored, capHeight }
 * @param {Array} clouds - Array of cloud objects { x, y, width, height, speed }
 * @param {number} oldWidth - Previous canvas width in pixels
 * @param {number} oldHeight - Previous canvas height in pixels
 * @param {number} newWidth - New canvas width in pixels
 * @param {number} newHeight - New canvas height in pixels
 */
function scaleGameElements(ghosty, pipes, clouds, oldWidth, oldHeight, newWidth, newHeight) {
  // Only scale if old dimensions are valid to avoid division by zero
  if (oldWidth <= 0 || oldHeight <= 0) {
    return;
  }

  const scaleX = newWidth / oldWidth;
  const scaleY = newHeight / oldHeight;

  // Scale Ghosty position and size
  if (ghosty) {
    ghosty.x *= scaleX;
    ghosty.y *= scaleY;
    ghosty.width = newHeight * GAME_CONSTANTS.GHOSTY_SIZE_RATIO;
    ghosty.height = newHeight * GAME_CONSTANTS.GHOSTY_SIZE_RATIO;
  }

  // Scale pipes: position, width, gap position and height
  if (pipes && pipes.length > 0) {
    for (let i = 0; i < pipes.length; i++) {
      const pipe = pipes[i];
      pipe.x *= scaleX;
      pipe.width = newWidth * GAME_CONSTANTS.PIPE_WIDTH_RATIO;
      pipe.gapY *= scaleY;
      pipe.gapHeight *= scaleY;
      pipe.capHeight = 0.02 * newHeight;
    }
  }

  // Scale clouds: position, size, and recalculate speed
  if (clouds && clouds.length > 0) {
    for (let i = 0; i < clouds.length; i++) {
      const cloud = clouds[i];
      cloud.x *= scaleX;
      cloud.y *= scaleY;
      cloud.width *= scaleX;
      cloud.height *= scaleY;
      cloud.speed = GAME_CONSTANTS.CLOUD_SPEED_RATIO * currentDifficulty.pipeSpeed * newWidth;
    }
  }
}

// =============================================================================
// requestAnimationFrame / cancelAnimationFrame Polyfill
// Falls back to setTimeout with ~16ms interval (~60fps) if unavailable (Req 10.3)
// =============================================================================

const raf = window.requestAnimationFrame ||
            window.webkitRequestAnimationFrame ||
            window.mozRequestAnimationFrame ||
            function(cb) { return setTimeout(cb, 16); };

const caf = window.cancelAnimationFrame ||
            window.webkitCancelAnimationFrame ||
            window.mozCancelAnimationFrame ||
            function(id) { clearTimeout(id); };

// =============================================================================
// Game Engine
// =============================================================================

class GameEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.stateManager = new StateManager();
    this.animationFrameId = null;
    this.lastTimestamp = 0;
    this.deltaTime = 0;

    // Game entities (populated when game is wired together)
    this.ghosty = null;
    this.pipes = [];
    this.clouds = [];

    // Ghosty trail (shadow/afterimage effect)
    this.ghostyTrail = [];

    // Pre-calculated derived value
    this.groundY = 0;

    // Pipe spawn timing
    this.lastPipeSpawn = 0;

    // Input handler cleanup function
    this.destroyInput = null;

    // Asset loading state
    this.spriteLoadFailed = false;

    // Sprite references
    this.spriteNormal = null;
    this.spriteNormalMode = null;
    this.spriteHard = null;
  }

  init() {
    this.canvas = document.getElementById('gameCanvas');
    if (!this.canvas) {
      console.error('GameEngine: Canvas element not found');
      this.showDOMError('Error: Game canvas element not found. Please reload the page.');
      return false;
    }

    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) {
      console.error('GameEngine: Canvas 2D context unavailable');
      this.showDOMError('Error: Your browser does not support Canvas 2D rendering. Please use a modern browser (Chrome, Firefox, Safari, or Edge).');
      return false;
    }

    // Disable image smoothing for pixel-art sprites
    this.ctx.imageSmoothingEnabled = false;

    this.resize();
    window.addEventListener('resize', this.resize.bind(this));
    return true;
  }

  /**
   * Displays an error message in the page body when the canvas context
   * is unavailable or the canvas element is missing.
   * Replaces page content with a styled error message.
   * @param {string} message - The error message to display
   */
  showDOMError(message) {
    document.body.innerHTML = '';
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = 'display:flex;align-items:center;justify-content:center;height:100vh;width:100vw;background:#1a1a2e;color:#ff4444;font-family:Arial,Helvetica,sans-serif;font-size:18px;text-align:center;padding:20px;box-sizing:border-box;';
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);
  }

  start() {
    this.lastTimestamp = performance.now();
    this.animationFrameId = raf(this.update.bind(this));
  }

  stop() {
    if (this.animationFrameId !== null) {
      caf(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * Creates the Ghosty entity at the default starting position.
   * @param {HTMLImageElement|null} sprite - The loaded sprite image or null
   */
  createGhosty(sprite) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const size = h * GAME_CONSTANTS.GHOSTY_SIZE_RATIO;

    this.ghosty = {
      x: w * GAME_CONSTANTS.GHOSTY_X_RATIO,
      y: h * 0.5 - size / 2,
      width: size,
      height: size,
      velocity: 0,
      sprite: sprite
    };
  }

  /**
   * Initializes the cloud array with 3-4 clouds at random positions.
   */
  initClouds() {
    this.clouds = [];
    const count = 3 + Math.floor(Math.random() * 2); // 3 or 4 clouds
    for (let i = 0; i < count; i++) {
      this.clouds.push(createCloud(this.canvas.width, this.canvas.height, false));
    }
  }

  /**
   * Sets up the input handler that routes actions based on current game state.
   */
  setupInput() {
    this.destroyInput = createInputHandler(this.canvas, (x, y) => {
      this.handleAction(x, y);
    });
  }

  /**
   * Routes player input based on the current game state.
   * - START: check difficulty/start buttons, only start on explicit action
   * - PLAYING: apply jump to Ghosty, play jump sound
   * - GAME_OVER: restart game if 500ms delay has elapsed
   */
  handleAction(x, y) {
    const state = this.stateManager.currentState;

    if (state === GameState.START) {
      // Keyboard (Space) starts the game directly
      if (x < 0 && y < 0) {
        this.startPlaying();
        return;
      }
      // Check click on start screen buttons
      const result = handleStartScreenClick(x, y);
      if (result === 'start') {
        this.startPlaying();
      } else if (result === 'difficulty') {
        // Difficulty changed — update Ghosty sprite immediately
        this.ghosty.sprite = this.getSpriteForDifficulty();
        // Spawn rain if hard mode selected, reset if not
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          spawnRain(this.canvas.width, this.canvas.height);
          AmbientAudio.playStorm();
        }
        // Spawn birds and play ambient sound if easy mode
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          spawnBirds(this.canvas.width, this.canvas.height);
          AmbientAudio.playBirds();
        }
        // Normal mode — stop ambient
        if (currentDifficulty === DIFFICULTY_LEVELS.NORMAL) {
          AmbientAudio.stop();
        }
      }
    } else if (state === GameState.PLAYING) {
      applyJump(this.ghosty, this.canvas.height);
      AudioManager.playJump();
    } else if (state === GameState.GAME_OVER) {
      if (this.stateManager.canRestart()) {
        this.restartGame();
      }
    }
  }

  /**
   * Returns the appropriate sprite for the current difficulty level.
   * NORMAL uses ghosty-normal.png, HARD uses ghosty-hard.png, others use default ghosty.png.
   * Falls back to the default sprite if the specific one failed to load.
   * @returns {HTMLImageElement|null}
   */
  getSpriteForDifficulty() {
    if (currentDifficulty === DIFFICULTY_LEVELS.NORMAL && this.spriteNormalMode) {
      return this.spriteNormalMode;
    }
    if (currentDifficulty === DIFFICULTY_LEVELS.HARD && this.spriteHard) {
      return this.spriteHard;
    }
    // EASY or fallback
    return this.spriteNormal;
  }

  /**
   * Transitions from START to PLAYING state.
   * Begins gravity, pipe spawning, and the full game loop.
   */
  startPlaying() {
    this.stateManager.transition(GameState.PLAYING);
    this.lastPipeSpawn = performance.now();
    // Apply initial jump so Ghosty starts moving
    applyJump(this.ghosty, this.canvas.height);
    AudioManager.playJump();
    // Play ambient birds sound in easy mode
    if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
      AmbientAudio.playBirds();
    }
    // Play storm sound in hard mode
    if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
      AmbientAudio.playStorm();
    }
  }

  /**
   * Restarts the game from GAME_OVER state.
   * Resets score, repositions Ghosty, clears pipes, and restarts the loop.
   */
  restartGame() {
    // Reset score
    ScoreManager.reset();

    // Reposition Ghosty to default starting position
    const h = this.canvas.height;
    const w = this.canvas.width;
    const size = h * GAME_CONSTANTS.GHOSTY_SIZE_RATIO;
    this.ghosty.x = w * GAME_CONSTANTS.GHOSTY_X_RATIO;
    this.ghosty.y = h * 0.5 - size / 2;
    this.ghosty.width = size;
    this.ghosty.height = size;
    this.ghosty.velocity = 0;

    // Clear all pipes
    this.pipes.length = 0;

    // Clear trail
    this.ghostyTrail.length = 0;

    // Reset pipe spawn timer
    this.lastPipeSpawn = performance.now();

    // Transition to PLAYING state
    this.stateManager.transition(GameState.PLAYING);

    // Restart the game loop
    this.lastTimestamp = performance.now();
    this.start();
  }

  update(timestamp) {
    try {
      // Cap delta time to 50ms to prevent spiral-of-death on tab refocus
      this.deltaTime = Math.min(timestamp - this.lastTimestamp, 50);
      this.lastTimestamp = timestamp;

      const state = this.stateManager.currentState;
      const ctx = this.ctx;
      const canvas = this.canvas;
      const w = canvas.width;
      const h = canvas.height;
      const groundHeight = h * GAME_CONSTANTS.GROUND_HEIGHT_RATIO;

      if (state === GameState.START) {
        // --- START STATE ---
        // Update clouds (decorative scrolling continues)
        updateClouds(this.clouds, w, h);

        // Update rain if hard mode selected
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          spawnRain(w, h);
          updateRain(w, h);
          lightning.update(this.deltaTime);
        }

        // Update birds if easy mode selected
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          spawnBirds(w, h);
          updateBirds(w, h);
        }

        // Render: background, clouds, Ghosty (stationary), ground, start screen overlay
        drawBackground(ctx, canvas);
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          drawRainOverlay(ctx, canvas);
        }
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          drawSunnyOverlay(ctx, canvas);
        }
        drawClouds(ctx, this.clouds);
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          drawBirds(ctx);
        }
        drawGhosty(ctx, this.ghosty);
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          drawRain(ctx);
          lightning.draw(ctx, canvas);
        }
        drawGround(ctx, canvas);
        drawScore(ctx, canvas, 0, ScoreManager.highScore, groundHeight);
        drawStartScreen(ctx, canvas);

      } else if (state === GameState.PLAYING) {
        // --- PLAYING STATE ---

        // 1. Physics: apply gravity and update position
        applyGravity(this.ghosty, h);
        updatePosition(this.ghosty);
        constrainToCanvas(this.ghosty, h);

        // Record trail position for shadow/afterimage effect
        updateGhostyTrail(this.ghostyTrail, this.ghosty);

        // 2. Pipe management: spawn, move, cleanup
        const now = performance.now();
        if (shouldSpawnPipe(this.lastPipeSpawn, now)) {
          this.pipes.push(generatePipePair(w, h, groundHeight, this.ghosty.height));
          this.lastPipeSpawn = now;
        }
        movePipes(this.pipes, w);
        cleanupPipes(this.pipes);

        // 3. Collision detection
        const pipeCollision = checkPipeCollision(this.ghosty, this.pipes, h);
        const pipeHit = pipeCollision.collided;
        const groundCollision = checkGroundCollision(this.ghosty, this.groundY);
        const groundHit = groundCollision.collided;

        if (pipeHit || groundHit) {
          // Transition to GAME_OVER
          this.stateManager.transition(GameState.GAME_OVER);
          AudioManager.playGameOver();
          AmbientAudio.stop();

          // Render final frame before stopping
          updateClouds(this.clouds, w, h);
          drawBackground(ctx, canvas);
          if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
            drawRainOverlay(ctx, canvas);
          }
          if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
            drawSunnyOverlay(ctx, canvas);
          }
          drawClouds(ctx, this.clouds);
          if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
            drawBirds(ctx);
          }
          drawPipes(ctx, this.pipes, h);
          drawGhosty(ctx, this.ghosty);
          if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
            drawRain(ctx);
            lightning.draw(ctx, canvas);
          }
          drawGround(ctx, canvas);
          drawScore(ctx, canvas, ScoreManager.currentScore, ScoreManager.highScore, groundHeight);
          drawGameOverScreen(ctx, canvas, ScoreManager.currentScore);

          // Stop the game loop
          this.stop();
          return;
        }

        // 4. Scoring
        updateScore(this.ghosty, this.pipes, ScoreManager);

        // 5. Update clouds (decorative)
        updateClouds(this.clouds, w, h);

        // Update rain if hard mode
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          updateRain(w, h);
          lightning.update(this.deltaTime);
        }

        // Update birds if easy mode
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          updateBirds(w, h);
        }

        // 6. Render everything
        drawBackground(ctx, canvas);
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          drawRainOverlay(ctx, canvas);
        }
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          drawSunnyOverlay(ctx, canvas);
        }
        drawClouds(ctx, this.clouds);
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          drawBirds(ctx);
        }
        drawPipes(ctx, this.pipes, h);
        drawGhostyTrail(ctx, this.ghostyTrail, this.ghosty);
        drawGhosty(ctx, this.ghosty);
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          drawRain(ctx);
          lightning.draw(ctx, canvas);
        }
        drawGround(ctx, canvas);
        drawScore(ctx, canvas, ScoreManager.currentScore, ScoreManager.highScore, groundHeight);

      } else if (state === GameState.GAME_OVER) {
        // --- GAME_OVER STATE ---
        // The loop is stopped on collision, but if we reach here (e.g., after restart
        // re-enters the loop briefly), render the game-over screen.
        updateClouds(this.clouds, w, h);
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          updateRain(w, h);
          lightning.update(this.deltaTime);
        }
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          updateBirds(w, h);
        }
        drawBackground(ctx, canvas);
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          drawRainOverlay(ctx, canvas);
        }
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          drawSunnyOverlay(ctx, canvas);
        }
        drawClouds(ctx, this.clouds);
        if (currentDifficulty === DIFFICULTY_LEVELS.EASY) {
          drawBirds(ctx);
        }
        drawPipes(ctx, this.pipes, h);
        drawGhosty(ctx, this.ghosty);
        if (currentDifficulty === DIFFICULTY_LEVELS.HARD) {
          drawRain(ctx);
          lightning.draw(ctx, canvas);
        }
        drawGround(ctx, canvas);
        drawScore(ctx, canvas, ScoreManager.currentScore, ScoreManager.highScore, groundHeight);
        drawGameOverScreen(ctx, canvas, ScoreManager.currentScore);
      }
    } catch (e) {
      console.error('GameEngine: Error in game loop update:', e);
    }

    this.animationFrameId = raf(this.update.bind(this));
  }

  reset() {
    this.stateManager.transition(GameState.PLAYING);
    this.lastTimestamp = performance.now();
    this.deltaTime = 0;
  }

  resize() {
    // Store old dimensions before updating
    const oldWidth = this.canvas.width;
    const oldHeight = this.canvas.height;

    // Calculate new dimensions with minimum enforcement
    const newWidth = Math.max(window.innerWidth, GAME_CONSTANTS.MIN_CANVAS_WIDTH);
    const newHeight = Math.max(window.innerHeight, GAME_CONSTANTS.MIN_CANVAS_HEIGHT);

    // Update canvas dimensions
    this.canvas.width = newWidth;
    this.canvas.height = newHeight;

    // Re-apply imageSmoothingEnabled after resize (canvas reset clears context state)
    if (this.ctx) {
      this.ctx.imageSmoothingEnabled = false;
    }

    // Scale game elements proportionally (only if old dimensions are valid)
    scaleGameElements(this.ghosty, this.pipes, this.clouds, oldWidth, oldHeight, newWidth, newHeight);

    // Pre-calculate derived values
    this.groundY = newHeight - (newHeight * GAME_CONSTANTS.GROUND_HEIGHT_RATIO);
  }

  /**
   * Draws an error message on the canvas indicating asset load failure.
   * Called when the Ghosty sprite fails to load, blocking game start.
   * @param {string} message - The error message to display
   */
  drawErrorMessage(message) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Draw background
    drawBackground(ctx, this.canvas);
    drawGround(ctx, this.canvas);

    // Semi-transparent dark overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, w, h);

    // Scale font sizes proportionally
    const scale = h / 600;
    const titleSize = Math.max(12, Math.round(28 * scale));
    const msgSize = Math.max(12, Math.round(16 * scale));

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Error icon / title
    ctx.font = 'bold ' + titleSize + 'px Arial, Helvetica, sans-serif';
    ctx.fillStyle = '#FF4444';
    ctx.fillText('⚠ Asset Load Error', w / 2, h * 0.4);

    // Error message
    ctx.font = msgSize + 'px Arial, Helvetica, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(message, w / 2, h * 0.52);

    // Instruction
    ctx.fillStyle = '#CCCCCC';
    ctx.fillText('Please check the assets/ folder and reload the page.', w / 2, h * 0.62);
  }
}

// =============================================================================
// Physics Functions
// =============================================================================

/**
 * Applies gravity to Ghosty, increasing downward velocity each frame.
 * Velocity change is proportional to canvas height for responsive scaling.
 * @param {object} ghosty - The Ghosty entity (mutated in-place)
 * @param {number} canvasHeight - Current canvas height in pixels
 */
function applyGravity(ghosty, canvasHeight) {
  ghosty.velocity += currentDifficulty.gravity * canvasHeight;
}

/**
 * Applies an upward jump impulse to Ghosty.
 * Jump velocity is proportional to canvas height for responsive scaling.
 * @param {object} ghosty - The Ghosty entity (mutated in-place)
 * @param {number} canvasHeight - Current canvas height in pixels
 */
function applyJump(ghosty, canvasHeight) {
  ghosty.velocity = currentDifficulty.jumpVelocity * canvasHeight;
}

/**
 * Updates Ghosty's vertical position based on current velocity.
 * @param {object} ghosty - The Ghosty entity (mutated in-place)
 */
function updatePosition(ghosty) {
  ghosty.y += ghosty.velocity;
}

/**
 * Constrains Ghosty's position so it cannot move above the top edge of the canvas.
 * @param {object} ghosty - The Ghosty entity (mutated in-place)
 * @param {number} canvasHeight - Current canvas height in pixels (unused, kept for API consistency)
 */
function constrainToCanvas(ghosty, canvasHeight) {
  if (ghosty.y < 0) {
    ghosty.y = 0;
  }
}

// =============================================================================
// Score Manager
// =============================================================================

const STORAGE_KEY = 'flappyKiroHighScore';

const ScoreManager = {
  currentScore: 0,
  highScore: 0,
  _storageAvailable: true,

  /**
   * Initializes the ScoreManager. Loads high score from localStorage.
   * Called on page load.
   */
  init() {
    this.currentScore = 0;
    this.highScore = this.loadHighScore();
  },

  /**
   * Loads the high score from localStorage.
   * Returns 0 if the value is invalid, NaN, negative, null, or undefined.
   * Handles localStorage unavailability gracefully.
   * @returns {number} The parsed high score or 0
   */
  loadHighScore() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === null || stored === undefined) {
        return 0;
      }
      const parsed = parseInt(stored, 10);
      if (isNaN(parsed) || parsed < 0) {
        return 0;
      }
      // Ensure it's an integer (not a float that was truncated)
      if (parsed !== Math.floor(parsed)) {
        return 0;
      }
      return parsed;
    } catch (e) {
      // localStorage unavailable (private browsing, disabled, etc.)
      console.warn('ScoreManager: localStorage unavailable, using in-memory fallback.', e);
      this._storageAvailable = false;
      return 0;
    }
  },

  /**
   * Persists the current high score to localStorage.
   * Wrapped in try/catch to handle quota exceeded or unavailability.
   */
  persist() {
    try {
      localStorage.setItem(STORAGE_KEY, String(this.highScore));
    } catch (e) {
      // localStorage unavailable or quota exceeded — retain in-memory value
      console.warn('ScoreManager: Failed to persist high score to localStorage.', e);
      this._storageAvailable = false;
    }
  },

  /**
   * Increments the current score by 1.
   * Updates high score if current score exceeds it, and persists.
   */
  increment() {
    this.currentScore += 1;
    if (this.currentScore > this.highScore) {
      this.highScore = this.currentScore;
      this.persist();
    }
  },

  /**
   * Resets the current score to 0 for a new game.
   * High score is preserved.
   */
  reset() {
    this.currentScore = 0;
  }
};

/**
 * Checks all pipes and increments score for any pipe whose trailing edge
 * has been passed by Ghosty and hasn't been scored yet.
 * @param {object} ghosty - The Ghosty entity with x position
 * @param {Array} pipes - Array of pipe pair objects
 * @param {object} scoreManager - The ScoreManager instance
 */
function updateScore(ghosty, pipes, scoreManager) {
  for (let i = 0; i < pipes.length; i++) {
    const pipe = pipes[i];
    if (!pipe.scored && ghosty.x > pipe.x + pipe.width) {
      pipe.scored = true;
      scoreManager.increment();
      AudioManager.playCoin();
    }
  }
}

// =============================================================================
// Ghosty Sprite Loading and Rendering
// =============================================================================

/**
 * Loads the Ghosty sprite image from assets/ghosty.png.
 * Returns a Promise that resolves with the Image on success, or null on failure.
 * Wrapped in try/catch to handle any unexpected errors gracefully.
 * @returns {Promise<HTMLImageElement|null>}
 */
function loadGhostySprite() {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        console.warn('Failed to load Ghosty sprite: assets/ghosty.png');
        resolve(null);
      };
      img.src = 'assets/ghosty.png';
    } catch (e) {
      console.error('loadGhostySprite: Unexpected error creating Image:', e);
      resolve(null);
    }
  });
}

/**
 * Loads the Ghosty hard-mode sprite image from assets/ghosty-hard.png.
 * Returns a Promise that resolves with the Image on success, or null on failure.
 * This is optional — if it fails, the normal sprite will be used for hard mode too.
 * @returns {Promise<HTMLImageElement|null>}
 */
function loadGhostyHardSprite() {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        console.warn('Failed to load hard-mode sprite: assets/ghosty-hard.png (will use normal sprite)');
        resolve(null);
      };
      img.src = 'assets/ghosty-hard.png';
    } catch (e) {
      console.warn('loadGhostyHardSprite: Unexpected error:', e);
      resolve(null);
    }
  });
}

/**
 * Loads the Ghosty normal-mode sprite image from assets/ghosty-normal.png.
 * Returns a Promise that resolves with the Image on success, or null on failure.
 * This is optional — if it fails, the default sprite will be used.
 * @returns {Promise<HTMLImageElement|null>}
 */
function loadGhostyNormalSprite() {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        console.warn('Failed to load normal-mode sprite: assets/ghosty-normal.png (will use default sprite)');
        resolve(null);
      };
      img.src = 'assets/ghosty-normal.png';
    } catch (e) {
      console.warn('loadGhostyNormalSprite: Unexpected error:', e);
      resolve(null);
    }
  });
}

// =============================================================================
// Easy Mode Ambient System (Sunny + Birds)
// =============================================================================

const MAX_BIRDS = 5;
const birds = [];

/**
 * Initializes the bird pool for easy mode ambient decoration.
 */
function initBirds() {
  birds.length = 0;
  for (let i = 0; i < MAX_BIRDS; i++) {
    birds.push({ x: 0, y: 0, wingPhase: 0, speed: 0, size: 0, active: false });
  }
}

/**
 * Spawns birds at random positions across the sky for easy mode.
 * @param {number} canvasWidth
 * @param {number} canvasHeight
 */
function spawnBirds(canvasWidth, canvasHeight) {
  for (let i = 0; i < MAX_BIRDS; i++) {
    const bird = birds[i];
    if (!bird.active) {
      bird.x = canvasWidth + Math.random() * canvasWidth * 0.5;
      bird.y = 30 + Math.random() * (canvasHeight * 0.35);
      bird.wingPhase = Math.random() * Math.PI * 2;
      bird.speed = 1.2 + Math.random() * 1.5;
      bird.size = 6 + Math.random() * 6;
      bird.active = true;
    }
  }
}

/**
 * Updates bird positions. Birds fly from right to left.
 * When they go off-screen left, they respawn on the right.
 * @param {number} canvasWidth
 * @param {number} canvasHeight
 */
function updateBirds(canvasWidth, canvasHeight) {
  for (let i = 0; i < MAX_BIRDS; i++) {
    const bird = birds[i];
    if (!bird.active) continue;

    bird.x -= bird.speed;
    bird.wingPhase += 0.12;

    // Recycle bird when off-screen left
    if (bird.x < -bird.size * 4) {
      bird.x = canvasWidth + Math.random() * 100;
      bird.y = 30 + Math.random() * (canvasHeight * 0.35);
      bird.speed = 1.2 + Math.random() * 1.5;
      bird.size = 6 + Math.random() * 6;
    }
  }
}

/**
 * Draws birds as simple V-shaped silhouettes.
 * @param {CanvasRenderingContext2D} ctx
 */
function drawBirds(ctx) {
  ctx.strokeStyle = '#4a3520';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';

  for (let i = 0; i < MAX_BIRDS; i++) {
    const bird = birds[i];
    if (!bird.active) continue;

    const wingY = Math.sin(bird.wingPhase) * bird.size * 0.4;
    const x = Math.round(bird.x);
    const y = Math.round(bird.y);
    const s = bird.size;

    ctx.beginPath();
    // Left wing
    ctx.moveTo(x - s, y + wingY);
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.3 + wingY * 0.5, x, y);
    // Right wing
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.3 + wingY * 0.5, x + s, y + wingY);
    ctx.stroke();
  }
}

/**
 * Draws a warm yellow/golden sky overlay for easy mode.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLCanvasElement} canvas
 */
function drawSunnyOverlay(ctx, canvas) {
  ctx.fillStyle = 'rgba(255, 223, 100, 0.25)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// Initialize bird pool
initBirds();

// =============================================================================
// Easy Mode Ambient Audio
// =============================================================================

const AmbientAudio = {
  birdsSound: null,
  stormSound: null,
  currentPlaying: null, // 'birds' | 'storm' | null

  async init() {
    try {
      const birds = new Audio('assets/birds.mp3');
      birds.loop = true;
      birds.volume = 0.3;
      birds.preload = 'auto';
      this.birdsSound = birds;
    } catch (e) {
      console.warn('AmbientAudio: Failed to load birds.mp3, continuing without ambient sound.');
      this.birdsSound = null;
    }

    try {
      const storm = new Audio('assets/storm.mp3');
      storm.loop = true;
      storm.volume = 0.4;
      storm.preload = 'auto';
      this.stormSound = storm;
    } catch (e) {
      console.warn('AmbientAudio: Failed to load storm.mp3, continuing without storm sound.');
      this.stormSound = null;
    }
  },

  playBirds() {
    this.stop();
    if (this.birdsSound) {
      this.birdsSound.currentTime = 0;
      this.birdsSound.play().catch(() => {});
      this.currentPlaying = 'birds';
    }
  },

  playStorm() {
    this.stop();
    if (this.stormSound) {
      this.stormSound.currentTime = 0;
      this.stormSound.play().catch(() => {});
      this.currentPlaying = 'storm';
    }
  },

  play() {
    // Legacy — plays birds
    this.playBirds();
  },

  stop() {
    if (this.birdsSound && this.currentPlaying === 'birds') {
      this.birdsSound.pause();
      this.birdsSound.currentTime = 0;
    }
    if (this.stormSound && this.currentPlaying === 'storm') {
      this.stormSound.pause();
      this.stormSound.currentTime = 0;
    }
    this.currentPlaying = null;
  }
};

// =============================================================================
// Lightning Effect (Hard Mode - Storm)
// =============================================================================

const lightning = {
  alpha: 0,
  nextFlash: 3000 + Math.random() * 5000, // ms until next flash
  elapsed: 0,

  update(deltaTime) {
    this.elapsed += deltaTime;

    // Fade out current flash
    if (this.alpha > 0) {
      this.alpha = Math.max(0, this.alpha - 0.04);
    }

    // Trigger new flash
    if (this.elapsed >= this.nextFlash) {
      this.alpha = 0.6 + Math.random() * 0.3; // bright flash
      this.elapsed = 0;
      this.nextFlash = 2000 + Math.random() * 6000; // random interval 2-8s
    }
  },

  draw(ctx, canvas) {
    if (this.alpha <= 0) return;
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1.0;
  },

  reset() {
    this.alpha = 0;
    this.elapsed = 0;
    this.nextFlash = 3000 + Math.random() * 5000;
  }
};

// =============================================================================
// Rain Effect System (Hard Mode)
// =============================================================================

const MAX_RAINDROPS = 120;
const raindrops = [];

/**
 * Initializes the rain pool with inactive drops.
 */
function initRain() {
  raindrops.length = 0;
  for (let i = 0; i < MAX_RAINDROPS; i++) {
    raindrops.push({ x: 0, y: 0, length: 0, speed: 0, active: false });
  }
}

/**
 * Spawns raindrops to fill the pool when in hard mode.
 * @param {number} canvasWidth - Current canvas width
 * @param {number} canvasHeight - Current canvas height
 */
function spawnRain(canvasWidth, canvasHeight) {
  for (let i = 0; i < MAX_RAINDROPS; i++) {
    const drop = raindrops[i];
    if (!drop.active) {
      drop.x = Math.random() * canvasWidth;
      drop.y = Math.random() * canvasHeight * -0.5; // start above screen
      drop.length = 10 + Math.random() * 15;
      drop.speed = 8 + Math.random() * 6;
      drop.active = true;
    }
  }
}

/**
 * Updates rain positions. Drops that fall below the canvas are recycled to the top.
 * @param {number} canvasWidth - Current canvas width
 * @param {number} canvasHeight - Current canvas height
 */
function updateRain(canvasWidth, canvasHeight) {
  for (let i = 0; i < MAX_RAINDROPS; i++) {
    const drop = raindrops[i];
    if (!drop.active) continue;

    drop.y += drop.speed;
    drop.x -= 1.5; // slight wind angle

    // Recycle drop when it goes below canvas
    if (drop.y > canvasHeight) {
      drop.y = -drop.length;
      drop.x = Math.random() * canvasWidth;
      drop.speed = 8 + Math.random() * 6;
      drop.length = 10 + Math.random() * 15;
    }
  }
}

/**
 * Draws rain on the canvas as semi-transparent white/blue lines.
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 */
function drawRain(ctx) {
  ctx.strokeStyle = 'rgba(174, 194, 224, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < MAX_RAINDROPS; i++) {
    const drop = raindrops[i];
    if (!drop.active) continue;
    ctx.moveTo(Math.round(drop.x), Math.round(drop.y));
    ctx.lineTo(Math.round(drop.x - 1.5), Math.round(drop.y + drop.length));
  }
  ctx.stroke();
}

/**
 * Draws a dark overlay to simulate stormy/rainy atmosphere.
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {HTMLCanvasElement} canvas - The canvas element
 */
function drawRainOverlay(ctx, canvas) {
  ctx.fillStyle = 'rgba(20, 25, 40, 0.4)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// Initialize rain pool
initRain();

/**
 * Maximum number of trail positions to store.
 */
const GHOSTY_TRAIL_LENGTH = 6;

/**
 * Records the current Ghosty position into the trail buffer.
 * Keeps only the last GHOSTY_TRAIL_LENGTH positions.
 * @param {Array} trail - The trail array (mutated in-place)
 * @param {object} ghosty - The Ghosty entity { x, y, width, height }
 */
function updateGhostyTrail(trail, ghosty) {
  trail.push({ x: ghosty.x, y: ghosty.y, width: ghosty.width, height: ghosty.height });
  if (trail.length > GHOSTY_TRAIL_LENGTH) {
    trail.shift();
  }
}

/**
 * Draws the Ghosty trail (shadow/afterimage) behind the character.
 * Each trail position is drawn with decreasing opacity, creating a fading ghost effect.
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {Array} trail - Array of past positions { x, y, width, height }
 * @param {object} ghosty - The current Ghosty entity (for sprite reference)
 */
function drawGhostyTrail(ctx, trail, ghosty) {
  if (trail.length === 0) return;

  for (let i = 0; i < trail.length; i++) {
    const pos = trail[i];
    // Opacity fades from nearly invisible (oldest) to semi-visible (newest)
    const alpha = ((i + 1) / (trail.length + 1)) * 0.4;

    ctx.globalAlpha = alpha;

    if (ghosty.sprite) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(ghosty.sprite, Math.round(pos.x), Math.round(pos.y), pos.width, pos.height);
    } else {
      // Fallback: draw a semi-transparent circle
      const cx = pos.x + pos.width / 2;
      const cy = pos.y + pos.height / 2;
      const r = pos.width / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1.0;
}

/**
 * Draws Ghosty on the canvas.
 * If the sprite is loaded, draws the sprite image at Ghosty's position with
 * imageSmoothingEnabled = false for pixel-art crispness.
 * If the sprite is null (failed to load), renders a filled white circle with
 * a simple face as fallback.
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {object} ghosty - The Ghosty entity { x, y, width, height, velocity, sprite }
 */
function drawGhosty(ctx, ghosty) {
  if (ghosty.sprite) {
    // Draw sprite with pixel-art crispness
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ghosty.sprite, Math.round(ghosty.x), Math.round(ghosty.y), ghosty.width, ghosty.height);
  } else {
    // Fallback: filled white circle with a simple face
    const centerX = ghosty.x + ghosty.width / 2;
    const centerY = ghosty.y + ghosty.height / 2;
    const radius = ghosty.width / 2;

    // Body circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CCCCCC';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Eyes
    const eyeOffsetX = radius * 0.3;
    const eyeOffsetY = radius * 0.2;
    const eyeRadius = radius * 0.12;

    ctx.beginPath();
    ctx.arc(centerX - eyeOffsetX, centerY - eyeOffsetY, eyeRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#333333';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX + eyeOffsetX, centerY - eyeOffsetY, eyeRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#333333';
    ctx.fill();

    // Mouth (small smile arc)
    ctx.beginPath();
    ctx.arc(centerX, centerY + eyeOffsetY, radius * 0.25, 0, Math.PI);
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

// =============================================================================
// Input Handler
// =============================================================================

/**
 * Creates an input handler that captures keyboard, mouse, and touch input
 * and routes it through a single action callback.
 *
 * - Space key: listened on `document` for keydown (event.code === 'Space')
 * - Mouse: listened on canvas for `mousedown`
 * - Touch: listened on canvas for `touchstart` with preventDefault() to
 *   prevent duplicate mouse events
 *
 * The actionCallback receives no arguments — it is called whenever a valid
 * input occurs. Input handlers do NOT directly modify entity positions.
 *
 * @param {HTMLCanvasElement} canvas - The game canvas element
 * @param {Function} actionCallback - Function to invoke on any valid input
 * @returns {Function} A destroy function that removes all event listeners
 */
function createInputHandler(canvas, actionCallback) {
  /**
   * Handles keydown events. Only Space key triggers the action.
   * @param {KeyboardEvent} event
   */
  function handleKeyDown(event) {
    if (event.code === 'Space') {
      event.preventDefault();
      actionCallback(-1, -1);
    }
  }

  /**
   * Handles mousedown events on the canvas.
   * @param {MouseEvent} event
   */
  function handleMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    actionCallback(x, y);
  }

  /**
   * Handles touchstart events on the canvas.
   * Calls preventDefault() to prevent duplicate mouse events.
   * @param {TouchEvent} event
   */
  function handleTouchStart(event) {
    event.preventDefault();
    const touch = event.touches[0];
    const rect = canvas.getBoundingClientRect();
    const x = (touch.clientX - rect.left) * (canvas.width / rect.width);
    const y = (touch.clientY - rect.top) * (canvas.height / rect.height);
    actionCallback(x, y);
  }

  // Attach event listeners
  document.addEventListener('keydown', handleKeyDown);
  canvas.addEventListener('mousedown', handleMouseDown);
  canvas.addEventListener('touchstart', handleTouchStart);

  // Return a destroy/cleanup function that removes all listeners
  return function destroy() {
    document.removeEventListener('keydown', handleKeyDown);
    canvas.removeEventListener('mousedown', handleMouseDown);
    canvas.removeEventListener('touchstart', handleTouchStart);
  };
}

// =============================================================================
// Pipe Generation
// =============================================================================

/**
 * Generates a new pipe pair positioned off the right edge of the canvas.
 * The gap is randomized within the playable range, ensuring it does not
 * overlap the ground or extend above the top of the canvas.
 *
 * @param {number} canvasWidth - Current canvas width in pixels
 * @param {number} canvasHeight - Current canvas height in pixels
 * @param {number} groundHeight - Height of the ground area in pixels
 * @param {number} ghostyHeight - Height of Ghosty in pixels
 * @returns {object} A PipePair object
 */
function generatePipePair(canvasWidth, canvasHeight, groundHeight, ghostyHeight) {
  const width = canvasWidth * GAME_CONSTANTS.PIPE_WIDTH_RATIO;
  const gapHeight = currentDifficulty.gapMultiplier * ghostyHeight;
  const capHeight = 0.02 * canvasHeight;

  // Playable vertical range for the top of the gap:
  // - Minimum gapY: 0 (gap starts at the very top of the canvas)
  // - Maximum gapY: canvasHeight - groundHeight - gapHeight (gap bottom doesn't overlap ground)
  const minGapY = 0;
  const maxGapY = canvasHeight - groundHeight - gapHeight;

  // Randomize gap position within the playable range
  const gapY = minGapY + Math.random() * (maxGapY - minGapY);

  return {
    x: canvasWidth,
    width: width,
    gapY: gapY,
    gapHeight: gapHeight,
    scored: false,
    capHeight: capHeight
  };
}

// =============================================================================
// Pipe Movement and Cleanup
// =============================================================================

/**
 * Moves all pipes to the left by PIPE_SPEED * canvasWidth pixels.
 * Mutates each pipe's x position in-place.
 *
 * @param {Array} pipes - Array of PipePair objects (mutated in-place)
 * @param {number} canvasWidth - Current canvas width in pixels
 */
function movePipes(pipes, canvasWidth) {
  const dx = currentDifficulty.pipeSpeed * canvasWidth;
  for (let i = 0; i < pipes.length; i++) {
    pipes[i].x -= dx;
  }
}

/**
 * Removes pipes that have scrolled completely off the left edge of the canvas.
 * A pipe is off-screen when pipe.x + pipe.width < 0.
 * Iterates backwards to avoid index-shifting issues when splicing.
 *
 * @param {Array} pipes - Array of PipePair objects (mutated in-place)
 */
function cleanupPipes(pipes) {
  for (let i = pipes.length - 1; i >= 0; i--) {
    if (pipes[i].x + pipes[i].width < 0) {
      pipes.splice(i, 1);
    }
  }
}

/**
 * Determines whether enough time has elapsed to spawn a new pipe pair.
 * Returns true if currentTime - lastSpawnTime >= PIPE_SPAWN_INTERVAL.
 *
 * @param {number} lastSpawnTime - Timestamp (ms) of the last pipe spawn
 * @param {number} currentTime - Current timestamp (ms)
 * @returns {boolean} True if a new pipe should be spawned
 */
function shouldSpawnPipe(lastSpawnTime, currentTime) {
  return (currentTime - lastSpawnTime) >= currentDifficulty.pipeSpawnInterval;
}

// =============================================================================
// Background, Ground, and Cloud Rendering
// =============================================================================

/**
 * Draws the light blue sky background filling the entire canvas.
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {HTMLCanvasElement} canvas - The canvas element
 */
function drawBackground(ctx, canvas) {
  ctx.fillStyle = '#87CEEB';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

/**
 * Draws the dark-colored ground bar at the bottom of the canvas.
 * Height is determined by GROUND_HEIGHT_RATIO of canvas height.
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {HTMLCanvasElement} canvas - The canvas element
 */
function drawGround(ctx, canvas) {
  const groundHeight = canvas.height * GAME_CONSTANTS.GROUND_HEIGHT_RATIO;
  const groundY = canvas.height - groundHeight;

  ctx.fillStyle = '#3B2F2F';
  ctx.fillRect(0, groundY, canvas.width, groundHeight);
}

/**
 * Draws each cloud as a white rounded rectangle.
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {Array} clouds - Array of cloud objects { x, y, width, height, speed }
 */
function drawClouds(ctx, clouds) {
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < clouds.length; i++) {
    const cloud = clouds[i];
    const radius = cloud.height * 0.4;

    ctx.beginPath();
    ctx.roundRect(cloud.x, cloud.y, cloud.width, cloud.height, radius);
    ctx.fill();
  }
}

/**
 * Creates a new cloud object positioned off the right edge of the canvas
 * (or at a random x position if spawnOffScreen is false).
 * Cloud speed is CLOUD_SPEED_RATIO * PIPE_SPEED * canvasWidth.
 *
 * @param {number} canvasWidth - Current canvas width in pixels
 * @param {number} canvasHeight - Current canvas height in pixels
 * @param {boolean} [spawnOffScreen=true] - If true, spawn off right edge; if false, random x
 * @returns {object} A Cloud object { x, y, width, height, speed }
 */
function createCloud(canvasWidth, canvasHeight, spawnOffScreen) {
  if (spawnOffScreen === undefined) {
    spawnOffScreen = true;
  }

  const width = canvasWidth * (0.08 + Math.random() * 0.08);
  const height = canvasHeight * (0.03 + Math.random() * 0.02);
  const speed = GAME_CONSTANTS.CLOUD_SPEED_RATIO * currentDifficulty.pipeSpeed * canvasWidth;

  // Clouds appear in the upper 50% of the sky area (above ground)
  const skyHeight = canvasHeight * (1 - GAME_CONSTANTS.GROUND_HEIGHT_RATIO);
  const y = Math.random() * skyHeight * 0.5;

  const x = spawnOffScreen
    ? canvasWidth + Math.random() * 50
    : Math.random() * canvasWidth;

  return {
    x: x,
    y: y,
    width: width,
    height: height,
    speed: speed
  };
}

/**
 * Updates cloud positions (moves left), removes off-screen clouds,
 * and spawns new ones to maintain 2-5 clouds on screen.
 *
 * @param {Array} clouds - Array of cloud objects (mutated in-place)
 * @param {number} canvasWidth - Current canvas width in pixels
 * @param {number} canvasHeight - Current canvas height in pixels
 * @returns {Array} The updated clouds array
 */
function updateClouds(clouds, canvasWidth, canvasHeight) {
  // Move clouds to the left
  for (let i = 0; i < clouds.length; i++) {
    clouds[i].x -= clouds[i].speed;
  }

  // Remove clouds that have scrolled completely off the left edge
  for (let i = clouds.length - 1; i >= 0; i--) {
    if (clouds[i].x + clouds[i].width < 0) {
      clouds.splice(i, 1);
    }
  }

  // Spawn new clouds to maintain 2-5 count
  while (clouds.length < 2) {
    clouds.push(createCloud(canvasWidth, canvasHeight, true));
  }

  // Randomly spawn up to 5 if below max
  if (clouds.length < 5 && Math.random() < 0.01) {
    clouds.push(createCloud(canvasWidth, canvasHeight, true));
  }

  return clouds;
}

// =============================================================================
// Pipe Rendering
// =============================================================================

/**
 * Draws all pipe pairs on the canvas.
 * Each pipe is rendered as a green rectangle with a darker green border,
 * and a wider rectangular cap at each pipe opening.
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {Array} pipes - Array of PipePair objects
 * @param {number} canvasHeight - Current canvas height in pixels
 */
function drawPipes(ctx, pipes, canvasHeight) {
  const groundHeight = canvasHeight * GAME_CONSTANTS.GROUND_HEIGHT_RATIO;

  // Batch all fills together, then all strokes (minimize state changes)

  // --- Pass 1: Fill all pipe bodies and caps ---
  ctx.fillStyle = '#2ecc40';
  for (let i = 0; i < pipes.length; i++) {
    const pipe = pipes[i];
    const capOverhang = pipe.width * 0.15;
    const capWidth = pipe.width + 2 * capOverhang;

    // Top pipe body
    const topPipeHeight = pipe.gapY;
    if (topPipeHeight > 0) {
      ctx.fillRect(pipe.x, 0, pipe.width, topPipeHeight);
      // Top pipe cap (at the opening, bottom of top pipe)
      ctx.fillRect(pipe.x - capOverhang, topPipeHeight - pipe.capHeight, capWidth, pipe.capHeight);
    }

    // Bottom pipe body
    const bottomPipeY = pipe.gapY + pipe.gapHeight;
    const bottomPipeHeight = canvasHeight - groundHeight - bottomPipeY;
    if (bottomPipeHeight > 0) {
      ctx.fillRect(pipe.x, bottomPipeY, pipe.width, bottomPipeHeight);
      // Bottom pipe cap (at the opening, top of bottom pipe)
      ctx.fillRect(pipe.x - capOverhang, bottomPipeY, capWidth, pipe.capHeight);
    }
  }

  // --- Pass 2: Stroke all pipe bodies and caps ---
  ctx.strokeStyle = '#1a7a1a';
  ctx.lineWidth = 2;
  for (let i = 0; i < pipes.length; i++) {
    const pipe = pipes[i];
    const capOverhang = pipe.width * 0.15;
    const capWidth = pipe.width + 2 * capOverhang;

    // Top pipe body border
    const topPipeHeight = pipe.gapY;
    if (topPipeHeight > 0) {
      ctx.strokeRect(pipe.x, 0, pipe.width, topPipeHeight);
      // Top pipe cap border
      ctx.strokeRect(pipe.x - capOverhang, topPipeHeight - pipe.capHeight, capWidth, pipe.capHeight);
    }

    // Bottom pipe body border
    const bottomPipeY = pipe.gapY + pipe.gapHeight;
    const bottomPipeHeight = canvasHeight - groundHeight - bottomPipeY;
    if (bottomPipeHeight > 0) {
      ctx.strokeRect(pipe.x, bottomPipeY, pipe.width, bottomPipeHeight);
      // Bottom pipe cap border
      ctx.strokeRect(pipe.x - capOverhang, bottomPipeY, capWidth, pipe.capHeight);
    }
  }
}


// =============================================================================
// UI Overlay Rendering
// =============================================================================

/**
 * Draws the start screen overlay with game title and input prompt.
 * Centered text using system sans-serif font with white fill and dark shadow
 * for readability against the sky background.
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {HTMLCanvasElement} canvas - The canvas element (for dimensions)
 */
function drawStartScreen(ctx, canvas) {
  const w = canvas.width;
  const h = canvas.height;

  // Scale font sizes proportionally (base reference: 600px height)
  const scale = h / 600;
  const titleSize = Math.max(12, Math.round(48 * scale));
  const btnTextSize = Math.max(12, Math.round(20 * scale));
  const startBtnTextSize = Math.max(12, Math.round(26 * scale));
  const labelSize = Math.max(12, Math.round(16 * scale));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Title: "FLAPPY KIRO"
  ctx.font = 'bold ' + titleSize + 'px Arial, Helvetica, sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillText('FLAPPY KIRO', w / 2 + 2, h * 0.18 + 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FLAPPY KIRO', w / 2, h * 0.18);

  // "Dificuldade:" label
  ctx.font = 'bold ' + labelSize + 'px Arial, Helvetica, sans-serif';
  ctx.fillStyle = '#CCCCCC';
  ctx.fillText('Dificuldade:', w / 2, h * 0.33);

  // Difficulty buttons
  const btnW = Math.round(w * 0.24);
  const btnH = Math.round(h * 0.065);
  const btnY = Math.round(h * 0.38);
  const gap = Math.round(w * 0.025);
  const totalW = btnW * 3 + gap * 2;
  const startX = (w - totalW) / 2;

  const buttons = [
    { key: 'EASY', label: DIFFICULTY_LEVELS.EASY.label, color: '#2ecc40', x: startX },
    { key: 'NORMAL', label: DIFFICULTY_LEVELS.NORMAL.label, color: '#f1c40f', x: startX + btnW + gap },
    { key: 'HARD', label: DIFFICULTY_LEVELS.HARD.label, color: '#e74c3c', x: startX + 2 * (btnW + gap) }
  ];

  // Store button rects for hit detection
  _startScreenButtons.difficulty.length = 0;

  ctx.font = 'bold ' + btnTextSize + 'px Arial, Helvetica, sans-serif';

  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i];
    const isSelected = currentDifficulty === DIFFICULTY_LEVELS[btn.key];

    // Button background
    ctx.fillStyle = isSelected ? btn.color : 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.roundRect(btn.x, btnY, btnW, btnH, 6);
    ctx.fill();

    // Button border
    ctx.strokeStyle = btn.color;
    ctx.lineWidth = isSelected ? 3 : 1;
    ctx.beginPath();
    ctx.roundRect(btn.x, btnY, btnW, btnH, 6);
    ctx.stroke();

    // Button text
    ctx.fillStyle = isSelected ? '#000000' : '#FFFFFF';
    ctx.fillText(btn.label, btn.x + btnW / 2, btnY + btnH / 2);

    // Store for hit detection
    _startScreenButtons.difficulty.push({ key: btn.key, x: btn.x, y: btnY, w: btnW, h: btnH });
  }

  // "INICIAR" button
  const startBtnW = Math.round(w * 0.35);
  const startBtnH = Math.round(h * 0.08);
  const startBtnX = (w - startBtnW) / 2;
  const startBtnY = Math.round(h * 0.54);

  ctx.fillStyle = '#3498db';
  ctx.beginPath();
  ctx.roundRect(startBtnX, startBtnY, startBtnW, startBtnH, 8);
  ctx.fill();

  ctx.strokeStyle = '#2980b9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(startBtnX, startBtnY, startBtnW, startBtnH, 8);
  ctx.stroke();

  ctx.font = 'bold ' + startBtnTextSize + 'px Arial, Helvetica, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('INICIAR', w / 2, startBtnY + startBtnH / 2);

  // Store start button for hit detection
  _startScreenButtons.start = { x: startBtnX, y: startBtnY, w: startBtnW, h: startBtnH };

  // Hint text
  ctx.font = labelSize + 'px Arial, Helvetica, sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillText('ou pressione Space para iniciar', w / 2 + 1, h * 0.68 + 1);
  ctx.fillStyle = '#AAAAAA';
  ctx.fillText('ou pressione Space para iniciar', w / 2, h * 0.68);
}

// Stores all start screen button hit areas
const _startScreenButtons = {
  difficulty: [],
  start: null
};

/**
 * Checks if a click/tap position hits a start screen button.
 * Returns 'difficulty' if a difficulty button was clicked (sets currentDifficulty),
 * returns 'start' if the start button was clicked,
 * returns null if nothing was hit.
 * @param {number} x - Click x position relative to canvas
 * @param {number} y - Click y position relative to canvas
 * @returns {string|null} 'difficulty', 'start', or null
 */
function handleStartScreenClick(x, y) {
  // Check difficulty buttons
  for (let i = 0; i < _startScreenButtons.difficulty.length; i++) {
    const btn = _startScreenButtons.difficulty[i];
    if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
      currentDifficulty = DIFFICULTY_LEVELS[btn.key];
      return 'difficulty';
    }
  }

  // Check start button
  const sb = _startScreenButtons.start;
  if (sb && x >= sb.x && x <= sb.x + sb.w && y >= sb.y && y <= sb.y + sb.h) {
    return 'start';
  }

  return null;
}

/**
 * Draws the game-over screen overlay with final score and restart prompt.
 * Includes a semi-transparent dark overlay, "GAME OVER" title in red,
 * the final score, and a restart instruction.
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {HTMLCanvasElement} canvas - The canvas element (for dimensions)
 * @param {number} score - The player's final score
 */
function drawGameOverScreen(ctx, canvas, score) {
  const w = canvas.width;
  const h = canvas.height;

  // Semi-transparent overlay
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(0, 0, w, h);

  // Scale font sizes proportionally (base reference: 600px height)
  const scale = h / 600;
  const titleSize = Math.max(12, Math.round(42 * scale));
  const scoreSize = Math.max(12, Math.round(24 * scale));
  const promptSize = Math.max(12, Math.round(18 * scale));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Title: "GAME OVER"
  ctx.font = 'bold ' + titleSize + 'px Arial, Helvetica, sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillText('GAME OVER', w / 2 + 2, h * 0.18 + 2);
  ctx.fillStyle = '#FF4444';
  ctx.fillText('GAME OVER', w / 2, h * 0.18);

  // Score panel background
  const panelW = Math.round(w * 0.5);
  const panelH = Math.round(h * 0.15);
  const panelX = (w - panelW) / 2;
  const panelY = h * 0.35;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 8);
  ctx.fill();

  // Final score inside panel
  ctx.font = scoreSize + 'px Arial, Helvetica, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Score: ' + score, w / 2, panelY + panelH / 2);

  // Restart prompt
  ctx.font = promptSize + 'px Arial, Helvetica, sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillText('Press Space, click, or tap to restart', w / 2 + 1, h * 0.75 + 1);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Press Space, click, or tap to restart', w / 2, h * 0.75);
}

/**
 * Draws the score display bar above the ground area.
 * Shows "Score: N" on the left and "High: N" on the right.
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas 2D rendering context
 * @param {HTMLCanvasElement} canvas - The canvas element (for dimensions)
 * @param {number} score - The current score (integer)
 * @param {number} highScore - The high score (integer)
 * @param {number} groundHeight - The height of the ground area in pixels
 */
function drawScore(ctx, canvas, score, highScore, groundHeight) {
  const w = canvas.width;
  const h = canvas.height;

  // Scale font size proportionally (base reference: 600px height)
  const scale = h / 600;
  const fontSize = Math.max(14, Math.round(24 * scale));
  const padding = Math.round(12 * scale);

  ctx.textBaseline = 'top';
  ctx.font = 'bold ' + fontSize + 'px Arial, Helvetica, sans-serif';

  // Current score — top-left corner
  ctx.textAlign = 'left';
  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillText('Score: ' + score, padding + 1, padding + 1);
  // Text
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Score: ' + score, padding, padding);

  // High score — top-right corner
  ctx.textAlign = 'right';
  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillText('High: ' + highScore, w - padding + 1, padding + 1);
  // Text
  ctx.fillStyle = '#FFD700';
  ctx.fillText('High: ' + highScore, w - padding, padding);
}

// =============================================================================
// Game Initialization (Boot Sequence)
// =============================================================================

/**
 * Boot sequence: initializes the game engine, loads assets, and starts the game.
 * 
 * Flow:
 * 1. Create GameEngine instance and initialize canvas/context
 * 2. Load Ghosty sprite image
 * 3. If sprite fails to load → display error on canvas, block game start (Req 1.5)
 * 4. If sprite loads → initialize all subsystems and start the game loop
 *
 * Error handling:
 * - Canvas context unavailable: error shown in DOM (handled in GameEngine.init)
 * - Sprite load failure: error shown on canvas, game does NOT start
 * - Audio load failure: handled gracefully by AudioManager (non-blocking)
 * - Unexpected errors: caught at top level, error shown in DOM
 */
async function bootGame() {
  let engine;

  try {
    engine = new GameEngine();
  } catch (e) {
    console.error('GameEngine: Failed to create engine instance:', e);
    document.body.textContent = 'Error: Failed to initialize game engine. Please reload the page.';
    return;
  }

  const initialized = engine.init();

  // If canvas or context is unavailable, init() already displayed an error
  if (!initialized) {
    return;
  }

  // Load the Ghosty sprite
  let sprite = null;
  try {
    sprite = await loadGhostySprite();
  } catch (e) {
    console.error('GameEngine: Unexpected error loading sprite:', e);
    sprite = null;
  }

  if (sprite === null) {
    // Sprite failed to load — display error on canvas and block game start
    engine.spriteLoadFailed = true;
    engine.drawErrorMessage('Failed to load Ghosty sprite (assets/ghosty.png)');
    console.error('Game initialization blocked: Ghosty sprite could not be loaded.');
    return;
  }

  // Initialize audio (non-blocking — failures are handled gracefully)
  try {
    await AudioManager.init();
  } catch (e) {
    console.warn('GameEngine: Audio initialization failed, continuing without sound.', e);
  }

  // Initialize ambient audio (non-blocking)
  try {
    await AmbientAudio.init();
  } catch (e) {
    console.warn('GameEngine: Ambient audio initialization failed, continuing without ambient sound.', e);
  }

  // Load additional sprites for difficulty modes
  let spriteNormalMode = null;
  let spriteHard = null;
  try {
    spriteNormalMode = await loadGhostyNormalSprite();
    spriteHard = await loadGhostyHardSprite();
  } catch (e) {
    console.warn('GameEngine: Failed to load difficulty sprites, using default.', e);
  }
  engine.spriteNormal = sprite;
  engine.spriteNormalMode = spriteNormalMode;
  engine.spriteHard = spriteHard;

  // Initialize score manager
  ScoreManager.init();

  // Create Ghosty at starting position (20% from left, 50% from top)
  // Use the appropriate sprite based on current difficulty
  engine.createGhosty(engine.getSpriteForDifficulty());

  // Initialize clouds (3-4 at random positions)
  engine.initClouds();

  // Set up input handler (routes actions based on game state)
  engine.setupInput();

  // Start the game loop in START state
  engine.start();

  console.log('Flappy Kiro: All assets loaded successfully. Game ready.');
}

// Start the game when the DOM is ready
document.addEventListener('DOMContentLoaded', bootGame);
