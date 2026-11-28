# Hisaab

**A shared-expense ledger for a flat of three.** Log who paid for what, see what each person has spent this month, and know exactly who owes whom. The month's hisaab (account) closes on the **28th**.

Built for my own flat: three flatmates, one link, no accounts.

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Home screen: this month's spending per person and who owes whom" width="260" />
  <img src="docs/screenshots/add-expense-dark.jpg" alt="Add expense form in dark mode" width="260" />
  <img src="docs/screenshots/months.jpg" alt="Past month with category breakdown" width="260" />
</p>

## What it does

- **This month at a glance.** The home screen opens on what each flatmate has paid from the 28th to today, their actual share, and the flat's total.
- **Split three ways or between two.** Pick who an expense is split between. Shares are exact to the paisa (₹100 / 3 = 33.34 + 33.33 + 33.33).
- **Categories and item names.** Groceries, maintenance, food, bills, household and other, plus what it actually was ("Milk, eggs, atta").
- **Who owes whom, simplified.** Balances net out into the fewest payments. With three people that's never more than two. "Settle" records a payback in one tap.
- **Months that run 28th to 27th.** Browse any past month with a category breakdown. Unpaid balances carry over, so nothing is lost at month end.
- **Editable history with an audit trail.** Anyone can fix or delete an entry, and each one shows who added and last edited it.
- **Feels like an app.** Mobile-first, light and dark mode, "Add to Home screen" installable, refreshes when you come back to it. Every launch opens with the flat's motto: *"Paisa fek, tamasha dekh"*.
- **No accounts.** Each phone picks "who am I" once. An optional shared flat code keeps strangers out.

## How the money works

All amounts are stored as **integer paise**, never floats, so balances can't drift by fractions of a rupee.

| Concept | Rule |
|---|---|
| Split | `amount / people`, leftover paise go one each to the first people, so shares always sum to the exact amount |
| Net balance | `paid − own shares + paid back to others − received from others`; all balances sum to 0 |
| Who owes whom | Greedy match: the biggest debtor pays the biggest creditor, repeat (at most n − 1 payments) |
| Month | The cycle containing a date starts on the most recent 28th, in India time (Vercel runs in UTC) |

This logic lives in plain TypeScript in [`src/lib`](src/lib) with unit tests covering uneven splits, month and year boundaries, February, the UTC/IST edge at midnight, and that every balance clears.

## Tech

- **Next.js 16** (App Router, Server Components, Server Actions, Cache Components with streaming)
- **TypeScript**, **Tailwind CSS v4**
- **PostgreSQL** via **Drizzle ORM**: Neon in production, **PGlite** (Postgres compiled to WebAssembly) locally, so development needs no database install
- **Zod** validation on every server action, with database `CHECK` constraints as the last line of defence
- **Vitest** for the ledger maths, **GitHub Actions** CI (lint, typecheck, test, build)

```
src/
  app/            routes (home, add, expense/[id], settle, history, settings, setup, who, unlock)
    actions.ts    every write: validated, transactional, then revalidates
  components/     UI (forms are client components; lists and summaries render on the server)
  db/             schema, Postgres/PGlite connection
  lib/            money, cycle (28th-to-27th), ledger maths, data queries, viewer/cookie gate
drizzle/          SQL migrations
scripts/          migrate (runs on deploy), seed:demo (local sample data)
```

## Run it locally

Needs Node 20+.

```bash
npm install
npm run dev            # http://localhost:3000
```

The first visit asks for the three names. Data lives in `./.data` (git-ignored).

```bash
npm run seed:demo      # optional: wipe local data and load two sample months (stop dev first)
npm test               # ledger, cycle and money tests
npm run lint && npm run typecheck && npm run build
```

## Deploy (free)

1. Import this repo into [Vercel](https://vercel.com/new).
2. In the project's **Storage** tab, create a **Neon Postgres** database and connect it. This sets `DATABASE_URL`.
3. Optional: add a `FLAT_PIN` environment variable to lock the app behind a flat code.
4. Deploy. `npm run build` applies the database migrations, then builds.

Share the URL with your flatmates. Each one opens it, picks their name, and adds it to their home screen.

## Design decisions

- **Integer paise.** Float maths on money eventually shows ₹0.01 errors. Integers make every split and balance exact and testable.
- **Balances are lifetime, months are views.** The 28th is when the flat settles, not when debts reset. Running balances mean an unpaid amount simply shows up next month instead of being lost.
- **Totals summed in SQL.** "Who owes whom" uses `SUM … GROUP BY` instead of loading every row, so it stays fast as the history grows.
- **No accounts.** Three people sharing one ledger don't need passwords. A cookie remembers who is on each phone. The optional `FLAT_PIN` is stored only as a hash in the cookie, and every server action re-checks it because actions can be called directly.
- **PGlite for development.** Same SQL dialect and migrations as production, with zero setup.

## License

MIT
