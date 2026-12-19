import type { Crawler } from "./index.js";

export interface DnsResolver {
  reverse(ip: string): Promise<string[]>;
  resolve4(hostname: string): Promise<string[]>;
  resolve6(hostname: string): Promise<string[]>;
}

/**
 * Reverse lookup, suffix check, then forward lookup back to the same IP.
 * verified is null when the operator documents no reverse DNS hostnames for this crawler.
 */
export declare function verifyDns(
  crawler: Crawler | string,
  ip: string,
  options?: { resolver?: DnsResolver },
): Promise<{ verified: boolean | null; hostname: string | null }>;
