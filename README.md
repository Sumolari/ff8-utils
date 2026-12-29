# 🎮 Final Fantasy VIII Utils

This website is a reference for Final Fantasy VIII. You can use it in English, Spanish, French, German, Italian and Japanese. A change of the language keeps the state of the page: the selection, the filters, the settings and the builds.

## ✨ Features

- **Spells**
  - **Junction builder**: junction spells to your stats and see the result. A button releases all the spells.
  - **Spells list**: compare the values of all the spells. The icons show the ways to get each spell: enemies, draw points, refinement of items or spells, and cards that change into these items. The ways that are not possible at your story point are dim.
  - **Best junctions**: find the best spells for each stat, from the spells that you can get at the story point.
  - **Draw points**: find all the draw points of the game, with their place, visibility, amount and time in the story. The details show the point on a picture of its place or on the map. The details of a spell also show its draw points.
- **Enemies**
  - **Enemies list**: compare the stats of the enemies, and see their weaknesses, items, cards, 3D models and scripts. A script tells what the enemy does on its turn, after an attack and when it dies. A list has the zones where you can find the enemy in random battles, with the parts of the story and, on the map, the terrain. If a script has the number of a battle, a note tells its story point. The names of the characters and of the enemies have a small picture.
- **Items**
  - **Items list**: see the prices, the description and the use of each item, and all the ways to get it: shops, enemies, refinement, and persons or places. A line for each way shows the parts of the story in which you can get it. The items that you cannot get at the story point, also not with refinements, are dim.
  - **Where to buy**: a table of the items and the shops that sell them.
- **Guardian Forces**
  - **Abilities**: a table of all the abilities, in groups: junctions, battle commands, stats, character, party, GF, shops and refinement. The details show what the ability does, its points, the first story point at which you can have it, the GFs that learn it and what each one needs first, the items that teach it, and its refinements.
  - **Guardian Forces list**: see the element, the attack, the 3D model and the abilities of each GF, how and when to get it, and its affinity: the value of each character at the start, and the GFs, spells and items that change it.
  - **Team builder**: see the members of the party at the story point, and give them GFs and spells: select them, or drag them. Select the abilities that each GF learned, find those that an item teaches in a list with their effects, the number of copies of each spell, the weapon, and the level. Equip the battle commands and the passive abilities from a list with their effects. The lists of the weapons and of the abilities dim the entries that the player cannot get at the story point. While you drag a GF over a member, the page highlights the slots that it opens, and in a different color those that another GF already opens. While you drag a spell over a slot, the page shows the values that change with it, and the same for an ability. Select a full slot to empty it. The page then calculates the stats, and the elemental and status junctions, with the formulas of the game. A button suggests the distribution of the GFs that opens the most junction slots for the main team, and in the last battle also for all the members. The browser keeps the build. You can share it with a link, download it as a file, open a file, and clear it.
- **Triple Triad**
  - **Cards list**: a table or an album of all the cards, with their numbers, element and all the ways to get them. The cards that you cannot get at the story point are dim.
  - **Players**: find the card players, with their place, difficulty, cards, unique card, rules and time in the story. A dialog shows all the cards that a player can use.
  - **Rules**: an explanation of the capture, Same, Plus, Same Wall and Combo. Each rule has an example in which you drag a card to a marked cell, see the play with its movements, and restart it. A sandbox has a free board to test the rules, with the numbers that each play compares.
  - **Queen of Cards**: the quest that gives five unique cards to other players. It has the card to lose in each step, who gets the new card, how to get your card back, a suggested order in the story and the regions to which the Queen can go.
  - **Match solver**: select your five cards, the player and the cards of the rival that you know. The page finds the plays that win against all the possible hands, or else the ones with the most victories. If you select a player, it answers as in the game: with its difficulty, its preferences and its knowledge of your cards. The page then plays a match against each possible hand, and shows the margin of each percentage while it plays. WebAssembly plays the matches, and also the graphics card if the browser has WebGPU. Put the plays on the board, and the solution changes with them.
  - **Match simulator**: drag cards to the board, select the owner of each card and the active rules (Same, Plus, Same Wall and Elemental). Before you drop a card, the board shows which cards it captures, and the rule that captures each one. After the drop, the cards move as in the game. The rules and the movements follow the code of the card game on the disc.
- **World**
  - **Map**: move and enlarge the map of the world. When you are near, the map shows the 3D model of the game. It has layers for the zones, the draw points, the entrances to places and the enemies of each region.
  - **Zones list**: see the draw points, enemies, items, card players and shops of each zone, and when you can go there. If you disable the spoilers, the names and the pictures of the zones that come later stay hidden until you show them.
  - **Shops**: see where each shop is, when it is open, what it sells and the prices. The weapon shops show the items and the price of each weapon improvement.
