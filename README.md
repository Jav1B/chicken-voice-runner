# Chicken Voice Runner

A browser game controlled by your microphone volume.

## Gameplay
- Quiet sounds move the chicken forward (walk).
- Loud sounds trigger jumps.
- Levels are generated automatically with changing platform heights, gaps, and traps.
- Avoid spikes and do not fall.

## Run
1. In `C:\Users\shari\chicken-voice-runner`, run `npm start`.
2. Open `http://127.0.0.1:5173` in a modern browser (Chrome/Edge recommended).
3. Press `Start Mic` and allow microphone access.
4. Keep device/browser in portrait orientation.

## Notes
- Landscape mode is blocked by an in-game overlay.
- Best distance is stored with `localStorage`.
- Use the slider to tune jump sensitivity for your microphone/environment.

## Testing
- Manual test scenarios: `TEST_SCENARIOS.md`
- Keyboard test mode (no mic): press `T`, then use `Arrow Left/Right` (or `A/D`) to move and `Space` (or `Arrow Up`/`W`) to jump.
