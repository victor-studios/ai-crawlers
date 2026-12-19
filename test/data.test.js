import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { validate } from "./schema-validator.js";
import { root, readCrawlers, readSnapshots, rangeSources, generateDataModule } from "../scripts/lib.js";
import { match, matchAll } from "../src/index.js";

const crawlers = readCrawlers();
const schema = JSON.parse(readFileSync(join(root, "data", "crawlers.schema.json"), "utf8"));
const snapshots = readSnapshots();

test("crawlers.json matches the schema", () => {
  assert.deepEqual(validate(schema, crawlers), []);
});

test("the schema validator catches mistakes", () => {
  const broken = structuredClone(crawlers[0]);
  broken.purposes = ["mining"];
  broken.extra = true;
  delete broken.docs;
  const errors = validate(schema, [broken]);
  assert.ok(errors.some((e) => e.includes("mining")));
  assert.ok(errors.some((e) => e.includes("unexpected property extra")));
  assert.ok(errors.some((e) => e.includes("missing docs")));
});

test("ids are unique", () => {
  const ids = crawlers.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("no user-agent token is claimed by two entries", () => {
  const seen = new Map();
  for (const c of crawlers) {
    for (const token of c.userAgent.tokens) {
      const key = token.toLowerCase();
      assert.ok(!seen.has(key), `${token} is in both ${seen.get(key)} and ${c.id}`);
      seen.set(key, c.id);
    }
  }
});

test("every documentation and IP list URL uses https", () => {
  for (const c of crawlers) {
    for (const url of c.docs) assert.match(url, /^https:\/\//, `${c.id}: ${url}`);
    for (const r of c.verification.ipRanges) assert.match(r.url, /^https:\/\//, `${c.id}: ${r.url}`);
  }
});

test("every documented example user agent matches its own entry and only that entry", () => {
  for (const c of crawlers) {
    for (const example of c.userAgent.examples) {
      assert.equal(match(example)?.id, c.id, `${c.id}: ${example}`);
      assert.deepEqual(matchAll(example).map((m) => m.id), [c.id], `${c.id}: ${example}`);
    }
  }
});

test("control tokens are marked as never sent, and only they have no user-agent tokens", () => {
  for (const c of crawlers) {
    if (c.userAgent.tokens.length === 0) {
      assert.equal(c.userAgent.sentInUserAgent, false, c.id);
      assert.ok(c.robotsTxt.token, `${c.id} has neither a user-agent token nor a robots.txt token`);
    } else {
      assert.notEqual(c.userAgent.sentInUserAgent, false, c.id);
    }
  }
});

test("verified is true exactly when an IP list or reverse DNS suffix is published", () => {
  for (const c of crawlers) {
    const v = c.verification;
    assert.equal(v.verified, v.ipRanges.length > 0 || v.reverseDns.length > 0, c.id);
    if (!v.verified) assert.ok(v.note, `${c.id}: unverified entries need a note saying why`);
  }
});

test("every referenced IP list has a snapshot with the same URL, and there are no orphan snapshots", () => {
  const sources = rangeSources(crawlers);
  for (const s of sources) {
    const snap = snapshots[s.snapshot];
    assert.ok(snap, `missing data/ip-ranges/${s.snapshot}.json`);
    assert.equal(snap.url, s.url);
    assert.match(snap.fetchedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    assert.ok(snap.ipv4.length + snap.ipv6.length > 0, `${s.snapshot} is empty`);
    for (const p of snap.ipv4) assert.match(p, /^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/, `${s.snapshot}: ${p}`);
    for (const p of snap.ipv6) assert.match(p, /^[0-9a-f:.]+\/\d{1,3}$/, `${s.snapshot}: ${p}`);
  }
  const files = readdirSync(join(root, "data", "ip-ranges")).filter((f) => f.endsWith(".json"));
  const used = new Set(sources.map((s) => `${s.snapshot}.json`));
  for (const f of files) assert.ok(used.has(f), `data/ip-ranges/${f} is not used by any crawler`);
});

test("src/data.js is up to date with data/ (run `npm run build:data`)", () => {
  const current = readFileSync(join(root, "src", "data.js"), "utf8");
  assert.equal(current, generateDataModule(crawlers, snapshots));
});

test("lastChecked dates are real dates and not in the future", () => {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  for (const c of crawlers) {
    assert.ok(!Number.isNaN(Date.parse(c.lastChecked)), c.id);
    assert.ok(c.lastChecked <= tomorrow, `${c.id}: ${c.lastChecked} is in the future`);
  }
});

test("the crawler table in README.md is up to date (run `npm run build:data`)", async () => {
  const { updateReadme } = await import("../scripts/lib.js");
  const readme = readFileSync(join(root, "README.md"), "utf8");
  assert.equal(readme, updateReadme(readme, crawlers));
});
