# Data mining tool

This tool reads the four disc images of Final Fantasy VIII (PlayStation) and writes the game data to JSON files, the 3D models to glTF files and the textures to PNG files. Node runs it directly, without a build step or external packages.

```bash
node tools/datamine/extract.mts "<folder with the .bin files>" tools/datamine/output
```

The disc images are not part of this repository.

## Languages of the discs

The name of each `.bin` file must contain its region. The folder can have the discs of more than one region:

| Region        | Language | Disc         | Status                                                     |
| ------------- | -------- | ------------ | ---------------------------------------------------------- |
| `Spain`       | `es`     | `SLES-02084` | Checked. It is the source of `output`.                     |
| `France`      | `fr`     | `SLES-02081` | Checked.                                                   |
| `Germany`     | `de`     | `SLES-02082` | Checked.                                                   |
| `Italy`       | `it`     | `SLES-02083` | Checked.                                                   |
| `USA`         | `en`     | `SLUS-00892` | Checked. The table of files is in a different sector.      |
| `Japan, Asia` | `ja`     | `SLPS-01880` | Checked. It has different letters and different game data. |

The files of `output` have the game data of the Spanish discs, and the names of all the regions in the folder. The third argument selects a different region. Then the tool writes only its differences from the Spanish discs, so run it for Spain first:

```bash
node tools/datamine/extract.mts "<folder with the .bin files>" tools/datamine/output "Japan, Asia"
```

- `output/editions/<language>.json` has the different values. The keys are the names of the files of `output`. `src/logic/patch.ts` has the format: `[value]` is a new value, `0` removes the value, and an object has the changes inside a value.
- `output/editions/<language>/` has the pictures, the 3D models and the textures with different pixels or bytes. Git ignores the pictures, but it has their names in `files.json`, because CI does not have the pictures.

`editions.mts` gives these data to the other files of the tool.

The position of many tables changes with the language. The tool finds these tables from their first bytes, and it stops with an error if it does not find them exactly one time.

The game data of the Spanish, French, Italian and American discs is the same, but not the texts and some pictures. The German disc has five other values: Seifer has a lower resistance to sleep 80 (1st battle), 30 (2nd battle) and 80 (3rd battle), and to darkness 20 and silence 20 (2nd battle). These values are 100 on the Spanish disc, and the Japanese disc has the values of the German one. On the Italian discs, the picture of the shopping center of Esthar (`ecmall1`) has a different size, so its marks and its exits are different, and the story also uses the field `ecmall1a`. 25 pictures have signs with a text in each language.

Each language of the site shows the data of its own discs.

### Japanese disc

The game data of the Japanese version is different:

- The lists of spells to draw of 7 enemies do not have a Guardian Force: Siren (enemy 30), Carbuncle (38), Cerberus (94), Leviathan (109), Pandemona (130), Eden (132) and Alexander (133). It is not known if this version has a different way to get them, because the tool reads only the lists.
- These enemies also have other values: 16, 30, 32, 80, 81, 84 to 87, 105 to 107, 109, 119, 120, 124, 126, 136 and 137. The scripts of some enemies are also different.
- 4 battles have other levels: 363, 410, 462 and 813.
- Some story values are different. For example, 3003 replaces 3002.
- The refinements are in a file that the other discs do not have (position 10 of the table). Their values are the same.
- The blood is red in the pictures of the Gerogero card and of one weapon, and in the 3D models of Gerogero and of one card player (`p011`).

`japanese-text.mts` has the letters of the font of this disc (root file 129). Claude, an AI model, read them from the picture of the font, and used the order of their sounds and the texts of the disc to check them. No person who reads Japanese checked them. The letters after the code `0x1c` are different in each field: their pictures are at the end of the file with the picture of the field. The tool writes `\ufffd` in their place. They are only in the dialogues and in some names of the card players, and `texts/ja.json` has these names complete.

### Names of the site

`game-names.mts` puts together the names for the site:

- The names and the descriptions come from the discs, in the six languages. It corrects some wrong letters of the discs.
- The texts that the discs do not have (story values, shops, gifts, and enemies with the same name) are in `texts`, with one file for each language and the same structure in all of them. The other files of the tool do not have texts of the site. No native speaker read the French, German, Italian and Japanese ones.
- A file in `texts` has the name of an enemy only if the disc has no name for it, or if other enemies have the same one: for example, "(1st battle)" makes it different. The IDs of the enemies on the site come from the English names.

## Story values

