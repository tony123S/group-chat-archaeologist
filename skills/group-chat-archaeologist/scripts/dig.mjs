#!/usr/bin/env node
// Group Chat Archaeologist: the part that is not allowed to guess.
// The agent reads the chat and proposes finds. This script checks every quote
// against the real messages and works out each find's status by fixed rules.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const HELP = `Usage: node dig.mjs <command> [options]
  scan <export.txt>     Add a WhatsApp export and print messages not yet reviewed
  pending               Print messages not yet reviewed
  record <finds.json>   Check the agent's finds, then save them (all or nothing)
  show [F001]           Print finds with their status and evidence
  museum                Write museum.html
Options:
  --site <dir>          Where state is kept (default: ./dig-site)
  --date-order dmy|mdy  Order of dates in the export (default: dmy)
  --quorum <n>          Other people who must agree (default: 2, set on first scan)`;

const fail = (msg) => { console.error("ERROR: " + msg); process.exit(1); };
const args = process.argv.slice(2);
const opts = {}, pos = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith("--") && args[i] !== "--help") {
    if (args[i + 1] === undefined) fail(`${args[i]} needs a value`);
    opts[args[i].slice(2)] = args[++i];
  } else pos.push(args[i]);
}
const site = path.resolve(opts.site ?? "dig-site");
const ledgerPath = path.join(site, "ledger.json");

const load = () => fs.existsSync(ledgerPath)
  ? JSON.parse(fs.readFileSync(ledgerPath, "utf8"))
  : { version: 1, quorum: null, reviewed: 0, messages: [], finds: [], reopened: [] };
const writeSafe = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".tmp", text);
  fs.renameSync(file + ".tmp", file);
};
const save = (l) => writeSafe(ledgerPath, JSON.stringify(l, null, 2) + "\n");
const out = (x) => console.log(JSON.stringify(x, null, 2));

// ---------- reading exports ----------
const LINE = /^\[?(\d{1,4})[\/.-](\d{1,2})[\/.-](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPp])?\.?\s*[Mm]?\.?\]?\s*(?:-\s+)?(.*)$/;
// Text copied from WhatsApp Web puts the time first: [7:05 pm, 03/12/2026] Mei: hi
const COPIED = /^\[(\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:[ap]\.?\s?m\.?)?),\s*(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{2,4})\]/i;
const clean = (s) => s.replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, "").replace(/[\u202f\u00a0]/g, " ");

function parse(text, order) {
  const messages = [];
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = clean(raw).replace(COPIED, "[$2, $1]"), m = line.match(LINE);
    if (!m) { if (current) current.text += "\n" + line; continue; }
    let [, a, b, c, hh, mm, ss, ap, rest] = m;
    let y, mo, d;
    if (a.length === 4) [y, mo, d] = [a, b, c];
    else if (order === "mdy") [mo, d, y] = [a, b, c];
    else [d, mo, y] = [a, b, c];
    y = +y < 100 ? 2000 + +y : +y;
    let h = +hh;
    if (ap) h = (h % 12) + (ap.toLowerCase() === "p" ? 12 : 0);
    const days = new Date(Date.UTC(y, +mo, 0)).getUTCDate();
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > days)
      fail(`"${line.slice(0, 40)}" is not a valid date in ${order} order. Try --date-order ${order === "dmy" ? "mdy" : "dmy"}.`);
    const p = (n) => String(n).padStart(2, "0");
    const at = `${y}-${p(mo)}-${p(d)} ${p(h)}:${mm}${ss ? ":" + ss : ""}`;
    const cut = rest.indexOf(": ");
    if (cut < 1) { current = null; continue; } // "X joined the group" and similar
    current = { at, from: rest.slice(0, cut).trim(), text: rest.slice(cut + 2) };
    messages.push(current);
  }
  for (const m of messages) m.text = m.text.trimEnd();
  return messages;
}

function scan(file) {
  if (!file) fail("scan needs an export file");
  if (!fs.existsSync(file)) fail(`no such file: ${file}`);
  const order = opts["date-order"] ?? "dmy";
  if (!["dmy", "mdy"].includes(order)) fail("--date-order must be dmy or mdy");
  const l = load();
  if (opts.quorum !== undefined) {
    const q = Number(opts.quorum);
    if (!Number.isInteger(q) || q < 1) fail("--quorum must be a whole number of 1 or more");
    if (l.quorum !== null && l.quorum !== q) fail(`this site already uses quorum ${l.quorum}`);
    l.quorum = q;
  }
  l.quorum ??= 2;
  const parsed = parse(fs.readFileSync(file, "utf8"), order);
  if (!parsed.length) fail("no messages found. Is this a WhatsApp 'Export chat' text file?");
  // A new export repeats the old messages, so match on content and count repeats.
  const seen = new Map();
  for (const m of l.messages) seen.set(m.key, (seen.get(m.key) ?? 0) + 1);
  let added = 0;
  for (const m of parsed) {
    const key = crypto.createHash("sha256").update([m.at, m.from, m.text].join("\0")).digest("hex").slice(0, 16);
    const left = seen.get(key) ?? 0;
    if (left) { seen.set(key, left - 1); continue; }
    l.messages.push({ id: "M" + String(l.messages.length + 1).padStart(4, "0"), key, ...m });
    added++;
  }
  save(l);
  pending(l, { added, already_known: parsed.length - added });
}

function pending(l = load(), extra = {}) {
  const list = l.messages.slice(l.reviewed).map(({ id, at, from, text }) => ({ id, at, from, text }));
  out({ ...extra, quorum: l.quorum, unreviewed: list.length, review_through: list.at(-1)?.id ?? null,
    known_finds: view(l).map(({ id, topic, claim, status }) => ({ id, topic, claim, status })), messages: list });
}

// ---------- rules ----------
const index = (id) => Number(id.slice(1));

function baseStatus(f, l) {
  // The last thing each person said about a find is what counts.
  const stance = new Map();
  for (const e of [...f.agreements.map((x) => ({ ...x, yes: true })), ...f.objections.map((x) => ({ ...x, yes: false }))]
    .sort((a, b) => index(a.msg) - index(b.msg))) stance.set(e.from, e.yes);
  if ([...stance.values()].includes(false)) return "disputed";
  const others = [...stance.keys()].filter((p) => p !== f.proposal.from).length;
  return others >= l.quorum ? "decided" : "never_decided";
}

function view(l) {
  const done = l.finds.map((f) => ({ ...f, status: baseStatus(f, l) }));
  for (const f of done) {
    if (f.status !== "decided") continue;
    const next = done.filter((g) => g.supersedes === f.id && ["decided", "superseded"].includes(g.status)).at(-1);
    if (next) { f.status = "superseded"; f.superseded_by = next.id; }
  }
  return done;
}

function record(file) {
  if (!file) fail("record needs a JSON file");
  let input;
  try { input = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { fail(`cannot read ${file}: ${e.message}`); }
  const l = load(), errors = [];
  const byId = new Map(l.messages.map((m) => [m.id, m]));
  const list = (v, where) => v === undefined ? [] : Array.isArray(v) ? v : (errors.push(`${where} must be a list`), []);
  const proof = (e, where) => {
    const m = byId.get(e?.msg);
    if (!m) { errors.push(`${where}: no message ${e?.msg}`); return null; }
    if (typeof e.quote !== "string" || !e.quote.trim()) { errors.push(`${where}: quote is missing`); return null; }
    if (!m.text.includes(e.quote)) { errors.push(`${where}: "${e.quote}" is not in ${m.id}`); return null; }
    return { msg: m.id, from: m.from, at: m.at, quote: e.quote };
  };
  const addVotes = (f, src, where) => {
    for (const kind of ["agreements", "objections"]) list(src[kind], `${where}.${kind}`).forEach((e, i) => {
      const w = `${where}.${kind}[${i}]`, p = proof(e, w);
      if (!p) return;
      if (f.proposal && index(p.msg) <= index(f.proposal.msg)) return errors.push(`${w}: comes before the proposal`);
      if (kind === "agreements" && p.from === f.proposal?.from && !f.objections.some((o) => o.from === p.from))
        return errors.push(`${w}: the proposer cannot agree with themselves`);
      if ([...f.agreements, ...f.objections].some((x) => x.msg === p.msg)) return errors.push(`${w}: ${p.msg} is already used`);
      f[kind].push(p);
    });
  };

  list(input.finds, "finds").forEach((n, i) => {
    const where = `finds[${i}]`;
    if (typeof n?.topic !== "string" || !n.topic.trim() || typeof n?.claim !== "string" || !n.claim.trim()) return errors.push(`${where}: topic and claim are required`);
    const f = { id: "F" + String(l.finds.length + 1).padStart(3, "0"), topic: n.topic, claim: n.claim,
      proposal: proof(n.proposal, `${where}.proposal`), agreements: [], objections: [], supersedes: null };
    if (n.supersedes) {
      const old = l.finds.find((x) => x.id === n.supersedes);
      if (!old) errors.push(`${where}: supersedes unknown find ${n.supersedes}`);
      else if (f.proposal && index(f.proposal.msg) <= index(old.proposal?.msg ?? "M0")) errors.push(`${where}: is not newer than ${old.id}`);
      f.supersedes = n.supersedes;
    }
    addVotes(f, n, where);
    l.finds.push(f);
  });
  list(input.updates, "updates").forEach((u, i) => {
    const f = l.finds.find((x) => x.id === u?.find);
    if (!f) return errors.push(`updates[${i}]: unknown find ${u?.find}`);
    addVotes(f, u, `updates[${i}]`);
  });
  const fresh = [];
  list(input.reopened, "reopened").forEach((r, i) => {
    const where = `reopened[${i}]`, f = l.finds.find((x) => x.id === r?.find), p = proof(r, where);
    if (!f) return errors.push(`${where}: unknown find ${r?.find}`);
    if (!p) return;
    if (f.proposal && index(p.msg) <= index(f.proposal.msg)) return errors.push(`${where}: comes before the proposal`);
    if (l.reopened.some((x) => x.find === f.id && x.msg === p.msg)) return errors.push(`${where}: already recorded`);
    const item = { id: "R" + String(l.reopened.length + 1).padStart(3, "0"), find: f.id, ...p };
    l.reopened.push(item); fresh.push(item);
  });
  if (input.review_through !== undefined) {
    if (!byId.has(input.review_through)) errors.push(`review_through: no message ${input.review_through}`);
    else l.reviewed = Math.max(l.reviewed, index(input.review_through));
  } else errors.push("review_through is required");

  if (errors.length) fail("nothing was saved.\n- " + errors.join("\n- "));
  save(l);
  const finds = view(l);
  // Follow the chain so a reminder never cites a decision that was replaced.
  const latest = (id) => { const f = finds.find((x) => x.id === id); return f.superseded_by ? latest(f.superseded_by) : f; };
  out({ saved: true, finds, reopened: fresh.map((r) => ({ ...r, answer: latest(r.find) })) });
}

// ---------- museum ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LABEL = { decided: "Decided", superseded: "Replaced", never_decided: "Never actually decided", disputed: "Still disputed" };

function museum() {
  const l = load();
  if (!l.finds.length) fail("no finds yet");
  const ev = (e, role) => `<li><b>${esc(e.from)}</b> ${role}<q>${esc(e.quote)}</q><small>${esc(e.at)} · ${e.msg}</small></li>`;
  const cards = view(l).map((f) => `<article class="${f.status}">
