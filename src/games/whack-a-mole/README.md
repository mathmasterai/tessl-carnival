# Whack-a-Mole

Moles pop up from a grid of nine holes. Whack them before they duck back down.

## How to play

- Click a mole while it's up to whack it.
- Each mole stays up for a moment, then drops back into its hole.
- The round lasts 30 seconds. As the clock runs down, moles pop up more often
  (from one a second to one every 0.35 seconds) and stay up for less time (from
  1.2 seconds to 0.6 seconds).
- Click again on the game over screen to play another round.

## Scoring

Each whacked mole scores 10 points. Clicking an empty hole costs nothing.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `step`, `whack`, `spawnInterval`,
  `upTime`) and the `whackAMole` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
