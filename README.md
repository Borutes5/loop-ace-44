# Loop Ace '44

An original portrait arcade shooter, laid out for a phone held upright. Fly a twin-boom heavy fighter up the Solara Sea, chain gold medals, call in wingmen, and barrel-roll through enemy fire. All art is drawn on the canvas and all sound is synthesized in the browser. Nothing here is pulled from another game.

## Play

From this folder:

```bash
python3 -m http.server 8742 --bind 127.0.0.1
```

Open [http://127.0.0.1:8742](http://127.0.0.1:8742). ES modules need a local server; opening the file directly will not load the game.

## Controls

| Action | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | Arrow keys or WASD | Left stick or D-pad | Drag anywhere. The fighter moves by the drag delta and does not jump to the tap point |
| Fire | Z, J, or Space (hold for rapid fire) | A | Auto-fire is on for touch, so steering is enough |
| Spread | Collect an S pickup. S1 twin, S2 three-way, S3 five-way. A hit drops one level | — | Same |
| Loop | X, K, or Shift when the gauge is full | B when the gauge is full | Bottom-center LOOP button when it says READY |
| Auto-fire | — | — | On by default. AUTO-FIRE toggles it |
| Pause | P or Esc | Start or Select | PAUSE in the HUD. Tap RESUME, the overlay, or press P |
| Mute | M, or the SOUND button | — | SOUND |

The Loop gauge starts full. A loop spins the fighter for a little over a second of invulnerability, wipes enemy bullets, and damages everything on screen. It only triggers at 100%. After that it refills in about six seconds, a little faster when you destroy enemies or collect medals, and it does not refill during the roll itself.

Clearing a whole Red Bonus Squadron drops a **W** pickup. Up to two wingmen fly with you. They shoot when you shoot, and each one absorbs a hit meant for the cockpit.

Mid-stage heavies and the second Red Bonus Squadron also drop an **S** pickup. It upgrades the main gun from a twin stream to a 3-way spread, then a 5-way spread. Another S at full power adds score and Loop charge. Getting hit steps the gun back one level. Mute is remembered on this device.

Gold medals build a score multiplier from 1x to 2x, 4x, and 8x. If a medal leaves the screen, the chain drops back to 1x. The best score is stored in `localStorage`.

Stage 1 runs about a minute of scripted squadrons, gunboats, and bombers, then the Iron Albatross flying wing. Destroy its three turrets, then the armored core. Stage 1 Clear keeps your score, chain, lives, wingmen, spread level, and Loop charge, and continues into Stage 2, Sunset Harbor, then Stage 3, Stormfront Skies. Stage 3 brings Interceptor Aces, Twin-Gun Heavy Cruisers, and the Iron Zephyr sky fortress. The run ends on the Mission Complete screen with Final Score, Best Score, Stage Cleared, and Max Combo. The title screen Stage Select pills can start Stage 1, 2, or 3.

Visible version: **v0.9**.

Medals and pickups spawn near the kill, stay inside the playfield, drift down, and tug toward the fighter when it comes within about a hundred pixels. The page can be added to the iPhone Home Screen and reloads offline after the first visit.

## Tests

```bash
npm install
npx playwright install chromium
npm run check
npm run test:unit
npm test
```
