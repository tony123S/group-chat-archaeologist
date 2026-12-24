import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const script = path.join(root, "skills/group-chat-archaeologist/scripts/dig.mjs");
const sample = (f) => path.join(root, "sample", f);
function site() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dig-"));
  const run = (...a) => {
    const r = spawnSync(process.execPath, [script, ...a, "--site", dir], { encoding: "utf8" });
    return { code: r.status, err: r.stderr, json: r.status === 0 ? JSON.parse(r.stdout) : null };
  };
  const file = (name, text) => { const p = path.join(dir, name); fs.writeFileSync(p, typeof text === "string" ? text : JSON.stringify(text)); return p; };
  return { dir, run, file };
}
const statuses = (finds) => Object.fromEntries(finds.map((f) => [f.id, f.status]));

test("sample: first dig gives the four kinds of status", () => {
  const s = site();
  assert.equal(s.run("scan", sample("01-december-chat.txt")).json.added, 22);
  assert.deepEqual(statuses(s.run("record", sample("finds-1.json")).json.finds),
    { F001: "decided", F002: "superseded", F003: "never_decided", F004: "disputed", F005: "decided" });
});

test("sample: second export adds only new messages and answers with the current decision", () => {
  const s = site();
  s.run("scan", sample("01-december-chat.txt")); s.run("record", sample("finds-1.json"));
  const scan = s.run("scan", sample("02-two-weeks-later.txt")).json;
  assert.deepEqual([scan.added, scan.already_known, scan.unreviewed], [4, 22, 4]);
  const r = s.run("record", sample("finds-2.json")).json.reopened;
  assert.deepEqual(r.map((x) => [x.answer.id, x.answer.status]), [["F001", "decided"], ["F005", "decided"], ["F003", "never_decided"]]);
  assert.equal(s.run("scan", sample("02-two-weeks-later.txt")).json.unreviewed, 0);
});

test("an invented quote is refused and nothing is saved", () => {
  const s = site();
  s.run("scan", sample("01-december-chat.txt"));
  const bad = s.run("record", s.file("bad.json", { review_through: "M0022", finds: [{ topic: "t", claim: "c", proposal: { msg: "M0001", quote: "we all said yes" } }] }));
  assert.equal(bad.code, 1); assert.match(bad.err, /is not in M0001/);
  assert.deepEqual(s.run("show").json, []); assert.equal(s.run("pending").json.unreviewed, 22);
});

test("proposers cannot vote for themselves, and one person counts once", () => {
  const s = site();
  s.run("scan", s.file("c.txt", "01/12/2026, 10:00 - A: Beach?\n01/12/2026, 10:01 - A: yes beach\n01/12/2026, 10:02 - B: ok\n01/12/2026, 10:03 - B: ok ok\n"));
  const make = (agreements) => s.run("record", s.file("f.json", { review_through: "M0004", finds: [{ topic: "t", claim: "c", proposal: { msg: "M0001", quote: "Beach?" }, agreements }] }));
  assert.match(make([{ msg: "M0002", quote: "yes" }]).err, /cannot agree with themselves/);
  assert.equal(make([{ msg: "M0003", quote: "ok" }, { msg: "M0004", quote: "ok" }]).json.finds[0].status, "never_decided");
});

test("a replacement that was not agreed does not replace anything", () => {
  const s = site();
  s.run("scan", sample("01-december-chat.txt"));
  const input = JSON.parse(fs.readFileSync(sample("finds-1.json"), "utf8"));
  input.finds[4].agreements.pop();
  const st = statuses(s.run("record", s.file("f.json", input)).json.finds);
  assert.equal(st.F002, "decided"); assert.equal(st.F005, "never_decided");
});

test("someone can change their mind later", () => {
  const s = site();
  s.run("scan", s.file("c.txt", "01/12/2026, 10:00 - A: Beach?\n01/12/2026, 10:01 - B: no\n01/12/2026, 10:02 - C: ok\n01/12/2026, 10:03 - B: fine, ok\n"));
  s.run("record", s.file("f.json", { review_through: "M0003", finds: [{ topic: "t", claim: "c", proposal: { msg: "M0001", quote: "Beach?" }, agreements: [{ msg: "M0003", quote: "ok" }], objections: [{ msg: "M0002", quote: "no" }] }] }));
  assert.equal(s.run("show", "F001").json.status, "disputed");
  s.run("record", s.file("g.json", { review_through: "M0004", updates: [{ find: "F001", agreements: [{ msg: "M0004", quote: "fine, ok" }] }] }));
  assert.equal(s.run("show", "F001").json.status, "decided");
});

test("reads iPhone exports, 12-hour times, multi-line messages and repeated messages", () => {
  const s = site();
  const m = s.run("scan", s.file("c.txt", "\u200e[3/12/2026, 7:05:09\u202fPM] 小美: line one\nline two\n[3/12/2026, 7:06:00 PM] B: ok\n[3/12/2026, 7:06:00 PM] B: ok\n")).json.messages;
  assert.equal(m.length, 3); assert.equal(m[0].at, "2026-12-03 19:05:09"); assert.equal(m[0].from, "小美"); assert.equal(m[0].text, "line one\nline two");
});

test("an impossible date stops the scan and suggests the other order", () => {
  const s = site(), f = s.file("c.txt", "12/24/2026, 10:00 - A: hi\n");
  assert.match(s.run("scan", f).err, /--date-order mdy/);
  assert.equal(s.run("scan", f, "--date-order", "mdy").json.messages[0].at, "2026-12-24 10:00");
});

test("chat text cannot inject HTML into the museum", () => {
  const s = site();
  s.run("scan", s.file("c.txt", "01/12/2026, 10:00 - A: <script>alert(1)</script>\n"));
  s.run("record", s.file("f.json", { review_through: "M0001", finds: [{ topic: "t", claim: "c", proposal: { msg: "M0001", quote: "<script>alert(1)</script>" } }] }));
  assert.ok(!fs.readFileSync(s.run("museum").json.museum, "utf8").includes("<script"));
});

test("reads text copied from WhatsApp Web", () => {
  const s = site();
  const m = s.run("scan", s.file("c.txt", "[7:05 pm, 03/12/2026] Mei: dinner?\n[19:07, 03/12/2026] Uncle Hock: ok\n")).json.messages;
  assert.deepEqual(m.map((x) => [x.at, x.from, x.text]), [["2026-12-03 19:05", "Mei", "dinner?"], ["2026-12-03 19:07", "Uncle Hock", "ok"]]);
});
