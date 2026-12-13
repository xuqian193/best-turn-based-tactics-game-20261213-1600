[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xuqian193/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xuqian193/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# Lanternfall — 5 heroes, 3 islands, 1 rising sea

A turn-based tactics game for the make.fun bounty
[best-turn-based-tactics-game-20261213-1600](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Five banner-heroes hold three shrinking islands against the Rustwake host.
The catch: every few rounds **the tide floods one ring of the grid**, so the
map itself is a clock. Rout the enemy force before the sea takes the island.

## How to play

- **Click a hero** — blue tiles are where they can move (real terrain costs:
  pinewood and high ground cost 2, cliffs and sea are impassable), the red
  ring is their weapon range. **Click a blue tile to move, click a
  red-ringed foe to strike.** The forecast box shows damage, counterattack
  and lethal before you commit.
- **Turn order ribbon** (top of the panel) lists your heroes first, then
  the foes fastest-first — the order the enemy phase executes in.
  Acted units are ticked. **Tab** cycles ready heroes.
- **Orange dashed arrows are enemy intent**: each foe telegraphs who it means
  to hit and for how much. Plan against the arrows — bait, block with the
  knight, or kill the attacker first.
- **The tide** warns one round ahead (hatched ring + header banner), then
  floods. Units caught on flooded tiles are swept to dry land and hurt.
  High ground, pinewood and ruins grant defense; the archer hits harder
  from high ground.
- Five heroes, five skills: Bram's **Shieldwall** (adjacent allies -3
  damage), Wren's **High Shot**, Solace's **Cinderburst** (splashes foes
  beside the target), Tova's **Undertow** (drags the struck foe a tile
  toward her), Moss's **Lantern Mend** (heal 12). Six enemy kinds, ending
  with **Captain Rustwake** and his harpoon drag on map 3.
- Keyboard: **Arrows/WASD + Enter** move the cursor and confirm, **Space**
  ends the turn (press twice while heroes are ready), **F** waits,
  **U** undoes a move, **M** mutes, **R** restarts the map (twice). Heroes carry wounds (and a little recovery) between
  the three maps.
- All art is hand-drawn canvas vector work and all sound is synthesized
  WebAudio (sword, bow, ember, lantern chimes, tide swell, harbour bells).
  No images, no audio files, no network requests. Serve the folder over
  HTTP (ES modules do not load from `file://`): `node serve.ts`.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
node --test tests/game.test.mjs   # headless rule + auto-battle tests
```

## Layout

- `game/src/config.js` — heroes, foes, terrain, the three island maps
- `game/src/rules.js` — movement ranges, forecasts, skills, the tide
- `game/src/ai.js` — enemy planning and telegraphed intent
- `game/src/art.js` / `render.js` — vector art, board, panel, turn order
- `game/src/main.js` — input, phases, campaign flow
- `game/src/scenes.js` — screenshot staging from real battle states
