import React, { useState, useEffect, useMemo, useRef } from "react";
import ReactDOM from "react-dom/client";
import * as d3 from "d3";
import {
  LayoutDashboard, Activity, Share2, Fingerprint, ShieldAlert, FlaskConical,
  BarChart3, Settings, Bell, Search, AlertTriangle, CheckCircle2, XCircle,
  Clock, TrendingUp, Zap, Play, RefreshCw, ArrowRight, ArrowUpRight, User,
  CreditCard, MapPin, Smartphone, Wifi, Store, ChevronRight, X, Sparkles,
  Network, GitBranch, Info, Loader2, Lock, Mail, LogOut, ChevronDown, ShieldCheck, Eye, EyeOff
} from "lucide-react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  RadarChart, PolarGrid, PolarAngleAxis, Radar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from "recharts";

/* ============================================================
   DESIGN TOKENS â€” light-first premium FinTech palette (per spec)
============================================================ */
const C = {
  bg: "#FAF5FF",
  surface: "#FFFFFF",
  secondary: "#EDE9FE",
  border: "#C4B5FD",
  text: "#1E1B4B",
  textSub: "#6B5B8A",
  primary: "#7C3AED",
  primarySoft: "#EDE9FE",
  primarySofter: "#FAF5FF",
  normal: "#16A34A",
  normalSoft: "#EAF7EF",
  medium: "#D97706",
  mediumSoft: "#FEF6E7",
  high: "#EA580C",
  highSoft: "#FEF0E6",
  critical: "#DC2626",
  criticalSoft: "#FDEDED",
};

function riskColor(level) {
  return { NORMAL: C.normal, MEDIUM: C.medium, HIGH: C.high, CRITICAL: C.critical }[level] || C.textSub;
}
function riskSoft(level) {
  return { NORMAL: C.normalSoft, MEDIUM: C.mediumSoft, HIGH: C.highSoft, CRITICAL: C.criticalSoft }[level] || C.secondary;
}
function levelFromScore(score) {
  if (score >= 81) return "CRITICAL";
  if (score >= 61) return "HIGH";
  if (score >= 31) return "MEDIUM";
  return "NORMAL";
}
const RULE_LABELS = ["New / unrecognized device", "Unusual location", "Transaction velocity", "High-risk merchant category"];
const ANOMALY_LABELS = ["Behavioral deviation", "Network relationship"];
function classifyDetection(signals) {
  const ruleScore = signals.filter(s => RULE_LABELS.includes(s.label)).reduce((s, x) => s + x.pts, 0);
  const anomalyScore = signals.filter(s => ANOMALY_LABELS.includes(s.label)).reduce((s, x) => s + x.pts, 0);
  if (ruleScore > 0 && anomalyScore > 0) return "Combined Intelligence";
  if (anomalyScore > 0) return "Anomaly (ML)";
  return "Rule-Based";
}
function detectionTint(type) {
  return { "Rule-Based": C.textSub, "Anomaly (ML)": "#7C3AED", "Combined Intelligence": C.critical }[type] || C.textSub;
}

/* ============================================================
   SEEDED RNG â€” deterministic synthetic data
============================================================ */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20260814);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const int = (a, b) => Math.floor(a + rng() * (b - a + 1));

/* ============================================================
   SYNTHETIC DATA GENERATION
============================================================ */
const LOCATIONS = ["Mumbai", "Delhi", "Bengaluru", "Pune", "Hyderabad", "Chennai", "Kolkata"];
// Approximate lat/lng â€” used only for a stylized relative-position map, not survey-accurate.
const LOCATION_COORDS = {
  Mumbai: { lat: 19.07, lng: 72.87 }, Delhi: { lat: 28.61, lng: 77.20 },
  Bengaluru: { lat: 12.97, lng: 77.59 }, Pune: { lat: 18.52, lng: 73.85 },
  Hyderabad: { lat: 17.38, lng: 78.48 }, Chennai: { lat: 13.08, lng: 80.27 },
  Kolkata: { lat: 22.57, lng: 88.36 },
};
const GEO_BOUNDS = { minLat: 6, maxLat: 36, minLng: 66, maxLng: 98 };
function project(loc) {
  const p = LOCATION_COORDS[loc]; if (!p) return { x: 350, y: 350 };
  const x = ((p.lng - GEO_BOUNDS.minLng) / (GEO_BOUNDS.maxLng - GEO_BOUNDS.minLng)) * 620 + 40;
  const y = 660 - ((p.lat - GEO_BOUNDS.minLat) / (GEO_BOUNDS.maxLat - GEO_BOUNDS.minLat)) * 620;
  return { x, y };
}
// deterministic per-id jitter so overlapping city points fan out slightly
function jitter(id, spread = 26) {
  let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  const a = ((h >>> 0) % 1000) / 1000, b = (((h >>> 8) >>> 0) % 1000) / 1000;
  return { dx: (a - 0.5) * spread, dy: (b - 0.5) * spread };
}
const FIRST = ["Aarav", "Vivaan", "Ishaan", "Kabir", "Ananya", "Diya", "Meera", "Rohan", "Sara", "Kian", "Zara", "Neel", "Priya", "Aditya", "Naina", "Rahul", "Tara", "Yash", "Ira", "Dev"];
const LAST = ["Sharma", "Verma", "Iyer", "Nair", "Gupta", "Reddy", "Kapoor", "Joshi", "Mehta", "Chatterjee"];

const RING_MERCHANTS = ["QuickCash Traders", "Zenith Mobile Recharge", "Orbit Gift Cards"];
const NORMAL_MERCHANTS = ["Big Bazaar Mart", "CityFuel Station", "GreenLeaf Grocers", "UrbanEats", "TechHub Electronics"];
const MERCHANTS = [...RING_MERCHANTS, ...NORMAL_MERCHANTS].map((name, i) => ({
  id: `MER-${100 + i}`, name, category: RING_MERCHANTS.includes(name) ? "High-Risk Category" : "Retail/Services",
  isRing: RING_MERCHANTS.includes(name),
  risk: RING_MERCHANTS.includes(name) ? int(78, 95) : int(5, 28),
}));

const DEVICES = [
  { id: "D-991", shared: true }, { id: "D-773", shared: true },
  { id: "D-102", shared: false }, { id: "D-104", shared: false }, { id: "D-118", shared: false },
  { id: "D-126", shared: false }, { id: "D-140", shared: false },
];
const IPS = [
  { id: "IP-10.22.1", shared: true }, { id: "IP-10.22.2", shared: true },
  { id: "IP-42.7.9", shared: false }, { id: "IP-88.3.4", shared: false }, { id: "IP-19.6.1", shared: false },
  { id: "IP-56.9.2", shared: false }, { id: "IP-73.1.8", shared: false },
];

const RING_SIZE = 8;
const NORMAL_SIZE = 13;

function makeAccount(i, isRing) {
  const name = `${pick(FIRST)} ${pick(LAST)}`;
  const homeLoc = pick(LOCATIONS);
  const device = isRing ? pick(DEVICES.filter(d => d.shared)) : pick(DEVICES.filter(d => !d.shared));
  const ip = isRing ? pick(IPS.filter(d => d.shared)) : pick(IPS.filter(d => !d.shared));
  const merchants = isRing
    ? [pick(RING_MERCHANTS), pick(RING_MERCHANTS)]
    : [pick(NORMAL_MERCHANTS), pick(NORMAL_MERCHANTS)];

  const dna = isRing ? {
    velocity: int(58, 88), deviceReuse: int(78, 96), locationDrift: int(38, 72),
    amountPattern: int(52, 82), networkConnectivity: int(83, 98), timingAnomaly: int(66, 92),
    merchantSimilarity: int(74, 93),
  } : {
    velocity: int(6, 32), deviceReuse: int(4, 26), locationDrift: int(4, 24),
    amountPattern: int(6, 28), networkConnectivity: int(3, 20), timingAnomaly: int(5, 24),
    merchantSimilarity: int(8, 30),
  };
  const overall = Math.round(
    dna.velocity * 0.15 + dna.deviceReuse * 0.20 + dna.locationDrift * 0.10 +
    dna.amountPattern * 0.15 + dna.networkConnectivity * 0.25 + dna.timingAnomaly * 0.10 +
    dna.merchantSimilarity * 0.05
  );

  return {
    id: `ACC-${10000 + i}`, name, homeLoc, device: device.id, ip: ip.id,
    merchants, isRing, dna: { ...dna, overall },
    riskScore: overall, riskLevel: levelFromScore(overall),
    normalAmountRange: isRing ? [200, 1500] : [200, 1800],
  };
}

const ACCOUNTS = [
  ...Array.from({ length: RING_SIZE }, (_, i) => makeAccount(i, true)),
  ...Array.from({ length: NORMAL_SIZE }, (_, i) => makeAccount(RING_SIZE + i, false)),
];
// one deliberate "single-signal only" account to illustrate false-positive reduction
ACCOUNTS[RING_SIZE].dna.velocity = 81;
ACCOUNTS[RING_SIZE].riskScore = Math.round(
  ACCOUNTS[RING_SIZE].dna.velocity * 0.15 + ACCOUNTS[RING_SIZE].dna.deviceReuse * 0.20 +
  ACCOUNTS[RING_SIZE].dna.locationDrift * 0.10 + ACCOUNTS[RING_SIZE].dna.amountPattern * 0.15 +
  ACCOUNTS[RING_SIZE].dna.networkConnectivity * 0.25 + ACCOUNTS[RING_SIZE].dna.timingAnomaly * 0.10 +
  ACCOUNTS[RING_SIZE].dna.merchantSimilarity * 0.05
);
ACCOUNTS[RING_SIZE].riskLevel = levelFromScore(ACCOUNTS[RING_SIZE].riskScore);
ACCOUNTS[RING_SIZE].singleSignalDemo = true;

const RING_ACCOUNTS = ACCOUNTS.filter(a => a.isRing);
const FRAUD_NETWORK_RISK = 94;

function genTransaction(idx, forceRing) {
  const acc = forceRing ? pick(RING_ACCOUNTS) : pick(ACCOUNTS);
  const isRing = acc.isRing;
  const merchant = pick(isRing ? MERCHANTS.filter(m => m.isRing) : MERCHANTS);
  const [lo, hi] = acc.normalAmountRange;
  const anomalousAmount = rng() < (isRing ? 0.55 : 0.08);
  const amount = anomalousAmount ? int(15000, 62000) : int(lo, hi);
  const hour = anomalousAmount && rng() < 0.6 ? int(0, 4) : int(9, 22);
  const newDevice = anomalousAmount && rng() < 0.7;
  const device = newDevice ? pick(DEVICES) : { id: acc.device };
  const newLoc = anomalousAmount && rng() < 0.5;
  const location = newLoc ? pick(LOCATIONS.filter(l => l !== acc.homeLoc)) : acc.homeLoc;

  const behavioralDrift = Math.min(97, Math.round(
    (Math.abs(amount - (lo + hi) / 2) / ((hi - lo) || 1)) * 18 +
    (newDevice ? 28 : 0) + (newLoc ? 22 : 0) + (hour <= 4 ? 18 : 0) + int(0, 8)
  ));

  const signals = [
    { label: "Behavioral deviation", pts: Math.round(behavioralDrift * 0.24) },
    { label: newDevice ? "New / unrecognized device" : "Known device", pts: newDevice ? int(14, 20) : int(0, 3) },
    { label: newLoc ? "Unusual location" : "Home location", pts: newLoc ? int(11, 17) : int(0, 2) },
    { label: "Transaction velocity", pts: isRing ? int(10, 18) : int(0, 8) },
    { label: "Network relationship", pts: isRing ? int(14, 22) : int(0, 5) },
    { label: merchant.isRing ? "High-risk merchant category" : "Merchant anomaly", pts: merchant.isRing ? int(8, 14) : int(0, 5) },
  ];
  const riskScore = Math.min(99, signals.reduce((s, x) => s + x.pts, 0));
  const riskLevel = levelFromScore(riskScore);
  const detectionType = classifyDetection(signals);

  const now = new Date();
  now.setHours(hour, int(0, 59), int(0, 59));

  const accountRisk = acc.riskScore;
  const networkRisk = isRing ? FRAUD_NETWORK_RISK : int(0, 12);

  return {
    id: `TXN-${(900000 + idx).toString(36).toUpperCase()}`,
    accountId: acc.id, accountName: acc.name, amount, merchant: merchant.name,
    merchantIsRing: merchant.isRing, location, device: device.id, timestamp: now,
    riskScore, riskLevel, behavioralDrift, signals, detectionType,
    accountRisk, accountRiskLevel: levelFromScore(accountRisk),
    networkRisk, networkRiskLevel: levelFromScore(networkRisk),
    status: riskLevel === "CRITICAL" ? "Flagged" : riskLevel === "HIGH" ? "Under Review" : "Cleared",
    isRing,
  };
}

const INITIAL_TXNS = Array.from({ length: 28 }, (_, i) => genTransaction(i, i % 4 === 0)).sort((a, b) => b.riskScore - a.riskScore);

const FRAUD_NETWORK = {
  id: "FN-027",
  accounts: RING_ACCOUNTS.length,
  devices: DEVICES.filter(d => d.shared).length,
  ips: IPS.filter(d => d.shared).length,
  merchants: RING_MERCHANTS.length,
  riskScore: FRAUD_NETWORK_RISK,
  status: "Active",
};

/* Graph data + force layout (computed once) */
function buildGraph() {
  const nodes = [];
  const links = [];
  ACCOUNTS.forEach(a => nodes.push({ id: a.id, type: "account", ref: a }));
  DEVICES.forEach(d => nodes.push({ id: d.id, type: "device", ref: d }));
  IPS.forEach(d => nodes.push({ id: d.id, type: "ip", ref: d }));
  MERCHANTS.forEach(m => nodes.push({ id: m.id, type: "merchant", ref: m }));

  ACCOUNTS.forEach(a => {
    links.push({ source: a.id, target: a.device, type: "device" });
    links.push({ source: a.id, target: a.ip, type: "ip" });
    a.merchants.forEach(mName => {
      const m = MERCHANTS.find(x => x.name === mName);
      if (m) links.push({ source: a.id, target: m.id, type: "merchant" });
    });
  });

  const sim = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(links).id(d => d.id).distance(l => l.type === "device" || l.type === "ip" ? 55 : 70).strength(0.5))
    .force("charge", d3.forceManyBody().strength(-140))
    .force("center", d3.forceCenter(460, 320))
    .force("collide", d3.forceCollide(20))
    .stop();
  for (let i = 0; i < 320; i++) sim.tick();

  return { nodes, links };
}
const GRAPH = buildGraph();

/* ============================================================
   HARD MODE â€” coordinated fraud ring batch
   Four accounts, individually legitimate-looking small transactions,
   synchronized timing + shared device/IP/merchant reveal the network.
============================================================ */
function buildCoordinatedBatch() {
  const sleepers = RING_ACCOUNTS.slice(0, 4);
  const amounts = [480, 520, 610, 450];
  const baseTime = new Date(); baseTime.setHours(14, 6, 0, 0);
  const gaps = [0, 5, 9, 14]; // seconds apart â€” synchronized burst
  const merchant = MERCHANTS.find(m => m.name === "QuickCash Traders");
  return sleepers.map((acc, i) => {
    const ts = new Date(baseTime.getTime() + gaps[i] * 1000);
    const signals = [
      { label: "Behavioral deviation", pts: 3 },
      { label: "Known device", pts: 1 },
      { label: "Home location", pts: 0 },
      { label: "Transaction velocity", pts: 6 },
      { label: "Network relationship", pts: 4 },
      { label: "Merchant anomaly", pts: 2 },
    ];
    const transactionRisk = signals.reduce((s, x) => s + x.pts, 0); // ~16, deliberately low
    return {
      id: `TXN-CF${100 + i}`, accountId: acc.id, accountName: acc.name, amount: amounts[i],
      merchant: merchant.name, merchantIsRing: true, location: acc.homeLoc, device: acc.device,
      timestamp: ts, riskScore: transactionRisk, riskLevel: levelFromScore(transactionRisk),
      behavioralDrift: int(8, 16), signals, detectionType: "Anomaly (ML)",
      accountRisk: 38, accountRiskLevel: levelFromScore(38),
      networkRisk: 24, networkRiskLevel: levelFromScore(24), // pre-simulation network view
      status: "Cleared", isRing: true, coordinated: true,
    };
  });
}
const COORDINATED_BATCH = buildCoordinatedBatch();

/* Transaction history / timing analysis helpers */
function historyFor(txns, accountId) {
  return txns.filter(t => t.accountId === accountId).slice().sort((a, b) => a.timestamp - b.timestamp);
}
function gapsSeconds(sortedTxns) {
  return sortedTxns.map((t, i) => i === 0 ? null : Math.round((t.timestamp - sortedTxns[i - 1].timestamp) / 1000));
}
function detectSynchronizedBurst(txns, windowSeconds = 30) {
  const sorted = txns.slice().sort((a, b) => a.timestamp - b.timestamp);
  const clusters = [];
  let current = [];
  sorted.forEach(t => {
    if (current.length === 0 || (t.timestamp - current[current.length - 1].timestamp) / 1000 <= windowSeconds) {
      current.push(t);
    } else {
      if (current.length >= 3) clusters.push(current);
      current = [t];
    }
  });
  if (current.length >= 3) clusters.push(current);
  return clusters.filter(c => new Set(c.map(t => t.accountId)).size >= 3);
}

