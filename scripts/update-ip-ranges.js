#!/usr/bin/env node
// Refreshes data/ip-ranges/ from the operators' official IP lists, then regenerates src/data.js.
//
//   node scripts/update-ip-ranges.js            update every snapshot
//   node scripts/update-ip-ranges.js gptbot ... update only the snapshots these crawler ids use
//
// A snapshot is rewritten only when its prefixes change, so `fetchedAt` is the time of the
// fetch that produced the current content. A list that fails to download or parse, comes back
// empty, or shrinks by more than half is not written: the old snapshot is kept and the
// problem is reported, so one bad upstream response cannot wipe out a verified list.
// A summary is written to the file named by $UPDATE_SUMMARY (used by the weekly workflow).
import { existsSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { rangesDir, readCrawlers, rangeSources, parseSource, generateDataModule, root } from "./lib.js";

const USER_AGENT = "ai-crawlers-updater (+https://github.com/victor-studios/ai-crawlers)";
const only = new Set(process.argv.slice(2));
const crawlers = readCrawlers();
let sources = rangeSources(crawlers);
if (only.size > 0) {
  const wanted = new Set(
    crawlers.filter((c) => only.has(c.id)).flatMap((c) => c.verification.ipRanges.map((r) => r.snapshot)),
  );
  sources = sources.filter((s) => wanted.has(s.snapshot));
}

const changed = [];
const problems = [];

for (const source of sources) {
  const file = join(rangesDir, `${source.snapshot}.json`);
  const previous = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  let parsed;
  try {
    const response = await fetch(source.url, {
      headers: { "user-agent": USER_AGENT, accept: "application/json, application/toml, text/plain, */*" },
      redirect: "follow",
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    parsed = parseSource(await response.text(), source);
  } catch (error) {
    problems.push(`${source.snapshot}: could not fetch or parse ${source.url} (${error.message}); kept the old snapshot`);
    continue;
  }

  const ipv4 = [...new Set(parsed.ipv4)].sort(comparePrefixes);
  const ipv6 = [...new Set(parsed.ipv6)].sort(comparePrefixes);
  const count = ipv4.length + ipv6.length;
  const previousCount = previous ? previous.ipv4.length + previous.ipv6.length : 0;
  if (count === 0) {
    problems.push(`${source.snapshot}: ${source.url} returned no prefixes; kept the old snapshot`);
    continue;
  }
  if (previous && count < previousCount / 2) {
    problems.push(
      `${source.snapshot}: ${source.url} shrank from ${previousCount} to ${count} prefixes; kept the old snapshot for a person to check`,
    );
    continue;
  }
  if (previous && same(previous.ipv4, ipv4) && same(previous.ipv6, ipv6)) continue;

  const snapshot = {
    url: source.url,
    operator: source.operator,
    fetchedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    sourceCreationTime: parsed.sourceCreationTime,
    ipv4,
    ipv6,
  };
  writeFileSync(file, `${JSON.stringify(snapshot, null, 2)}\n`);
  const added = previous ? [...ipv4, ...ipv6].filter((p) => !previous.ipv4.includes(p) && !previous.ipv6.includes(p)).length : count;
  const removed = previous ? [...previous.ipv4, ...previous.ipv6].filter((p) => !ipv4.includes(p) && !ipv6.includes(p)).length : 0;
  changed.push(`${source.snapshot}: ${count} prefixes (+${added} / -${removed}) from ${source.url}`);
}

writeFileSync(join(root, "src", "data.js"), generateDataModule());

const lines = [];
lines.push(changed.length ? "Updated snapshots:" : "No snapshot changed.");
for (const line of changed) lines.push(`- ${line}`);
if (problems.length) {
  lines.push("", "Problems (old snapshots kept):");
  for (const line of problems) lines.push(`- ${line}`);
}
const summary = lines.join("\n");
console.log(summary);
if (process.env.UPDATE_SUMMARY) appendFileSync(process.env.UPDATE_SUMMARY, `${summary}\n`);
if (problems.length === sources.length && sources.length > 0) process.exitCode = 1;

function same(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function comparePrefixes(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
