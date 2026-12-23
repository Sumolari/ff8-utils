# 🎮 Final Fantasy VIII Utils

This website helps you to plan junctions in Final Fantasy VIII. You can use it in English and in Spanish.

## ✨ Features

- **Junctions builder**: junction spells to your stats and see the result.
- **All junctions**: compare the values of all the spells.
- **Best junctions**: find the best spells for each stat.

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

Before you run the browser tests for the first time, install Chromium:

```bash
pnpm exec playwright install chromium-headless-shell
```

## 📦 Deployment

1. Run `pnpm build`.
2. Copy `dist/` to the web server.
3. Configure the web server:
   - Remove `.html` from the paths. For example, `/en/about` shows `/en/about.html`.
   - Use the redirects and the headers in `release.json`.
   - Redirect `/` to the language of the browser.

## 📄 License

This project has the [MIT license](LICENSE).