/* Merchant intelligence */
function merchantIntel(txns) {
  const map = {};
  txns.forEach(t => {
    if (!map[t.merchant]) map[t.merchant] = { name: t.merchant, count: 0, accounts: new Set(), total: 0, isRing: t.merchantIsRing };
    map[t.merchant].count++; map[t.merchant].accounts.add(t.accountId); map[t.merchant].total += t.amount;
  });
  return Object.values(map).map(m => ({
    ...m, distinctAccounts: m.accounts.size, avgAmount: Math.round(m.total / m.count),
  })).sort((a, b) => b.distinctAccounts - a.distinctAccounts);
}

/* ============================================================
   SMALL UI PRIMITIVES
============================================================ */
function Card({ children, className = "", style = {}, ...rest }) {
  return (
    <div
      className={`rounded-2xl ${className}`}
      style={{ background: C.surface, border: `1px solid ${C.border}`, boxShadow: "0 1px 2px rgba(23,32,51,0.04)", ...style }}
      {...rest}
    >
      {children}
    </div>
  );
}

function Badge({ level, children }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
      style={{ background: riskSoft(level), color: riskColor(level) }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: riskColor(level) }} />
      {children || level}
    </span>
  );
}

function StatusPill({ status }) {
  const map = {
    Cleared: { c: C.normal, bg: C.normalSoft }, "Under Review": { c: C.medium, bg: C.mediumSoft },
    Flagged: { c: C.critical, bg: C.criticalSoft }, Open: { c: C.high, bg: C.highSoft },
    "Under Investigation": { c: C.primary, bg: C.primarySoft }, "Confirmed Fraud": { c: C.critical, bg: C.criticalSoft },
    "False Positive": { c: C.textSub, bg: C.secondary }, Resolved: { c: C.normal, bg: C.normalSoft },
  };
  const s = map[status] || { c: C.textSub, bg: C.secondary };
  return <span className="px-2.5 py-1 rounded-full text-xs font-semibold" style={{ color: s.c, background: s.bg }}>{status}</span>;
}

function KPI({ icon: Icon, label, value, sub, accent }) {
  return (
    <Card className="p-5 flex-1 min-w-[190px]">
      <div className="flex items-center justify-between mb-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: accent ? riskSoft(accent) : C.primarySoft }}>
          <Icon size={18} style={{ color: accent ? riskColor(accent) : C.primary }} />
        </div>
        {sub && <span className="text-xs font-medium flex items-center gap-1" style={{ color: C.normal }}><ArrowUpRight size={13} />{sub}</span>}
      </div>
      <div className="text-2xl font-bold" style={{ color: C.text }}>{value}</div>
      <div className="text-sm mt-0.5" style={{ color: C.textSub }}>{label}</div>
    </Card>
  );
}

function SectionTitle({ children, right }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h3 className="text-[15px] font-semibold" style={{ color: C.text }}>{children}</h3>
      {right}
    </div>
  );
}

function fmtINR(n) {
  return "â‚¹" + n.toLocaleString("en-IN");
}
function fmtTime(d) {
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
}

