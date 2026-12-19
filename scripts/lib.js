// Shared helpers for the scripts in this folder. Node built-ins only.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const dataDir = join(root, "data");
export const rangesDir = join(dataDir, "ip-ranges");

export function readCrawlers() {
  return JSON.parse(readFileSync(join(dataDir, "crawlers.json"), "utf8"));
}

/** Every IP list referenced by crawlers.json, once per snapshot name. */
export function rangeSources(crawlers = readCrawlers()) {
  const bySnapshot = new Map();
  for (const crawler of crawlers) {
    for (const source of crawler.verification.ipRanges) {
      const existing = bySnapshot.get(source.snapshot);
      if (existing && existing.url !== source.url) {
        throw new Error(`Snapshot "${source.snapshot}" is used for two URLs: ${existing.url} and ${source.url}`);
      }
      if (!existing) {
        bySnapshot.set(source.snapshot, {
          snapshot: source.snapshot,
          url: source.url,
          format: source.format ?? "json",
          service: source.service,
          operator: crawler.operator,
        });
      }
    }
  }
  return [...bySnapshot.values()];
}

/** Adds /32 or /128 to a bare address and lowercases IPv6. */
export function normalizePrefix(prefix) {
  const value = String(prefix).trim().toLowerCase();
  if (value.includes("/")) return value;
  return value.includes(":") ? `${value}/128` : `${value}/32`;
}

/** Parses the {"creationTime": ..., "prefixes": [{"ipv4Prefix": ...}, {"ipv6Prefix": ...}]} format. */
export function parseJsonRanges(text) {
  const doc = JSON.parse(text);
  if (!doc || !Array.isArray(doc.prefixes)) throw new Error('Expected an object with a "prefixes" array');
  const ipv4 = [];
  const ipv6 = [];
  for (const entry of doc.prefixes) {
    if (entry.ipv4Prefix) ipv4.push(normalizePrefix(entry.ipv4Prefix));
    if (entry.ipv6Prefix) ipv6.push(normalizePrefix(entry.ipv6Prefix));
  }
  return { sourceCreationTime: doc.creationTime ?? null, ipv4, ipv6 };
}

/**
 * Parses the subset of SAIL (draft-kelley-webbotauth-sail-00) that IP lists use:
 * top-level `modified`, [[prefix_sets]] with name / ipv4_prefixes / ipv6_prefixes,
 * and [[services]] with name / prefix_sets. Returns the prefixes of one service.
 */
export function parseSail(text, service) {
  const tables = [];
  let current = { kind: "top", values: {} };
  tables.push(current);
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = stripComment(lines[i]).trim();
    if (!line) continue;
    const header = line.match(/^\[\[\s*([A-Za-z0-9_]+)\s*\]\]$/);
    if (header) {
      current = { kind: header[1], values: {} };
      tables.push(current);
      continue;
    }
    const pair = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (!pair) throw new Error(`SAIL: cannot read line ${i + 1}: ${line}`);
    let raw = pair[2];
    if (raw.startsWith("[") && !balanced(raw)) {
      while (i + 1 < lines.length && !balanced(raw)) raw += ` ${stripComment(lines[++i]).trim()}`;
    }
    current.values[pair[1]] = parseValue(raw);
  }
  const sets = new Map(tables.filter((t) => t.kind === "prefix_sets").map((t) => [t.values.name, t.values]));
  const svc = tables.find((t) => t.kind === "services" && t.values.name === service);
  if (!svc) throw new Error(`SAIL: no service named "${service}"`);
  const ipv4 = [];
  const ipv6 = [];
  for (const name of svc.values.prefix_sets ?? []) {
    const set = sets.get(name);
    if (!set) throw new Error(`SAIL: service "${service}" refers to unknown prefix set "${name}"`);
    for (const p of set.ipv4_prefixes ?? []) ipv4.push(normalizePrefix(p));
    for (const p of set.ipv6_prefixes ?? []) ipv6.push(normalizePrefix(p));
  }
  const modified = tables[0].values.modified;
  return { sourceCreationTime: modified == null ? null : String(modified), ipv4, ipv6 };
}

