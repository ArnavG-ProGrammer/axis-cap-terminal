# AxisCap

AxisCap values Indian and US companies and shows every number behind the answer. It also backtests simple trading rules with costs included, and keeps a record of a portfolio.

**Try it without an account:** https://axis-cap-terminal.vercel.app/demo

## How a company is valued

`src/lib/valuation` picks one of four models:

| Model | Used for | Starts from |
|---|---|---|
| Discounted cash flow | Most companies with positive cash flow | Free cash flow, with after-tax interest added back |
| Residual income | Banks, insurers, lenders | Book value per share and return on equity |
| Dividend discount | Property trusts, high-payout utilities | Dividend paid |
| Revenue to cash flow | Companies with thin or negative cash flow | Revenue and an assumed 20% margin in year ten |

Each result carries its inputs, a year-by-year schedule, a sensitivity grid and plain warnings. It also reports what growth rate or return on equity today's price implies. If the data cannot support a valuation, the engine says so and gives no number.

### Known limits

- Company data comes from Yahoo Finance and is not checked against filings.
- Interest rates and risk premiums in `rates.ts` are fixed assumptions with their sources beside them. Update them each quarter, along with `RATES_AS_OF`.
- Reported betas are moved a third of the way towards 1 (Blume's adjustment). A reported beta that is far off still affects the result, and the page says so.
- Interest is estimated as debt times an assumed borrowing cost. It is not read from the accounts.
- Only rupee and dollar rates exist. Other currencies use dollar rates with a warning, and a company whose shares and accounts are in different currencies gets no estimate.

## Run it

Needs Node 22 or later.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # valuation, backtest, chart, portfolio and API tests
npm run typecheck
npm run build
```

Put these in `.env.local`. Never commit that file.

| Variable | Needed | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Accounts and saved holdings |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | No | Shared cache for market data |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | No | AI summary tab |
| `RESEND_API_KEY`, `ADMIN_EMAIL` | No | Support form messages |
| `NEXT_PUBLIC_ADMIN_EMAIL` | No | Whose account sees the admin link |
| `NEXT_PUBLIC_CONTACT_EMAIL` | No | Contact address on the privacy and terms pages |
| `NEXT_PUBLIC_SITE_URL` | No | Public address, once a custom domain works |

Database tables and access rules are in `supabase_setup.sql`.

## Built with

Next.js, React, Tailwind, Supabase, Upstash Redis, Recharts and `yahoo-finance2`. Built by Arnav Goyal, who uses AI coding tools, including Claude. For learning, not investment advice.
