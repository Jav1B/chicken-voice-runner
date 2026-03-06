# Chicken Voice Runner Test Scenarios

Use these manual scenarios to validate core gameplay and edge cases.

## Setup
1. Run `npm start` from `C:\Users\shari\chicken-voice-runner`.
2. Open `http://127.0.0.1:5173`.
3. Use a portrait viewport (for example `390x844` in browser device emulation).

## Scenario 1: Initial Render
1. Load the page.
2. Do not press any controls.

Expected:
- HUD shows `Level: 1`, `Distance: 0m`.
- Chicken is visible on the first platform.
- Status text asks to start microphone.

## Scenario 2: Orientation Guard
1. Switch viewport to landscape (for example `844x390`).

Expected:
- Overlay appears with `Rotate to Portrait`.
- Main game content is blurred and non-interactive.

## Scenario 3: Microphone Permission Denied
1. Click `Start Mic`.
2. Deny microphone permission in browser prompt.

Expected:
- Status shows microphone failure message.
- `Start Mic` remains usable (not disabled).
- Game does not respond to voice input.

## Scenario 4: Walk Behavior (Quiet Voice)
1. Allow microphone permission.
2. Make low/steady sounds above silence but below jump threshold.

Expected:
- Chicken moves forward on ground.
- `Distance` increases over time.
- Mic meter shows low-to-medium fill.

## Scenario 5: Jump Behavior (Loud Voice)
1. While on ground, make a louder sound above threshold.

Expected:
- Chicken jumps upward and then lands.
- Chicken keeps some forward velocity.
- Mic meter spikes during jump trigger.

## Scenario 6: Trap Collision Game Over
1. Continue moving until chicken hits a red spike trap.

Expected:
- Overlay text `Run Over` appears on canvas.
- Status reports trap collision.
- Movement stops.

## Scenario 7: Fall Game Over + Restart
1. Progress until chicken falls into a gap.
2. Click/tap canvas (or press Space).

Expected:
- Status reports fall.
- After restart input, run resets to start position.
- `Level` returns to `1`; `Distance` resets to `0m`.
- Best distance remains persisted.

## Scenario 8: Threshold Calibration
1. Move slider toward low value (`~0.10`).
2. Observe jumps become easier to trigger.
3. Move slider toward high value (`~0.40`).

Expected:
- Low threshold causes more frequent jumps for same voice.
- High threshold requires clearly louder input to jump.

## Scenario 9: Level Progression
1. Keep moving until distance passes 110m.

Expected:
- Level increments from `1` to `2`.
- Status message announces increased difficulty.
- Later sections show more traps/gaps.

## Scenario 10: Best Distance Persistence
1. Set a best distance.
2. Refresh the page.

Expected:
- `Best` value is restored from local storage.
- Current run distance starts from `0m`.

## Scenario 11: Keyboard Test Mode (No Microphone)
1. Press `T` to enable test mode.
2. Hold `Arrow Right` (or `D`) for 2-3 seconds.
3. Press `Space` (or `Arrow Up`) to jump.
4. Press `T` again to disable test mode.

Expected:
- Status indicates test mode is ON/OFF when toggled.
- Distance increases while holding movement keys, even with no mic permission.
- Jump works from keyboard input.
- `Start Mic` is disabled while test mode is ON.