/* ============================================================
   EXPLAIN PANEL (shared: transactions + alerts)
============================================================ */
function ExplainPanel({ txn, onClose }) {
  if (!txn) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(23,32,51,0.35)" }} onClick={onClose}>
      <div className="w-full max-w-md h-full overflow-y-auto p-6" style={{ background: C.surface }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-semibold tracking-wide" style={{ color: C.textSub }}>TRANSACTION</span>
          <button onClick={onClose} className="p-1 rounded-lg hover:opacity-70"><X size={18} color={C.textSub} /></button>
        </div>
        <div className="text-lg font-bold mb-4" style={{ color: C.text }}>{txn.id}</div>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-16 h-16 rounded-full flex items-center justify-center text-lg font-bold" style={{ background: riskSoft(txn.riskLevel), color: riskColor(txn.riskLevel) }}>
            {txn.riskScore}
          </div>
          <div>
            <Badge level={txn.riskLevel} />
            <div className="text-sm mt-1" style={{ color: C.textSub }}>{txn.accountName} Â· {txn.accountId}</div>
          </div>
          {txn.detectionType && (
            <span className="ml-auto text-xs font-semibold px-2.5 py-1 rounded-full" style={{ color: detectionTint(txn.detectionType), background: C.secondary }}>
              {txn.detectionType}
            </span>
          )}
        </div>

        {txn.accountRisk !== undefined && (
          <div className="grid grid-cols-3 gap-2 mb-5">
            {[["Transaction", txn.riskScore, txn.riskLevel], ["Account", txn.accountRisk, txn.accountRiskLevel], ["Network", txn.networkRisk, txn.networkRiskLevel]].map(([label, score, level], i) => (
              <div key={i} className="p-3 rounded-xl text-center" style={{ background: riskSoft(level) }}>
                <div className="text-xs mb-1" style={{ color: C.textSub }}>{label} Risk</div>
                <div className="text-lg font-bold" style={{ color: riskColor(level) }}>{score}</div>
              </div>
            ))}
          </div>
        )}
        {txn.coordinated && (
          <div className="p-3 rounded-xl text-xs mb-4 flex gap-2 items-start" style={{ background: C.mediumSoft }}>
            <Info size={13} color={C.medium} className="mt-0.5 shrink-0" />
            <span style={{ color: C.text }}>This transaction looks legitimate on its own. Its risk comes from the account and network context â€” not the transaction alone.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 mb-5 text-sm">
          {[
            [CreditCard, "Amount", fmtINR(txn.amount)], [Store, "Merchant", txn.merchant],
            [MapPin, "Location", txn.location], [Smartphone, "Device", txn.device],
            [Clock, "Time", fmtTime(txn.timestamp)], [Activity, "Behavioral drift", txn.behavioralDrift + "%"],
          ].map(([Icon, label, val], i) => (
            <div key={i} className="p-3 rounded-xl" style={{ background: C.secondary }}>
              <div className="flex items-center gap-1.5 mb-1" style={{ color: C.textSub }}><Icon size={13} /><span className="text-xs">{label}</span></div>
              <div className="font-semibold text-[13px]" style={{ color: C.text }}>{val}</div>
            </div>
          ))}
        </div>

        <SectionTitle>Why flagged?</SectionTitle>
        <div className="space-y-2 mb-4">
          {txn.signals.map((s, i) => (
            <div key={i} className="flex items-center justify-between text-sm">
              <span style={{ color: C.text }}>{s.label}</span>
              <span className="font-semibold" style={{ color: s.pts > 0 ? C.critical : C.textSub }}>{s.pts > 0 ? `+${s.pts}` : "0"}</span>
            </div>
          ))}
          <div className="pt-2 mt-2 flex items-center justify-between font-bold" style={{ borderTop: `1px solid ${C.border}`, color: C.text }}>
            <span>Total risk score</span><span>{txn.riskScore} / 100</span>
          </div>
        </div>

        {txn.isRing && (
          <div className="p-3 rounded-xl flex gap-2 items-start" style={{ background: C.criticalSoft }}>
            <Network size={16} color={C.critical} className="mt-0.5 shrink-0" />
            <div className="text-xs" style={{ color: C.text }}>
              This account shares a device and IP with {FRAUD_NETWORK.accounts - 1} other accounts connected to fraud network <b>{FRAUD_NETWORK.id}</b>. Individual transaction risk may look moderate â€” network-level risk is <b>{FRAUD_NETWORK.riskScore}%</b>.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   AI INVESTIGATION SUMMARY â€” RAG-grounded LLM explanation
   Calls the local FastAPI backend (backend/main.py), which retrieves
   relevant fraud-typology snippets and makes a real Claude API call
   per Solution Document section 4.4. If the backend isn't running
   (or has no ANTHROPIC_API_KEY configured), it returns a deterministic
   fallback itself â€” either way the UI is told honestly via `live`.
   If the backend is unreachable altogether (not started), the
   frontend falls back to a local templated summary so the page never
   breaks in pure-frontend demo mode.
============================================================ */
const EXPLAIN_BACKEND_URL = "http://localhost:8000/api/explain";

function localFallbackSummary(txn) {
  const topSignals = [...txn.signals].sort((a, b) => b.pts - a.pts).filter(s => s.pts > 0).slice(0, 3).map(s => s.label.toLowerCase());
  const netLine = txn.isRing
    ? `The account is also linked to ${FRAUD_NETWORK.accounts - 1} other accounts through a shared device and IP address, part of fraud network ${FRAUD_NETWORK.id} (network risk ${FRAUD_NETWORK.riskScore}%).`
    : `No connection to a known fraud network was found for this account.`;
  return {
    risk_category: txn.isRing ? "Coordinated network fraud" : "Behavioral anomaly",
    plain_english_reason: `The transaction shows a ${txn.behavioralDrift}% deviation from ${txn.accountName}'s historical behavior, driven primarily by ${topSignals.join(", ") || "minor anomalies"}. ${netLine} Combined, these signals place this transaction in the ${txn.riskLevel} risk band with a score of ${txn.riskScore}/100.`,
    confidence: Math.min(0.95, txn.riskScore / 100 + 0.05),
    contributing_signals: topSignals,
    grounded_in: [],
    live: false,
    backendReachable: false,
  };
}

async function fetchExplanation(txn) {
  try {
    const res = await fetch(EXPLAIN_BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountName: txn.accountName,
        riskScore: txn.riskScore,
        riskLevel: txn.riskLevel,
        signals: txn.signals,
        isRing: !!txn.isRing,
        networkId: txn.isRing ? FRAUD_NETWORK.id : null,
        behavioralDrift: txn.behavioralDrift,
        amount: txn.amount,
        merchant: txn.merchant,
        location: txn.location,
        device: txn.device,
      }),
    });
    if (!res.ok) throw new Error("backend error " + res.status);
    const data = await res.json();
    return { ...data, backendReachable: true };
  } catch (err) {
    return localFallbackSummary(txn);
  }
}

/* ============================================================
   AUTHENTICATION
   Mirrors the intended flow â€” Firebase Auth issues an ID token,
   FastAPI verifies it before protected operations â€” but since this
   sandbox has no backend/network to hold real Firebase credentials,
   sign-in is simulated in-memory against demo accounts. Session
   state lives only in React state (no localStorage), same as any
   other artifact, and clears on reload.
============================================================ */
const DEMO_USERS = [
  { uid: "u-investigator", email: "investigator@fintracex.demo", password: "demo1234", name: "Riya Kulkarni", role: "INVESTIGATOR" },
  { uid: "u-admin", email: "admin@fintracex.demo", password: "demo1234", name: "Admin Desai", role: "ADMIN" },
];
function fakeIdToken(user) {
  return btoa(JSON.stringify({ sub: user.uid, email: user.email, role: user.role, iat: Date.now() }));
}

/* Cyberpunk teal particle overlay for the hero panel */
function HeroParticles() {
  const w = 560, h = 780;
  const particles = useMemo(() => {
    const r = mulberry32(42);
    return Array.from({ length: 38 }, (_, i) => ({
      x: r() * w, y: r() * h,
      cx: r() * w, cy: r() * h,
      r: 1.2 + r() * 3.2,
      dur: 3.5 + r() * 5,
      delay: r() * 4,
      hex: i % 5 === 0,
      glow: i < 10,
    }));
  }, []);
  const hexPts = (cx, cy, s) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 180) * (60 * i - 30);
      return `${cx + s * Math.cos(a)},${cy + s * Math.sin(a)}`;
    }).join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="xMidYMid slice" style={{ zIndex: 2 }}>
      <defs>
        <radialGradient id="purpleFade" cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
        </radialGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="softglow">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <rect x="0" y="0" width={w} height={h} fill="url(#purpleFade)" />
      {/* grid lines */}
      {Array.from({ length: 12 }, (_, i) => (
        <line key={`v${i}`} x1={i * 50} y1={0} x2={i * 50} y2={h}
          stroke="#7C3AED" strokeOpacity={0.04} strokeWidth={0.5} />
      ))}
      {Array.from({ length: 17 }, (_, i) => (
        <line key={`h${i}`} x1={0} y1={i * 50} x2={w} y2={i * 50}
          stroke="#7C3AED" strokeOpacity={0.04} strokeWidth={0.5} />
      ))}
      {/* connection lines between some particles */}
      {particles.slice(0, 18).map((p, i) => {
        const t = particles[(i + 4) % 18];
        return <line key={`l${i}`} x1={p.cx} y1={p.cy} x2={t.cx} y2={t.cy}
          stroke={i % 3 === 0 ? "#3B82F6" : "#7C3AED"} strokeOpacity={0.12} strokeWidth={0.6} />;
      })}
      {particles.map((p, i) => (
        p.hex
          ? <polygon key={i} points={hexPts(p.cx, p.cy, p.r * 2.5)}
              fill="none" stroke={i % 2 === 0 ? "#7C3AED" : "#3B82F6"}
              strokeOpacity={0.55} strokeWidth={0.9}
              filter={p.glow ? "url(#glow)" : undefined}>
              <animate attributeName="opacity" values={`0.3;0.9;0.3`} dur={`${p.dur}s`} begin={`${p.delay}s`} repeatCount="indefinite" />
            </polygon>
          : <circle key={i} cx={p.cx} cy={p.cy} r={p.r}
              fill={i % 3 === 0 ? "#3B82F6" : i % 3 === 1 ? "#7C3AED" : "#818CF8"}
              opacity={0.7} filter={p.glow ? "url(#softglow)" : undefined}>
              <animate attributeName="cy" values={`${p.cy};${p.cy - 14};${p.cy}`} dur={`${p.dur}s`} begin={`${p.delay}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.35;0.85;0.35" dur={`${p.dur * 0.7}s`} begin={`${p.delay}s`} repeatCount="indefinite" />
            </circle>
      ))}
      {/* big glowing orbs for depth */}
      <circle cx={140} cy={220} r={72} fill="#7C3AED" opacity={0.045} filter="url(#softglow)" />
      <circle cx={400} cy={560} r={56} fill="#3B82F6" opacity={0.055} filter="url(#softglow)" />
      <circle cx={300} cy={120} r={38} fill="#7C3AED" opacity={0.06} filter="url(#softglow)" />
    </svg>
  );
}

function LoginPage({ onAuthenticated }) {
  const [tab, setTab] = useState("login"); // "login" | "signup"

  /* --- login state --- */
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  /* --- signup state --- */
  const [suName, setSuName] = useState("");
  const [suEmail, setSuEmail] = useState("");
  const [suRole, setSuRole] = useState("INVESTIGATOR");
  const [suPw, setSuPw] = useState("");
  const [suConfirm, setSuConfirm] = useState("");
  const [suShowPw, setSuShowPw] = useState(false);
  const [suError, setSuError] = useState("");
  const [suSuccess, setSuSuccess] = useState(false);

  /* teal theme tokens */
  const T = {
    bg: "#FAF5FF",
    surface: "#FFFFFF",
    border: "#C4B5FD",
    text: "#1E1B4B",
    textSub: "#6B5B8A",
    primary: "#7C3AED",
    primaryDark: "#6D28D9",
    primarySoft: "#EDE9FE",
    accent: "#2563EB",
    accentSoft: "#EFF6FF",
    error: "#D32F2F",
    errorSoft: "#FFEBEE",
  };

  function switchTab(t) {
    setTab(t); setError(""); setSuError(""); setSuSuccess(false);
  }

  function submit(e) {
    e.preventDefault(); setError(""); setLoading(true);
    setTimeout(() => {
      const match = DEMO_USERS.find(u => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password);
      setLoading(false);
      if (!match) { setError("Invalid email or password. Use a demo account below."); return; }
      onAuthenticated({ ...match, token: fakeIdToken(match) });
    }, 700);
  }

  function googleSignIn() {
    setLoading(true); setError("");
    setTimeout(() => {
      const match = DEMO_USERS[0];
      setLoading(false);
      onAuthenticated({ ...match, name: "Riya Kulkarni", provider: "google", token: fakeIdToken(match) });
    }, 700);
  }

  function fill(u) { setEmail(u.email); setPassword(u.password); }

  function handleSignup(e) {
    e.preventDefault(); setSuError("");
    if (!suName.trim()) { setSuError("Full name is required."); return; }
    if (!suEmail.includes("@")) { setSuError("Enter a valid email address."); return; }
    if (suPw.length < 8) { setSuError("Password must be at least 8 characters."); return; }
    if (suPw !== suConfirm) { setSuError("Passwords do not match."); return; }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSuSuccess(true);
      setSuName(""); setSuEmail(""); setSuPw(""); setSuConfirm("");
    }, 900);
  }

  const inputStyle = {
    border: `1.5px solid ${T.border}`,
    background: T.surface,
    borderRadius: 14,
    display: "flex", alignItems: "center", gap: 8,
    padding: "0 12px",
  };
  const inputFocus = {
    outline: "none", width: "100%", padding: "11px 0",
    fontSize: 13.5, color: T.text, background: "transparent",
    fontFamily: "Inter, system-ui, sans-serif",
  };

  return (
    <div style={{ width: "100%", minHeight: "100vh", display: "flex", fontFamily: "Inter, system-ui, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        @keyframes ftx-float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
        @keyframes ftx-fadein { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:none} }
        @keyframes ftx-pulse-ring { 0%{box-shadow:0 0 0 0 rgba(0,212,255,0.45)} 70%{box-shadow:0 0 0 10px rgba(0,212,255,0)} 100%{box-shadow:0 0 0 0 rgba(0,212,255,0)} }
        .ftx-form-anim { animation: ftx-fadein 0.38s cubic-bezier(.4,0,.2,1) both; }
        .ftx-tab-btn { transition: all 0.22s; }
        .ftx-tab-btn:hover { opacity: 0.85; }
        .ftx-primary-btn { transition: background 0.18s, box-shadow 0.18s, transform 0.12s; }
        .ftx-primary-btn:hover:not(:disabled) { box-shadow: 0 4px 24px rgba(124,58,237,0.38); transform: translateY(-1px); }
        .ftx-primary-btn:active:not(:disabled) { transform: translateY(0); }
        .ftx-input-wrap:focus-within { border-color: #7C3AED !important; box-shadow: 0 0 0 3px rgba(124,58,237,0.13); }
        .ftx-google-btn { transition: background 0.18s, box-shadow 0.18s; }
        .ftx-google-btn:hover:not(:disabled) { background: #FAF5FF !important; box-shadow: 0 2px 12px rgba(124,58,237,0.12); }
        .ftx-demo-row:hover { background: rgba(124,58,237,0.06); border-radius: 8px; }
        .ftx-shield { animation: ftx-float 4s ease-in-out infinite; }
      `}</style>

      {/* â”€â”€ LEFT HERO PANEL â”€â”€ */}
      <div style={{
        display: "none", width: "44%", flexDirection: "column",
        justifyContent: "space-between", padding: "40px 36px",
        position: "relative", overflow: "hidden",
        background: "linear-gradient(155deg, #0D0A28 0%, #1E0B3B 45%, #0F1B4D 100%)",
      }} className="hidden md:flex">
        {/* Hero image */}
        <img
          src="./login_hero.jpg"
          alt="FinTraceX Cybersecurity Visualization"
          style={{
            position: "absolute", inset: 0, width: "100%", height: "100%",
            objectFit: "cover", objectPosition: "center",
            opacity: 0.45, zIndex: 1,
          }}
        />
        {/* gradient overlay */}
        <div style={{
          position: "absolute", inset: 0, zIndex: 1,
          background: "linear-gradient(155deg, rgba(13,10,40,0.75) 0%, rgba(30,11,59,0.60) 50%, rgba(15,27,77,0.82) 100%)",
        }} />
        <HeroParticles />

        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, position: "relative", zIndex: 10 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 12,
            background: "linear-gradient(135deg,#7C3AED,#2563EB)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 0 18px rgba(0,212,255,0.55)",
            animation: "ftx-pulse-ring 2.6s ease infinite",
          }}>
            <Zap size={20} color="#fff" />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, color: "#fff", letterSpacing: "0.06em" }}>FINTRACEX</div>
            <div style={{ fontSize: 10, color: "#7C3AED", letterSpacing: "0.14em", fontWeight: 500 }}>FINANCIAL INTELLIGENCE</div>
          </div>
        </div>

        {/* Center stat pills */}
        <div style={{ position: "relative", zIndex: 10, textAlign: "center" }}>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", marginBottom: 28 }}>
            {[
              { label: "Transactions/s", val: "12.4K" },
              { label: "Fraud Caught", val: "99.2%" },
              { label: "Avg Response", val: "38 ms" },
            ].map(s => (
              <div key={s.label} style={{
                background: "rgba(124,58,237,0.13)", border: "1px solid rgba(124,58,237,0.32)",
                borderRadius: 12, padding: "10px 14px", backdropFilter: "blur(8px)",
              }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: "#A78BFA", letterSpacing: "0.02em" }}>{s.val}</div>
                <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>
          <div style={{ color: "#fff", fontSize: 22, fontWeight: 800, lineHeight: 1.3, marginBottom: 12, textShadow: "0 2px 20px rgba(124,58,237,0.55)" }}>
            Detect. Connect. Predict.
          </div>
          <p style={{ color: "rgba(255,255,255,0.68)", fontSize: 13, lineHeight: 1.65, maxWidth: 280, margin: "0 auto" }}>
            AI-powered real-time fraud intelligence that sees the full picture â€” not just individual transactions.
          </p>
        </div>

        {/* Bottom badge */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, position: "relative", zIndex: 10 }}>
          <ShieldCheck size={14} color="#3B82F6" />
          <span style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", letterSpacing: "0.04em" }}>Synthetic Demo Data â€” no real banking systems connected</span>
        </div>
      </div>

      {/* â”€â”€ RIGHT FORM PANEL â”€â”€ */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 24px", background: T.bg, overflowY: "auto" }}>
        <div style={{ width: "100%", maxWidth: 380 }}>

          {/* Mobile logo */}
          <div className="md:hidden" style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
            <div style={{
              width: 34, height: 34, borderRadius: 10,
              background: "linear-gradient(135deg,#7C3AED,#2563EB)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}><Zap size={16} color="#fff" /></div>
            <span style={{ fontWeight: 800, fontSize: 15, color: T.text, letterSpacing: "0.06em" }}>FINTRACEX</span>
          </div>

          {/* Tab switcher */}
          <div style={{
            display: "flex", background: "#EDE9FE", borderRadius: 14,
            padding: 4, marginBottom: 28, position: "relative",
          }}>
            {[{ key: "login", label: "Sign In" }, { key: "signup", label: "Create Account" }].map(({ key, label }) => (
              <button key={key}
                id={`auth-tab-${key}`}
                className="ftx-tab-btn"
                onClick={() => switchTab(key)}
                style={{
                  flex: 1, padding: "9px 0", borderRadius: 11, border: "none", cursor: "pointer",
                  fontFamily: "Inter, system-ui, sans-serif",
                  fontWeight: tab === key ? 700 : 500,
                  fontSize: 13.5,
                  color: tab === key ? T.primaryDark : T.textSub,
                  background: tab === key ? "#fff" : "transparent",
                  boxShadow: tab === key ? "0 1px 8px rgba(124,58,237,0.18)" : "none",
                  transition: "all 0.22s",
                }}
              >{label}</button>
            ))}
          </div>

          {/* â”€â”€ LOGIN FORM â”€â”€ */}
          {tab === "login" && (
            <div className="ftx-form-anim">
              <h1 style={{ fontSize: 22, fontWeight: 800, color: T.text, marginBottom: 4 }}>Welcome back</h1>
              <p style={{ fontSize: 13, color: T.textSub, marginBottom: 22 }}>Sign in to access live fraud intelligence.</p>

              <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 13 }}>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSub, display: "block", marginBottom: 5 }}>Email address</label>
                  <div className="ftx-input-wrap" style={{ ...inputStyle, transition: "border-color 0.18s, box-shadow 0.18s" }}>
                    <Mail size={15} color={T.textSub} style={{ flexShrink: 0 }} />
                    <input id="login-email" type="email" required value={email} onChange={e => setEmail(e.target.value)}
                      placeholder="you@fintracex.demo" style={inputFocus} />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSub, display: "block", marginBottom: 5 }}>Password</label>
                  <div className="ftx-input-wrap" style={{ ...inputStyle, transition: "border-color 0.18s, box-shadow 0.18s" }}>
                    <Lock size={15} color={T.textSub} style={{ flexShrink: 0 }} />
                    <input id="login-password" type={showPw ? "text" : "password"} required value={password} onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••" style={inputFocus} />
                    <button type="button" onClick={() => setShowPw(s => !s)}
                      style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex" }}>
                      {showPw ? <EyeOff size={15} color={T.textSub} /> : <Eye size={15} color={T.textSub} />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "9px 12px", borderRadius: 10, background: T.errorSoft, color: T.error, fontSize: 12 }}>
                    <AlertTriangle size={13} style={{ marginTop: 1, flexShrink: 0 }} />{error}
                  </div>
                )}

                <button id="login-submit" type="submit" disabled={loading} className="ftx-primary-btn"
                  style={{
                    width: "100%", padding: "12px 0", borderRadius: 14, border: "none", cursor: loading ? "not-allowed" : "pointer",
                    fontFamily: "Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 14,
                    color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                    background: loading ? "#A78BFA" : "linear-gradient(135deg, #7C3AED, #2563EB)",
                    boxShadow: loading ? "none" : "0 2px 16px rgba(124,58,237,0.3)",
                  }}>
                  {loading ? <Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} /> : <Lock size={15} />}
                  {loading ? "Signing in…" : "Sign in"}
                </button>
              </form>

              <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "16px 0" }}>
                <div style={{ flex: 1, height: 1, background: T.border }} />
                <span style={{ fontSize: 11.5, color: T.textSub }}>or continue with</span>
                <div style={{ flex: 1, height: 1, background: T.border }} />
              </div>

              <button id="login-google" onClick={googleSignIn} disabled={loading} className="ftx-google-btn"
                style={{
                  width: "100%", padding: "11px 0", borderRadius: 14, cursor: loading ? "not-allowed" : "pointer",
                  fontFamily: "Inter, system-ui, sans-serif", fontWeight: 600, fontSize: 13.5,
                  color: T.text, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  border: `1.5px solid ${T.border}`, background: "#fff",
                }}>
                <span style={{
                  width: 18, height: 18, borderRadius: "50%", background: "linear-gradient(135deg,#4285F4,#EA4335,#FBBC04,#34A853)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 9, fontWeight: 800, color: "#fff",
                }}>G</span>
                Continue with Google
              </button>

              {/* Demo accounts */}
              <div style={{ marginTop: 20, padding: "12px 14px", borderRadius: 14, background: "rgba(0,195,220,0.07)", border: `1px solid ${T.border}` }}>
                <div style={{ fontWeight: 700, fontSize: 12, color: T.text, marginBottom: 8 }}>Demo accounts</div>
                {DEMO_USERS.map(u => (
                  <button key={u.uid} type="button" onClick={() => fill(u)}
                    className="ftx-demo-row"
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      width: "100%", padding: "5px 6px", background: "none", border: "none", cursor: "pointer",
                      fontFamily: "Inter, system-ui, sans-serif",
                    }}>
                    <span style={{ fontSize: 12, color: T.textSub }}>{u.email} <span style={{ opacity: 0.6 }}>({u.role.toLowerCase()})</span></span>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: T.primary }}>Use â†’</span>
                  </button>
                ))}
                <div style={{ marginTop: 6, fontSize: 11.5, color: T.textSub }}>Password for both: <b style={{ color: T.text }}>demo1234</b></div>
              </div>
            </div>
          )}

          {/* â”€â”€ SIGNUP FORM â”€â”€ */}
          {tab === "signup" && (
            <div className="ftx-form-anim">
              <h1 style={{ fontSize: 22, fontWeight: 800, color: T.text, marginBottom: 4 }}>Create account</h1>
              <p style={{ fontSize: 13, color: T.textSub, marginBottom: 22 }}>Request access to FinTraceX fraud intelligence.</p>

              {suSuccess ? (
                <div style={{
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  gap: 14, padding: "36px 24px", borderRadius: 18, textAlign: "center",
                  background: T.accentSoft, border: `1.5px solid #A0EFDA`,
                  animation: "ftx-fadein 0.4s both",
                }}>
                  <div style={{
                    width: 52, height: 52, borderRadius: "50%",
                    background: "linear-gradient(135deg,#2563EB,#1D4ED8)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    boxShadow: "0 4px 20px rgba(0,200,150,0.35)",
                  }}><CheckCircle2 size={26} color="#fff" /></div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 16, color: T.text, marginBottom: 6 }}>Registration submitted!</div>
                    <div style={{ fontSize: 13, color: T.textSub, lineHeight: 1.6 }}>
                      Your account request has been received.<br />An admin will review and approve access shortly.
                    </div>
                  </div>
                  <button onClick={() => { setSuSuccess(false); setTab("login"); }}
                    className="ftx-primary-btn"
                    style={{
                      padding: "10px 28px", borderRadius: 12, border: "none", cursor: "pointer",
                      fontFamily: "Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 13.5,
                      color: "#fff", background: "linear-gradient(135deg,#7C3AED,#2563EB)",
                      boxShadow: "0 2px 12px rgba(124,58,237,0.28)",
                    }}>Back to Sign In</button>
                </div>
              ) : (
                <form id="signup-form" onSubmit={handleSignup} style={{ display: "flex", flexDirection: "column", gap: 13 }}>
                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSub, display: "block", marginBottom: 5 }}>Full name</label>
                    <div className="ftx-input-wrap" style={{ ...inputStyle, transition: "border-color 0.18s, box-shadow 0.18s" }}>
                      <User size={15} color={T.textSub} style={{ flexShrink: 0 }} />
                      <input id="signup-name" type="text" required value={suName} onChange={e => setSuName(e.target.value)}
                        placeholder="Riya Kulkarni" style={inputFocus} />
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSub, display: "block", marginBottom: 5 }}>Work email</label>
                    <div className="ftx-input-wrap" style={{ ...inputStyle, transition: "border-color 0.18s, box-shadow 0.18s" }}>
                      <Mail size={15} color={T.textSub} style={{ flexShrink: 0 }} />
                      <input id="signup-email" type="email" required value={suEmail} onChange={e => setSuEmail(e.target.value)}
                        placeholder="you@yourorg.com" style={inputFocus} />
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSub, display: "block", marginBottom: 5 }}>Requested role</label>
                    <div className="ftx-input-wrap" style={{ ...inputStyle, transition: "border-color 0.18s, box-shadow 0.18s" }}>
                      <ShieldCheck size={15} color={T.textSub} style={{ flexShrink: 0 }} />
                      <select id="signup-role" value={suRole} onChange={e => setSuRole(e.target.value)}
                        style={{ ...inputFocus, cursor: "pointer" }}>
                        <option value="INVESTIGATOR">Investigator</option>
                        <option value="ADMIN">Admin</option>
                        <option value="ANALYST">Analyst</option>
                        <option value="VIEWER">Viewer</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSub, display: "block", marginBottom: 5 }}>Password</label>
                    <div className="ftx-input-wrap" style={{ ...inputStyle, transition: "border-color 0.18s, box-shadow 0.18s" }}>
                      <Lock size={15} color={T.textSub} style={{ flexShrink: 0 }} />
                      <input id="signup-password" type={suShowPw ? "text" : "password"} required value={suPw} onChange={e => setSuPw(e.target.value)}
                        placeholder="Min. 8 characters" style={inputFocus} />
                      <button type="button" onClick={() => setSuShowPw(s => !s)}
                        style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex" }}>
                        {suShowPw ? <EyeOff size={15} color={T.textSub} /> : <Eye size={15} color={T.textSub} />}
                      </button>
                    </div>
                    {/* password strength bar */}
                    {suPw.length > 0 && (() => {
                      const strength = suPw.length >= 12 && /[A-Z]/.test(suPw) && /[0-9]/.test(suPw) && /[^A-Za-z0-9]/.test(suPw) ? 4
                        : suPw.length >= 10 && /[A-Z]/.test(suPw) && /[0-9]/.test(suPw) ? 3
                        : suPw.length >= 8 ? 2 : 1;
                      const colors = ["", "#EF4444", "#F59E0B", T.primary, T.accent];
                      const labels = ["", "Weak", "Fair", "Strong", "Very strong"];
                      return (
                        <div style={{ marginTop: 6, display: "flex", gap: 4, alignItems: "center" }}>
                          {[1,2,3,4].map(s => (
                            <div key={s} style={{ flex: 1, height: 3, borderRadius: 4, background: s <= strength ? colors[strength] : "#D4EDF5", transition: "background 0.3s" }} />
                          ))}
                          <span style={{ fontSize: 10.5, color: colors[strength], fontWeight: 600, marginLeft: 4, minWidth: 56 }}>{labels[strength]}</span>
                        </div>
                      );
                    })()}
                  </div>
                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSub, display: "block", marginBottom: 5 }}>Confirm password</label>
                    <div className="ftx-input-wrap" style={{ ...inputStyle, transition: "border-color 0.18s, box-shadow 0.18s", borderColor: suConfirm && suPw !== suConfirm ? "#EF4444" : T.border }}>
                      <Lock size={15} color={T.textSub} style={{ flexShrink: 0 }} />
                      <input id="signup-confirm" type={suShowPw ? "text" : "password"} required value={suConfirm} onChange={e => setSuConfirm(e.target.value)}
                        placeholder="Re-enter password" style={inputFocus} />
                    </div>
                  </div>

                  {suError && (
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "9px 12px", borderRadius: 10, background: T.errorSoft, color: T.error, fontSize: 12 }}>
                      <AlertTriangle size={13} style={{ marginTop: 1, flexShrink: 0 }} />{suError}
                    </div>
                  )}

                  <button id="signup-submit" type="submit" disabled={loading} className="ftx-primary-btn"
                    style={{
                      width: "100%", padding: "12px 0", borderRadius: 14, border: "none", cursor: loading ? "not-allowed" : "pointer",
                      fontFamily: "Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 14,
                      color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                      background: loading ? "#A78BFA" : "linear-gradient(135deg,#7C3AED,#2563EB)",
                      boxShadow: loading ? "none" : "0 2px 16px rgba(124,58,237,0.3)",
                    }}>
                    {loading ? <Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} /> : <Sparkles size={15} />}
                    {loading ? "Submitting…" : "Request Access"}
                  </button>

                  <p style={{ textAlign: "center", fontSize: 11.5, color: T.textSub, marginTop: 2 }}>
                    By signing up you agree to our{" "}
                    <span style={{ color: T.primary, fontWeight: 600, cursor: "pointer" }}>Terms of Service</span>{" & "}
                    <span style={{ color: T.primary, fontWeight: 600, cursor: "pointer" }}>Privacy Policy</span>.
                  </p>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   SIDEBAR / TOPBAR
