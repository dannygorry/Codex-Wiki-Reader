# Codex data bundles

Prebuilt game bundles for the Codex app, downloaded by `pnpm fetch-bundle` on the main branch.
This branch holds data only; the code lives on the development branch.

| File                          | What it is                                       |
| ----------------------------- | ------------------------------------------------ |
| `warframe/latest.db.gz`       | Full Warframe bundle (gzip-compressed SQLite)    |
| `warframe/latest.report.json` | Sync report: item counts, items without articles |

Article text comes from the [WARFRAME Wiki](https://wiki.warframe.com) under
[CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/); the app credits and links the
source page on every article. Item data from [WFCD](https://github.com/WFCD/warframe-items) (MIT).
Game content and artwork © Digital Extremes; the bundle stores image links only, no images.
