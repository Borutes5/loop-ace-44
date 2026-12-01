# LOOP ACE '44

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
| Move | Arrow keys or WASD | Left stick or D-pad | Drag anywhere. The fighter sits about 55px above your thumb and follows 1:1 |
| Fire | Z, J, or Space (hold for rapid twin shot) | A | Auto-fire is on for touch, so steering is enough |
| Loop | X, K, or Shift when the gauge is full | B when the gauge is full | Center LOOP button when it says READY |
| Auto-fire | — | — | On by default. AUTO-FIRE toggles it |
| Pause | P or Esc | Start or Select | — |
| Mute | M, or the SOUND button | — | SOUND |

The Loop gauge starts full. A loop spins the fighter for a little over a second of invulnerability, wipes enemy bullets, and damages everything on screen. It only triggers at 100%. After that it refills in about six seconds, a little faster when you destroy enemies or collect medals, and it does not refill during the roll itself.

Clearing a whole Red Bonus Squadron drops a **W** pickup. Up to two wingmen fly with you. They shoot when you shoot, and each one absorbs a hit meant for the cockpit.

Gold medals build a score multiplier from 1x to 2x, 4x, and 8x. If a medal leaves the screen, the chain drops back to 1x. The best score is stored in `localStorage`.

Stage 1 runs about a minute of scripted squadrons, gunboats, and bombers, then the Iron Albatross flying wing. Destroy its three turrets, then the armored core.

## Tests

```bash
npm install
npx playwright install chromium
npm test
```