The game keeps the progress of the story in one variable (256). Its value goes from 0 to 5000. In the output, `story` is a list of `[first, last]` story values:

- In a field: the values for which the player can be there.
- In an event (item, card, battle, shop, draw point): the values for which the script can run.
- `null`: the analysis found no path to the field or to the event. Use `setsStory` and `discs` as an alternative.

The analysis follows the exits, the scripts and the world map entrances. It does not know the vehicles, the party or the other game variables. Thus the first value is an estimate, and it is frequently too low. For example, it shows the Tomb of the Unknown King from value 0, because the entrance on the world map has no story condition. Do a check of the first value before you show it to a player.

| Disc | Story values |
| ---- | ------------ |
| 1    | 0 to 394     |
| 2    | 395 to 900   |
| 3    | 901 to 3859  |
| 4    | 3860 to 5000 |

### Names of the story values

The game has no names for the story values. The names in `texts` are not from the disc. English and Spanish have all of them, and the other languages have only the names that the site uses. They are in the six languages of the site, and they come from the dialogue, the battles and the scene changes near each value. They are descriptions, not official texts. The game usually sets a value when the event starts or stops, thus some names are off by one scene.

`UNCERTAIN` in `story-names.mts` has the story values whose name has weak evidence: the scene has no clear dialogue, and the name comes from the place and from the values before and after it. Do a check in the game before you show it to a player.

If the extraction finds a value without a name, it stops with an error.

## Output

| File                    | Contents                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------- |
| `sources.json`          | All the sources of each spell, item and card, and the locations of each enemy.          |
| `names/<language>.json` | Names of spells, items, cards and places on each disc. The position is the ID.          |
| `junctions.json`        | Junction values. HP is divided by 100. EVA is not the value that the menu shows.        |
| `draw-points.json`      | Spell, refill and yield of each draw point, with its fields or world map tile.          |
| `enemies.json`          | Statistics, abilities, draw, mug, drop and cards of each enemy for each level group.    |
| `encounters.json`       | Enemies of each battle, and when the player can select them (`targetable`).             |
| `enemy-scripts.json`    | The scripts that control each enemy, and their texts.                                   |
| `enemy-attacks.json`    | The kind and the power of each attack of the enemies.                                   |
| `refinements.json`      | All the refinements, with the ability that they use.                                    |
| `items.json`            | Price and sell rate of each item.                                                       |
| `shops.json`            | Stock of each shop and the fields that open it.                                         |
| `fields.json`           | Discs, places, story values and random battles of each field.                           |
| `field-rewards.json`    | Items, cards, spells and battles that the scripts give.                                 |
| `cards.json`            | The four numbers and the element of each card.                                          |
| `card-players.json`     | Card players, their levels and the first owner of each rare card.                       |
| `card-shapes.json`      | The shapes of the numbers of the cards and of the marks +1 and -1.                      |
| `card-ai.json`          | Search and strategy profiles of the card players.                                       |
| `abilities.json`        | Kind and points of each ability. The position is the ID.                                |
| `character-stats.json`  | Numbers of the stat formulas of each character, the weapons, and the evasion of spells. |
| `guardian-forces.json`  | Abilities, affinity and element of each Guardian Force, and the fields that give them.  |
| `world.json`            | World map battles (by region and ground) and entrances.                                 |
| `scenes.json`           | Size, draw points and exits of the picture of each field.                               |
| `world-map.json`        | The squares of each place and region of the world map, and the entrances to places.     |
| `chocobo-routes.json`   | The points of the way of a chocobo from each forest to the Sanctuary.                   |
| `editions/`             | The differences of the discs of the other languages.                                    |
| `timeline.json`         | Each story value, its name and the fields that set it.                                  |
| `guardian-forces/*.glb` | The 3D models of the Guardian Forces that are not also enemies.                         |
| `models/*.glb`          | The 3D model of each enemy, with its textures and one animation.                        |
| `portraits/*.png`       | The portrait of each character that the player controls, from the menu file.            |
| `pictures/*.png`        | The picture of each field and of the world map. Git ignores them (68 MB).               |
| `textures/*.png`        | The textures of each model, one below the other.                                        |

A draw entry with an ID of 64 or more is a Guardian Force.

## 3D models

The name of each file is the ID of the enemy. The files are glTF 2.0, and most 3D programs can open them. The enemy 127 (the lower part of the last enemy) has no model on the disc.