============================================================ */
const NAV = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "live", label: "Live Transactions", icon: Activity },
  { key: "history", label: "Transaction History", icon: Clock },
  { key: "network", label: "Fraud Network", icon: Share2 },
  { key: "geo", label: "Geo Intelligence", icon: MapPin },
  { key: "dna", label: "Fraud DNA", icon: Fingerprint },
  { key: "investigations", label: "Investigations", icon: ShieldAlert },
  { key: "simulator", label: "Simulator", icon: FlaskConical },
  { key: "analytics", label: "Analytics", icon: BarChart3 },
];

function Sidebar({ page, setPage }) {
  return (
    <div className="w-60 shrink-0 h-full flex flex-col py-5 px-3" style={{ background: C.surface, borderRight: `1px solid ${C.border}` }}>
      <div className="flex items-center gap-2 px-3 mb-7">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: C.primary }}>
          <Zap size={16} color="#fff" />
        </div>
        <span className="font-bold text-[15px] tracking-tight" style={{ color: C.text }}>FINTRACEX</span>
      </div>
      <div className="space-y-1 flex-1">
        {NAV.map(n => {
          const active = page === n.key;
          return (
            <button key={n.key} onClick={() => setPage(n.key)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors"
              style={{ background: active ? C.primarySoft : "transparent", color: active ? C.primary : C.textSub }}>
              <n.icon size={17} />{n.label}
            </button>
          );
        })}
      </div>
      <div className="pt-3" style={{ borderTop: `1px solid ${C.border}` }}>
        <button onClick={() => setPage("settings")} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium"
          style={{ background: page === "settings" ? C.primarySoft : "transparent", color: page === "settings" ? C.primary : C.textSub }}>
          <Settings size={17} />Settings
        </button>
      </div>
    </div>
  );
}

