import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyDns } from "../src/dns.js";

// A resolver that answers from tables, so no test touches real DNS.
function fakeResolver({ ptr = {}, a = {}, aaaa = {} }) {
  const lookup = (table, key) => (key in table ? Promise.resolve(table[key]) : Promise.reject(Object.assign(new Error("ENOTFOUND"), { code: "ENOTFOUND" })));
  return {
    reverse: (ip) => lookup(ptr, ip),
    resolve4: (host) => lookup(a, host),
    resolve6: (host) => lookup(aaaa, host),
  };
}

test("reverse and forward lookups that agree verify the crawler", async () => {
  const resolver = fakeResolver({
    ptr: { "66.249.66.1": ["crawl-66-249-66-1.googlebot.com"] },
    a: { "crawl-66-249-66-1.googlebot.com": ["66.249.66.1"] },
  });
  assert.deepEqual(await verifyDns("googlebot", "66.249.66.1", { resolver }), { verified: true, hostname: "crawl-66-249-66-1.googlebot.com" });
});

test("a hostname outside the documented domain is refused before any forward lookup", async () => {
  let forward = 0;
  const resolver = fakeResolver({ ptr: { "192.0.2.1": ["crawl.googlebot.com.evil.test"] } });
  resolver.resolve4 = () => { forward++; return Promise.resolve(["192.0.2.1"]); };
  assert.deepEqual(await verifyDns("googlebot", "192.0.2.1", { resolver }), { verified: false, hostname: null });
  assert.equal(forward, 0);
});

test("a forward lookup that points elsewhere is refused", async () => {
  const resolver = fakeResolver({
    ptr: { "192.0.2.1": ["fake.googlebot.com"] },
    a: { "fake.googlebot.com": ["66.249.66.1"] },
  });
  assert.equal((await verifyDns("googlebot", "192.0.2.1", { resolver })).verified, false);
});

test("IPv6 uses AAAA records", async () => {
  const resolver = fakeResolver({
    ptr: { "2001:db8::5": ["x.search.msn.com."] },
    aaaa: { "x.search.msn.com.": ["2001:0db8:0:0:0:0:0:5"] },
  });
  assert.deepEqual(await verifyDns("bingbot", "2001:db8::5", { resolver }), { verified: true, hostname: "x.search.msn.com" });
});

test("lookup failures, unknown crawlers and bad input are not verified", async () => {
  const resolver = fakeResolver({});
  assert.equal((await verifyDns("googlebot", "66.249.66.1", { resolver })).verified, false);
  assert.equal((await verifyDns("nope", "66.249.66.1", { resolver })).verified, false);
  assert.equal((await verifyDns("googlebot", "not-an-ip", { resolver })).verified, false);
});

test("crawlers with no documented reverse DNS give null", async () => {
  assert.deepEqual(await verifyDns("gptbot", "192.0.2.1", { resolver: fakeResolver({}) }), { verified: null, hostname: null });
});
