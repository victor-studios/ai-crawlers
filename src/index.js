import { crawlers, ipRanges } from "./data.js";

export { crawlers, ipRanges };

const byId = new Map(crawlers.map((c) => [c.id, c]));

// Longest tokens first, so a more specific token wins if two could match.
const matchers = crawlers
  .flatMap((crawler) => crawler.userAgent.tokens.map((token) => ({ token, crawler, re: tokenRegExp(token) })))
  .sort((a, b) => b.token.length - a.token.length);

function tokenRegExp(token) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // A whole token: not preceded or followed by a letter, digit or hyphen.
  // So "Googlebot" matches "Googlebot/2.1" but not "Googlebot-Image/1.0".
  return new RegExp(`(?:^|[^A-Za-z0-9-])${escaped}(?![A-Za-z0-9-])`, "i");
}

/** Returns the crawler with this id, or undefined. */
export function getCrawler(id) {
  return byId.get(id);
}

/** Returns the crawler whose token appears in the User-Agent header, or null. */
export function match(userAgent) {
  if (typeof userAgent !== "string" || userAgent === "") return null;
  for (const m of matchers) if (m.re.test(userAgent)) return m.crawler;
  return null;
}

/** Returns every crawler whose token appears in the User-Agent header. */
export function matchAll(userAgent) {
  if (typeof userAgent !== "string" || userAgent === "") return [];
  const found = [];
  for (const m of matchers) if (m.re.test(userAgent) && !found.includes(m.crawler)) found.push(m.crawler);
  return found;
}

/** Crawlers with the given purpose (training, search, user-fetch, agent, ads, dataset, other). */
export function byPurpose(purpose) {
  return crawlers.filter((c) => c.purposes.includes(purpose));
}

/** The robots.txt tokens of the given crawlers (all by default), without nulls or duplicates. */
export function robotsTokens(list = crawlers) {
  return [...new Set(list.map((c) => c.robotsTxt.token).filter(Boolean))];
}

/** true when the operator publishes an IP list for this crawler, so isVerifiedIp can say yes. */
export function hasIpRanges(crawler) {
  const entry = resolve(crawler);
  return Boolean(entry && entry.verification.ipRanges.length > 0);
}

/**
 * true when `ip` is inside one of the IP ranges the operator publishes for this crawler,
 * checked against the snapshot shipped with this package. false otherwise, including when
 * the operator publishes no list (see hasIpRanges) or `ip` is not a valid address.
 */
export function isVerifiedIp(crawler, ip) {
  const entry = resolve(crawler);
  if (!entry) return false;
  const address = parseIp(ip);
  if (!address) return false;
  for (const source of entry.verification.ipRanges) {
    for (const range of compiled(source.snapshot)[address.version]) {
      if (inRange(address.value, range, address.version)) return true;
    }
  }
  return false;
}

/**
 * true when `hostname` (from a reverse DNS lookup) ends with one of the crawler's documented
 * suffixes. This is only half of the check: also resolve the hostname forward and confirm it
 * gives back the same IP. `@victor-studios/ai-crawlers/dns` does both in Node.
 */
export function isVerifiedHostname(crawler, hostname) {
  const entry = resolve(crawler);
  if (!entry || typeof hostname !== "string") return false;
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return entry.verification.reverseDns.some((suffix) => host.endsWith(`.${suffix}`));
}

/**
 * Matches the User-Agent and checks the IP in one call.
 * verified is true or false when the operator publishes an IP list, and null when it does not.
 */
export function verify(userAgent, ip) {
  const crawler = match(userAgent);
  if (!crawler) return { crawler: null, verified: null };
  if (!hasIpRanges(crawler)) return { crawler, verified: null };
  return { crawler, verified: isVerifiedIp(crawler, ip) };
}

function resolve(crawler) {
  if (typeof crawler === "string") return byId.get(crawler);
  if (crawler && typeof crawler === "object" && crawler.verification) return crawler;
  return undefined;
}

