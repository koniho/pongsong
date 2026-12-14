# PONGSONG — Super Diva Battle '96

A voice-controlled, Three.js arcade Pong game. Sing it. Smash it.

## Play

Serve this repository with any static HTTPS host (or localhost). No build step needed. Three.js is pinned to 0.170.0 and loaded from jsDelivr. Fonts are optional CDN assets.

Local development:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000 in a WebGL-capable browser. Choose Voice Battle and allow microphone access, or choose Keyboard / Touch. For public hosting, enable GitHub Pages under Settings → Pages → Deploy from a branch → main → / (root).

## Mechanics

- **Pitch:** higher notes raise the paddle; lower notes lower it. Silence holds the last position. Use the Set low note / Set high note buttons while humming comfortable pitches to calibrate.
- **GLISS:** a rapid continuous pitch slide (roughly three semitones in 210 ms) arms a curved shot for 1.2 seconds.
- **BELT:** a stronger sustained note relative to your normal singing level arms a fast shot for 1 second.
- **ATTACK:** begin a fresh note after a short gap to arm a timed counter for 0.65 seconds. Its hit briefly stuns the rival and has a larger contact window.
- Each power has a cooldown. A return consumes one armed power; the HUD shows readiness. No shouting is necessary.
- Keyboard: W/S or arrows; Z / X / C for the three powers. Touch: drag the paddle, tap the power pads.
- Win seven points to defeat each rival; three rivals, three difficulty settings.

Headphones are recommended to keep synthesized arcade effects out of the microphone. Mic samples are processed locally using a YIN-style pitch estimator; nothing is recorded or sent to a server. Toggle Mic to stop capture. The game pauses when the tab loses focus.

## Tests

```sh
node tests/game.test.mjs
```

The test suite extracts the production pitch/physics functions, checks synthetic harmonic signals at 44.1 and 48 kHz, silence, wall reflection, swept crossings, power behavior, rallies and scoring. It does not replace real browser and microphone playtesting.

## Tech

Three.js, Web Audio API, native JavaScript, HTML/CSS. Original synthesized sound effects, procedural arena effects, and vector diva portraits.

## Vocal training and local versus

Select **Vocal training** before a match. Set a comfortable low and high note using the controls below the stage, then match eight target positions. The on-stage pitch ladder shows note names/frequencies, the pink cursor shows your paddle, and Hear target plays a reference tone. Hold each target for approximately 0.55 seconds.

Select **2P Versus** for a first-to-seven human-versus-human battle. Both players have the same three powers. Player 1 uses W/S and Z/X/C; player 2 uses Up/Down and J/K/L. On touchscreens drag on your own half and tap your own power pads.

Choose a microphone for either player in the versus setup, or click Find microphones to list connected devices. Dual voice mode requires two distinct microphone devices; one shared microphone cannot reliably isolate two singers. Headset microphones reduce acoustic bleed. Train P1 and Train P2 let each singer calibrate independently. The game does not transmit microphone data.

Tests now also cover both sides' power behavior, simultaneous keyboard inputs, and separate practice pitch ranges.
