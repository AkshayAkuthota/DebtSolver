import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import { optimizeSettlement } from "./settlement.js";

dotenv.config();

const { Pool } = pg;
const app = express();
const PORT = process.env.PORT || 5000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "..", "public");

app.use(cors());
app.use(express.json({ limit: "100kb" }));
app.use(express.static(publicDir));

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false
    })
  : null;

app.get("/api/health", async (_req, res) => {
  let database = "not configured";
  if (pool) {
    try {
      await pool.query("SELECT 1");
      database = "connected";
    } catch {
      database = "connection error";
    }
  }
  res.json({ status: "ok", database, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
});

app.post("/api/settle", (req, res) => {
  try {
    const result = optimizeSettlement(req.body.personCount, req.body.transactions);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message || "Could not calculate settlement." });
  }
});

app.post("/api/ai/insights", async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: "AI is not configured. Add GEMINI_API_KEY to your .env file and restart the server."
    });
  }

  const { personCount, transactions, result, question } = req.body;
  if (!result || !Array.isArray(result.optimized) || !Array.isArray(transactions)) {
    return res.status(400).json({ error: "Please calculate a settlement before requesting AI insights." });
  }

  const safeSummary = {
    personCount,
    originalTransactions: transactions,
    netBalances: result.balances,
    optimizedTransactions: result.optimized,
    originalCount: result.originalCount,
    optimizedCount: result.optimizedCount,
    totalAmount: result.totalAmount
  };

  const prompt = `
You are DebtSolver's financial settlement explainer.
Explain only the provided group-debt settlement data. Do not invent facts, interest rates,
credit scores, legal advice, or financial products. Do not change or recalculate the actual
settlement amounts. If asked something outside the data, say what information is missing.
Use clear, beginner-friendly language. Keep the answer concise and use bullet points where useful.

Settlement data:
${JSON.stringify(safeSummary)}

User question (if any): ${String(question || "Explain this settlement and provide useful observations.").slice(0, 1000)}
`;

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 700 }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(502).json({
        error: data.error?.message || "The AI provider could not complete the request."
      });
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "").join("\n").trim();

    res.json({ answer: answer || "The AI did not return an explanation." });
  } catch (error) {
    res.status(502).json({ error: "Could not connect to the AI service. Please try again." });
  }
});

app.post("/api/history", async (req, res) => {
  if (!pool) return res.status(503).json({ error: "Database is not configured. Set DATABASE_URL in .env." });

  const { title, personCount, transactions, optimized } = req.body;
  if (!Array.isArray(transactions) || !Array.isArray(optimized)) {
    return res.status(400).json({ error: "Invalid settlement history data." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const totalAmount = transactions.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const saved = await client.query(
      `INSERT INTO settlements (title, person_count, total_amount, original_transaction_count, optimized_transaction_count)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [String(title || "Untitled settlement").slice(0, 120), personCount, totalAmount, transactions.length, optimized.length]
    );
    const settlementId = saved.rows[0].id;

    for (const item of [...transactions.map(x => ({ ...x, type: "original" })),
                        ...optimized.map(x => ({ ...x, type: "optimized" }))]) {
      await client.query(
        `INSERT INTO settlement_transactions (settlement_id, from_person, to_person, amount, transaction_type)
         VALUES ($1, $2, $3, $4, $5)`,
        [settlementId, item.from, item.to, item.amount, item.type]
      );
    }
    await client.query("COMMIT");
    res.status(201).json({ id: settlementId, message: "Settlement saved." });
  } catch (error) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: "Could not save settlement history." });
  } finally {
    client.release();
  }
});

app.get("/api/history", async (_req, res) => {
  if (!pool) return res.status(503).json({ error: "Database is not configured. Set DATABASE_URL in .env." });
  try {
    const result = await pool.query(
      `SELECT id, title, person_count, total_amount, original_transaction_count,
              optimized_transaction_count, created_at
       FROM settlements ORDER BY created_at DESC LIMIT 50`
    );
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: "Could not load settlement history." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(publicDir, "index.html")));

app.listen(PORT, () => {
  console.log(`DebtSolver running at http://localhost:${PORT}`);
});