<header><span>${f.id}</span><strong>${LABEL[f.status]}</strong></header>
<h2>${esc(f.claim)}</h2><p>${esc(f.topic)}${f.superseded_by ? ` · replaced by ${f.superseded_by}` : ""}</p>
<ul>${ev(f.proposal, "proposed")}${f.agreements.map((e) => ev(e, "agreed")).join("")}${f.objections.map((e) => ev(e, "objected")).join("")}${
    l.reopened.filter((r) => r.find === f.id).map((e) => ev(e, "brought it up again")).join("")}</ul></article>`).join("\n");
  const file = path.join(site, "museum.html");
  writeSafe(file, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Museum of Things We Already Decided</title><style>
body{margin:0;background:#f4f5f2;color:#20261f;font:16px/1.5 system-ui,sans-serif}main{max-width:1080px;margin:auto;padding:40px 20px}
h1{font-size:2rem;line-height:1.2;margin:0 0 6px}main>p{margin:0 0 28px;color:#556052}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:18px;align-items:start}
article{background:#fff;border:1px solid #d5dad1;border-radius:6px;overflow:hidden}
header{display:flex;justify-content:space-between;padding:9px 16px;color:#fff;background:#2c6e49}
.superseded header{background:#5d665b}.never_decided header{background:#a33b20}.disputed header{background:#85590a}
h2{font-size:1.15rem;line-height:1.35;margin:16px 16px 2px}.superseded h2{text-decoration:line-through}
article>p{margin:0 16px;color:#556052}ul{list-style:none;margin:12px 16px 16px;padding:0}li{padding:9px 0;border-top:1px solid #e6e9e3}
q{display:block;overflow-wrap:anywhere}small{color:#556052}</style>
<main><h1>Museum of Things We Already Decided</h1><p>${l.messages.length} messages dug up, ${l.finds.length} finds. A decision needs ${l.quorum} other ${l.quorum === 1 ? "person" : "people"} to agree.</p>
<section>${cards}</section></main></html>\n`);
  out({ museum: file });
}

function show(id) {
  const all = view(load());
  if (!id) return out(all);
  out(all.find((f) => f.id === id) ?? fail(`unknown find ${id}`));
}

const [cmd, arg] = pos;
const commands = { scan, record, show, museum, pending: () => pending() };
if (!commands[cmd]) { console.log(HELP); process.exit(cmd && cmd !== "--help" ? 1 : 0); }
commands[cmd](arg);
