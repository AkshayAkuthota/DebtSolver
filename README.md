# DebtSolver — Full-stack Debt Settlement Optimizer

DebtSolver simplifies group debts. Enter the original payments between people, calculate each person's net balance, and use a greedy Max Binary Heap algorithm to create a smaller payment plan.

## Features

- Create a group of 1–100 people.
- Add, combine and remove transactions.
- Original and optimized transaction graphs using vis-network.
- Net balance calculation and greedy Max Binary Heap settlement.
- Dashboard summary and payment plan.
- Gemini AI explanation endpoint (optional).
- PostgreSQL settlement history (optional but recommended).
- Download a text settlement report.
- Responsive interface.

## Tech stack

- Frontend: HTML, CSS, Bootstrap, JavaScript, vis-network
- Backend: Node.js, Express.js
- Algorithm: Max Binary Heap / Priority Queue
- Database: PostgreSQL
- AI: Gemini API (server-side key)

## Requirements

- Node.js 18 or later
- PostgreSQL (for saved history)
- Gemini API key (only for AI explanations)

## 1. Install dependencies

Open a terminal in this project folder:

```bash
npm install
```

## 2. Configure environment variables

Copy `.env.example` to `.env` and edit the values:

```bash
cp .env.example .env
```

Set your PostgreSQL connection string:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/debtsolver
DATABASE_SSL=false
```

For AI, add your Gemini key:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.0-flash
```

Get a key from Google AI Studio: https://aistudio.google.com/app/apikey

**Never put the Gemini API key in `public/script.js`, HTML, GitHub, or any frontend file.**

## 3. Create the PostgreSQL database

Create a database named `debtsolver`, then run the SQL schema:

```bash
createdb debtsolver
psql -d debtsolver -f database/schema.sql
```

Alternatively, open `database/schema.sql` in your PostgreSQL client and execute it after selecting the `debtsolver` database.

If PostgreSQL is not configured, the core debt calculator and graphs still work. Only history saving/loading will be unavailable.

## 4. Start the application

```bash
npm start
```

Open:

http://localhost:5000

For development with automatic server restart:

```bash
npm run dev
```

## How to use

1. Enter the number of people.
2. Add each original debt as **From (payer) → To (receiver)** and enter the amount.
3. Generate the original graph if you want to inspect it.
4. Click **Optimize settlement**.
5. Review net balances and optimized payments.
6. Ask AI to explain the result, save it to PostgreSQL, or download a report.

## How the algorithm works

For every transaction `from → to` of amount `A`:

- Subtract `A` from the payer's net balance.
- Add `A` to the receiver's net balance.
- A negative balance means that person must pay.
- A positive balance means that person should receive.

Two max-heaps select the largest debtor and largest creditor. The algorithm transfers the smaller of their outstanding amounts, then reinserts whichever person still has a remaining balance.

This is a greedy settlement heuristic that substantially reduces transactions in many cases. It should not be described as a proof of globally minimum transactions for every possible input.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Server, database and AI status |
| POST | `/api/settle` | Calculate optimized settlement |
| POST | `/api/ai/insights` | Generate an AI explanation |
| POST | `/api/history` | Save settlement and transactions |
| GET | `/api/history` | List the 50 most recent saved settlements |

## Important notes

- Currency is displayed in INR (₹). The calculation engine stores values in cents/paise internally to reduce floating-point errors.
- AI output is explanatory. The application algorithm, not the AI, determines actual payment amounts.
- This app is for splitting and settling group expenses. It is not a loan, credit score, or interest-rate optimizer.
- For production deployment, use a managed PostgreSQL database, set environment variables in the hosting provider, enable HTTPS, and add authentication/rate limiting before allowing multiple users.
