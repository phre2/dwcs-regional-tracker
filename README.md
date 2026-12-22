# Regional Champions & DWCS — UFC Record Tracker

An interactive web dashboard tracking the UFC performance of MMA regional champions compared to Dana White's Contender Series (DWCS) contract winners.

- **Live App:** https://phre2.github.io/dwcs-regional-tracker/
- **Repository:** https://github.com/phre2/dwcs-regional-tracker

## Overview

- **Live Google Sheets Sync:** Automatically fetches up-to-date fighter records, promotion/season aggregates, and UFC roster statuses from the live dataset.
- **Record & Win % Tracking:** Aggregates UFC `W-L-D (NC)` records with Win Percentage calculated as `Wins / (Wins + Losses + Draws)` (excluding No Contests) across four fighter statuses (`Active in UFC`, `UFC Champion / Ex-Champion (Active)`, `Former UFC Champion (Inactive)`, `No Longer in UFC`).
- **Interactive Exploration:** Instant fighter search, promotion/season dropdowns, status filter pills, sortable columns, shareable URL filters, and dual `Clean White` / `AMOLED Dark` themes.
- **Chart Generator:** Built-in 2x Retina PNG chart exporter supporting `Compare Promotions` / `Compare Seasons` and `Single Promotion` / `Single Season` fighter charts, `Active UFC Only` and `UFC Champions Only` data filters, and quick-select threshold presets.

## Credits & Community Data

- **Created & maintained by:** [@phre](https://x.com/phre)
- **Contributors:** [@wichelanlego](https://x.com/wichelanlego), [@MunchkinMMA](https://x.com/MunchkinMMA)
- **Contribute Data:** Want to add a promotion or suggest a record fix? [Contribute via the open Community Sheet](https://docs.google.com/spreadsheets/d/1oXsW-hUrdzHqYaIGYyDUzhkQaXLMEkqKayUXblVkoXk/edit?usp=drivesdk).

## License

- **Source Code:** Licensed under the **PolyForm Noncommercial License 1.0.0** (see [`./LICENSE`](./LICENSE) and https://polyformproject.org/licenses/noncommercial/1.0.0) — free for personal and noncommercial use only; commercial use requires separate permission from `@phre`.
- **Original Brand Graphics:** Original project visual assets (`icon.png`, `header-v2.jpg`, as well as legacy branding files `header.jpg`, `header.png`, `icon.jpeg`, and `icon_old.png` present in the repository; active site assets are `icon.png` and `header-v2.jpg`) are licensed under **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)** (https://creativecommons.org/licenses/by-nc-sa/4.0/).
- **Third-Party Rights:** All third-party trademarks, brand names, league/promotion names (including UFC, Dana White's Contender Series / DWCS, and regional MMA promotions), fighter names, and underlying publicly sourced fight/event data remain the property of their respective owners.
