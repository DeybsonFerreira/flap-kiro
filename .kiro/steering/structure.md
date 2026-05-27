# Project Structure

```
kiro-desafio/
├── index.html              # Entry point — loads canvas and game.js
├── game.js                 # All game logic (single file)
├── game-config.json        # Physics/obstacle configuration (absolute values)
├── assets/
│   ├── ghosty.png          # Sprite sheet (128×96, 32×32 frames)
│   ├── jump.wav            # Flap sound effect
│   └── game_over.wav       # Collision sound effect
├── img/
│   └── example-ui.png      # UI reference screenshot
├── ghosty-sprites.md       # Sprite sheet spec (frames, hitbox, animations)
├── ui-mockups.md           # UI layout specs for all game states
├── audio-assets.md         # Audio asset specs and implementation notes
├── README.md               # Project overview
├── LICENCE.md              # License
└── .kiro/
    ├── specs/              # Feature specs (requirements, design, tasks)
    └── steering/           # AI steering documents (this folder)
```

## Architecture Notes

- **Single-file game logic**: All gameplay code lives in `game.js`. No modules, no imports.
- **Spec documents at root**: `ghosty-sprites.md`, `ui-mockups.md`, and `audio-assets.md` serve as design references for implementation.
- **Assets are minimal**: Two WAV files and one sprite sheet PNG. A `score.wav` is specified but not yet created.
- **No node_modules**: The project has no npm dependencies. The `.gitignore` includes Node/Python entries as future-proofing.
