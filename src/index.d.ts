export type Purpose = "training" | "search" | "user-fetch" | "agent" | "ads" | "dataset" | "other";

export interface IpRangeSource {
  /** The operator's official IP list. */
  url: string;
  /** Name of the snapshot in data/ip-ranges/ (without .json). */
  snapshot: string;
  /** json (default) or sail. */
  format?: "json" | "sail";
  /** For sail lists: the service whose prefixes apply. */
  service?: string;
}

export interface Crawler {
  /** Stable identifier, for example "gptbot". */
  id: string;
  /** The name the operator uses, for example "GPTBot". */
  name: string;
  operator: string;
  purposes: Purpose[];
  description: string;
  robotsTxt: {
    /** The robots.txt User-agent token, or null when the operator documents none. */
    token: string | null;
    respects: "yes" | "may-ignore" | "not-documented";
    note?: string;
  };
  userAgent: {
    /** Substrings matched (case-insensitively, as whole tokens) in the User-Agent header. */
    tokens: string[];
    /** Full strings exactly as the operator documents them. */
    examples: string[];
    /** false for robots.txt control tokens such as Google-Extended. */
    sentInUserAgent?: boolean;
  };
  /** Official documentation. The first URL is the main source. */
  docs: string[];
  verification: {
    /** true when the operator publishes an IP list or reverse DNS hostnames. */
    verified: boolean;
    ipRanges: IpRangeSource[];
    /** Hostname suffixes for reverse DNS, for example "googlebot.com". */
    reverseDns: string[];
    webBotAuth?: { signatureAgent: string; status?: string };
    note?: string;
  };
  /** YYYY-MM-DD: when the docs were last read for this entry. */
  lastChecked: string;
}

export interface IpRangeSnapshot {
  url: string;
  /** When the current content was fetched (ISO 8601, UTC). */
  fetchedAt: string;
  ipv4: string[];
  ipv6: string[];
}

export declare const crawlers: readonly Crawler[];
export declare const ipRanges: Readonly<Record<string, IpRangeSnapshot>>;

/** Returns the crawler with this id, or undefined. */
export declare function getCrawler(id: string): Crawler | undefined;
/** Returns the crawler whose token appears in the User-Agent header, or null. */
export declare function match(userAgent: string | null | undefined): Crawler | null;
/** Returns every crawler whose token appears in the User-Agent header. */
export declare function matchAll(userAgent: string | null | undefined): Crawler[];
/** Crawlers with the given purpose. */
export declare function byPurpose(purpose: Purpose): Crawler[];
/** robots.txt tokens of the given crawlers (all by default), without nulls or duplicates. */
export declare function robotsTokens(list?: readonly Crawler[]): string[];
/** true when the operator publishes an IP list for this crawler. */
export declare function hasIpRanges(crawler: Crawler | string): boolean;
/** true when ip is inside the published ranges shipped with this package. */
export declare function isVerifiedIp(crawler: Crawler | string, ip: string): boolean;
/** true when a reverse DNS hostname ends with one of the documented suffixes. Confirm with a forward lookup. */
export declare function isVerifiedHostname(crawler: Crawler | string, hostname: string): boolean;
/** Matches the User-Agent and checks the IP. verified is null when the operator publishes no IP list. */
export declare function verify(
  userAgent: string | null | undefined,
  ip: string,
): { crawler: Crawler | null; verified: boolean | null };
/** Parses an IPv4 or IPv6 address. IPv4-mapped IPv6 addresses become IPv4. */
export declare function parseIp(ip: string): { version: 4; value: number } | { version: 6; value: bigint } | null;
