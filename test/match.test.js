import { test } from "node:test";
import assert from "node:assert/strict";
import { crawlers, getCrawler, match, matchAll, byPurpose, robotsTokens } from "../src/index.js";

test("matches documented user agents", () => {
  assert.equal(match("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot")?.id, "gptbot");
  assert.equal(match("Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)")?.id, "perplexitybot");
  assert.equal(match("CCBot/2.0 (https://commoncrawl.org/faq/)")?.id, "ccbot");
  assert.equal(match("meta-externalagent/1.1")?.id, "meta-externalagent");
});

test("matching is case-insensitive", () => {
  assert.equal(match("mozilla/5.0 (compatible; CLAUDEBOT/1.0)")?.id, "claudebot");
  assert.equal(match("Mozilla/5.0 (compatible; Bingbot/2.0)")?.id, "bingbot");
});

test("tokens match whole words only", () => {
  // Googlebot-Image and GoogleOther-Image are different crawlers, not covered here.
  assert.equal(match("Googlebot-Image/1.0"), null);
  assert.equal(match("GoogleOther-Image/1.0"), null);
  assert.equal(match("NotGPTBot/1.0"), null);
  assert.equal(match("GPTBotty"), null);
  assert.equal(match("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")?.id, "googlebot");
});

test("similar names map to different entries", () => {
  assert.equal(match("meta-externalads/1.1")?.id, "meta-externalads");
  assert.equal(match("meta-externalfetcher/1.1")?.id, "meta-externalfetcher");
  assert.equal(match("Mozilla/5.0 (compatible; Perplexity-User/1.0)")?.id, "perplexity-user");
  assert.equal(match("Mozilla/5.0 (compatible; Claude-SearchBot/1.0)")?.id, "claude-searchbot");
  assert.equal(match("Mozilla/5.0 (compatible; Claude-User/1.0)")?.id, "claude-user");
});

test("former tokens still match", () => {
  assert.equal(match("Mozilla/5.0 (compatible; Google-NotebookLM)")?.id, "google-gemininotebook");
});

test("browsers and unknown or empty input give null", () => {
  assert.equal(match("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"), null);
  assert.equal(match(""), null);
  assert.equal(match(undefined), null);
  assert.equal(match(null), null);
  assert.deepEqual(matchAll(undefined), []);
});

test("control tokens are never matched from a request", () => {
  assert.equal(match("Google-Extended"), null);
  assert.equal(match("Applebot-Extended"), null);
});

test("getCrawler, byPurpose and robotsTokens", () => {
  assert.equal(getCrawler("claudebot")?.operator, "Anthropic");
  assert.equal(getCrawler("nope"), undefined);
  const training = byPurpose("training").map((c) => c.id);
  assert.ok(training.includes("gptbot"));
  assert.ok(training.includes("google-extended"));
  assert.ok(!training.includes("oai-searchbot"));
  const tokens = robotsTokens(byPurpose("training"));
  assert.ok(tokens.includes("GPTBot"));
  assert.ok(tokens.includes("Google-Extended"));
  assert.ok(!tokens.includes(null));
  assert.equal(new Set(robotsTokens()).size, robotsTokens().length);
});

test("covers what next-indexing-kit lists today", () => {
  // next-indexing-kit/src/crawlers.ts as of 0.x; it will read this package later.
  const kit = [
    "Googlebot", "Bingbot", "DuckDuckBot", "Applebot",
    "OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "DuckAssistBot",
    "ChatGPT-User", "Claude-User", "Perplexity-User", "MistralAI-User",
    "GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "meta-externalagent", "Amazonbot",
  ];
  const known = new Set(crawlers.map((c) => c.robotsTxt.token?.toLowerCase()));
  for (const name of kit) assert.ok(known.has(name.toLowerCase()), name);
});
