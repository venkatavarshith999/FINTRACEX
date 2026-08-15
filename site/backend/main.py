"""
FinTraceX backend — RAG-grounded LLM explanation service.

Implements Solution Document section 4.4 exactly:
  retrieve top-k relevant typology snippets -> feed them plus the
  transaction's actual feature values and graph context to Claude ->
  return structured JSON: risk_category, plain_english_reason,
  confidence, contributing_signals.

This is the one piece of FinTraceX that is NOT simulated: it makes a
real call to the Anthropic API, grounded by real (if lightweight)
retrieval over a local typology corpus. Everything else (accounts,
transactions, the fraud ring) is synthetic demo data generated in the
frontend — see the website's README for what's real vs. simulated.

Run:
    pip install -r requirements.txt
    export ANTHROPIC_API_KEY=sk-ant-...
    uvicorn main:app --reload --port 8000
"""

import os
import re
from typing import List, Optional

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
ANTHROPIC_MODEL = os.environ.get("CLAUDE_MODEL", "claude-sonnet-5")
ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"

app = FastAPI(title="FinTraceX RAG + LLM Explanation Service")

allowed_origins_env = os.environ.get("ALLOWED_ORIGINS", "")
allowed_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()] if allowed_origins_env else [
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# 1. RAG corpus — the fraud-typology reference from the solution document.
#    In production this would be a real vector index (ChromaDB / embeddings);
#    for a 24-hour build, keyword-weighted retrieval over a small curated
#    corpus is the pragmatic version of the same idea and is honestly labeled
#    as such in the response, never dressed up as embedding similarity.
# ---------------------------------------------------------------------------
TYPOLOGY_CORPUS = [
    {
        "id": "structuring",
        "title": "Structuring",
        "text": (
            "Structuring: repeated transfers kept just under common reporting "
            "thresholds, spread across time or across multiple accounts, "
            "specifically to avoid triggering automatic reporting."
        ),
        "keywords": ["velocity", "threshold", "structuring", "transaction velocity", "amount"],
    },
    {
        "id": "device_ip_ring",
        "title": "Device / IP ring",
        "text": (
            "Device/IP ring: multiple distinct accounts transacting from the same "
            "device or IP cluster, often moving funds circularly among "
            "themselves. Individually each transaction can look ordinary; the "
            "fraud is only visible in the shared-device graph."
        ),
        "keywords": ["network", "device", "ip", "ring", "shared", "relationship", "unrecognized device"],
    },
    {
        "id": "behavioral_anomaly",
        "title": "Behavioral anomaly",
        "text": (
            "Behavioral anomaly: a transaction amount, merchant, location, or "
            "timing that deviates sharply from an account's own historical "
            "baseline, independent of any network context."
        ),
        "keywords": ["behavioral", "deviation", "drift", "anomaly", "unusual", "location", "merchant"],
    },
    {
        "id": "coordinated_network",
        "title": "Coordinated / individually-clean fraud",
        "text": (
            "Coordinated fraud: transactions that look unremarkable in isolation "
            "but form a clear, deliberate pattern once viewed as a network — the "
            "fused network-level risk score is materially higher than any single "
            "transaction's own score."
        ),
        "keywords": ["network relationship", "coordinated", "ring", "fraud network", "collective"],
    },
    {
        "id": "false_positive_guard",
        "title": "Legitimate high-velocity behavior",
        "text": (
            "Not every high-velocity or high-volume account is fraud — a "
            "legitimate small business or frequent traveler can show elevated "
            "velocity or new locations without any device/IP or network-graph "
            "signal. Risk should only escalate when signals corroborate each "
            "other, not from a single elevated feature."
        ),
        "keywords": ["velocity", "known device", "home location", "merchant anomaly"],
    },
]


def retrieve_typology(signal_labels: List[str], is_ring: bool, top_k: int = 3) -> List[dict]:
    """Keyword-weighted retrieval: score each corpus entry by how many of its
    keywords appear (as substrings) in the alert's actual signal labels."""
    haystack = " | ".join(s.lower() for s in signal_labels)
    scored = []
    for entry in TYPOLOGY_CORPUS:
        score = sum(1 for kw in entry["keywords"] if kw in haystack)
        if entry["id"] == "coordinated_network" and is_ring:
            score += 2
        if entry["id"] == "device_ip_ring" and is_ring:
            score += 2
        scored.append((score, entry))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    top = [entry for score, entry in scored if score > 0][:top_k]
    if not top:
        # Always ground in *something* rather than calling the LLM with no context
        top = [TYPOLOGY_CORPUS[2]]
    return top


# ---------------------------------------------------------------------------
# 2. Request / response schema
# ---------------------------------------------------------------------------
class Signal(BaseModel):
    label: str
    pts: int


class ExplainRequest(BaseModel):
    accountName: str
    riskScore: int
    riskLevel: str
    signals: List[Signal]
    isRing: bool = False
    networkId: Optional[str] = None
    behavioralDrift: Optional[int] = None
    amount: Optional[float] = None
    merchant: Optional[str] = None
    location: Optional[str] = None
    device: Optional[str] = None


class ExplainResponse(BaseModel):
    risk_category: str
    plain_english_reason: str
    confidence: float
    contributing_signals: List[str]
    grounded_in: List[str]
    live: bool


def fallback_explanation(req: ExplainRequest, grounded: List[dict]) -> ExplainResponse:
    """Used only if the Anthropic API call fails (no key set, network down,
    rate limited, etc). Deterministic, not an LLM call — clearly labeled as
    such in the `live` field so the frontend can show it honestly."""
    top = sorted(req.signals, key=lambda s: s.pts, reverse=True)
    contributing = [s.label for s in top if s.pts > 0][:3]
    reason = (
        f"{req.accountName} scored {req.riskScore}/100 ({req.riskLevel} risk), "
        f"driven mainly by {', '.join(contributing).lower() or 'minor combined signals'}."
    )
    if req.isRing:
        reason += f" It is also linked to fraud network {req.networkId} through a shared device."
    return ExplainResponse(
        risk_category="Coordinated network fraud" if req.isRing else "Behavioral anomaly",
        plain_english_reason=reason,
        confidence=round(min(0.95, req.riskScore / 100 + 0.05), 2),
        contributing_signals=contributing,
        grounded_in=[g["title"] for g in grounded],
        live=False,
    )


# ---------------------------------------------------------------------------
# 3. The endpoint
# ---------------------------------------------------------------------------
@app.post("/api/explain", response_model=ExplainResponse)
async def explain(req: ExplainRequest) -> ExplainResponse:
    signal_labels = [s.label for s in req.signals]
    grounded = retrieve_typology(signal_labels, req.isRing)

    if not ANTHROPIC_API_KEY:
        return fallback_explanation(req, grounded)

    typology_text = "\n".join(f"- {g['title']}: {g['text']}" for g in grounded)
    signals_text = "\n".join(f"- {s.label}: {s.pts} pts" for s in req.signals)

    prompt = f"""You are a fraud analyst assistant inside FinTraceX. Using ONLY the retrieved \
typology reference and the transaction evidence below, explain why this account was flagged. \
Do not invent facts that are not present in the evidence. Respond with ONLY a JSON object, \
no markdown fences, no preamble, with exactly these keys: risk_category (string), \
plain_english_reason (2-3 sentences, string), confidence (number 0-1), \
contributing_signals (array of short strings).

RETRIEVED TYPOLOGY REFERENCE:
{typology_text}

TRANSACTION EVIDENCE:
Account: {req.accountName}
Risk score: {req.riskScore}/100 ({req.riskLevel})
Signals:
{signals_text}
Part of fraud network: {req.networkId if req.isRing else "no"}
Behavioral drift: {req.behavioralDrift}%
Amount: {req.amount}
Merchant: {req.merchant}
Location: {req.location}
Device: {req.device}"""

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                ANTHROPIC_URL,
                headers={
                    "x-api-key": ANTHROPIC_API_KEY,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": ANTHROPIC_MODEL,
                    "max_tokens": 400,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
        resp.raise_for_status()
        data = resp.json()
        text = "".join(
            block.get("text", "") for block in data.get("content", []) if block.get("type") == "text"
        ).strip()
        text = re.sub(r"^```(json)?|```$", "", text.strip(), flags=re.MULTILINE).strip()

        import json as _json
        parsed = _json.loads(text)

        return ExplainResponse(
            risk_category=parsed.get("risk_category", "Unclassified"),
            plain_english_reason=parsed.get("plain_english_reason", ""),
            confidence=float(parsed.get("confidence", 0.5)),
            contributing_signals=parsed.get("contributing_signals", []),
            grounded_in=[g["title"] for g in grounded],
            live=True,
        )
    except Exception:
        # Any failure (bad key, network, malformed JSON from the model) —
        # degrade to the deterministic fallback rather than error the UI.
        return fallback_explanation(req, grounded)


@app.get("/api/health")
async def health():
    return {"status": "ok", "llm_configured": bool(ANTHROPIC_API_KEY), "model": ANTHROPIC_MODEL}