- The fields use a different format (`characters.mts`). The field files have the complete models of the most persons, but only the animations of the main characters (`d000` to `d075`). The shapes and the textures of the main characters are in a table of 76 files, whose position is in the field code (`FIELD_CODE`).
- The animation is the one that repeats while the enemy waits for its turn. The disc has more animations, but the tool does not write them.
- The enemies look at the camera (+Z). In the files of the disc they look at the opposite side.
- The game adds the color of some faces to the color behind them, for example the lantern of the Tonberry. glTF does not have this mode, so these faces have a material with the name `additive`. A viewer must select the mode from this name.
- The game shows only the front of each face, and the files do the same.
- The scripts of the animations can hide parts of a model. The tool does not read this, and it writes all the parts.

## Guardian Forces

`guardian-forces.mts` reads the abilities and the affinity, and `summons.mts` reads the 3D models of the summons.

- Each Guardian Force has a list of abilities with a condition: 255 is an ability that it cannot learn, a value below 101 is a level, and a value from 101 is the position in the list of the ability to learn first (value − 101). The code of the executable at `0x274a8` and `0x27568` proves it.
- The kernel list does not have the command Draw. The data of a new game have it, so the tool adds it.
- The menu shows the affinity as (6000 − value) / 5, from 0 to 1000. A summon or a spell adds its byte − 100 to the value of each Guardian Force. An item for one Guardian Force also changes the others, by half and in the opposite direction.
- The items of the ring are in root file 11, at `0x9f10`: an item and the quantity, 4 bytes for each entry.
- The field instruction `0x129` opens the screen of the names. Its numbers do not have the order of the kernel: field 846 gives 14 after the battle 326, which is against Bahamut.
- No shop, enemy, person or refinement gives the items that teach the abilities 38 and 77, so the site tells that there is no way to learn them.
- The site does not show the start level or the power of the attack, because the code that uses them was not read.

## Stats of the characters

`character-stats.mts` reads the kernel file: section 6 has the characters, section 4 has the weapons, and section 13 has the abilities that increase a stat. `src/logic/team.ts` has the formulas. These are the functions of the executable:

| Address      | Function                                                              |
| ------------ | --------------------------------------------------------------------- |
| `0x80021f14` | HP                                                                    |
| `0x800220c0` | Strength, vitality, magic, spirit, speed, luck                        |
| `0x800224d8` | Hit                                                                   |
| `0x80022594` | Evasion                                                               |
| `0x800226d8` | Elemental defense                                                     |
| `0x8002292c` | Status defense                                                        |
| `0x80021e90` | Percentages of the four ability slots                                 |
| `0x800232b8` | Battle commands: "Attack" and three slots, for the abilities 20 to 38 |
| `0x80023690` | Limits: 9999 HP, and 255 for the other stats                          |

- `src/test/disc-stats.json` has 80 random characters with the results of this code, which an interpreter calculated. A unit test compares them with the formulas of the site.
- The menu shows the evasion as x · 100 / 255. The game adds the values before this change, so `character-stats.json` has them.
- The stats of the site do not include the bonuses that some abilities give at a level up.
- The number of abilities that a character can equip (2, or 3 and 4 with an ability) was not read in the code.

## Enemies that the player can select

Some enemies in the battle data are not real enemies. For example, the gunblade of Seifer (82 and 142) is a part of his model. The game does not let the player select it, but it has spells and items. `sources.json` does not include the spells, items and cards of these enemies. In `encounters.json`, `targetable` has one of these values:

- `start`: the player can select the enemy when the battle starts.
- `later`: a script makes the enemy enter or become targetable, or the enemy waits until another enemy shows it.
- `never`: nothing makes the enemy targetable.

The battle record and the scripts give the values. There is one inference: an enemy that is enabled, but not visible and not loaded, has the value `later`. This is correct for NORG and Gerogero, but the operation that shows them is not known.

## Enemy scripts

