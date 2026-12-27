# Portfolio Rebalancer

A fast, private, offline-ready portfolio rebalancing calculator for phones, tablets, and desktops. Enter current market values, target weights, and optional cash contributions or withdrawals to get exact **buy-only** (water-filling) or **buy & sell** trade amounts — with zero brokerage logins, ads, or server uploads.

Planned GitHub Pages URL (pending GH publisher release): `https://peterkuo.github.io/rebalance-calc/` · [All Web Apps](https://peterkuo.github.io/webApps/)

## Features

- **Buy-only water-filling mode**: allocates new cash strictly to the most underweight assets so you minimize drift without triggering taxable sales. Negative cash flow automatically switches to sell-only withdrawal trimming.
- **Buy & sell mode**: computes exact target trades to bring every holding back to its target weight.
- **Zero-sell exact balance insight**: shows how much extra cash is needed to reach exact targets without selling.
- **Multi-currency formatting & example portfolios**: supports USD, TWD, EUR, JPY, GBP, CAD, AUD, SGD, HKD, KRW, and CNY (zero-decimal rounding for TWD/JPY/KRW), plus 4 ready-to-try presets.
- **Trade options**: optional minimum trade threshold and unit price input for whole-share floor estimates (preventing overspending).
- **Local backup & sharing**: auto-saves in `localStorage` with one-click **Export JSON** / **Import JSON**, 5-second **Undo** for destructive edits, and readable **Copy trade plan** / **Share summary**.
- **Privacy & offline**: 100% client-side, zero runtime CDN dependencies, installable PWA, and downloadable standalone HTML.

## Beta status

This release is **`v001 · Beta`**. The interface currently ships in English (`en`) and Traditional Chinese (`zh-TW`). All 18 localized names are prepared in `tools/directory-names.json` for the shared public directory. Additional UI locales and formal Persona QA are planned before removing the Beta label.

## Disclaimer

This tool is for planning and estimation only and does not constitute financial, tax, or investment advice. Always verify tickers, prices, fees, and exchange rates with your broker before placing orders.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/rebalance-calc/`. It excludes URL parameters, fragments, holdings, and calculations. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release when opened or reloaded. Installed home-screen apps keep a separate copy and update only when you choose **? → Check for updates and install**.

With the page focused, press `Ctrl+S` / `⌘S` or use **? → Download offline HTML** to save a fixed standalone copy that never updates itself.

For iPhone and iPad, open in Safari and tap **Share → Add to Home Screen**. For Android, open in Chrome and tap **⋮ → Install** or **Add to Home screen**.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