- **Settings**
  - **Story point**: the site shows only the enemies that you can find until this point. A bar has a mark for each point and a segment for each disc. On a phone, select the disc and then the point. If you disable the spoilers, the names of the events before the selected point are visible, and the names of the other events stay hidden until you show them. A name that you show stays visible until you close the tab or press **Reset spoilers**. The details of each spell have one group for the enemies that you found earlier and one group for the enemies that come later. An enemy that comes back is in the two groups. If you disable the spoilers, the names in the second group stay hidden until you select them, also for the enemies that come back, and these enemies have no links until then. Select an enemy to open it in the enemies list. The spells that you cannot draw or refine at this point, with the levels of your party, are dim in the tables. A refinement counts only from the story point at which you can have its ability, from a GF or from an item. The site does not know if your GFs learned it. The first thing of a refinement can also come from another refinement. Clear **Count card refinement** to show the spells that you can get only from cards as not available. They are then dim, and they are not in the best junctions. The enemies that you found before, but that you cannot find at this point, are dim in the enemies list. If you disable the spoilers, the details of an enemy that you did not find yet have no name and no picture.
  - **Party levels**: enter the levels of the members that you have at that point. If the party changes before the next story point, first select your present party from the list of portraits. The site calculates the level of the enemies with the formula of the game, and shows the enemies from which you can draw each spell. In the details of an enemy, the magic, the items and the parts of the script that are out of your level range are dim. A note on the level of the enemy tells how the game selects it.
  - **Spells**: hide the spells that you do not want to see.
- **Search**: find a page, a spell, an enemy, an item, an ability, a GF, a card, a shop or a zone. The keys `/` and `Ctrl+K` (`⌘K` on a Mac) open it.

## 🚀 Start

1. Install [pnpm](https://pnpm.io). It downloads the correct version of Node.js.
2. Run these commands:

```bash
pnpm install
pnpm dev
```

## 🛠️ Commands

| Command          | Function                                |
| ---------------- | --------------------------------------- |
| `pnpm dev`       | Start the development server.           |
| `pnpm build`     | Build the site in `dist/`.              |
| `pnpm start`     | Show the built site on port 3100.       |
| `pnpm lint:fix`  | Correct the format of the code.         |
| `pnpm typecheck` | Do a check of the types.                |
| `pnpm test`      | Run the unit tests.                     |
| `pnpm test:e2e`  | Build the site and test it in Chromium. |

Other devices of the local network can open the development server with the `Network` address that `pnpm dev` shows.

The build puts a hash of the content of its folder in the name of each file of `public/`, so that a browser never shows an old file after an update. In the code, use `assetUrl()` for the address of these files. In CSS files, `url()` is sufficient. The icons (`favicon.ico`, `icon.svg` and `apple-icon.png`) keep their names, because browsers request them without a link or remember an old address.

Each page of the site is a separate JavaScript file (`src/components/pages/`), and the HTML loads only the file of its page. The browser gets the other pages and the dialogs after that, so that they open immediately.

The address of a list has its selection (for example, `#card-104`), so that the user can share it. A hidden name has only a number in the address: `hashOf` in `src/state/mentions.ts` writes it, and `mentionOf` reads it.

A link to an entry of a different page (for example, an enemy in the details of a spell) opens a dialog with the details of the entry, and does not change the page. If the mouse stays on the link, a tooltip shows the most important facts. The links are usual links to the lists: `src/components/use-navigation.ts` finds the entry in the address. A link that must go to the list has the attributes of `TO_LIST`.

Before you run the browser tests for the first time, install Chromium:

```bash
pnpm exec playwright install chromium-headless-shell
```

## 🧮 Match solver

The matches against a player of the game have three versions, which give the same results:

| File                         | Use                                                        |
| ---------------------------- | ---------------------------------------------------------- |
| `src/test/reference-game.ts` | The reference for the tests. It is easy to read, but slow. |
| `assembly/duel.ts`           | WebAssembly (AssemblyScript), for the processor.           |
| `src/logic/duel-shader.ts`   | WebGPU (WGSL), for the graphics card.                      |

If you change the rules of a match, change the three versions. The unit tests, the development server and the build compile `assembly/` to `src/logic/duel.wasm` at the start, if it changed. Git ignores this file. The unit tests compare WebAssembly with the reference, and a browser test compares the graphics card with WebAssembly.

The page also compares the first matches of the graphics card with WebAssembly. If they are different, or if the graphics card is slow or fails, only the processor continues.

## 📦 Deployment

1. Run `pnpm build`.
2. Copy `dist/` to the web server.
3. Configure the web server:
   - Remove `.html` from the paths. For example, `/en/about` shows `/en/about.html`.
   - Use the redirects and the headers in `release.json`.
   - Redirect `/` to the language of the browser.

## 📄 License

This project has the [MIT license](LICENSE).