Each enemy has five scripts: `init` (it enters the battle), `turn`, `counter` (after an attack), `death` and `beforeHit` (during an attack). `goTo` is the index of the next instruction after a `jump`, or after an `if` that is false. The arguments of an `if` are the subject, its parameter, the comparison and the value. The page `Battle/ai_info.md` of the [FF8 Modding Wiki](https://github.com/HobbitDur/FF8ModdingWiki) explains the numbers.

- `use` and `useRandom` refer to positions in `abilities` of `enemies.json`. The names of the attacks are in `names/es.json`, and many attacks have no name.
- `enter`, `enable` and `leave` refer to `slot` in `encounters.json`.
- `giveItem` and `giveCard` are in `sources.json` with the key `enemyScripts`.

`behavior.mts` changes the scripts into nested steps for the site (`src/data/enemy-scripts.json`):

- An `if` with a random number becomes a list of options with percentages.
- An attack without a name shows its kind. The site does not include the messages, the attacks that are only an animation, and the variables that only choose a message.
- The HP conditions use tenths of the maximum HP, but the value 10 is one quarter. The code of the battle on the disc does this (`ROOT_FILE.battleCode`, operation `if`).
- "Not equal" for a status of a team is true when one member or more does not have the status.

## Card players

The card players do not have scripts, as the enemies do. All of them use the same algorithm (minimax): it tries the possible moves, looks some moves ahead and gives a score to each result. `card-players.json` selects two profiles of `card-ai.json` for each player:

- `search`: how far the player looks ahead. The low 3 bits (`search & 7`) are the profile. Each profile has nine depths, and the game selects one from the number of free cells: the first one is for the last play (the table is at `0x80182d64`, and `0x8009e0f8` reads it). If the bit 16 is set, the player sees your cards also without the rule Open. If it is not set and the rule Open is not active, the game puts five random cards in the place of yours at the start of each turn (offset 0x5ecc of the card game module). Each random card has at most the level of the real one.
- `strategy`: the weights of the score.

| Weight       | A high value makes the player...              |
| ------------ | --------------------------------------------- |
| `tile`       | want more tiles.                              |
| `cardPower`  | want strong cards on the board. 0 ignores it. |
| `randomness` | make moves that are not the best.             |
| `ownTurn`    | make Same or Plus with their own card.        |
| `hand`       | keep strong cards in their hand.              |

The search (0x52b0 and 0x572c) and the score (0x5154) come from the code of the module. `answer` in `src/logic/solver-engine.ts` does the same. In a comparison of 4160 random positions, the code of the disc and `answer` always selected the same play. Two facts are important: the search does not see the captures of a combo, and between equal results the first play wins (first card of the hand, then the cells from the top left). `power` in `cards.json` is the strength of a card (byte 5 of its entry), which `cardPower` multiplies.

The order of the hand is the one of the screen, from the top to the bottom: `0x8009a6ec` draws the card of the position `n` at `32 * n - 64`. When a card leaves the hand (`0x8009a8cc`), the cards above it go down one position, so the order stays the same. In a real match against the owner of Kiros, the four plays of the player were the ones of `answer`. `solver.test.ts` has this match.

`levels` in `card-players.json` has one bit for each level of cards that the player can use. The code of the card game on the disc reads only the first 7 bits, and it never selects the card 47. The players get the unique cards (levels 8 to 10) in a different way: `rareChance` is the probability, in percent.

The first method of a player can remove the person from the field (instruction `0x1a`), frequently with a condition of the story. The party cannot speak to an absent person, so `story` does not include these values. The rule is only for the card players, because other scripts can start the battles and the gifts of an absent person.

The conditions of the card players also use other variables than the story, for example a bit that a rest in the bed sets before Quistis comes. `variables.mts` finds the instructions that change each variable and their story values, two times. A value is possible from the first of these story values until the end of the story. For this reason, `story` is an upper limit: the player can also have to do an optional task before.

`site-cards.mts` makes `cards.json` from this file and from `actors.json`. It has these corrections, each with its reason: the Ragnarok on disc 4, the escape pod (`eapod1`), and the fields that change the story when the party arrives. The name of a player is the one before its messages. The last form of the Queen of Cards, on disc 4, uses fixed rules.

### The rules of the match and the trade rules

The rules page of the site uses these facts. They come from the code of the card game (addresses for the load address `0x80098000`, USA disc). The names of the rules come from the tutorial (root file 21) and from the card game module, in the six languages. The rules are one number, with the bits of `RULES` in `site-cards.mts`. The trade rule is a different number: 0 Null, 1 One, 2 Diff, 3 Direct, 4 All.

- Trade rules, `0x800a18d0`: it calculates how many cards the winner selects. The score includes the card that stays in the hand.
  - One: 1. All: 5. With a draw, there is no trade.
  - Diff: two times the score of the winner, minus 10. This is the difference between the two scores: 2 for 6–4 and 4 for 7–3. With a draw, there is no trade.
  - Direct (`0x800a1080`): each player keeps the cards that they own at the end. The code does not examine who wins, so it also occurs with a draw.
  - `0x800a168c`: if the winner must select 5 cards or more, the game gives all the cards (`0x800a1260`), without a selection. Thus, Diff gives all the cards from 8–2.
  - The winner selects from the five first cards of the loser, also after Sudden Death. The game does not write these hands again during a match.
- Random, `0x8009faf8`: only the hand of the user changes. `0x8009f844` selects a random number from 0 to 109 until the user has that card, so each different card has the same probability, and the copies do not change it. The hand of the opponent always comes from `0x8009f5f0`.
- Sudden Death, `0x8009a170`: after a draw, `0x8009953c` gives each player the cards that they own, removes the cards from the board and starts again. There is no limit of rounds.
- Elemental, `0x8009c7a8`: each cell has an element with a probability of 30 %, and the eight elements have the same probability. Sudden Death calls the same function, so the elements change in each round.
- The field `start` sets the trade rule of the eight regions (variables 280 to 287) to 1, One.

The discs of the six languages have the same rules. A small interpreter ran the code of each disc with 20,000 random plays, and `playCard` of the site gave the same result each time. The trade rules One, Diff and All also agree. This is a test of the code of the disc, not of a real game.

### The quest of the Queen of Cards

The scripts of the Queen are in the fields `bcsta_1`, `dopub_2`, `glhtl1`, `gfhtl1a`, `fhedge2`, `tmhtl1`, `ephall1`, `escouse1`, `escouse2` and `eapod1`. They prove these facts:

- Variable 295 is her region: 1 Balamb, 2 Galbadia, 3 Trabia, 4 Centra, 5 Dollet, 6 Fishermans Horizon, 7 the space (at the Lunar Gate), 8 Esthar. The new game (`start`) sets it to 1. In each field, she is there only if the variable has the number of the field.
- Instruction `0x160` gives the owner of a unique card, and `0x15e` changes it. The owner is the number of a deck, and 240 is the user. The deck of the Queen is 1.
- Her script counts her unique cards before and after a match. If the number is different, she goes to a new region: `QUEEN_ROUTES` has the destinations. She says the destination when the user talks to her again.
- `escouse1`, the Lunar Gate before the trip to the space, has different destinations: Dollet 6/8, Centra 1/8, Esthar 1/8. The site shows only the ones of `escouse2`, which the user sees after the trip.
- Only `dopub_2` makes the exchanges: before a match, after a match, and when the user asks about her father. Variable 300 is the number of exchanges, and each one needs the previous one. The lost card goes to deck 72, the son of the painter.
- On disc 4, the first visit to `eapod1` gives the Queen the five new cards, except the ones of the user and of the card club on the Ragnarok. On that disc, each member of the club without a unique card takes one from the other owners, but not one of these five (`rgexit2`, `rgroad11`). This needs bit 32 of variable 475.
- General Caraway (`glfurin1`) has a similar exchange: after he wins the Ifrit card (84), he can use the Rinoa card. The Ifrit card goes to deck 121 (Martine, `fhparar1`).

The code of the card game proves which cards the players use and take (addresses for the load address `0x80098000`, USA disc):

- `0x8009f5f0`: a player tries each unique card of its deck with its `rareChance`. After it selects one, the probability of the next ones is the half.
- `0x800a0f0c`: a player that wins takes the card with the highest `power` (byte 5 of the card values). If two cards have the same number, it takes the first one.

The profiles come from the disc. The page [CARDGAME](https://github.com/HobbitDur/FF8ModdingWiki) of the FF8 Modding Wiki (opcode `13A`) gives their meaning, and it describes the PC version.

### The chocobo forests

`chocobo-forests.mts` draws the places of the puzzles for the site. The forests are the fields `cwwood1` to `cwwood7`, and `cwwood4` is the Sanctuary. Their scripts prove these facts:

- Each forest has a variable: 616 (`cwwood1`), 617 (`cwwood2`), 618 (`cwwood3`), 620 (`cwwood5`), 621 (`cwwood6`) and 622 (`cwwood7`). The value 2 is a forest with a puzzle, 32 is a chocobo from "Help Me", 64 is a chocobo that the user caught, 128 is a complete forest and 1 is a lost whistle.
- The entity 7 reads the position of the user and compares it with fixed limits. `FORESTS` has these limits. The ChocoZiner shows the chicobos of the place, or hides them if they are already there. One variable counts them, and the user can only talk to the last one.
- The solutions come from a search in all the states of this script. They are the shortest ones, except in `cwwood7`. There, the third place two times is the solution of the hint of the game ("4 bottles, 1 ball"). A different third step is shorter, but its place is very small.
- Only the ChocoZiner in the last place, with the value 64, gives the items and sets the value 128. When the user enters a forest, each value from 2 to 127 goes back to 2.
- In a forest with the value 128, the chocobo is visible, and the user can ride it.
- `cwwood4` compares the six variables with 128. If all of them are complete, the scene of the chocobos occurs (variable 619), and then the chicobo gives the card 81.
- The scripts of the six languages have the same limits. The Japanese version uses a different button for the whistle.

These facts come from a reading of the scripts. They were not compared with a real game. The names of the forests come from the hints of the Chocoboy (message 53). In the Japanese names, the font does not give the letters 孤独, 遊 and 囲: they come from the meaning of the names in the other languages.

`chocobo-routes.mts` finds the way of a chocobo from each of the six forests to the Sanctuary, and writes `chocobo-routes.json`. The code of the world map (root file 26, load address `0x80098000`) proves it:

- The byte 15 of each triangle of the map tells who can go on it: `0x80` a person, `0x40` a car, `0x20` the Garden (vehicle 48) and `0x10` a chocobo (vehicle 49). The functions `0x800a2d50` and `0x800a45d8` examine it.
- The scripts of the forests set the vehicle 49 when the user leaves on a chocobo.
- The sea near the coast (grounds 32 and 33) has `0x30`, and the deep sea (ground 34) has only `0x20`. So a chocobo can cross the shallow sea.
- Between two triangles with a ground of 6 or more, the difference in height must be less than 200.
- The sides of the walls and of the cliffs are triangles without `0x10`. They are almost vertical, so on the map they are thinner than a cell of the search. The tool closes each cell that they touch, at their height. Without this rule, the way goes over the wall of Esthar (ground 29). The line between two points also must not touch a closed cell.

The position of an entrance is the middle of its model in its segment of the map. One segment can have two entrances: segment 150 has the Roaming Forest and a part of Trabia Garden. The scripts of the entrances (section 7 of the map file) then compare the position of the user in the segment: `0xff0f` and `0xff11` are the largest and the smallest x, `0xff10` and `0xff12` are the largest and the smallest y. `mapEntrances` in `world-map.mts` uses only the models inside these limits.

With these rules, a chocobo can go from each of the six forests to the Sanctuary. The site shows the six ways. The result is the same on the discs of the six languages. A way across the edge of the map is not shorter. No person played the ways in a real game.

## Data of the site

`site.mts` makes the enemy data, the 3D models, the portraits and the names that the site uses, from the files in `output`:

```bash
node tools/datamine/site.mts
```

It writes `src/data/editions/*.json`, `src/data/chocobo-routes.json`, `src/data/enemies.json`, `src/data/enemy-places.json`, `src/data/zones.json`, `src/data/points.json`, `src/data/map.json`, `src/data/scenes.json`, `src/data/story.json`, `src/data/items.json`, `src/data/shops.json`, `src/data/gifts.json`, `src/data/cards.json`, `src/data/card-shapes.json`, `src/data/chocobo-forests.json`, `src/data/guardian-forces.json`, `src/data/character-stats.json`, `src/i18n/names/*.json`, `public/models/enemies/*.glb`, `public/models/guardian-forces/*.glb` and `public/portraits/*.png`. A unit test fails if these files are not up to date.

`src/data` has the data of the Spanish discs, and `src/data/editions/<language>.json` has the differences of each language: the values, and the names of the images and of the 3D models that have their own version. `site.mts` runs one process for each language and compares the results. `src/logic/edition.ts` changes the data of the site when the language changes. The different files are in a folder of the language, for example `public/pictures/ja` and `public/models/ja`. The thumbnails of the zones have the Spanish pictures in all the languages, because the texts of the signs are not visible in their size.

`remastered-shapes.json` has the numbers of the cards and the marks +1 and -1 of Final Fantasy VIII Remastered, in the form of `card-shapes.json`. They are not from a disc: they come from one official screenshot of the Steam store (application 1026680). This screenshot does not have the number 6, so its shape is the 9 turned by 180°.

`thumbnails.mts` draws `public/models/thumbnails.webp`, `public/models/guardian-forces.webp`, `public/models/characters.webp` and `public/models/players.webp` (the card players) from the 3D models, with the viewer of the site in the browser of Playwright. Each one has a version for the screens with 1, 2 and 3 pixels in each CSS pixel: `-1x`, `-2x` and the name without a suffix. `public/models/ja` has the versions with the models of the Japanese discs. Run it after `site.mts` when the enemies or their models change. A unit test compares only the size of the image.

`pictures.mts` makes the images in `public/pictures` from `output/pictures`, also in the browser of Playwright: each picture, the world map and one image each for the thumbnails of the zones, the weapons and the cards, and the back of the cards and the board of the card game. The frames of the cards on the disc are too small for large screens, so `card-frames.mts` removes them from the pictures and draws new ones in `card-frames.webp`. `card-board.mts` draws the board of the match simulator, which is not from the disc: a green felt mat with printed lines, and a square one for narrow screens. They are SVG images, and their filters compute the fibers of the felt. `card-symbols.mts` makes `card-symbols.webp`: the symbols of the elements and the middle of the nine cells of the board, with which the site reads a picture of a match. `extract.mts` must run first for all the regions, because Git ignores its pictures, and then `site.mts`, which selects the pictures of each language. The images are WebP files. The world map, the frames of the cards and the cards also have AVIF files, which are smaller. The site uses one image for each level of cards (`cards/1.avif`), so a page loads only the levels that it shows. The site reads the pixels of `cards.webp`, which has all the cards, to import a picture of a match. A unit test compares the names and the sizes of the images.

Each picture and the world map have smaller versions in folders with their height, for example `public/pictures/144`. `src/logic/image-versions.ts` has the heights, and the site gives these versions to the browser in `srcset`. The images with many small pictures are backgrounds, so the styles use `image-set()` for their versions. The cards (64 × 64 pixels) and the portraits (32 × 48 pixels) have only one version, because the site never shows them smaller than on the disc.

- `item-sources.mts` has the shops, the persons and the places that give items: the field and the periods. The scripts of the discs are the source of these data. `site-items.mts` joins them with the prices, the refinements and the weapons, and makes `items.json`, `shops.json` and `gifts.json`. `site.mts` also makes a 3D model for each of these persons and for each card player in `public/models/characters`, with `characters.mts`.
- `enemy-places.mts` finds the zones and the parts of the story in which each enemy appears in random battles. `random-battles.mts` gives the story values of each field with random battles: the scripts start them with the instruction `0x6b` and stop them with `0x6c`. A field without these instructions always has battles. In Balamb Garden, the variable 479 also starts and stops them.
- The filter **Available** of the items uses the shops, the enemies, the gifts and the refinements whose ability and first thing the player can have. `thingsAt` in `src/logic/spell-sources.ts` calculates it, also for several refinements one after the other.
- `site-guardian-forces.mts` has the ways to get each Guardian Force. A unit test compares them with the scripts. `src/logic/availability.ts` calculates the first story value of each item, spell, card, Guardian Force and ability, with the refinements. It assumes that the player learns an ability when the Guardian Force or the item is available.
- The site does not show the enemies that the player can never select.
- `appearances` has the first story value of each level code of the enemy.
- `encounter` is the type of an enemy that the player cannot always find in a random battle:
  - `story`: the player can meet it several times, but only in parts of the story. Its random battles are only in fields that disc 4 does not have, or it is in `REPEATED_ENEMIES` of `availability.mts`. That list comes from the scripts that start its battles, which were read by hand.
  - `optional`: a boss that the player can miss. It is in `OPTIONAL_BOSSES` of `availability.mts`, with the reason. A unit test makes sure that no script of its field sets a later story value.
- `periods` are the parts of the story with the enemy: the first story value, and the first value after the part. They come from `PERIODS` and `LAST_RULES` of `availability.mts`. When no script proves an earlier end, it is the start of the first disc that does not have the fields of the enemy.
  - `boss`: only a script starts its battles, and each one occurs one time.

## Story points

`src/data/story.json` has the story values that add an enemy, and the start of each disc. A value that changes only the party or the levels of the enemies is not a story point. If the party changes between a point and the next one, the site asks the player for the party.

`battles` has the first story value of each battle in the conditions of the scripts. `isOpen` is for the battles that the player can also find later. They are in `OPEN_BATTLES` of `availability.mts`, a decision of the author.

Some enemies have their own attack for a spell of the player, with the same name and a different power. In the scripts of the site, such an attack is the spell, so its name has a link.

`DRAW_POINT_RULES` of `availability.mts` has the fields that open before their battles. The islands and the region of Winhill use the value at which the Garden can travel (750), because the discs do not prove that the player can go there on foot.

The first story value of a field in `fields.json` is frequently too low. Thus `availability.mts` has a table with the first story value of each group of battles. Each rule has a proof, and a unit test compares the proof with the extracted data:

- `event`: a script of the field sets the story to this value.
- `entrance`: the world map opens the entrance to the field at this value.
- `item`: a script gives the item that starts the battle.
- `disc`: the disc starts at this value.
- `estimate`: the discs do not prove the value.

`PARTIES` in the same file has the members that can be together in a battle in each part of the story. It comes from the scripts that change the party (opcodes `ADDPARTY`, `SUBPARTY`, `SETPARTY`, `ADDMEMBER` and `SUBMEMBER`) and from the scripts that let the player change it (`PHSENABLE`, `PHSPOWER` and `MENUPHS`). The site uses it only for the level of the enemies, so it does not have the parts without battles.

Limits of the proofs:

- The proof of a party is that its event occurs at this value. The author read the members from the scripts, and no test compares them.
- The proof is that the event occurs at this value. The link between the event and the battles of an area is a decision of the author.
- The value of each region of the world map is the event that gives access to it: the arrival in Galbadia (315), the mobile Garden (750) or Esthar (1750). The discs prove the events, but the tool does not calculate the paths on the map.
- The places that need the Ragnarok (3500) are estimates.
- No table or script that the tool reads has the battle of the Jumbo Cactuar (712). Its place is an estimate.

## Zones, draw points and map

A zone is a place name of the game. A zone of the map has squares of the world map, and the other zones have fields. `places.mts` finds them, and `site-places.mts` writes them for the site.

- `periods` are the parts of the story in which the player can go to a zone. `ZONE_RULES` of `places.mts` has them, with their proofs. When no script proves an earlier end, it is the start of the first disc that does not have the fields of the zone.
- A draw point is open only while its zone is open.
- A draw point is hidden if its script calls the function `0x155` with the argument 0. Then the player needs the ability Move-Find.
- The position of a draw point and of an exit on a picture comes from the scripts, the walk mesh and the camera of the field.
- The enemies of a region with `later` change after the story value 3150, but not on the rock.

The site does not include the zones 108 (`domt6_1`) and 144 (`gfcar1`), because the game does not use them. No door and no script goes to them, except the test field `test2`, which goes to the zone 108.

The discs do not prove these data:

- The draw points of the world map are always invisible.
- The positions of the entrances with `isApproximate`: Balamb Garden, the missile base and the Great Salt Lake.
- The zones of the fields without a name. `UNNAMED_FIELDS` of `places.mts` uses the zone of the fields next to them.

## 3D model of the world

`terrain.mts` converts the 3D model of the world map for the site. It reads the disc, and not the files in `output`:

```bash
node tools/datamine/terrain.mts <folder with the discs>
```

It writes these files, and the heights of the marks of the map in `src/data/heights.json`. Run it after `site.mts` when the positions of the zones or of the points change:

| File in `public/terrain` | Contents                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------- |
| `0.bin` to `47.bin`      | The triangles of each part of the map, in 8 columns and 6 rows, without the sea.                  |
| `indexes.bin`            | The textures of the ground, the beaches and the roads, with one number of a color for each point. |
| `palettes.bin`           | The 285 palettes, with 16 colors in each one.                                                     |
| `heights.bin`            | The height of the ground at each 8 pixels of the map. The site uses it for clicks.                |

The byte 12 of a triangle selects its texture, and the flags in the byte 14 tell where it is:

- Without the flags `0x20` and `0x40`: the 4 high bits are the number of a picture of 128 × 128, and the 4 low bits are the number of a square of 32 × 32 and of its palette. The coordinates have two times the size of the picture. The first 8 textures of the section 37 have two pictures each.
- With `0x40` only: a palette of the ninth texture of the section 37, for the beaches.
- With `0x20`: one of the 13 textures of the section 38, for the roads and the rails.

All of them have the compression gzip, and the site decompresses them (`src/components/terrain-viewer.ts`).

## Exits of the pictures

The exits come from the door lines of a field and from its scripts. A script has a door if one of its entities has a line (`0x39`) and an instruction that changes the field (`0x29`, `0x2a` or `0x5c`). Some doors are out of the picture, so their marks are at its edge. An exit without a line, for example a scene of the story or an elevator with a menu, is not in the data.

## Levels of the enemies

`src/logic/levels.ts` has the formula. It comes from the code of the battle file on the disc (root file 25, offsets `0xed04` to `0xf080`), not from a wiki.

## Sources of the file formats

- [FF8 Modding Wiki](https://github.com/HobbitDur/FF8ModdingWiki)
- [Deling](https://github.com/myst6re/deling)
- [Hyne](https://github.com/myst6re/hyne)
- [OpenVIII](https://github.com/MaKiPL/OpenVIII-monogame)
