# Hisaab

**A shared-expense ledger for a flat of three.** Log who paid for what, see what each person has spent since the last settle-up, and know exactly who owes whom. The hisaab (account) is due on the **28th** and closes only when someone clears it.

Built for my own flat: three flatmates, one link, no accounts.

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Home screen: the open hisaab's spending per person and who owes whom" width="260" />
  <img src="docs/screenshots/welcome.jpg" alt="Launch pop-up: Paisa fek tamasha dekh" width="260" />
  <img src="docs/screenshots/history-dark.jpg" alt="A cleared hisaab in History, dark mode, with category breakdown" width="260" />
</p>

## What it does

- **The open hisaab at a glance.** The home screen opens on what each flatmate has paid since the last settle-up, their actual share, the flat's total, and when it's due ("Due 28 Dec" / "Overdue by 3 days").
- **Split three ways or between two.** Pick who an expense is split between. Shares are exact to the paisa (₹100 / 3 = 33.34 + 33.33 + 33.33).
- **Categories and item names.** Groceries, maintenance, food, bills, household and other, plus what it actually was ("Milk, eggs, atta").
- **Who owes whom, simplified.** Balances net out into the fewest payments. With three people that's never more than two. "Settle" records a payback in one tap.
- **Clear hisaab, whenever you're ready.** Nothing resets on its own: if settling up slips past the 28th, the totals stay put. *Clear hisaab* shows the final totals, records the pending payments, and starts a fresh hisaab. Every cleared hisaab stays in History with a category breakdown.
- **Editable history that can't be lost by accident.** Anyone can fix an entry, and each one shows who added and last edited it. Deleting only hides it: *Settings → Recently deleted* brings it back.
- **Backups.** *Settings → Backup* downloads everything (JSON) or a spreadsheet (CSV), and `npm run restore` loads a backup into a fresh database.
- **Feels like an app.** A monochrome look with one lime accent, a dark statement card for the numbers that matter, a floating tab bar, light and dark mode, "Add to Home screen" installable, refreshes when you come back to it. Every launch opens with the flat's motto: *"Paisa fek, tamasha dekh"*.
- **No accounts.** Each phone picks "who am I" once. An optional shared flat code keeps strangers out.

## How the money works

All amounts are stored as **integer paise**, never floats, so balances can't drift by fractions of a rupee.

| Concept | Rule |
|---|---|
| Split | `amount / people`, leftover paise go one each to the first people, so shares always sum to the exact amount |
| Net balance | `paid − own shares + paid back to others − received from others`; all balances sum to 0 |
| Who owes whom | Greedy match: the biggest debtor pays the biggest creditor, repeat (at most n − 1 payments) |
| Hisaab | Entries belong to the hisaab that was open when they were added; it closes only on *Clear hisaab*, in one locked transaction |
| Due date | The first 28th at least a week after the hisaab started, in India time (Vercel runs in UTC) |

This logic lives in plain TypeScript in [`src/lib`](src/lib) with unit tests covering uneven splits, month and year boundaries, February, the UTC/IST edge at midnight, and that every balance clears.

## Tech

- **Next.js 16** (App Router, Server Components, Server Actions, Cache Components with streaming)
- **TypeScript**, **Tailwind CSS v4**
- **PostgreSQL** via **Drizzle ORM**: Neon in production, **PGlite** (Postgres compiled to WebAssembly) locally, so development needs no database install
- **Zod** validation on every server action, with database `CHECK` constraints as the last line of defence
- **Vitest** for the ledger maths, **GitHub Actions** CI (lint, typecheck, test, build)

```
src/
  app/            routes (home, add, expense/[id], settle, clear, history, settings, setup, who, unlock, api/backup)
    actions.ts    every write: validated, transactional, then revalidates
  components/     UI (forms are client components; lists and summaries render on the server)
  db/             schema, Postgres/PGlite connection
  lib/            money, dates and due dates, hisaab periods, ledger maths, data queries, viewer/cookie gate
drizzle/          SQL migrations
scripts/          migrate (runs on deploy), restore (backup → empty database), seed:demo (local sample data)
```

## Run it locally

Needs Node 20+.

```bash
npm install
npm run dev            # http://localhost:3000
```

The first visit asks for the three names. Data lives in `./.data` (git-ignored).

```bash
npm run seed:demo      # optional: wipe local data and load a cleared + an open hisaab (stop dev first)
npm test               # ledger, cycle and money tests
npm run lint && npm run typecheck && npm run build
```

## Deploy (free)

1. Import this repo into [Vercel](https://vercel.com/new).
2. In the project's **Storage** tab, create a **Neon Postgres** database and connect it. This sets `DATABASE_URL`.
3. Optional: add a `FLAT_PIN` environment variable to lock the app behind a flat code.
4. Deploy. `npm run build` applies the database migrations, then builds.

Share the URL with your flatmates. Each one opens it, picks their name, and adds it to their home screen.

## Backup and restore

- Data lives in Postgres (Neon), not on anyone's phone. Clearing a phone's browser data only means picking your name again.
- *Settings → Backup* downloads a full JSON copy at any time.
- For automatic copies, a scheduled GitHub Action in a separate **private** repo can dump the database nightly to dated JSON files in the same format (needs `DATABASE_URL` as an Actions secret).
- To restore, into an **empty** database only (it refuses to overwrite one that has data):

```bash
DATABASE_URL=<empty database> npm run restore -- hisaab-backup.json
npm run restore -- hisaab-backup.json --local .data/restored   # or inspect it locally
```

## Design decisions

- **Integer paise.** Float maths on money eventually shows ₹0.01 errors. Integers make every split and balance exact and testable.
- **Hisaabs close by hand, balances are lifetime.** The 28th is a due date, not a reset: a late settle-up never wipes the totals. Balances run across hisaabs, so anything not paid back carries over.
- **Soft deletes.** Rows are never hard-deleted from the app; `deleted_at` hides them and Recently deleted restores them. An open link can't destroy history.
- **Totals summed in SQL.** "Who owes whom" uses `SUM … GROUP BY` instead of loading every row, so it stays fast as the history grows.
- **No accounts.** Three people sharing one ledger don't need passwords. A cookie remembers who is on each phone. The optional `FLAT_PIN` is stored only as a hash in the cookie, and every server action re-checks it because actions can be called directly.
- **PGlite for development.** Same SQL dialect and migrations as production, with zero setup.

## License

MIT
