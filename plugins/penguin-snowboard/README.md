# Frostline

[中文](README.zh.md)

Ride a snowboard across the Antarctic ridges. Install the plugin from the library, add the workbench to an Agent and open **Frostline**. You can also open [the course](workbenches/penguin-snowboard/ui/index.html) in a browser. The game runs offline.

## The first descent

Tap anywhere on the snow to jump immediately. Hold for more height and keep holding for an assisted backflip. Release to match the slope. A clean landing on a downslope gives you a speed boost. Use a direction in the air to take over the rotation.

Jump for the fourth star to ride with a snow fox. The fox absorbs one collision or missed landing. It cannot protect you from the snow chase. Tap after a fall to get up sooner.

Open **?** to put jump and sail on the left. **Trail book** contains twelve stamps across four regions. Each one has two regional goals and an escape stamp. Progress towards a regional goal resets as you cross the pass. Earned stamps stay in the book.

## Pick a run

**Endless** starts by default. Tap anywhere on the snow for about 1.1 seconds of airtime, or hold for 1.4 seconds. Jump hints are visual only. Toggle them before starting or while paused. Watch the distance to the next star or red rock as the slopes speed up. Each star earns 80 points and each rock cleared earns 40. Chain them together for a multiplier of up to 5× and a burst of speed. Missing a star breaks the chain. A fall costs speed, then the penguin gets back on the board. Each 560 m brings another ridge.

**Gates** ends at 560 m. Jump and land cleanly in two of the three orange zones to clear the challenge. Each zone gives one stamp. The finish screen shows your stamps, score and time.

## The snow chase

The ropeway at sunrise leads to Whale Bay, Aurora Station and Copper Bridge at sunset. The route continues past the bridge. Each region has a medal to earn. Outrun the snow over the last 180 m of a ridge for 300 points, a medal and the option to start at the next region. Pause and select **Main menu** to change your starting point. A fresh run always starts at zero metres. Getting caught costs you the chain and boost, but you can keep riding.

Your sail starts with one of two charges. Collect a star or clear a rock to earn one charge. Land a full flip to fill both. Tap **Sail** or press K to fly for about 3.6 seconds, clear rocks and collect stars. You can launch in midair. The sail only refills after landing, so consider saving it for the chase.

The game stores medals and your longest chain in the browser when available. Reduced motion keeps the background still and turns off falling snow, spray and speed streaks.

## Controls

- Tap the snow or **Jump**, or press Space, ↑ or W. Takeoff is immediate. Hold for a higher jump. A tap up to 0.2 s before landing queues the next jump.
- On the snow, A or ← brakes and D or → tucks for speed. To flip, press a direction after takeoff. Let go to align the board for landing.
- Ease off the turn before landing so the board follows the slope. A clean landing earns points for airtime, height and full rotations. In Endless, landing a flip gives you a boost.
- Press P or Esc to pause or resume and M to toggle sound. Pause to check your longest chain, restart or switch modes. The browser saves your longest run, best Gates score and sound preference when storage is available.

After editing the game, run `npm ci` and `node scripts/build-frostline.mjs` from the repository root to rebuild the offline bundle.