function stripComment(line) {
  let inString = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inString = !inString;
    else if (c === "#" && !inString) return line.slice(0, i);
  }
  return line;
}

function balanced(raw) {
  let depth = 0;
  let inString = false;
  for (const c of raw) {
    if (c === '"') inString = !inString;
    else if (!inString && c === "[") depth++;
    else if (!inString && c === "]") depth--;
  }
  return depth === 0;
}

function parseValue(raw) {
  const value = raw.trim();
  if (value.startsWith("[")) {
    const items = [];
    for (const m of value.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"/g)) items.push(m[1]);
    return items;
  }
  if (value.startsWith('"')) return value.slice(1, -1);
  if (value === "true" || value === "false") return value === "true";
  if (/^-?\d+$/.test(value)) return Number(value);
  return value; // dates and anything else stay as text
}

export function parseSource(text, source) {
  return source.format === "sail" ? parseSail(text, source.service) : parseJsonRanges(text);
}

export function readSnapshots() {
  const snapshots = {};
  for (const file of readdirSync(rangesDir).sort()) {
    if (!file.endsWith(".json")) continue;
    snapshots[file.slice(0, -5)] = JSON.parse(readFileSync(join(rangesDir, file), "utf8"));
  }
  return snapshots;
}

/** The text of src/data.js, generated from data/. */
export function generateDataModule(crawlers = readCrawlers(), snapshots = readSnapshots()) {
  const ranges = {};
  for (const name of Object.keys(snapshots).sort()) {
    const s = snapshots[name];
    ranges[name] = { url: s.url, fetchedAt: s.fetchedAt, ipv4: s.ipv4, ipv6: s.ipv6 };
  }
  return [
    "// Generated by scripts/build-data.js from data/. Do not edit by hand: edit data/ and run `npm run build:data`.",
    "",
    `export const crawlers = ${JSON.stringify(crawlers)};`,
    "",
    `export const ipRanges = ${JSON.stringify(ranges)};`,
    "",
  ].join("\n");
}

const README_START = "<!-- crawlers:start (generated by npm run build:data) -->";
const README_END = "<!-- crawlers:end -->";

/** The crawler table in README.md, generated from crawlers.json. */
export function generateReadmeTable(crawlers = readCrawlers()) {
  const respects = { yes: "yes", "may-ignore": "may ignore", "not-documented": "not documented" };
  const rows = crawlers.map((c) => {
    const robots = c.robotsTxt.token ? `\`${c.robotsTxt.token}\`: ${respects[c.robotsTxt.respects]}` : `none (${respects[c.robotsTxt.respects]})`;
    const ips = c.verification.ipRanges.length
      ? c.verification.ipRanges.map((r) => `[${r.snapshot}](data/ip-ranges/${r.snapshot}.json)`).join(", ")
      : "none published";
    const rdns = c.verification.reverseDns.length ? c.verification.reverseDns.map((d) => `\`${d}\``).join(", ") : "";
    const docs = c.docs.map((u, i) => `[${i === 0 ? "docs" : "more"}](${u})`).join(", ");
    return `| ${c.name} | ${c.operator} | ${c.purposes.join(", ")} | ${robots} | ${ips} | ${rdns} | ${docs} |`;
  });
  return [
    README_START,
    "",
    "| Crawler | Operator | Purpose | robots.txt token: follows it? | Official IP list (snapshot) | Reverse DNS | Source |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...rows,
    "",
    README_END,
  ].join("\n");
}

/** README.md text with the crawler table replaced. */
export function updateReadme(text, crawlers = readCrawlers()) {
  const start = text.indexOf(README_START);
  const end = text.indexOf(README_END);
  if (start === -1 || end === -1) throw new Error("README.md has no crawler table markers");
  return text.slice(0, start) + generateReadmeTable(crawlers) + text.slice(end + README_END.length);
}
