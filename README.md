# ARBITER BOTS

A responsive multi-page static website for the ARBITER BOTS ecosystem.

## Pages
- `index.html` — Homepage
- `bots.html` — Bot ecosystem
- `economy.html` — AEMEATH BOT economy
- `leaderboard.html` — Player rankings (database integration planned)
- `cards.html` — Card collection
- `shop.html` — Event shop
- `about.html` — About
- `contact.html` — Contact

## Local preview
Open `index.html` in a browser, or serve this folder with any static file server.

## Deploy on Vercel
Import the Git repository in Vercel. Use the project root as the site root. No build command or framework preset is required; the output is the repository root.

## Data
`data.js` provides static placeholder content for economy, leaderboard, cards and shop pages. Dynamic player data, inventory and purchases are intentionally not enabled until a secure backend integration with AEMEATH BOT is implemented.

## Notes
- No secrets or API keys belong in this static repository.
- The contact form uses the visitor's email application through a `mailto:` link; it does not submit to a server.
