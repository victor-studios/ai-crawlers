import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePrefix, parseJsonRanges, parseSail, rangeSources } from "../scripts/lib.js";

test("normalizePrefix adds a length to bare addresses", () => {
  assert.equal(normalizePrefix("1.2.3.4"), "1.2.3.4/32");
  assert.equal(normalizePrefix("2001:DB8::1"), "2001:db8::1/128");
  assert.equal(normalizePrefix(" 10.0.0.0/8 "), "10.0.0.0/8");
});

test("parseJsonRanges reads the common prefixes format", () => {
  const parsed = parseJsonRanges(JSON.stringify({
    creationTime: "2026-01-01T00:00:00",
    prefixes: [{ ipv4Prefix: "192.0.2.0/24" }, { ipv6Prefix: "2001:db8::/32" }, { ipv4Prefix: "198.51.100.7" }],
  }));
  assert.deepEqual(parsed, { sourceCreationTime: "2026-01-01T00:00:00", ipv4: ["192.0.2.0/24", "198.51.100.7/32"], ipv6: ["2001:db8::/32"] });
  assert.throws(() => parseJsonRanges("{}"), /prefixes/);
  assert.throws(() => parseJsonRanges("<html>"));
});

test("parseSail reads the prefix sets of one service", () => {
  const text = `
schema        = "draft-kelley-webbotauth-sail-00"
modified      = 2026-11-14T02:20:00Z
expires_after = 3600  # seconds

[[prefix_sets]]
name          = "browsers"
# a comment with "quotes" and [brackets]
exclusive     = true
ipv4_prefixes = [
  "192.0.2.1",
  "198.51.100.0/24", # trailing comment
]
ipv6_prefixes = ["2001:db8::/48"]

[[prefix_sets]]
name          = "other"
ipv4_prefixes = ["203.0.113.0/24"]

[[services]]
name        = "Example-Agent"
exhaustive  = true
prefix_sets = ["browsers"]
`;
  assert.deepEqual(parseSail(text, "Example-Agent"), {
    sourceCreationTime: "2026-11-14T02:20:00Z",
    ipv4: ["192.0.2.1/32", "198.51.100.0/24"],
    ipv6: ["2001:db8::/48"],
  });
  assert.throws(() => parseSail(text, "Missing"), /no service/);
});

test("rangeSources refuses one snapshot name for two URLs", () => {
  const entry = (url) => ({ operator: "X", verification: { ipRanges: [{ url, snapshot: "same" }] } });
  assert.throws(() => rangeSources([entry("https://a.test/1.json"), entry("https://a.test/2.json")]), /two URLs/);
  assert.equal(rangeSources([entry("https://a.test/1.json"), entry("https://a.test/1.json")]).length, 1);
});
