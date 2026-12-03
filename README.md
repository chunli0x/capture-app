# Capture Web

The mobile web app for **Capture**, a decentralized RLHF network. Humans review a vision model's outputs, consensus decides who gets paid, and a slashable stake prices every review.

**This repository is the browser front end only.** It contains no backend, no on-chain program, and no private infrastructure. It talks to the public Capture API over same-origin requests.

React, Vite and TypeScript. Phantom and Solflare connect through Solana wallet adapters on devnet. All balances, bonds and payouts are test USDC with no real value.

## Run

```sh
npm ci
npm run dev      # dev server; proxies API routes to the Capture service
npm run build    # production bundle; same-origin API requests
npm test         # Playwright
```

Vite serves from `/` in production. Google Fonts supplies Anton and Inter.

## How it works

Onboard (liveness check, then calibration) → stake a slashable USDC bond → review preference tasks (pick A or B, or rate 1–5) → settle through three-reviewer consensus. Agree with the majority and earn; dissent earns nothing; systematic disagreement warns, then slashes the bond. "Can't tell" is always allowed and never penalized.

Agreement drives a level ladder (Scout → Pathfinder) with payout multipliers from 1.00 to 2.00. Amounts are six-decimal USDC base units.

## Honesty

Majority-preference bias is real: consensus reflects majority preference, not objective quality. Test USDC on Solana devnet: no production money, no production claims.

## Links

- [capture.fun](https://capture.fun) — the live product and safety benchmark
