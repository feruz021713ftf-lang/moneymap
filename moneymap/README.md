# MoneyMap — Personal Finance Platform

**Your Money. Your Future. Your Control.**

Professional personal finance web application built with vanilla HTML, CSS, and JavaScript.

## Features

- **Dashboard** — Balance, income, expenses, savings overview with charts
- **Transactions** — Full CRUD with categories, search, filters, sorting
- **Budgets** — Category limits with progress bars and warnings
- **Savings Goals** — Track progress toward financial targets
- **Analytics** — Weekly / monthly / yearly breakdowns
- **AI Advisor** — Rule-based smart financial insights
- **Subscriptions** — Recurring payment tracking
- **Debts** — Lent / borrowed money management
- **Reports** — PDF & CSV export
- **Settings** — Uzbek / English, Dark / Light theme, data import/export

## Tech Stack

- HTML5, CSS3, Vanilla JS (ES6 modules)
- Chart.js — charts
- Lucide Icons
- jsPDF — PDF export
- SheetJS (XLSX) — available for spreadsheet export
- LocalStorage — data persistence

## Currency

All amounts are in **Uzbekistani Som (UZS)** only.  
Format example: `1 250 000 so'm`

## How to Run

1. Extract the zip
2. Open `index.html` in a modern browser  
   **OR** serve with a local server:

```bash
# Python
python -m http.server 8080

# Node
npx serve .
```

3. Open `http://localhost:8080`

> Note: ES modules require either a local server or certain browser settings when opening `file://` directly. Using a local server is recommended.
>
> In VS Code, if Live Server opens a folder listing, open the outer `MoneyMap` folder and launch its `index.html`; it forwards to the application entry point.

## First Launch

On first visit you will see an onboarding screen:
- **Start with demo data** — loads sample transactions, budgets, goals
- **Start fresh** — empty workspace

## Languages

- Oʻzbek (uz)
- English (en)

Switch from the sidebar footer or Settings page.

## Themes

- Dark (default)
- Light

Toggle from the sidebar or Settings.

## Data

All data is stored in the browser's **LocalStorage**.  
Nothing is sent to any server.

- Export: Settings → Export Data (JSON)
- Import: Settings → Import Data
- Clear: Settings → Clear All Data

## Project Structure

```
moneymap/
├── index.html
├── README.md
└── assets/
    ├── css/
    │   ├── main.css
    │   ├── components.css
    │   └── responsive.css
    └── js/
        ├── app.js
        ├── router.js
        ├── state.js
        ├── storage.js
        ├── utils.js
        ├── translations.js
        ├── components/
        │   └── ui.js
        ├── pages/
        │   └── pages.js
        └── services/
            ├── insights.js
            └── reports.js
```

## Browser Support

Chrome, Firefox, Safari, Edge (latest versions).

---

MoneyMap v1.0.0
