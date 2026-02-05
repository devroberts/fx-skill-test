const express = require("express");
const fetch = require("node-fetch");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 8001;

const cache = new Map();
const CACHE_TTL = 60000;

async function fetchWithRetry(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
}

function loadFallback() {
  const filePath = path.join(__dirname, "data", "sample_fx.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw);
}

async function getFxRates(startDate, endDate) {
  const cacheKey = `${startDate}_${endDate}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return { ...cached.data, source: "cache" };
  }

  try {
    const url = `https://api.frankfurter.dev/${startDate}..${endDate}?from=EUR&to=USD`;
    const data = await fetchWithRetry(url);
    cache.set(cacheKey, { data, ts: Date.now() });
    return { ...data, source: "api" };
  } catch (err) {
    console.error("API failed, using fallback:", err.message);
    const fallback = loadFallback();
    return { ...fallback, source: "fallback" };
  }
}

function pctChange(current, previous) {
  if (!previous || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/summary", async (req, res) => {
  try {
    const { start, end, breakdown } = req.query;

    if (!start || !end) {
      return res
        .status(400)
        .json({ error: "Missing start or end query params" });
    }

    const data = await getFxRates(start, end);
    const rates = data.rates || {};
    const dates = Object.keys(rates).sort();

    if (dates.length === 0) {
      return res.status(404).json({ error: "No rate data found" });
    }

    const daily = [];
    let prevRate = null;
    for (const date of dates) {
      const rate = rates[date]?.USD;
      const change = pctChange(rate, prevRate);
      daily.push({
        date,
        rate,
        pct_change: change !== null ? parseFloat(change.toFixed(4)) : null,
      });
      prevRate = rate;
    }

    const startRate = rates[dates[0]]?.USD;
    const endRate = rates[dates[dates.length - 1]]?.USD;
    const totalPctChange = pctChange(endRate, startRate);
    const meanRate = daily.reduce((sum, d) => sum + d.rate, 0) / daily.length;

    const totals = {
      start_rate: startRate,
      end_rate: endRate,
      total_pct_change:
        totalPctChange !== null ? parseFloat(totalPctChange.toFixed(4)) : null,
      mean_rate: parseFloat(meanRate.toFixed(4)),
    };

    const result = { source: data.source, totals };
    if (breakdown === "day") result.daily = daily;

    res.json(result);
  } catch (err) {
    console.error("Error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/pineapple", (req, res) => {
  res.json({ message: "🍍 You found the pineapple!" });
});

app.listen(PORT, () => {
  console.log(`FX service running on http://localhost:${PORT}`);
});
