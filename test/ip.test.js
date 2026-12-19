import { test } from "node:test";
import assert from "node:assert/strict";
import { crawlers, ipRanges, getCrawler, hasIpRanges, isVerifiedIp, isVerifiedHostname, parseIp, verify } from "../src/index.js";

// Addresses are picked from the shipped snapshots, so these tests keep passing when the
// weekly update changes the lists.
function firstPrefix(snapshot, family = "ipv4") {
  const prefix = ipRanges[snapshot][family][0];
  assert.ok(prefix, `${snapshot} has no ${family} prefix`);
  return prefix.split("/");
}

function v4ToText(n) {
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

test("parseIp reads IPv4", () => {
  assert.deepEqual(parseIp("1.2.3.4"), { version: 4, value: 0x01020304 });
  assert.deepEqual(parseIp(" 255.255.255.255 "), { version: 4, value: 0xffffffff });
  for (const bad of ["1.2.3", "1.2.3.4.5", "256.1.1.1", "01.2.3.4", "1.2.3.a", "", "1..2.3"]) assert.equal(parseIp(bad), null, bad);
  assert.equal(parseIp(undefined), null);
});

test("parseIp reads IPv6, including :: and embedded IPv4", () => {
  assert.deepEqual(parseIp("::1"), { version: 6, value: 1n });
  assert.deepEqual(parseIp("::"), { version: 6, value: 0n });
  assert.deepEqual(parseIp("2001:db8::"), { version: 6, value: 0x20010db8n << 96n });
  assert.deepEqual(parseIp("[2001:db8::1]"), { version: 6, value: (0x20010db8n << 96n) | 1n });
  assert.deepEqual(parseIp("fe80::1%eth0"), { version: 6, value: (0xfe80n << 112n) | 1n });
  assert.deepEqual(parseIp("64:ff9b::1.2.3.4"), { version: 6, value: (0x64ff9bn << 96n) | 0x01020304n });
  assert.equal(parseIp("1:2:3:4:5:6:7:8")?.version, 6);
  assert.equal(parseIp("1:2:3:4:5:6:7::")?.version, 6);
  for (const bad of ["1::2::3", "1:2:3:4:5:6:7:8:9", "12345::", "1:2:3:4:5:6:7", "g::1", ":1:2:3:4:5:6:7", "1:2:3:4:5:6:7:8::"]) {
    assert.equal(parseIp(bad), null, bad);
  }
});

test("IPv4-mapped IPv6 addresses are treated as IPv4", () => {
  assert.deepEqual(parseIp("::ffff:1.2.3.4"), { version: 4, value: 0x01020304 });
  assert.deepEqual(parseIp("::ffff:0102:0304"), { version: 4, value: 0x01020304 });
});

test("an address inside a published IPv4 range is verified, one just outside is not", () => {
  const [base, bits] = firstPrefix("openai-gptbot");
  const start = parseIp(base).value;
  const size = 2 ** (32 - Number(bits));
  assert.equal(isVerifiedIp("gptbot", v4ToText(start)), true);
  assert.equal(isVerifiedIp("gptbot", v4ToText(start + size - 1)), true);
  assert.equal(isVerifiedIp(getCrawler("gptbot"), `::ffff:${v4ToText(start)}`), true);
  // The neighbouring address may belong to another published range, so check against all of them.
  const outside = v4ToText((start + size) >>> 0);
  const anyRangeHasIt = ipRanges["openai-gptbot"].ipv4.some((p) => {
    const [b, m] = p.split("/");
    const s = parseIp(b).value;
    const n = parseIp(outside).value;
    return n >= s && n < s + 2 ** (32 - Number(m));
  });
  assert.equal(isVerifiedIp("gptbot", outside), anyRangeHasIt);
});

test("a range of one crawler does not verify another crawler", () => {
  const [base] = firstPrefix("openai-gptbot");
  assert.equal(isVerifiedIp("claudebot", base), false);
  assert.equal(isVerifiedIp("perplexitybot", base), false);
});

test("IPv6 ranges are checked", () => {
  const [base, bits] = firstPrefix("google-common-crawlers", "ipv6");
  const value = parseIp(base).value;
  assert.equal(isVerifiedIp("googlebot", base), true);
  const last = value | ((1n << BigInt(128 - Number(bits))) - 1n);
  const text = last.toString(16).padStart(32, "0").match(/.{4}/g).join(":");
  assert.equal(isVerifiedIp("googlebot", text), true);
  assert.equal(isVerifiedIp("googlebot", "2001:db8::1"), false);
});

test("bare addresses in lists are stored as /32", () => {
  const [base, bits] = firstPrefix("amazon-amazonbot");
  assert.equal(bits, "32");
  assert.equal(isVerifiedIp("amazonbot", base), true);
});

test("SAIL lists work like JSON lists", () => {
  const [base] = firstPrefix("anthropic-claude-agent-sail");
  assert.equal(isVerifiedIp("claude-agent", base), true);
});

test("documentation and private addresses are never verified", () => {
  for (const c of crawlers) {
    for (const ip of ["192.0.2.1", "198.51.100.7", "203.0.113.9", "10.0.0.1", "127.0.0.1", "2001:db8::1", "::1"]) {
      assert.equal(isVerifiedIp(c, ip), false, `${c.id} ${ip}`);
    }
  }
});

test("crawlers without a published list are never verified by IP", () => {
  assert.equal(hasIpRanges("meta-externalagent"), false);
  assert.equal(isVerifiedIp("meta-externalagent", "31.13.64.1"), false);
  assert.equal(hasIpRanges("gptbot"), true);
  assert.equal(isVerifiedIp("no-such-crawler", "1.2.3.4"), false);
  assert.equal(isVerifiedIp("gptbot", "not an ip"), false);
});

test("verify combines match and isVerifiedIp", () => {
  const ua = "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot";
  const [base] = firstPrefix("openai-gptbot");
  assert.deepEqual(verify(ua, base), { crawler: getCrawler("gptbot"), verified: true });
  assert.deepEqual(verify(ua, "203.0.113.9"), { crawler: getCrawler("gptbot"), verified: false });
  assert.deepEqual(verify("meta-externalagent/1.1", "203.0.113.9"), { crawler: getCrawler("meta-externalagent"), verified: null });
  assert.deepEqual(verify("curl/8.0", "203.0.113.9"), { crawler: null, verified: null });
});

test("isVerifiedHostname checks documented suffixes on a label boundary", () => {
  assert.equal(isVerifiedHostname("googlebot", "crawl-66-249-66-1.googlebot.com"), true);
  assert.equal(isVerifiedHostname("googlebot", "geo-crawl-35-247-243-240.geo.googlebot.com."), true);
  assert.equal(isVerifiedHostname("googlebot", "evilgooglebot.com"), false);
  assert.equal(isVerifiedHostname("googlebot", "googlebot.com.evil.test"), false);
  assert.equal(isVerifiedHostname("bingbot", "msnbot-157-55-33-18.search.msn.com"), true);
  assert.equal(isVerifiedHostname("applebot", "17-58-101-179.applebot.apple.com"), true);
  assert.equal(isVerifiedHostname("ccbot", "18-97-14-84.crawl.commoncrawl.org"), true);
  assert.equal(isVerifiedHostname("gptbot", "anything.openai.com"), false);
});