// --- IP parsing and CIDR matching --------------------------------------------------------

const cache = new Map();

function compiled(snapshot) {
  let result = cache.get(snapshot);
  if (!result) {
    const raw = ipRanges[snapshot] ?? { ipv4: [], ipv6: [] };
    result = { 4: raw.ipv4.map((p) => parseCidr(p, 4)).filter(Boolean), 6: raw.ipv6.map((p) => parseCidr(p, 6)).filter(Boolean) };
    cache.set(snapshot, result);
  }
  return result;
}

function parseCidr(prefix, version) {
  const [addr, bitsText] = prefix.split("/");
  const parsed = parseIp(addr);
  const max = version === 4 ? 32 : 128;
  const bits = bitsText === undefined ? max : Number(bitsText);
  if (!parsed || parsed.version !== version || !Number.isInteger(bits) || bits < 0 || bits > max) return null;
  return { value: parsed.value, bits };
}

function inRange(value, range, version) {
  if (version === 4) {
    if (range.bits === 0) return true;
    const mask = (0xffffffff << (32 - range.bits)) >>> 0;
    return ((value & mask) >>> 0) === ((range.value & mask) >>> 0);
  }
  const shift = BigInt(128 - range.bits);
  return value >> shift === range.value >> shift;
}

/** Parses an IPv4 or IPv6 address. IPv4-mapped IPv6 addresses (::ffff:a.b.c.d) become IPv4. */
export function parseIp(input) {
  if (typeof input !== "string") return null;
  let text = input.trim();
  if (text.startsWith("[") && text.endsWith("]")) text = text.slice(1, -1);
  const zone = text.indexOf("%");
  if (zone !== -1) text = text.slice(0, zone);
  if (!text.includes(":")) {
    const v4 = parseIpv4(text);
    return v4 === null ? null : { version: 4, value: v4 };
  }
  const v6 = parseIpv6(text);
  if (v6 === null) return null;
  if (v6 >> 32n === 0xffffn) return { version: 4, value: Number(v6 & 0xffffffffn) };
  return { version: 6, value: v6 };
}

function parseIpv4(text) {
  const parts = text.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part) || (part.length > 1 && part[0] === "0")) return null;
    const n = Number(part);
    if (n > 255) return null;
    value = value * 256 + n;
  }
  return value;
}

function parseIpv6(text) {
  let head = text;
  let tail = "";
  const doubleColon = text.indexOf("::");
  if (doubleColon !== -1) {
    if (text.indexOf("::", doubleColon + 1) !== -1) return null;
    head = text.slice(0, doubleColon);
    tail = text.slice(doubleColon + 2);
  }
  const headGroups = head === "" ? [] : head.split(":");
  const tailGroups = tail === "" ? [] : tail.split(":");
  const groups = [...headGroups, ...tailGroups];
  // An embedded IPv4 address in the last group counts as two groups.
  const last = groups[groups.length - 1];
  let v4 = null;
  if (last !== undefined && last.includes(".")) {
    v4 = parseIpv4(last);
    if (v4 === null) return null;
    (tailGroups.length ? tailGroups : headGroups).pop();
  }
  const words = [...headGroups, ...tailGroups].map((g) => (/^[0-9a-fA-F]{1,4}$/.test(g) ? Number.parseInt(g, 16) : Number.NaN));
  if (words.some(Number.isNaN)) return null;
  const needed = v4 === null ? 8 : 6;
  const present = headGroups.length + tailGroups.length;
  if (doubleColon === -1 ? present !== needed : present >= needed) return null;
  const zeros = needed - present;
  const all = [
    ...headGroups.map((g) => Number.parseInt(g, 16)),
    ...new Array(zeros).fill(0),
    ...tailGroups.map((g) => Number.parseInt(g, 16)),
  ];
  let value = 0n;
  for (const w of all) value = (value << 16n) | BigInt(w);
  if (v4 !== null) value = (value << 32n) | BigInt(v4);
  return value;
}
