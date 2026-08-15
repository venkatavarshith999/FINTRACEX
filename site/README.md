# FinTraceX — Standalone Website

**Detect. Connect. Predict.** — AI-powered real-time financial fraud & risk intelligence platform.

This is a **zero-build** static website: React, Recharts, D3, and Lucide icons load from a CDN
at runtime via an import map, and JSX is transpiled in-browser by Babel Standalone. There is
no `npm install` step.

## Run it

Browsers block ES module imports under the `file://` protocol, so don't just double-click
`index.html` — serve it over local http instead:

```bash
python3 serve.py
# then open http://localhost:8080
```

Any other static server works too (`npx serve .`, VS Code "Live Server", etc.) — the only
requirement is **an internet connection**, since React/Recharts/D3/Lucide load from `esm.sh`
and Tailwind loads from `cdn.tailwindcss.com` at runtime.

## Sign in

The login screen simulates a Firebase Authentication flow (email/password + Google button).
Demo accounts:

| Email | Password | Role |
|---|---|---|
| `investigator@fintracex.demo` | `demo1234` | INVESTIGATOR |
| `admin@fintracex.demo` | `demo1234` | ADMIN |

## What's real vs. simulated in this build

Every page, chart, graph, and workflow is live and clickable, running against a deterministic
synthetic dataset generated in your browser (accounts, transactions, a seeded fraud ring, live
streaming, the coordinated-fraud simulation, Fraud DNA, Geo Intelligence, investigations, etc).

**The AI Investigation Summary is a real, live call** — per Solution Document section 4.4, "AI
Summary" now sends the flagged transaction's evidence to `backend/main.py` (FastAPI), which:

1. Retrieves the relevant fraud-typology snippets from a small local corpus (keyword-weighted
   retrieval — the honest, lightweight version of the RAG store described in the solution doc)
2. Sends those snippets plus the transaction's actual signals/graph context to Claude
3. Returns structured JSON — `risk_category`, `plain_english_reason`, `confidence`,
   `contributing_signals` — exactly the shape the solution document specifies

Run the backend (see below) and the modal shows a real, grounded model explanation with a
"live Claude call" note and which typology entries it was grounded in. Without the backend
running, or without `ANTHROPIC_API_KEY` set, it degrades gracefully to a deterministic fallback
summary — clearly labeled as such in the UI — so the page never breaks.

What still doesn't run live, because it requires infrastructure beyond a 24-hour build:

- **No live transaction database** — accounts/transactions live in React state for the session
  and reset on refresh; there's no PostgreSQL behind the dashboard pages yet.
- **No real Firebase project** — sign-in is simulated against the two demo accounts above, in
  the exact shape a real Firebase → FastAPI token-verification flow would take.
- **Detection engine (Isolation Forest / Louvain) runs as scripted logic in the frontend**, not
  as the actual scikit-learn/NetworkX pipeline from section 4.3 — only the LLM+RAG layer is wired
  to real infrastructure so far.

## Running the real backend

```bash
cd backend
pip install -r requirements.txt
export ANTHROPIC_API_KEY=sk-ant-...      # optional: without it, the backend still runs
                                          # and returns the deterministic fallback
export CLAUDE_MODEL=claude-sonnet-5      # optional, this is the default
uvicorn main:app --reload --port 8000
```

Then serve the frontend as usual (`python3 serve.py`) and open an alert's "AI Summary" — it
calls `http://localhost:8000/api/explain` automatically. Check `GET /api/health` to confirm
whether a key is configured.

## File structure

```
index.html    — HTML shell: Tailwind CDN, import map, Babel Standalone, boot loader
app.jsx       — the entire application (single file, ~1800 lines)
serve.py      — zero-dependency local static server
```

## Design

Light-first premium FinTech UI (white/off-white surfaces, indigo primary, green/amber/orange/red
risk tiers) for the product itself; a dark, custom-branded network-graphic login screen.

---
Synthetic Demo Data — FinTraceX does not connect to any real banking system.
