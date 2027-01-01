# 🎮 Final Fantasy VIII Utils

This website is a reference for Final Fantasy VIII. You can use it in English, Spanish, French, German, Italian and Japanese. A change of the language keeps the state of the page: the selection, the filters, the settings and the builds.

## ✨ Features

- **Spells**
  - **Junction builder**: junction spells to your stats and see the result.
  - **Spells list**: compare the values of all the spells and see how to get them.
  - **Best junctions**: find the best available spells for each stat.
  - **Draw points**: find all the draw points of the game.
- **Enemies**
  - **Enemies list**: see the stats, weaknesses, items, places and scripts of the enemies.
- **Items**
  - **Items list**: see what each item does and all the ways to get it.
  - **Where to buy**: see which shops sell each item.
- **Guardian Forces**
  - **Abilities**: see what each ability does and how to learn it.
  - **Guardian Forces list**: see the abilities and the affinity of each GF, and how to get it.
  - **Team builder**: give GFs, spells, abilities and weapons to your party, and share the build.
- **Triple Triad**
  - **Cards list**: see all the cards and the ways to get them.
  - **Players**: find the card players, with their cards and rules.
  - **Rules**: learn the rules with examples that you can play.
  - **Queen of Cards**: follow the steps of her quest.
  - **Match solver**: find the best plays against a rival, also from a picture of the match.
  - **Match simulator**: test plays on a free board.
- **World**
  - **Map**: explore the map of the world in 3D.
  - **Zones list**: see what each zone has and when you can go there.
  - **Chocobo forests**: solve the puzzle of each forest, with its places on the picture.
  - **Shops**: see where each shop is, what it sells and its prices.
- **Settings**
  - **Story point**: select your point in the story and hide the spoilers. The site asks for it when you first open a page or a panel with spoilers.
  - **Party levels**: enter the levels of your party to calculate the levels of the enemies.
- **Search**: find pages, spells, enemies, items and more with `/` or `Ctrl+K` (`⌘K` on a Mac).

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

If you change the rules of a match, change the three versions. This includes the goal of the user (`Goal` in `src/logic/solver-engine.ts`), which comes from the trade rule: a victory, a least score (Diff), or a card of the rival without the loss of a card (Direct). The unit tests, the development server and the build compile `assembly/` to `src/logic/duel.wasm` at the start, if it changed. Git ignores this file. The unit tests compare WebAssembly with the reference, and a browser test compares the graphics card with WebAssembly.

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