function Topbar({ title, onDemo, onCoordinated, demoRunning, coordRunning, user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const busy = demoRunning || coordRunning;
  const initials = user.name.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="flex items-center justify-between px-7 py-4 relative" style={{ borderBottom: `1px solid ${C.border}`, background: C.surface }}>
      <div>
        <div className="text-[17px] font-bold" style={{ color: C.text }}>{title}</div>
        <div className="text-xs mt-0.5" style={{ color: C.textSub }}>Synthetic Demo Data Â· Real-time fraud & risk intelligence</div>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative">
          <button onClick={() => setMenuOpen(o => !o)} disabled={busy}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold"
            style={{ background: C.primary, color: "#fff", opacity: busy ? 0.7 : 1 }}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
            {demoRunning ? "Running scenario…" : coordRunning ? "Running simulation…" : "Demo Scenarios"}
          </button>
          {menuOpen && !busy && (
            <div className="absolute right-0 top-11 w-64 rounded-xl overflow-hidden z-40" style={{ background: C.surface, border: `1px solid ${C.border}`, boxShadow: "0 8px 24px rgba(23,32,51,0.12)" }}>
              <button onClick={() => { setMenuOpen(false); onDemo(); }} className="w-full text-left px-4 py-3 text-sm hover:opacity-80" style={{ color: C.text, borderBottom: `1px solid ${C.border}` }}>
                <div className="font-semibold">Launch Demo Scenario</div>
                <div className="text-xs mt-0.5" style={{ color: C.textSub }}>Single critical transaction, full explanation</div>
              </button>
              <button onClick={() => { setMenuOpen(false); onCoordinated(); }} className="w-full text-left px-4 py-3 text-sm hover:opacity-80" style={{ color: C.text }}>
                <div className="font-semibold flex items-center gap-1.5">Launch Coordinated Fraud Simulation <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: C.criticalSoft, color: C.critical }}>HARD MODE</span></div>
                <div className="text-xs mt-0.5" style={{ color: C.textSub }}>4 legitimate-looking transactions reveal a hidden network</div>
              </button>
            </div>
          )}
        </div>
        <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: C.secondary }}>
          <Bell size={16} color={C.textSub} />
        </div>
        <div className="relative">
          <button onClick={() => setUserMenuOpen(o => !o)} className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full" style={{ background: C.secondary }}>
            <div className="w-7 h-7 rounded-full flex items-center justify-center font-semibold text-xs" style={{ background: C.primarySoft, color: C.primary }}>{initials}</div>
            <ChevronDown size={14} color={C.textSub} />
          </button>
          {userMenuOpen && (
            <div className="absolute right-0 top-11 w-60 rounded-xl overflow-hidden z-40" style={{ background: C.surface, border: `1px solid ${C.border}`, boxShadow: "0 8px 24px rgba(23,32,51,0.12)" }}>
              <div className="px-4 py-3" style={{ borderBottom: `1px solid ${C.border}` }}>
                <div className="text-sm font-semibold" style={{ color: C.text }}>{user.name}</div>
                <div className="text-xs mt-0.5" style={{ color: C.textSub }}>{user.email}</div>
                <span className="inline-block mt-2 text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: C.primarySoft, color: C.primary }}>{user.role}</span>
              </div>
              <button onClick={() => { setUserMenuOpen(false); onLogout(); }} className="w-full flex items-center gap-2 px-4 py-3 text-sm hover:opacity-80" style={{ color: C.critical }}>
                <LogOut size={14} />Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   PAGE: OVERVIEW
============================================================ */
const TREND = Array.from({ length: 14 }, (_, i) => ({
  day: `D${i + 1}`, risk: 40 + Math.round(20 * Math.sin(i / 2) + int(-4, 8)), volume: int(70, 130) * 1000,
}));
const RISK_DIST = [
  { name: "Normal", value: 74, color: C.normal }, { name: "Medium", value: 15, color: C.medium },
  { name: "High", value: 7, color: C.high }, { name: "Critical", value: 4, color: C.critical },
];

function Overview({ txns, alerts, openTxn, setPage }) {
  const topMerchants = [...MERCHANTS].sort((a, b) => b.risk - a.risk).slice(0, 5);
  const suspiciousDevices = DEVICES.filter(d => d.shared);
  return (
    <div className="p-7 space-y-6">
      <div className="flex gap-4 flex-wrap">
        <KPI icon={Activity} label="Total Transactions" value="1.2M+" sub="+4.2%" />
        <KPI icon={CheckCircle2} label="Transactions Analyzed" value="1.19M" />
        <KPI icon={AlertTriangle} label="Suspicious Transactions" value="3,842" accent="MEDIUM" />
        <KPI icon={Share2} label="Active Fraud Networks" value="27" accent="HIGH" />
        <KPI icon={ShieldAlert} label="Critical Alerts" value="12" accent="CRITICAL" />
      </div>

      <div className="grid grid-cols-3 gap-5">
        <Card className="p-5 col-span-2">
          <SectionTitle>Fraud Risk Trend (14 days)</SectionTitle>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={TREND}>
              <defs>
                <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C.primary} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={C.primary} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={C.border} vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: C.textSub }} axisLine={{ stroke: C.border }} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: C.textSub }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${C.border}` }} />
              <Area type="monotone" dataKey="risk" stroke={C.primary} fill="url(#riskGrad)" strokeWidth={2.5} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-5">
          <SectionTitle>Risk Distribution</SectionTitle>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={RISK_DIST} dataKey="value" innerRadius={55} outerRadius={82} paddingAngle={3}>
                {RISK_DIST.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${C.border}` }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-2 mt-1">
            {RISK_DIST.map((e, i) => (
              <div key={i} className="flex items-center gap-1.5 text-xs" style={{ color: C.textSub }}>
                <span className="w-2 h-2 rounded-full" style={{ background: e.color }} />{e.name} {e.value}%
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-5">
        <Card className="p-5 col-span-2">
          <SectionTitle right={<button onClick={() => setPage("investigations")} className="text-xs font-semibold flex items-center gap-1" style={{ color: C.primary }}>View all<ChevronRight size={13} /></button>}>
            Recent Alerts
          </SectionTitle>
          <div className="space-y-2">
            {alerts.slice(0, 5).map(a => (
              <button key={a.id} onClick={() => openTxn(a)} className="w-full flex items-center justify-between p-3 rounded-xl text-left hover:opacity-90" style={{ background: C.secondary }}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: riskSoft(a.riskLevel) }}>
                    <AlertTriangle size={14} color={riskColor(a.riskLevel)} />
                  </div>
                  <div>
                    <div className="text-sm font-semibold" style={{ color: C.text }}>{a.id} Â· {a.accountName}</div>
                    <div className="text-xs" style={{ color: C.textSub }}>{a.merchant} Â· {fmtINR(a.amount)}</div>
                  </div>
                </div>
                <Badge level={a.riskLevel}>{a.riskScore}</Badge>
              </button>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <SectionTitle>Suspicious Devices</SectionTitle>
          <div className="space-y-2 mb-4">
            {suspiciousDevices.map(d => (
              <div key={d.id} className="flex items-center justify-between text-sm p-2.5 rounded-xl" style={{ background: C.criticalSoft }}>
                <span className="flex items-center gap-2" style={{ color: C.text }}><Smartphone size={14} color={C.critical} />{d.id}</span>
                <span className="text-xs font-semibold" style={{ color: C.critical }}>shared Ã—{RING_SIZE / 2}</span>
              </div>
            ))}
          </div>
          <SectionTitle>Top Risky Merchants</SectionTitle>
          <div className="space-y-1.5">
            {topMerchants.map(m => (
              <div key={m.id} className="flex items-center justify-between text-sm">
                <span style={{ color: C.text }}>{m.name}</span>
                <Badge level={levelFromScore(m.risk)}>{m.risk}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ============================================================
   PAGE: LIVE TRANSACTIONS
============================================================ */
function LiveTransactions({ txns, openTxn, live }) {
  return (
    <div className="p-7">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between p-5" style={{ borderBottom: `1px solid ${C.border}` }}>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: live ? C.normal : C.textSub }} />
            <span className="text-sm font-semibold" style={{ color: C.text }}>LIVE DEMO STREAM</span>
          </div>
          <span className="text-xs" style={{ color: C.textSub }}>{txns.length} transactions</span>
        </div>
        <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead style={{ background: C.secondary, position: "sticky", top: 0 }}>
              <tr>
                {["Transaction", "Account", "Amount", "Merchant", "Location", "Device", "Time", "Risk", "Status"].map(h => (
                  <th key={h} className="text-left px-4 py-2.5 font-semibold text-xs" style={{ color: C.textSub }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {txns.map(t => (
                <tr key={t.id} onClick={() => openTxn(t)} className="cursor-pointer hover:opacity-90" style={{ borderTop: `1px solid ${C.border}` }}>
                  <td className="px-4 py-3 font-medium" style={{ color: C.text }}>{t.id}</td>
                  <td className="px-4 py-3" style={{ color: C.text }}>{t.accountName}</td>
                  <td className="px-4 py-3 font-semibold" style={{ color: C.text }}>{fmtINR(t.amount)}</td>
                  <td className="px-4 py-3" style={{ color: C.textSub }}>{t.merchant}</td>
                  <td className="px-4 py-3" style={{ color: C.textSub }}>{t.location}</td>
                  <td className="px-4 py-3" style={{ color: C.textSub }}>{t.device}</td>
                  <td className="px-4 py-3" style={{ color: C.textSub }}>{fmtTime(t.timestamp)}</td>
                  <td className="px-4 py-3"><Badge level={t.riskLevel}>{t.riskScore}</Badge></td>
                  <td className="px-4 py-3"><StatusPill status={t.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ============================================================
   PAGE: FRAUD NETWORK (graph)
============================================================ */
const NODE_STYLE = {
  account: { r: 12, color: (n) => riskColor(n.ref.riskLevel) },
  device: { r: 8, color: (n) => n.ref.shared ? C.critical : "#94A3B8" },
  ip: { r: 8, color: (n) => n.ref.shared ? C.high : "#B7BFCC" },
  merchant: { r: 9, color: (n) => n.ref.isRing ? "#9333EA" : "#6366F1" },
};

function FraudNetworkPage({ setSelectedAccount, setPage }) {
  const [filter, setFilter] = useState("all");
  const [hoverNode, setHoverNode] = useState(null);
  const [selected, setSelected] = useState(null);

  const visibleTypes = filter === "all" ? ["account", "device", "ip", "merchant"] : [filter];
  const ringIds = new Set([...RING_ACCOUNTS.map(a => a.id), ...DEVICES.filter(d => d.shared).map(d => d.id), ...IPS.filter(d => d.shared).map(d => d.id), ...MERCHANTS.filter(m => m.isRing).map(m => m.id)]);

  return (
    <div className="p-7 grid grid-cols-3 gap-5">
      <Card className="col-span-2 p-0 overflow-hidden">
        <div className="flex items-center justify-between p-4" style={{ borderBottom: `1px solid ${C.border}` }}>
          <div className="flex items-center gap-2">
            {["all", "account", "device", "ip", "merchant"].map(f => (
              <button key={f} onClick={() => setFilter(f)} className="px-3 py-1.5 rounded-lg text-xs font-semibold capitalize"
                style={{ background: filter === f ? C.primary : C.secondary, color: filter === f ? "#fff" : C.textSub }}>
                {f}
              </button>
            ))}
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: C.criticalSoft, color: C.critical }}>
            Fraud cluster highlighted
          </span>
        </div>
        <svg viewBox="0 0 920 640" className="w-full" style={{ background: C.bg, minHeight: 560 }}>
          {GRAPH.links.map((l, i) => {
            const s = l.source, t = l.target;
            if (!visibleTypes.includes(s.type) || !visibleTypes.includes(t.type)) return null;
            const isRingEdge = ringIds.has(s.id) && ringIds.has(t.id);
            return <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y}
              stroke={isRingEdge ? C.critical : C.border} strokeWidth={isRingEdge ? 1.6 : 1} opacity={isRingEdge ? 0.55 : 0.7} />;
          })}
          {GRAPH.nodes.filter(n => visibleTypes.includes(n.type)).map(n => {
            const style = NODE_STYLE[n.type];
            const isRingNode = ringIds.has(n.id);
            return (
              <g key={n.id} transform={`translate(${n.x},${n.y})`} className="cursor-pointer"
                onMouseEnter={() => setHoverNode(n)} onMouseLeave={() => setHoverNode(null)}
                onClick={() => setSelected(n)}>
                {isRingNode && n.type === "account" && <circle r={style.r + 5} fill="none" stroke={C.critical} strokeWidth={1.5} opacity={0.35} />}
                <circle r={style.r} fill={style.color(n)} opacity={selected && selected.id !== n.id ? 0.35 : 0.92}
                  stroke="#fff" strokeWidth={1.5} />
              </g>
            );
          })}
        </svg>
        <div className="flex items-center gap-4 px-4 py-3 text-xs" style={{ borderTop: `1px solid ${C.border}`, color: C.textSub }}>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: C.critical }} />Account (critical)</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: "#94A3B8" }} />Device</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: "#B7BFCC" }} />IP</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: "#6366F1" }} />Merchant</span>
        </div>
      </Card>

      <div className="space-y-5">
        <Card className="p-5" style={{ background: C.criticalSoft, borderColor: "transparent" }}>
          <div className="flex items-center gap-2 mb-2">
            <Network size={16} color={C.critical} />
            <span className="text-sm font-bold" style={{ color: C.text }}>FRAUD NETWORK #{FRAUD_NETWORK.id}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs mb-3" style={{ color: C.text }}>
            <div>Accounts <b>{FRAUD_NETWORK.accounts}</b></div>
            <div>Devices <b>{FRAUD_NETWORK.devices}</b></div>
            <div>IP Addresses <b>{FRAUD_NETWORK.ips}</b></div>
            <div>Merchants <b>{FRAUD_NETWORK.merchants}</b></div>
          </div>
          <div className="text-2xl font-bold mb-1" style={{ color: C.critical }}>{FRAUD_NETWORK.riskScore}% network risk</div>
          <p className="text-xs" style={{ color: C.text }}>Each account looks relatively normal individually â€” but shared devices, IPs, merchants and timing reveal coordinated behavior.</p>
        </Card>

        {(selected || hoverNode) && (() => {
          const n = selected || hoverNode;
          return (
            <Card className="p-5">
              <SectionTitle right={selected && <button onClick={() => setSelected(null)}><X size={15} color={C.textSub} /></button>}>Node details</SectionTitle>
              <div className="text-sm font-bold mb-1" style={{ color: C.text }}>{n.id}</div>
              <div className="text-xs mb-3 capitalize" style={{ color: C.textSub }}>{n.type}</div>
              {n.type === "account" && (
                <>
                  <Badge level={n.ref.riskLevel}>{n.ref.riskScore}</Badge>
                  <div className="text-xs mt-2 space-y-1" style={{ color: C.text }}>
                    <div>Home: {n.ref.homeLoc}</div><div>Device: {n.ref.device}</div><div>IP: {n.ref.ip}</div>
                  </div>
                  <button onClick={() => { setSelectedAccount(n.ref); setPage("dna"); }}
                    className="mt-3 w-full py-2 rounded-xl text-xs font-semibold" style={{ background: C.primary, color: "#fff" }}>
                    Explore Fraud DNA
                  </button>
                </>
              )}
              {n.type === "device" && <div className="text-xs" style={{ color: C.text }}>{n.ref.shared ? "Shared across multiple ring accounts â€” high risk signal." : "Used by a single account."}</div>}
              {n.type === "ip" && <div className="text-xs" style={{ color: C.text }}>{n.ref.shared ? "Shared IP across ring accounts." : "Single-account IP."}</div>}
              {n.type === "merchant" && <div className="text-xs" style={{ color: C.text }}>Category: {n.ref.category} Â· Risk {n.ref.risk}</div>}
            </Card>
          );
        })()}

        <Card className="p-5">
          <SectionTitle>Fraud Intent Prediction</SectionTitle>
          <div className="text-xs mb-1" style={{ color: C.textSub }}>Current stage</div>
          <div className="text-sm font-bold mb-2" style={{ color: C.text }}>Account Testing</div>
          <div className="text-xs mb-1" style={{ color: C.textSub }}>Predicted next stage</div>
          <div className="text-sm font-bold mb-2 flex items-center gap-1" style={{ color: C.critical }}>Transaction Escalation <ArrowRight size={13} /></div>
          <div className="text-xs" style={{ color: C.textSub }}>Confidence 82% â€” prediction, not certainty.</div>
        </Card>
      </div>
    </div>
  );
}

/* ============================================================
   PAGE: FRAUD DNA
============================================================ */
function FraudDnaPage({ selectedAccount, setSelectedAccount }) {
  const [compareId, setCompareId] = useState(null);
  const acc = selectedAccount || RING_ACCOUNTS[0];
  const compare = ACCOUNTS.find(a => a.id === compareId);

  const radarData = ["velocity", "deviceReuse", "locationDrift", "amountPattern", "networkConnectivity", "timingAnomaly", "merchantSimilarity"].map(k => ({
    feature: k.replace(/([A-Z])/g, " $1").replace(/^./, s => s.toUpperCase()),
    A: acc.dna[k], B: compare ? compare.dna[k] : undefined,
  }));

  function similarity(a, b) {
    const keys = ["velocity", "deviceReuse", "locationDrift", "amountPattern", "networkConnectivity", "timingAnomaly", "merchantSimilarity"];
    const diff = keys.reduce((s, k) => s + Math.abs(a.dna[k] - b.dna[k]), 0);
    return Math.max(0, Math.round(100 - diff / keys.length));
  }

  return (
    <div className="p-7 grid grid-cols-3 gap-5">
      <Card className="p-5">
        <SectionTitle>Select Account</SectionTitle>
        <select value={acc.id} onChange={e => setSelectedAccount(ACCOUNTS.find(a => a.id === e.target.value))}
          className="w-full p-2.5 rounded-xl text-sm mb-3" style={{ border: `1px solid ${C.border}`, color: C.text }}>
          {ACCOUNTS.map(a => <option key={a.id} value={a.id}>{a.id} Â· {a.name}{a.isRing ? " âš " : ""}</option>)}
        </select>
        <div className="p-4 rounded-xl mb-3" style={{ background: riskSoft(acc.riskLevel) }}>
          <div className="text-xs" style={{ color: C.textSub }}>Overall Fraud DNA score</div>
          <div className="text-3xl font-bold" style={{ color: riskColor(acc.riskLevel) }}>{acc.dna.overall}</div>
          <Badge level={acc.riskLevel} />
        </div>
        {acc.singleSignalDemo && (
          <div className="p-3 rounded-xl text-xs mb-3" style={{ background: C.mediumSoft, color: C.text }}>
            <Info size={13} className="inline mr-1" color={C.medium} />
            Only <b>velocity</b> deviates here â€” every other signal is normal. Single-signal deviation alone keeps this at MEDIUM, not CRITICAL (false-positive reduction).
          </div>
        )}
        <SectionTitle>Compare with</SectionTitle>
        <select value={compareId || ""} onChange={e => setCompareId(e.target.value || null)}
          className="w-full p-2.5 rounded-xl text-sm" style={{ border: `1px solid ${C.border}`, color: C.text }}>
          <option value="">None</option>
          {ACCOUNTS.filter(a => a.id !== acc.id).map(a => <option key={a.id} value={a.id}>{a.id} Â· {a.name}</option>)}
        </select>
        {compare && (
          <div className="mt-3 p-3 rounded-xl text-center" style={{ background: C.primarySoft }}>
            <div className="text-xs" style={{ color: C.textSub }}>Behavioral similarity</div>
            <div className="text-2xl font-bold" style={{ color: C.primary }}>{similarity(acc, compare)}%</div>
          </div>
        )}
      </Card>

      <Card className="p-5 col-span-2">
        <SectionTitle>Behavioral Fingerprint â€” Radar</SectionTitle>
        <ResponsiveContainer width="100%" height={340}>
          <RadarChart data={radarData} outerRadius={120}>
            <PolarGrid stroke={C.border} />
            <PolarAngleAxis dataKey="feature" tick={{ fontSize: 11, fill: C.textSub }} />
            <Radar name={acc.id} dataKey="A" stroke={C.primary} fill={C.primary} fillOpacity={0.35} />
            {compare && <Radar name={compare.id} dataKey="B" stroke={C.critical} fill={C.critical} fillOpacity={0.25} />}
            <Legend />
          </RadarChart>
        </ResponsiveContainer>
        <div className="grid grid-cols-4 gap-3 mt-4">
          {Object.entries(acc.dna).filter(([k]) => k !== "overall").map(([k, v]) => (
            <div key={k} className="p-3 rounded-xl" style={{ background: C.secondary }}>
              <div className="text-xs capitalize mb-1" style={{ color: C.textSub }}>{k.replace(/([A-Z])/g, " $1")}</div>
              <div className="text-lg font-bold" style={{ color: C.text }}>{v}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ============================================================
   PAGE: INVESTIGATIONS
============================================================ */
function InvestigationsPage({ alerts, statuses, setStatus, openTxn, networkAlerts, setNetworkAlertStatus }) {
  const [summaryFor, setSummaryFor] = useState(null);
  const [summaryState, setSummaryState] = useState({ loading: false, data: null });
  const STATUS_OPTS = ["Open", "Under Investigation", "Confirmed Fraud", "False Positive", "Resolved"];

  function openSummary(alert) {
    setSummaryFor(alert);
    setSummaryState({ loading: true, data: null });
    fetchExplanation(alert).then(data => setSummaryState({ loading: false, data }));
  }
  return (
    <div className="p-7 space-y-5">
      {networkAlerts && networkAlerts.length > 0 && (
        <Card className="overflow-hidden">
          <div className="p-5 flex items-center gap-2" style={{ borderBottom: `1px solid ${C.border}` }}>
            <Network size={15} color={C.critical} />
            <span className="text-sm font-semibold" style={{ color: C.text }}>Network-Level Alerts</span>
          </div>
          <table className="w-full text-sm">
            <thead style={{ background: C.secondary }}>
              <tr>{["Alert", "Network", "Reason", "Risk", "Status"].map(h => <th key={h} className="text-left px-4 py-2.5 font-semibold text-xs" style={{ color: C.textSub }}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {networkAlerts.map(a => (
                <tr key={a.id} style={{ borderTop: `1px solid ${C.border}` }}>
                  <td className="px-4 py-3 font-medium" style={{ color: C.text }}>{a.id}</td>
                  <td className="px-4 py-3" style={{ color: C.text }}>{a.networkId}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: C.textSub }}>{a.reason}</td>
                  <td className="px-4 py-3"><Badge level={levelFromScore(a.riskScore)}>{a.riskScore}</Badge></td>
                  <td className="px-4 py-3">
                    <select value={a.status} onChange={e => setNetworkAlertStatus(a.id, e.target.value)} className="px-2 py-1.5 rounded-lg text-xs font-semibold" style={{ border: `1px solid ${C.border}`, color: C.text }}>
                      {STATUS_OPTS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <Card className="overflow-hidden">
        <div className="p-5" style={{ borderBottom: `1px solid ${C.border}` }}>
          <span className="text-sm font-semibold" style={{ color: C.text }}>Investigation Center</span>
        </div>
        <table className="w-full text-sm">
          <thead style={{ background: C.secondary }}>
            <tr>{["Alert", "Account", "Amount", "Risk", "Status", "Actions"].map(h => <th key={h} className="text-left px-4 py-2.5 font-semibold text-xs" style={{ color: C.textSub }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {alerts.map(a => (
              <tr key={a.id} style={{ borderTop: `1px solid ${C.border}` }}>
                <td className="px-4 py-3 font-medium" style={{ color: C.text }}>{a.id}</td>
                <td className="px-4 py-3" style={{ color: C.text }}>{a.accountName}</td>
                <td className="px-4 py-3" style={{ color: C.text }}>{fmtINR(a.amount)}</td>
                <td className="px-4 py-3"><Badge level={a.riskLevel}>{a.riskScore}</Badge></td>
                <td className="px-4 py-3">
                  <select value={statuses[a.id] || "Open"} onChange={e => setStatus(a.id, e.target.value)}
                    className="px-2 py-1.5 rounded-lg text-xs font-semibold" style={{ border: `1px solid ${C.border}`, color: C.text }}>
                    {STATUS_OPTS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3 flex gap-2">
                  <button onClick={() => openTxn(a)} className="text-xs font-semibold px-2.5 py-1.5 rounded-lg" style={{ background: C.secondary, color: C.text }}>Evidence</button>
                  <button onClick={() => openSummary(a)} className="text-xs font-semibold px-2.5 py-1.5 rounded-lg flex items-center gap-1" style={{ background: C.primarySoft, color: C.primary }}>
                    <Sparkles size={12} />AI Summary
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {summaryFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6" style={{ background: "rgba(23,32,51,0.4)" }} onClick={() => setSummaryFor(null)}>
          <Card className="max-w-lg w-full p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-3">
              <Sparkles size={16} color={C.primary} />
              <span className="font-bold text-sm" style={{ color: C.text }}>AI Investigation Summary</span>
            </div>

            {summaryState.loading && (
              <div className="flex items-center gap-2 py-6 justify-center" style={{ color: C.textSub }}>
                <Loader2 size={16} className="animate-spin" /><span className="text-xs">Retrieving typology reference and asking the model…</span>
              </div>
            )}

            {!summaryState.loading && summaryState.data && (
              <>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-md" style={{ background: C.primarySoft, color: C.primary }}>
                    {summaryState.data.risk_category}
                  </span>
                  <span className="text-[10px] font-semibold" style={{ color: C.textSub }}>
                    confidence {Math.round((summaryState.data.confidence || 0) * 100)}%
                  </span>
                </div>

                <p className="text-sm leading-relaxed mb-3" style={{ color: C.text }}>{summaryState.data.plain_english_reason}</p>

                {summaryState.data.contributing_signals?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {summaryState.data.contributing_signals.map((s, i) => (
                      <span key={i} className="text-[10px] font-medium px-2 py-1 rounded-md" style={{ background: C.secondary, color: C.text }}>{s}</span>
                    ))}
                  </div>
                )}

                {summaryState.data.grounded_in?.length > 0 && (
                  <p className="text-xs mb-3" style={{ color: C.textSub }}>
                    Grounded in retrieved typology: <b style={{ color: C.text }}>{summaryState.data.grounded_in.join(", ")}</b>
                  </p>
                )}

                <p className="text-xs italic mb-4" style={{ color: C.textSub }}>
                  {summaryState.data.live
                    ? "Live Claude call, grounded via RAG retrieval over the fraud-typology reference. Transaction data is synthetic."
                    : summaryState.data.backendReachable
                      ? "Backend reachable but no ANTHROPIC_API_KEY configured â€” showing the deterministic fallback summary, not a live model call."
                      : "Explanation backend isn't running â€” showing an offline templated summary. Start backend/main.py for a live, RAG-grounded Claude explanation."}
                </p>
              </>
            )}

            <button onClick={() => setSummaryFor(null)} className="w-full py-2 rounded-xl text-sm font-semibold" style={{ background: C.primary, color: "#fff" }}>Close</button>
          </Card>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   PAGE: SIMULATOR
============================================================ */
function SimulatorPage() {
  const [source, setSource] = useState(RING_ACCOUNTS[0].id);
  const [amount, setAmount] = useState(5000);
  const [device, setDevice] = useState(DEVICES[0].id);
  const [merchant, setMerchant] = useState(MERCHANTS[0].id);
  const [hour, setHour] = useState(14);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);

  function simulate() {
    setRunning(true);
    setTimeout(() => {
      const acc = ACCOUNTS.find(a => a.id === source);
      const mer = MERCHANTS.find(m => m.id === merchant);
      const dev = DEVICES.find(d => d.id === device);
      let after = FRAUD_NETWORK.riskScore - 33; // baseline before
      const breakdown = [];
      if (acc.isRing) { after += 15; breakdown.push(["Source account already in fraud network", 15]); }
      if (amount > 30000) { after += 10; breakdown.push(["High transaction amount", 10]); }
      if (dev.shared) { after += 12; breakdown.push(["Shared / ring device used", 12]); }
      if (mer.isRing) { after += 8; breakdown.push(["High-risk merchant category", 8]); }
      if (hour <= 4) { after += 5; breakdown.push(["Off-hours timing (12â€“4am)", 5]); }
      after = Math.min(99, after);
      setResult({ before: FRAUD_NETWORK.riskScore - 33, after, breakdown });
      setRunning(false);
    }, 700);
  }

  return (
    <div className="p-7 grid grid-cols-3 gap-5">
      <Card className="p-5">
        <SectionTitle>What-If Transaction Simulator</SectionTitle>
        <div className="space-y-3 text-sm">
          <div>
            <label className="text-xs font-medium" style={{ color: C.textSub }}>Source Account</label>
            <select value={source} onChange={e => setSource(e.target.value)} className="w-full mt-1 p-2.5 rounded-xl" style={{ border: `1px solid ${C.border}` }}>
              {ACCOUNTS.map(a => <option key={a.id} value={a.id}>{a.id} Â· {a.name}{a.isRing ? " âš " : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium" style={{ color: C.textSub }}>Amount (â‚¹)</label>
            <input type="number" value={amount} onChange={e => setAmount(Number(e.target.value))} className="w-full mt-1 p-2.5 rounded-xl" style={{ border: `1px solid ${C.border}` }} />
          </div>
          <div>
            <label className="text-xs font-medium" style={{ color: C.textSub }}>Merchant</label>
            <select value={merchant} onChange={e => setMerchant(e.target.value)} className="w-full mt-1 p-2.5 rounded-xl" style={{ border: `1px solid ${C.border}` }}>
              {MERCHANTS.map(m => <option key={m.id} value={m.id}>{m.name}{m.isRing ? " âš " : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium" style={{ color: C.textSub }}>Device</label>
            <select value={device} onChange={e => setDevice(e.target.value)} className="w-full mt-1 p-2.5 rounded-xl" style={{ border: `1px solid ${C.border}` }}>
              {DEVICES.map(d => <option key={d.id} value={d.id}>{d.id}{d.shared ? " (shared)" : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium" style={{ color: C.textSub }}>Hour of day: {hour}:00</label>
            <input type="range" min={0} max={23} value={hour} onChange={e => setHour(Number(e.target.value))} className="w-full" />
          </div>
          <button onClick={simulate} disabled={running} className="w-full py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2" style={{ background: C.primary, color: "#fff" }}>
            {running ? <Loader2 size={15} className="animate-spin" /> : <FlaskConical size={15} />} Simulate
          </button>
        </div>
      </Card>

      <Card className="p-5 col-span-2">
        <SectionTitle>Network Risk Projection</SectionTitle>
        {!result ? (
          <div className="h-64 flex items-center justify-center text-sm" style={{ color: C.textSub }}>Configure a transaction and click Simulate.</div>
        ) : (
          <>
            <div className="flex items-center gap-6 mb-6">
              <div className="text-center">
                <div className="text-xs" style={{ color: C.textSub }}>Before</div>
                <div className="text-4xl font-bold" style={{ color: C.text }}>{result.before}</div>
              </div>
              <ArrowRight size={22} color={C.textSub} />
              <div className="text-center">
                <div className="text-xs" style={{ color: C.textSub }}>After</div>
                <div className="text-4xl font-bold" style={{ color: riskColor(levelFromScore(result.after)) }}>{result.after}</div>
              </div>
              <div className="ml-auto text-right">
                <div className="text-xs" style={{ color: C.textSub }}>Risk change</div>
                <div className="text-2xl font-bold" style={{ color: C.critical }}>+{result.after - result.before}</div>
              </div>
            </div>
            <div className="w-full h-3 rounded-full mb-6 overflow-hidden" style={{ background: C.secondary }}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${result.after}%`, background: riskColor(levelFromScore(result.after)) }} />
            </div>
            <SectionTitle>Contributing signals</SectionTitle>
            <div className="space-y-2">
              {result.breakdown.length === 0 && <div className="text-sm" style={{ color: C.textSub }}>No additional risk signals triggered â€” transaction looks routine.</div>}
              {result.breakdown.map(([label, pts], i) => (
                <div key={i} className="flex items-center justify-between text-sm p-2.5 rounded-xl" style={{ background: C.secondary }}>
                  <span style={{ color: C.text }}>{label}</span><span className="font-semibold" style={{ color: C.critical }}>+{pts}</span>
                </div>
              ))}
            </div>
            {result.after >= 81 && (
              <div className="mt-4 p-3 rounded-xl text-xs" style={{ background: C.criticalSoft, color: C.text }}>
                <b>Predicted next stage:</b> Coordinated Transfer â€” this transaction would likely trigger network re-clustering and a new critical alert.
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

/* ============================================================
   PAGE: ANALYTICS
============================================================ */
const CATEGORY_DATA = [
  { name: "Device sharing", count: 142 }, { name: "IP sharing", count: 98 },
  { name: "Velocity abuse", count: 76 }, { name: "Location drift", count: 63 },
  { name: "Merchant collusion", count: 41 },
];

function AnalyticsPage({ allTxns }) {
  const intel = useMemo(() => merchantIntel(allTxns), [allTxns]);
  return (
    <div className="p-7 grid grid-cols-2 gap-5">
      <Card className="p-5 col-span-2">
        <SectionTitle>Merchant Intelligence â€” account concentration</SectionTitle>
        <table className="w-full text-sm">
          <thead><tr>{["Merchant", "Category", "Tx Count", "Distinct Accounts", "Avg Amount", "Signal"].map(h => <th key={h} className="text-left px-2 py-2 text-xs font-semibold" style={{ color: C.textSub }}>{h}</th>)}</tr></thead>
          <tbody>
            {intel.map(m => (
              <tr key={m.name} style={{ borderTop: `1px solid ${C.border}` }}>
                <td className="px-2 py-2 font-medium" style={{ color: C.text }}>{m.name}</td>
                <td className="px-2 py-2 text-xs" style={{ color: C.textSub }}>{m.isRing ? "High-Risk Category" : "Retail/Services"}</td>
                <td className="px-2 py-2" style={{ color: C.text }}>{m.count}</td>
                <td className="px-2 py-2" style={{ color: C.text }}>{m.distinctAccounts}</td>
                <td className="px-2 py-2" style={{ color: C.text }}>{fmtINR(m.avgAmount)}</td>
                <td className="px-2 py-2">
                  {m.distinctAccounts >= 3 && m.isRing
                    ? <span className="text-xs font-semibold" style={{ color: C.critical }}>Multiple accounts, shared merchant</span>
                    : <span className="text-xs" style={{ color: C.textSub }}>â€”</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card className="p-5">
        <SectionTitle>Transaction Volume</SectionTitle>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={TREND}>
            <CartesianGrid stroke={C.border} vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: C.textSub }} axisLine={{ stroke: C.border }} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: C.textSub }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${C.border}` }} />
            <Area type="monotone" dataKey="volume" stroke={C.primary} fill={C.primarySoft} strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </Card>
      <Card className="p-5">
        <SectionTitle>Fraud Categories</SectionTitle>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={CATEGORY_DATA} layout="vertical">
            <CartesianGrid stroke={C.border} horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 11, fill: C.textSub }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: C.textSub }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${C.border}` }} />
            <Bar dataKey="count" fill={C.primary} radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <Card className="p-5">
        <SectionTitle>Top Risky Merchants</SectionTitle>
        <table className="w-full text-sm">
          <tbody>
            {[...MERCHANTS].sort((a, b) => b.risk - a.risk).map(m => (
              <tr key={m.id} style={{ borderTop: `1px solid ${C.border}` }}>
                <td className="py-2" style={{ color: C.text }}>{m.name}</td>
                <td className="py-2 text-xs" style={{ color: C.textSub }}>{m.category}</td>
                <td className="py-2 text-right"><Badge level={levelFromScore(m.risk)}>{m.risk}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card className="p-5">
        <SectionTitle>Network Growth</SectionTitle>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={TREND.map((t, i) => ({ day: t.day, networks: Math.round(8 + i * 1.4 + int(-1, 1)) }))}>
            <CartesianGrid stroke={C.border} vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: C.textSub }} axisLine={{ stroke: C.border }} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: C.textSub }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${C.border}` }} />
            <Line type="monotone" dataKey="networks" stroke={C.critical} strokeWidth={2.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}

/* ============================================================
   PAGE: TRANSACTION HISTORY (per-account timeline + timing analysis)
============================================================ */
function TransactionHistoryPage({ allTxns, selectedAccount, setSelectedAccount }) {
  const acc = selectedAccount || RING_ACCOUNTS[0];
  const hist = useMemo(() => historyFor(allTxns, acc.id), [allTxns, acc.id]);
  const gaps = useMemo(() => gapsSeconds(hist), [hist]);
  const bursts = useMemo(() => detectSynchronizedBurst(allTxns), [allTxns]);
  const [lo, hi] = acc.normalAmountRange;

  return (
    <div className="p-7 grid grid-cols-3 gap-5">
      <Card className="p-5">
        <SectionTitle>Account</SectionTitle>
        <select value={acc.id} onChange={e => setSelectedAccount(ACCOUNTS.find(a => a.id === e.target.value))}
          className="w-full p-2.5 rounded-xl text-sm mb-4" style={{ border: `1px solid ${C.border}` }}>
          {ACCOUNTS.map(a => <option key={a.id} value={a.id}>{a.id} Â· {a.name}{a.isRing ? " âš " : ""}</option>)}
        </select>
        <div className="space-y-2 text-sm mb-4">
          <div className="flex justify-between"><span style={{ color: C.textSub }}>Normal amount range</span><span style={{ color: C.text }}>{fmtINR(lo)}â€“{fmtINR(hi)}</span></div>
          <div className="flex justify-between"><span style={{ color: C.textSub }}>Home location</span><span style={{ color: C.text }}>{acc.homeLoc}</span></div>
          <div className="flex justify-between"><span style={{ color: C.textSub }}>Usual device</span><span style={{ color: C.text }}>{acc.device}</span></div>
          <div className="flex justify-between"><span style={{ color: C.textSub }}>Transactions on record</span><span style={{ color: C.text }}>{hist.length}</span></div>
        </div>
        <SectionTitle>Synchronized bursts detected</SectionTitle>
        {bursts.length === 0 && <div className="text-xs" style={{ color: C.textSub }}>No cross-account synchronized bursts in current window.</div>}
        {bursts.map((b, i) => (
          <div key={i} className="p-3 rounded-xl text-xs mb-2" style={{ background: C.criticalSoft, color: C.text }}>
            <b>{b.length} transactions</b> across <b>{new Set(b.map(t => t.accountId)).size} accounts</b> within {Math.round((b[b.length - 1].timestamp - b[0].timestamp) / 1000)}s â€” possible synchronized coordination.
          </div>
        ))}
      </Card>

      <Card className="p-5 col-span-2">
        <SectionTitle>Transaction Timeline â€” {acc.name}</SectionTitle>
        <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
          {hist.length === 0 && <div className="text-sm" style={{ color: C.textSub }}>No transactions yet for this account.</div>}
          {hist.map((t, i) => {
            const outOfRange = t.amount < lo * 0.8 || t.amount > hi * 1.3;
            const gap = gaps[i];
            return (
              <div key={t.id} className="flex gap-3">
                <div className="flex flex-col items-center pt-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: riskColor(t.riskLevel) }} />
                  {i < hist.length - 1 && <span className="w-px flex-1 mt-1" style={{ background: C.border, minHeight: 24 }} />}
                </div>
                <div className="flex-1 p-3 rounded-xl mb-1" style={{ background: C.secondary }}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-semibold" style={{ color: C.text }}>{fmtINR(t.amount)} Â· {t.merchant}</span>
                    <Badge level={t.riskLevel}>{t.riskScore}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-x-3 text-xs" style={{ color: C.textSub }}>
                    <span>{fmtTime(t.timestamp)}</span>
                    <span>{t.location}{t.location !== acc.homeLoc && <b style={{ color: C.high }}> Â· away from home</b>}</span>
                    <span>{t.device}{t.device !== acc.device && <b style={{ color: C.high }}> Â· new device</b>}</span>
                    {outOfRange && <span style={{ color: C.critical }} className="font-semibold">Â· amount deviates from history</span>}
                    {gap !== null && gap < 30 && <span style={{ color: C.critical }} className="font-semibold">Â· {gap}s after previous (rapid)</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ============================================================
   PAGE: GEO INTELLIGENCE
============================================================ */
function GeoIntelligencePage({ allTxns, setSelectedAccount, setPage }) {
  const [filters, setFilters] = useState({ account: "all", riskLevel: "all", merchant: "all" });
  const [selectedLoc, setSelectedLoc] = useState(null);

  const filtered = useMemo(() => allTxns.filter(t =>
    (filters.account === "all" || t.accountId === filters.account) &&
    (filters.riskLevel === "all" || t.riskLevel === filters.riskLevel) &&
    (filters.merchant === "all" || t.merchant === filters.merchant)
  ), [allTxns, filters]);

  const byLoc = useMemo(() => {
    const m = {};
    filtered.forEach(t => { (m[t.location] = m[t.location] || []).push(t); });
    return m;
  }, [filtered]);

  return (
    <div className="p-7 grid grid-cols-3 gap-5">
      <Card className="col-span-2 p-0 overflow-hidden">
        <div className="flex items-center gap-2 p-4 flex-wrap" style={{ borderBottom: `1px solid ${C.border}` }}>
          <select value={filters.account} onChange={e => setFilters(f => ({ ...f, account: e.target.value }))} className="px-2.5 py-1.5 rounded-lg text-xs" style={{ border: `1px solid ${C.border}` }}>
            <option value="all">All accounts</option>
            {ACCOUNTS.map(a => <option key={a.id} value={a.id}>{a.id}</option>)}
          </select>
          <select value={filters.riskLevel} onChange={e => setFilters(f => ({ ...f, riskLevel: e.target.value }))} className="px-2.5 py-1.5 rounded-lg text-xs" style={{ border: `1px solid ${C.border}` }}>
            <option value="all">All risk levels</option>
            {["NORMAL", "MEDIUM", "HIGH", "CRITICAL"].map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <select value={filters.merchant} onChange={e => setFilters(f => ({ ...f, merchant: e.target.value }))} className="px-2.5 py-1.5 rounded-lg text-xs" style={{ border: `1px solid ${C.border}` }}>
            <option value="all">All merchants</option>
            {MERCHANTS.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
          </select>
          <span className="ml-auto text-xs" style={{ color: C.textSub }}>{filtered.length} transactions shown</span>
        </div>
        <svg viewBox="0 0 700 700" className="w-full" style={{ background: C.bg, minHeight: 560 }}>
          {Object.entries(byLoc).map(([loc, arr]) => {
            const { x, y } = project(loc);
            const suspicious = arr.filter(t => t.riskLevel === "HIGH" || t.riskLevel === "CRITICAL").length;
            const hotspotR = 18 + Math.min(24, suspicious * 3);
            return (
              <g key={loc}>
                {suspicious > 0 && <circle cx={x} cy={y} r={hotspotR} fill={C.critical} opacity={0.12} />}
                <circle cx={x} cy={y} r={5} fill={C.textSub} opacity={0.4} />
                <text x={x} y={y - hotspotR - 8} textAnchor="middle" fontSize="11" fontWeight="600" fill={C.text}>{loc}</text>
                <g className="cursor-pointer" onClick={() => setSelectedLoc(loc)}>
                  <circle cx={x} cy={y} r={hotspotR + 6} fill="transparent" />
                </g>
                {arr.map(t => {
                  const { dx, dy } = jitter(t.id);
                  return (
                    <circle key={t.id} cx={x + dx} cy={y + dy} r={t.amount > 20000 ? 6 : 4}
                      fill={riskColor(t.riskLevel)} opacity={0.85} stroke="#fff" strokeWidth={1}
                      className="cursor-pointer" onClick={() => setSelectedLoc(loc)} />
                  );
                })}
              </g>
            );
          })}
        </svg>
        <div className="flex items-center gap-4 px-4 py-3 text-xs" style={{ borderTop: `1px solid ${C.border}`, color: C.textSub }}>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: C.critical, opacity: 0.3 }} />Fraud hotspot</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: C.critical }} />Critical txn</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: C.normal }} />Normal txn</span>
          <span className="italic">Stylized relative positions, not survey-accurate</span>
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle>Location detail</SectionTitle>
        {!selectedLoc ? (
          <div className="text-sm" style={{ color: C.textSub }}>Click a city on the map to inspect activity there.</div>
        ) : (() => {
          const arr = byLoc[selectedLoc] || [];
          const accountsHere = [...new Set(arr.map(t => t.accountId))].map(id => ACCOUNTS.find(a => a.id === id)).filter(Boolean);
          const devicesHere = [...new Set(arr.map(t => t.device))];
          const merchantsHere = [...new Set(arr.map(t => t.merchant))];
          const ringCount = accountsHere.filter(a => a.isRing).length;
          return (
            <>
              <div className="text-sm font-bold mb-3" style={{ color: C.text }}>{selectedLoc}</div>
              <div className="text-xs mb-3" style={{ color: C.textSub }}>{arr.length} transactions Â· {accountsHere.length} accounts{ringCount > 0 && <b style={{ color: C.critical }}> Â· {ringCount} linked to fraud network</b>}</div>
              <div className="space-y-2 mb-3">
                {accountsHere.slice(0, 6).map(a => (
                  <button key={a.id} onClick={() => { setSelectedAccount(a); setPage("dna"); }} className="w-full flex items-center justify-between p-2 rounded-lg text-xs hover:opacity-80" style={{ background: C.secondary }}>
                    <span style={{ color: C.text }}>{a.name}</span><Badge level={a.riskLevel}>{a.riskScore}</Badge>
                  </button>
                ))}
              </div>
              <div className="text-xs mb-1" style={{ color: C.textSub }}>Devices seen</div>
              <div className="text-xs mb-3" style={{ color: C.text }}>{devicesHere.join(", ")}</div>
              <div className="text-xs mb-1" style={{ color: C.textSub }}>Merchants seen</div>
              <div className="text-xs" style={{ color: C.text }}>{merchantsHere.join(", ")}</div>
            </>
          );
        })()}
      </Card>
    </div>
  );
}

/* ============================================================
   COORDINATED FRAUD SIMULATION MODAL (hard mode demonstration)
============================================================ */
const COORD_STEPS = [
  "Generating 4 low-value transactions across 4 accounts…",
  "Analyzing each transaction individually…",
  "Cross-referencing shared devices & IP addresses…",
  "Detecting synchronized timing…",
  "Calculating network-level risk…",
  "COORDINATED FRAUD NETWORK DETECTED",
];

function CoordinatedFraudModal({ step, batch, onClose }) {
  const networkRiskNow = [24, 24, 55, 72, 94, 94][step];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6" style={{ background: "rgba(23,32,51,0.45)" }}>
      <Card className="max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-2 mb-4">
          <ShieldAlert size={18} color={step >= 5 ? C.critical : C.primary} />
          <span className="font-bold text-sm" style={{ color: C.text }}>Coordinated Fraud Simulation â€” Hard Mode</span>
          {step >= 5 && <button onClick={onClose} className="ml-auto"><X size={16} color={C.textSub} /></button>}
        </div>

        <div className="space-y-1.5 mb-5">
          {COORD_STEPS.map((s, i) => (
            <div key={i} className="flex items-center gap-2 text-sm" style={{ color: i <= step ? C.text : "#C6CCD8", fontWeight: i === 5 && step >= 5 ? 800 : 500 }}>
              {i < step ? <CheckCircle2 size={14} color={C.normal} /> : i === step ? <Loader2 size={14} className="animate-spin" color={C.primary} /> : <span className="w-3.5 h-3.5 rounded-full inline-block" style={{ border: `1.5px solid ${C.border}` }} />}
              {i === 5 ? (step >= 5 ? <span style={{ color: C.critical }}>{s}</span> : "Awaiting network risk threshold…") : s}
            </div>
          ))}
        </div>

        {step >= 1 && (
          <>
            <SectionTitle>Individual transactions</SectionTitle>
            <div className="grid grid-cols-2 gap-2 mb-5">
              {batch.map(t => (
                <div key={t.id} className="p-3 rounded-xl" style={{ background: C.secondary }}>
                  <div className="flex justify-between text-sm mb-1"><span className="font-semibold" style={{ color: C.text }}>{fmtINR(t.amount)}</span><Badge level={t.riskLevel}>{t.riskScore}</Badge></div>
                  <div className="text-xs" style={{ color: C.textSub }}>{t.accountName} Â· {fmtTime(t.timestamp)}</div>
                  {step >= 2 && <div className="text-xs mt-1" style={{ color: C.high }}>Device {t.device}{step >= 3 ? " Â· synchronized" : ""}</div>}
                </div>
              ))}
            </div>
          </>
        )}

        {step >= 4 && (
          <>
            <SectionTitle>Network risk</SectionTitle>
            <div className="w-full h-3 rounded-full mb-2 overflow-hidden" style={{ background: C.secondary }}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${networkRiskNow}%`, background: riskColor(levelFromScore(networkRiskNow)) }} />
            </div>
            <div className="text-2xl font-bold mb-4" style={{ color: riskColor(levelFromScore(networkRiskNow)) }}>{networkRiskNow}%</div>
          </>
        )}

        {step >= 5 && (
          <div className="p-4 rounded-xl" style={{ background: C.criticalSoft }}>
            <div className="text-lg font-extrabold mb-2" style={{ color: C.critical }}>COORDINATED FRAUD NETWORK DETECTED</div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs mb-1" style={{ color: C.textSub }}>Individual transactions</div>
                <div className="font-semibold" style={{ color: C.text }}>Mostly legitimate-looking (16â€“34 / 100)</div>
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: C.textSub }}>Network behavior</div>
                <div className="font-semibold" style={{ color: C.critical }}>CRITICAL RISK (94 / 100)</div>
              </div>
            </div>
            <p className="text-xs mt-3" style={{ color: C.text }}>4 accounts, shared devices, shared IP, a common merchant, and transactions synchronized within 14 seconds â€” individually unremarkable, collectively a fraud ring.</p>
            <button onClick={onClose} className="mt-4 w-full py-2 rounded-xl text-sm font-semibold" style={{ background: C.primary, color: "#fff" }}>Close & review in Investigations</button>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ============================================================
   PAGE: SETTINGS (minimal)
============================================================ */
function SettingsPage({ user, onLogout }) {
  const isAdmin = user.role === "ADMIN";
  return (
    <div className="p-7 max-w-xl space-y-5">
      <Card className="p-6">
        <SectionTitle>Account</SectionTitle>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-full flex items-center justify-center font-semibold" style={{ background: C.primarySoft, color: C.primary }}>
            {user.name.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="text-sm font-semibold" style={{ color: C.text }}>{user.name}</div>
            <div className="text-xs" style={{ color: C.textSub }}>{user.email}</div>
          </div>
          <span className="ml-auto text-xs font-bold px-2.5 py-1 rounded-full" style={{ background: C.primarySoft, color: C.primary }}>{user.role}</span>
        </div>
        <div className="flex items-center gap-2 text-xs p-2.5 rounded-lg mb-4" style={{ background: C.normalSoft, color: C.normal }}>
          <ShieldCheck size={13} />Session verified via Firebase ID token (simulated in this demo)
        </div>
        <button onClick={onLogout} className="flex items-center gap-2 text-sm font-semibold px-3.5 py-2 rounded-xl" style={{ background: C.criticalSoft, color: C.critical }}>
          <LogOut size={14} />Sign out
        </button>
      </Card>

      <Card className="p-6 space-y-4">
        <SectionTitle right={!isAdmin && <span className="text-xs font-semibold px-2 py-1 rounded-full" style={{ background: C.mediumSoft, color: C.medium }}>Admin only</span>}>
          Platform Settings
        </SectionTitle>
        {[["Risk thresholds", "Normal 0–30 · Medium 31–60 · High 61–80 · Critical 81–100"],
        ["LLM provider", "Configurable via backend — OpenAI / Gemini / OpenRouter"],
        ["Data mode", "Synthetic Demo Data — no real banking connection"]].map(([k, v], i) => (
          <div key={i} className="flex items-center justify-between py-3" style={{ borderTop: i ? `1px solid ${C.border}` : "none", opacity: isAdmin ? 1 : 0.55 }}>
            <span className="text-sm font-medium" style={{ color: C.text }}>{k}</span>
            <span className="text-xs text-right max-w-[55%]" style={{ color: C.textSub }}>{v}</span>
          </div>
        ))}
        {!isAdmin && <p className="text-xs" style={{ color: C.textSub }}>Signed in as INVESTIGATOR — these are read-only. Sign in as an admin account to edit.</p>}
      </Card>
    </div>
  );
}

/* ============================================================
   CHATBOT — FinBot Smart Fraud Intelligence Assistant
   (Privacy & Security compliant — no hardcoded API keys)
============================================================ */
const QUICK_PROMPTS = [
  "What are common fraud ring patterns?",
  "How is risk score calculated?",
  "Explain coordinated fraud detection",
  "What signals indicate high risk?",
];

function Chatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Hi! I'm **FinBot** 🤖 — your AI fraud intelligence assistant. Ask me anything about fraud patterns, risk scoring, or how FinTraceX works.", ts: Date.now() },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unread, setUnread] = useState(0);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setUnread(0);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open, messages]);

  // ── Smart local knowledge base ──────────────────────────────
  const KB = [
    { keys: ["fraud ring", "ring pattern", "fraud network", "organized fraud"],
      ans: "**Fraud rings** are coordinated groups of accounts that work together to exploit systems.\n\nKey patterns FinTraceX detects:\n• **Shared infrastructure** — multiple accounts using the same device ID or IP address\n• **Merchant overlap** — ring members transact at the same high-risk merchants\n• **Synchronized timing** — bursts of transactions within seconds of each other\n• **Louvain community detection** — graph clustering reveals hidden ring membership\n\nIn this demo, 8 ring accounts share devices D-991 and D-773 and IPs 10.22.1 / 10.22.2." },
    { keys: ["risk score", "score calculated", "how is risk", "scoring"],
      ans: "**Risk scores (0–100)** are computed from a weighted combination of signals:\n\n• Network connectivity — 25%\n• Device reuse — 20%\n• Velocity — 15%\n• Amount pattern — 15%\n• Location drift — 10%\n• Timing anomaly — 10%\n• Merchant similarity — 5%\n\n**Thresholds:** NORMAL <31 · MEDIUM 31–60 · HIGH 61–80 · CRITICAL ≥81\n\nScores above 81 trigger immediate CRITICAL alerts." },
    { keys: ["coordinated fraud", "synchronized", "burst", "coordinate"],
      ans: "**Coordinated fraud** occurs when multiple accounts execute transactions in tight synchrony — a hallmark of organized crime.\n\nFinTraceX detects it via:\n1. **Burst detection** — transactions across accounts within <30 seconds\n2. **Shared infrastructure clustering** — same device/IP graph edges\n3. **Merchant pattern overlap** — all using the same high-risk merchants\n\nTry the **Simulator → Run Coordinated Fraud** button to see a live 4-account coordinated burst visualized in real time!" },
    { keys: ["high risk", "signal", "flag", "suspicious", "indicator", "alert"],
      ans: "**High-risk signals** FinTraceX monitors:\n\n🔴 Critical signals\n• New / unrecognized device (+14–20 pts)\n• Unusual location away from home (+11–17 pts)\n• Transaction amount 3× above normal range\n• Transactions between 00:00–04:00 hours\n\n🟠 Behavioral anomalies\n• Behavioral deviation score >60\n• Velocity: >5 transactions in 10 minutes\n• Network connectivity >80\n\n🟡 Supporting signals\n• High-risk merchant category\n• IP address shared with flagged accounts" },
    { keys: ["isolation forest", "anomaly detection", "ml", "machine learning", "model"],
      ans: "FinTraceX uses a **two-layer detection engine**:\n\n**Layer 1 — Rule-Based**\nDeterministic rules: device fingerprinting, location mismatch, velocity checks, merchant category risk. Fast and explainable.\n\n**Layer 2 — Anomaly ML (Isolation Forest)**\nUnsupervised model that scores how 'isolated' a transaction is in feature space. Catches novel fraud that rules miss.\n\n**Combined Intelligence** fires when both layers agree — highest precision, lowest false-positive rate." },
    { keys: ["louvain", "graph", "community", "network graph", "cluster"],
      ans: "**Louvain community detection** is a graph algorithm that finds densely connected clusters of accounts.\n\nFinTraceX builds a graph where:\n• **Nodes** = accounts\n• **Edges** = shared device ID, shared IP, or shared merchant\n\nLouvain identifies tight communities — these are your **fraud rings**. The Fraud Network page visualizes this with red nodes (ring members) and highlighted edges.\n\nThe current demo network **FN-027** has a risk score of **94/100**." },
    { keys: ["fraud dna", "dna", "fingerprint", "profile"],
      ans: "**Fraud DNA** is FinTraceX's multi-dimensional account risk fingerprint — a radar chart across 7 axes:\n\n• Velocity · Device Reuse · Location Drift\n• Amount Pattern · Network Connectivity\n• Timing Anomaly · Merchant Similarity\n\nA ring account scores high (58–98) on all axes. A normal account scores low (3–32).\n\nVisit the **Fraud DNA** page and compare a ring account vs. a normal account — the difference is visually dramatic!" },
    { keys: ["false positive", "false alarm", "legitimate"],
      ans: "Reducing **false positives** is critical — unnecessary blocks damage customer experience.\n\nFinTraceX uses three strategies:\n1. **Multi-signal confirmation** — a single high velocity score alone doesn't flag; it needs corroborating signals\n2. **DNA profile comparison** — one outlier metric vs. a clean overall profile suggests false positive\n3. **Human-in-the-loop** — investigators can mark alerts as *False Positive* in Investigations\n\nThe demo includes one intentional false-positive account (ACC-10008) with high velocity but a clean network DNA." },
    { keys: ["investigate", "investigation", "case", "workflow"],
      ans: "The **Investigations workflow** in FinTraceX:\n\n1. **Triage** — high-risk alerts auto-populate the queue sorted by risk score\n2. **AI Summary** — click any alert to get an explanation of contributing signals\n3. **Status updates** — move cases: Open → Under Review → Confirmed Fraud or False Positive\n4. **Network alerts** — separate queue for fraud network-level alerts (FN-027 etc.)\n5. **Escalation** — Confirmed Fraud cases feed back into the model's training data\n\nGo to the **Investigations** page to try the full workflow!" },
    { keys: ["velocity", "rapid", "speed", "frequency"],
      ans: "**Velocity fraud** refers to many transactions happening in a very short time — a key money-laundering signal.\n\nFinTraceX flags:\n• >3 transactions from same account within 60 seconds → velocity alert\n• Gap <30 seconds between consecutive transactions → *rapid* label on Transaction History\n• Cross-account synchronized velocity → **Coordinated Fraud** detection\n\nVelocity contributes **15%** to the overall risk score." },
    { keys: ["device", "fingerprint device", "new device", "unrecognized"],
      ans: "**Device fingerprinting** tracks which device ID each account normally uses.\n\nRed flags:\n• A transaction from a **new/unrecognized device** adds +14–20 pts to risk score\n• Two or more accounts sharing the **same device ID** is a strong ring indicator\n\nIn this demo, devices D-991 and D-773 are shared by all 8 ring accounts. Device reuse contributes **20%** to the Fraud DNA score — the second-highest weight." },
    { keys: ["location", "geo", "geography", "city", "travel"],
      ans: "**Geo Intelligence** in FinTraceX:\n\n• Each account has a **home location** (Mumbai, Delhi, Bengaluru, etc.)\n• A transaction from a **different city** adds an *Unusual location* signal (+11–17 pts)\n• The Geo Intelligence page shows a **heat map** of suspicious transaction clusters by city\n• Multiple accounts transacting from the same non-home city simultaneously is a coordination signal\n\nVisit **Geo Intelligence** to see the live map with risk heat-spots!" },
    { keys: ["merchant", "store", "shop", "category"],
      ans: "**High-risk merchant categories** in FinTraceX:\n\nThe 3 ring-associated merchants are:\n• QuickCash Traders\n• Zenith Mobile Recharge\n• Orbit Gift Cards\n\nThese are cash-equivalent or easily resold goods — classic money-laundering channels. Transactions at these merchants add a *High-risk merchant category* signal.\n\nNormal merchants (Big Bazaar, CityFuel, GreenLeaf) carry low merchant risk scores (5–28)." },
    { keys: ["simulator", "simulate", "test", "demo"],
      ans: "The **Transaction Simulator** lets you generate synthetic fraud scenarios:\n\n• **Single demo** — injects one CRITICAL transaction and opens its AI explanation modal\n• **Coordinated fraud** — fires 4 ring accounts simultaneously, showing the step-by-step detection pipeline\n• **Live stream** — transactions auto-generate every 3.2 seconds in the background\n\nAll data is synthetic — no real banking systems are connected." },
    { keys: ["analytics", "chart", "trend", "statistics"],
      ans: "The **Analytics** page shows:\n\n• **Risk distribution** — pie chart of NORMAL/MEDIUM/HIGH/CRITICAL split\n• **Hourly transaction volume** — bar chart showing activity patterns\n• **Fraud detection rate** — trend line of flagged vs. clean over time\n• **Network growth** — how the fraud ring's connection count evolves\n• **Amount distribution** — histogram showing normal vs. anomalous amounts\n\nAll charts update in real-time as new transactions stream in." },
    { keys: ["amount", "transaction amount", "money", "value"],
      ans: "**Amount anomaly** is a key fraud signal.\n\nNormal accounts transact in the range ₹200–₹1,800. Ring accounts inject:\n• **High-value anomalous amounts**: ₹15,000–₹62,000 (55% of ring transactions)\n• These extreme values trigger a *Behavioral deviation* spike\n• Combined with late-night timing, they push risk scores to CRITICAL (81+)\n\nAmount pattern contributes **15%** to the DNA risk score." },
    { keys: ["how does fintracex work", "what is fintracex", "explain fintracex", "about fintracex"],
      ans: "**FinTraceX** is a real-time financial fraud & risk intelligence platform.\n\n🔍 **Detect** — Rules + Isolation Forest ML flag suspicious transactions instantly\n🔗 **Connect** — Graph analytics (Louvain) reveal hidden fraud ring relationships\n📈 **Predict** — Fraud DNA profiles forecast future risk before fraud happens\n\n**Key pages:**\n• Overview · Live Transactions · Transaction History\n• Fraud Network · Geo Intelligence · Fraud DNA\n• Investigations · Simulator · Analytics" },
    { keys: ["ip address", "shared ip", "infrastructure"],
      ans: "**Shared IP addresses** are a smoking gun for fraud rings.\n\nIn the FinTraceX demo:\n• Ring accounts share IPs **10.22.1** and **10.22.2**\n• Normal accounts each have unique IPs\n• Shared IP + shared device = near-certain ring membership\n\nThe Fraud Network graph draws **edges** between accounts that share IPs, making the ring visually obvious as a dense cluster." },
    { keys: ["money laundering", "launder", "aml"],
      ans: "**Money laundering** patterns FinTraceX detects:\n\n1. **Layering** — rapid small transactions to obscure the money trail (velocity signal)\n2. **Smurfing** — splitting large amounts across multiple ring accounts\n3. **Cash-equivalent purchases** — gift cards, mobile recharges (high-risk merchant signal)\n4. **Round-tripping** — money moved in/out through connected accounts (network graph)\n\nFinTraceX's Louvain graph + DNA profiling is specifically designed to surface AML patterns that per-transaction rules miss." },
    { keys: ["account takeover", "ato", "takeover", "stolen account"],
      ans: "**Account Takeover (ATO)** indicators FinTraceX flags:\n\n• 🔴 Login from new/unrecognized device\n• 🔴 Transaction location far from home\n• 🔴 Amount dramatically outside normal range\n• 🟠 Unusual hour (midnight–4am)\n• 🟠 New merchant category never used before\n\nATO typically shows a **sudden spike** in the Fraud DNA — all axes jump at once because the attacker's behavior is completely different from the real account holder's baseline." },
    { keys: ["hello", "hi", "hey", "good morning", "good afternoon", "greet"],
      ans: "Hello! 👋 I'm **FinBot**, FinTraceX's fraud intelligence assistant.\n\nI can help you understand:\n• **Fraud ring patterns** and how rings are detected\n• **Risk score calculation** and signal weights\n• **Coordinated fraud** detection workflows\n• **Fraud DNA** profiling\n• **Investigation workflows** and case management\n\nWhat would you like to explore?" },
    { keys: ["thank", "thanks", "great", "awesome", "good"],
      ans: "You're welcome! 😊 Feel free to ask me anything else about fraud detection, risk scoring, or FinTraceX features.\n\nYou can also explore the live dashboard — every page has real interactive data!" },
  ];

  function smartReply(userText) {
    const q = userText.toLowerCase();
    for (const item of KB) {
      if (item.keys.some(k => q.includes(k))) return item.ans;
    }
    const fallbacks = [
      "That's a great question! I'm specialized in financial fraud intelligence. Try asking about:\n• **Fraud ring patterns**\n• **How risk scores work**\n• **Coordinated fraud detection**\n• **The Investigations workflow**\n• **Fraud DNA profiling**",
      "I may not have a specific answer for that, but I can help with fraud detection concepts, FinTraceX features, risk scoring, network analysis, and investigation workflows.\n\nWhat would you like to explore?",
      "Interesting! Here are some topics I know deeply:\n• Risk score calculation & thresholds\n• Fraud DNA multi-dimensional profiling\n• Graph-based ring detection (Louvain)\n• ML anomaly detection (Isolation Forest)\n• Money laundering & ATO patterns\n\nAsk me anything specific!",
    ];
    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }

  function sendMessage(text) {
    const userText = (text || input).trim();
    if (!userText || loading) return;
    setInput("");
    const userMsg = { role: "user", text: userText, ts: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);
    setError("");

    setTimeout(() => {
      const reply = smartReply(userText);
      setMessages(prev => [...prev, { role: "assistant", text: reply, ts: Date.now() }]);
      if (!open) setUnread(u => u + 1);
      setLoading(false);
    }, 450);
  }

  function renderText(text) {
    // basic markdown: **bold**, *italic*, \n newlines
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((p, i) => {
      if (p.startsWith("**") && p.endsWith("**")) return <b key={i}>{p.slice(2, -2)}</b>;
      if (p.startsWith("*") && p.endsWith("*")) return <em key={i}>{p.slice(1, -1)}</em>;
      return p.split("\n").map((line, j) => <span key={`${i}-${j}`}>{line}{j < p.split("\n").length - 1 ? <br /> : null}</span>);
    });
  }

  return (
    <>
      <style>{`
        @keyframes ftx-bot-in { from{opacity:0;transform:translateY(18px) scale(0.95)} to{opacity:1;transform:none} }
        @keyframes ftx-badge-pop { 0%{transform:scale(0)} 60%{transform:scale(1.3)} 100%{transform:scale(1)} }
        @keyframes ftx-dot-bounce { 0%,80%,100%{transform:translateY(0);opacity:0.4} 40%{transform:translateY(-5px);opacity:1} }
        .ftx-bot-panel { animation: ftx-bot-in 0.3s cubic-bezier(.4,0,.2,1) both; }
        .ftx-msg-bubble:hover { opacity: 0.96; }
        .ftx-chat-input:focus { outline: none; }
        .ftx-send-btn { transition: background 0.15s, transform 0.1s; }
        .ftx-send-btn:hover:not(:disabled) { filter: brightness(1.1); transform: scale(1.05); }
        .ftx-send-btn:active:not(:disabled) { transform: scale(0.97); }
        .ftx-quick-btn { transition: all 0.15s; }
        .ftx-quick-btn:hover { background: rgba(124,58,237,0.15) !important; }
      `}</style>

      {/* Floating toggle button */}
      <button
        id="chatbot-toggle"
        onClick={() => setOpen(o => !o)}
        title="FinBot AI Assistant"
        style={{
          position: "fixed", bottom: 28, right: 28, zIndex: 1200,
          width: 60, height: 60, borderRadius: "50%", cursor: "pointer",
          border: open ? "2.5px solid #1565C0" : "2.5px solid #1976D2",
          background: open ? "#6D28D9" : "#ffffff",
          boxShadow: open
            ? "0 4px 20px rgba(21,101,192,0.5), 0 1px 6px rgba(0,0,0,0.15)"
            : "0 4px 20px rgba(25,118,210,0.28), 0 1px 6px rgba(0,0,0,0.1)",
          display: "flex", alignItems: "center", justifyContent: "center",
          transition: "all 0.22s cubic-bezier(.4,0,.2,1)",
        }}
      >
        {open
          ? <X size={24} color="#fff" />
          : (
            /* Robot icon â€” white background, blue robot face */
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Antenna */}
              <line x1="16" y1="3" x2="16" y2="7" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" />
              <circle cx="16" cy="2.5" r="1.8" fill="#7C3AED" />
              {/* Head */}
              <rect x="6" y="7" width="20" height="14" rx="4" fill="#7C3AED" />
              {/* Eyes */}
              <circle cx="11.5" cy="13" r="2.5" fill="#ffffff" />
              <circle cx="20.5" cy="13" r="2.5" fill="#ffffff" />
              <circle cx="11.5" cy="13" r="1.2" fill="#6D28D9" />
              <circle cx="20.5" cy="13" r="1.2" fill="#6D28D9" />
              {/* Mouth */}
              <rect x="11" y="17" width="10" height="2" rx="1" fill="#ffffff" opacity="0.85" />
              {/* Ears/antenna bolts */}
              <rect x="3.5" y="11" width="2.5" height="5" rx="1.2" fill="#7C3AED" opacity="0.7" />
              <rect x="26" y="11" width="2.5" height="5" rx="1.2" fill="#7C3AED" opacity="0.7" />
              {/* Neck + Body */}
              <rect x="14" y="21" width="4" height="3" rx="1" fill="#7C3AED" />
              <rect x="9" y="24" width="14" height="6" rx="3" fill="#7C3AED" opacity="0.75" />
            </svg>
          )
        }
        {/* Unread badge */}
        {!open && unread > 0 && (
          <span style={{
            position: "absolute", top: -4, right: -4, width: 20, height: 20,
            borderRadius: "50%", background: "#DC2626", color: "#fff",
            fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center",
            animation: "ftx-badge-pop 0.3s both", border: "2px solid #fff",
          }}>{unread}</span>
        )}
      </button>

      {/* Chat panel */}
      {open && (
        <div
          id="chatbot-panel"
          className="ftx-bot-panel"
          style={{
            position: "fixed", bottom: 96, right: 28, zIndex: 1100,
            width: 370, maxHeight: 560,
            background: "#fff",
            borderRadius: 22,
            boxShadow: "0 8px 48px rgba(0,120,148,0.22), 0 2px 12px rgba(0,0,0,0.08)",
            display: "flex", flexDirection: "column",
            overflow: "hidden",
            border: `1.5px solid ${C.border}`,
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          {/* Header */}
          <div style={{
            background: "linear-gradient(135deg,#7C3AED 0%,#2563EB 100%)",
            padding: "14px 16px",
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <div style={{
              width: 36, height: 36, borderRadius: "50%",
              background: "rgba(255,255,255,0.22)",
              display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0,
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M12 2C6.477 2 2 6.268 2 11.5c0 2.104.75 4.043 2 5.615V21l3.947-2.11A10.41 10.41 0 0012 19c5.523 0 10-4.268 10-7.5S17.523 2 12 2z" fill="#fff" fillOpacity="0.95" />
                <circle cx="8" cy="11.5" r="1.1" fill="#7C3AED" />
                <circle cx="12" cy="11.5" r="1.1" fill="#7C3AED" />
                <circle cx="16" cy="11.5" r="1.1" fill="#7C3AED" />
              </svg>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 14.5, color: "#fff" }}>FinBot</div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.8)", display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#3B82F6", display: "inline-block" }} />
                AI Fraud Intelligence Assistant
              </div>
            </div>
            <button onClick={() => setMessages([{ role: "assistant", text: "Hi! I'm **FinBot** ðŸ¤– â€” your AI fraud intelligence assistant. Ask me anything about fraud patterns, risk scoring, or how FinTraceX works.", ts: Date.now() }])}
              title="Clear chat"
              style={{ background: "rgba(255,255,255,0.18)", border: "none", borderRadius: 8, padding: "4px 8px", cursor: "pointer", color: "#fff", fontSize: 10, fontWeight: 600 }}>
              Clear
            </button>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "14px 12px", display: "flex", flexDirection: "column", gap: 10, background: C.bg }}>
            {messages.map((m, i) => (
              <div key={i} style={{ display: "flex", flexDirection: m.role === "user" ? "row-reverse" : "row", gap: 8, alignItems: "flex-end" }}>
                {m.role === "assistant" && (
                  <div style={{
                    width: 28, height: 28, borderRadius: "50%", flexShrink: 0,
                    background: "linear-gradient(135deg,#7C3AED,#2563EB)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                      <path d="M12 2C6.477 2 2 6.268 2 11.5c0 2.104.75 4.043 2 5.615V21l3.947-2.11A10.41 10.41 0 0012 19c5.523 0 10-4.268 10-7.5S17.523 2 12 2z" fill="#fff" />
                    </svg>
                  </div>
                )}
                <div
                  className="ftx-msg-bubble"
                  style={{
                    maxWidth: "78%", padding: "9px 13px", borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                    background: m.role === "user" ? "linear-gradient(135deg,#7C3AED,#2563EB)" : C.surface,
                    color: m.role === "user" ? "#fff" : C.text,
                    fontSize: 13, lineHeight: 1.55,
                    boxShadow: m.role === "user" ? "0 2px 10px rgba(124,58,237,0.3)" : "0 1px 4px rgba(0,80,100,0.08)",
                    border: m.role === "assistant" ? `1px solid ${C.border}` : "none",
                  }}
                >
                  {renderText(m.text)}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {loading && (
              <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                <div style={{
                  width: 28, height: 28, borderRadius: "50%",
                  background: "linear-gradient(135deg,#7C3AED,#2563EB)",
                  display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2C6.477 2 2 6.268 2 11.5c0 2.104.75 4.043 2 5.615V21l3.947-2.11A10.41 10.41 0 0012 19c5.523 0 10-4.268 10-7.5S17.523 2 12 2z" fill="#fff" />
                  </svg>
                </div>
                <div style={{
                  padding: "11px 16px", borderRadius: "16px 16px 16px 4px",
                  background: C.surface, border: `1px solid ${C.border}`,
                  boxShadow: "0 1px 4px rgba(0,80,100,0.08)",
                  display: "flex", gap: 5, alignItems: "center",
                }}>
                  {[0, 0.2, 0.4].map((delay, i) => (
                    <span key={i} style={{
                      width: 6, height: 6, borderRadius: "50%",
                      background: C.primary, display: "inline-block",
                      animation: `ftx-dot-bounce 1.1s ${delay}s ease-in-out infinite`,
                    }} />
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 10, background: "#FFEBEE", color: "#D32F2F", fontSize: 12 }}>
                <AlertTriangle size={12} style={{ flexShrink: 0 }} />{error}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick prompts */}
          {messages.length <= 2 && (
            <div style={{ padding: "8px 12px", display: "flex", flexWrap: "wrap", gap: 6, background: C.bg, borderTop: `1px solid ${C.border}` }}>
              {QUICK_PROMPTS.map((q, i) => (
                <button key={i} onClick={() => sendMessage(q)}
                  className="ftx-quick-btn"
                  style={{
                    padding: "4px 10px", borderRadius: 20, border: `1px solid ${C.border}`,
                    background: C.surface, color: C.primary, fontSize: 11, fontWeight: 600,
                    cursor: "pointer", fontFamily: "Inter, system-ui, sans-serif",
                  }}>{q}</button>
              ))}
            </div>
          )}

          {/* Input bar */}
          <div style={{
            padding: "10px 12px", background: C.surface,
            borderTop: `1.5px solid ${C.border}`,
            display: "flex", gap: 8, alignItems: "center",
          }}>
            <input
              id="chatbot-input"
              ref={inputRef}
              className="ftx-chat-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder="Ask FinBot about fraud..."
              disabled={loading}
              style={{
                flex: 1, padding: "9px 12px", borderRadius: 12,
                border: `1.5px solid ${C.border}`, fontSize: 13,
                color: C.text, background: C.bg,
                fontFamily: "Inter, system-ui, sans-serif",
                transition: "border-color 0.18s",
              }}
              onFocus={e => e.target.style.borderColor = C.primary}
              onBlur={e => e.target.style.borderColor = C.border}
            />
            <button
              id="chatbot-send"
              className="ftx-send-btn"
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              style={{
                width: 38, height: 38, borderRadius: 10, border: "none", cursor: loading || !input.trim() ? "not-allowed" : "pointer",
                background: loading || !input.trim() ? C.secondary : "linear-gradient(135deg,#7C3AED,#2563EB)",
                display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" fill={loading || !input.trim() ? C.textSub : "#fff"} />
              </svg>
            </button>
          </div>

          {/* Footer branding */}
          <div style={{ padding: "6px 12px", background: C.surface, textAlign: "center" }}>
            <span style={{ fontSize: 10, color: C.textSub }}>Powered by <b style={{ color: "#7C3AED" }}>Cohere</b> Â· FinTraceX AI</span>
          </div>
        </div>
      )}
    </>
  );
}

export default function FinTraceX() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("overview");
  const [txns, setTxns] = useState(INITIAL_TXNS);
  const [explainTxn, setExplainTxn] = useState(null);
  const [statuses, setStatuses] = useState({});
  const [selectedAccount, setSelectedAccount] = useState(RING_ACCOUNTS[0]);
  const [demoRunning, setDemoRunning] = useState(false);
  const [coordRunning, setCoordRunning] = useState(false);
  const [coordStep, setCoordStep] = useState(0);
  const [coordVisible, setCoordVisible] = useState(false);
  const [networkAlerts, setNetworkAlerts] = useState([
    { id: "FN-027-A1", networkId: "FN-027", riskScore: 94, reason: "Shared device + IP across 8 accounts, high merchant overlap", status: "Under Investigation", createdAt: new Date() },
  ]);
  const counter = useRef(1000);

  useEffect(() => {
    const iv = setInterval(() => {
      counter.current += 1;
      const t = genTransaction(counter.current, rng() < 0.3);
      setTxns(prev => [t, ...prev].slice(0, 60));
    }, 3200);
    return () => clearInterval(iv);
  }, []);

  // combined feed used by history/geo/analytics so every view shares the same data
  const allTxns = useMemo(() => [...txns, ...COORDINATED_BATCH], [txns]);
  const alerts = useMemo(() => [...txns].sort((a, b) => b.riskScore - a.riskScore).slice(0, 12), [txns]);

  function setStatus(id, status) { setStatuses(prev => ({ ...prev, [id]: status })); }
  function setNetworkAlertStatus(id, status) { setNetworkAlerts(prev => prev.map(a => a.id === id ? { ...a, status } : a)); }

  function runDemoScenario() {
    setDemoRunning(true);
    setPage("live");
    setTimeout(() => {
      const critical = genTransaction(99999, true);
      critical.riskScore = 94; critical.riskLevel = "CRITICAL"; critical.status = "Flagged";
      setTxns(prev => [critical, ...prev].slice(0, 60));
      setTimeout(() => { setExplainTxn(critical); setDemoRunning(false); }, 600);
    }, 900);
  }

  function runCoordinatedFraud() {
    setCoordRunning(true); setCoordVisible(true); setCoordStep(0);
    setTxns(prev => [...COORDINATED_BATCH, ...prev].slice(0, 60));
    const delays = [800, 1400, 1400, 1400, 1400];
    let acc = 0;
    delays.forEach((d, i) => {
      acc += d;
      setTimeout(() => setCoordStep(i + 1), acc);
    });
    setTimeout(() => {
      setCoordRunning(false);
      setNetworkAlerts(prev => [{ id: "FN-027-A2", networkId: "FN-027", riskScore: 94, reason: "Coordinated burst: 4 accounts, shared infrastructure, synchronized timing", status: "Open", createdAt: new Date() }, ...prev]);
    }, acc);
  }

  const titles = {
    overview: "Overview", live: "Live Transactions", history: "Transaction History", network: "Fraud Network",
    geo: "Geo Intelligence", dna: "Fraud DNA", investigations: "Investigations", simulator: "Transaction Simulator",
    analytics: "Analytics", settings: "Settings",
  };

  if (!user) {
    return <LoginPage onAuthenticated={(u) => { setUser(u); setPage("overview"); }} />;
  }

  function logout() {
    setUser(null); setExplainTxn(null); setCoordVisible(false);
  }

  return (
    <div className="w-full h-full flex" style={{ background: C.bg, fontFamily: "Inter, system-ui, -apple-system, sans-serif", minHeight: 780 }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');`}</style>
      <Sidebar page={page} setPage={setPage} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar title={titles[page]} onDemo={runDemoScenario} onCoordinated={runCoordinatedFraud} demoRunning={demoRunning} coordRunning={coordRunning} user={user} onLogout={logout} />
        <div className="flex-1 overflow-y-auto">
          {page === "overview" && <Overview txns={txns} alerts={alerts} openTxn={setExplainTxn} setPage={setPage} />}
          {page === "live" && <LiveTransactions txns={txns} openTxn={setExplainTxn} live />}
          {page === "history" && <TransactionHistoryPage allTxns={allTxns} selectedAccount={selectedAccount} setSelectedAccount={setSelectedAccount} />}
          {page === "network" && <FraudNetworkPage setSelectedAccount={setSelectedAccount} setPage={setPage} />}
          {page === "geo" && <GeoIntelligencePage allTxns={allTxns} setSelectedAccount={setSelectedAccount} setPage={setPage} />}
          {page === "dna" && <FraudDnaPage selectedAccount={selectedAccount} setSelectedAccount={setSelectedAccount} />}
          {page === "investigations" && <InvestigationsPage alerts={alerts} statuses={statuses} setStatus={setStatus} openTxn={setExplainTxn} networkAlerts={networkAlerts} setNetworkAlertStatus={setNetworkAlertStatus} />}
          {page === "simulator" && <SimulatorPage />}
          {page === "analytics" && <AnalyticsPage allTxns={allTxns} />}
          {page === "settings" && <SettingsPage user={user} onLogout={logout} />}
        </div>
      </div>
      <ExplainPanel txn={explainTxn} onClose={() => setExplainTxn(null)} />
      {coordVisible && <CoordinatedFraudModal step={coordStep} batch={COORDINATED_BATCH} onClose={() => setCoordVisible(false)} />}
      <Chatbot />
    </div>
  );
}

/* ============================================================
   MOUNT â€” standalone website entry point
============================================================ */
const rootEl = document.getElementById("root");
ReactDOM.createRoot(rootEl).render(<FinTraceX />);



