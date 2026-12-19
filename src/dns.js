// Reverse-then-forward DNS verification (FCrDNS) for Node.js. Not for browsers or edge runtimes.
import { promises as dnsPromises } from "node:dns";
import { getCrawler, isVerifiedHostname, parseIp } from "./index.js";

/**
 * Checks `ip` the way operators such as Google, Apple, Microsoft and Common Crawl document:
 * 1. reverse lookup of the IP,
 * 2. the hostname must end with one of the crawler's documented suffixes,
 * 3. forward lookup of that hostname must return the same IP.
 *
 * Resolves to { verified, hostname }. verified is null when the operator documents no
 * reverse DNS hostnames for this crawler. Lookup failures count as not verified.
 * Pass `resolver` to use your own DNS (an object with reverse, resolve4 and resolve6).
 */
export async function verifyDns(crawler, ip, { resolver = dnsPromises } = {}) {
  const entry = typeof crawler === "string" ? getCrawler(crawler) : crawler;
  if (!entry) return { verified: false, hostname: null };
  if (entry.verification.reverseDns.length === 0) return { verified: null, hostname: null };
  const address = parseIp(ip);
  if (!address) return { verified: false, hostname: null };

  let hostnames;
  try {
    hostnames = await resolver.reverse(ip.trim());
  } catch {
    return { verified: false, hostname: null };
  }
  for (const hostname of hostnames) {
    if (!isVerifiedHostname(entry, hostname)) continue;
    let forward;
    try {
      forward = address.version === 4 ? await resolver.resolve4(hostname) : await resolver.resolve6(hostname);
    } catch {
      continue;
    }
    const want = address.value;
    if (forward.some((a) => { const p = parseIp(a); return p && p.version === address.version && p.value === want; })) {
      return { verified: true, hostname: hostname.replace(/\.$/, "") };
    }
  }
  return { verified: false, hostname: null };
}
