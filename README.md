# ai-crawlers

[![CI](https://github.com/victor-studios/ai-crawlers/actions/workflows/ci.yml/badge.svg)](https://github.com/victor-studios/ai-crawlers/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@victor-studios/ai-crawlers)](https://www.npmjs.com/package/@victor-studios/ai-crawlers)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/victor-studios/ai-crawlers/badge)](https://scorecard.dev/viewer/?uri=github.com/victor-studios/ai-crawlers)

A dataset of AI crawlers, fetchers and agents, with the data you need to **verify** them: user-agent tokens, robots.txt tokens, what each one is for, whether it follows robots.txt, the official documentation, the operator's published IP ranges and reverse DNS hostnames.

Every entry cites the operator's own documentation. Nothing comes from third-party directories or log guesses. Where an operator publishes no way to verify its crawler, the entry says so (`verified: false`) instead of filling the gap.

It ships with a small, dependency-free JavaScript helper:

```js
import { match, isVerifiedIp } from "@victor-studios/ai-crawlers";

const crawler = match(request.headers.get("user-agent"));
if (crawler) {
  crawler.operator;             // "OpenAI"
  crawler.purposes;             // ["training"]
  crawler.robotsTxt.respects;   // "yes"
  isVerifiedIp(crawler, ip);    // true only if ip is in OpenAI's published GPTBot ranges
}
```

## Why

Anyone can send `User-Agent: GPTBot`. To tell a real AI crawler from a scraper using its name, you need the operator's published IP list or reverse DNS domain, and those are scattered across a dozen help pages in different formats. Lists of bot names exist (for example [crawler-user-agents](https://github.com/monperrus/crawler-user-agents) for all bots, and [ai.robots.txt](https://github.com/ai-robots-txt/ai.robots.txt) for robots.txt blocking). This project focuses on the part they leave out:

- **verification data**: the official IP list URLs, a dated snapshot of each, and reverse DNS suffixes;
- **purpose**: training, search, user-triggered fetch or agent, in the operator's own terms, so you can block training without disappearing from AI search;
- **robots.txt behaviour**: whether the operator says the crawler follows robots.txt, and which user-triggered fetchers say they may not;
- **a source for every fact**, so the data can be checked and trusted.

## Install

```sh
npm install @victor-studios/ai-crawlers
```

Or use the data directly: [`data/crawlers.json`](data/crawlers.json), validated by [`data/crawlers.schema.json`](data/crawlers.schema.json), with IP snapshots in [`data/ip-ranges/`](data/ip-ranges/).

## Usage

```js
import { crawlers, match, matchAll, verify, isVerifiedIp, hasIpRanges, isVerifiedHostname, byPurpose, robotsTokens, getCrawler } from "@victor-studios/ai-crawlers";

// Who is this?
match("Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)")?.id; // "perplexitybot"

// Is it really them? verified is null when the operator publishes no IP list.
verify(userAgent, ip); // { crawler, verified: true | false | null }

// Check an IP against one crawler's published ranges (IPv4 and IPv6).
isVerifiedIp("gptbot", "203.0.113.9"); // false
hasIpRanges("meta-externalagent");     // false: Meta publishes no list

// Build robots.txt rules: block AI training, keep AI search and user fetches.
for (const token of robotsTokens(byPurpose("training"))) {
  console.log(`User-agent: ${token}\nDisallow: /\n`);
}
```

Reverse DNS verification in Node (reverse lookup, suffix check, then forward lookup back to the same IP):

```js
import { verifyDns } from "@victor-studios/ai-crawlers/dns";

await verifyDns("googlebot", "66.249.66.1"); // { verified: true, hostname: "crawl-66-249-66-1.googlebot.com" }
```

`@victor-studios/ai-crawlers` runs anywhere JavaScript runs (Node 20+, browsers, edge runtimes such as Vercel and Cloudflare Workers). `@victor-studios/ai-crawlers/dns` needs Node. Types are included.

### How matching works

`match` looks for each entry's `userAgent.tokens` as a whole token, case-insensitively: `Googlebot` matches `Googlebot/2.1` but not `Googlebot-Image/1.0`, which is a different crawler. Robots.txt control tokens that never appear in requests (`Google-Extended`, `Applebot-Extended`) are in the data but never matched.

### How fresh are the IP ranges?

The snapshots are refreshed every Monday by a [workflow](.github/workflows/update-ip-ranges.yml) that fetches each official list and opens a pull request when one changes. Each snapshot records its source `url`, `fetchedAt` and the operator's own `sourceCreationTime`. A release of the package contains the ranges as of that release; for fast-changing lists (OpenAI's ChatGPT-User, Google's user-triggered fetchers) fetch the official URL yourself and use the snapshot as a fallback. Several operators ask you to refresh daily.

## The data

Each entry looks like this (abridged):

```json
{
  "id": "gptbot",
  "name": "GPTBot",
  "operator": "OpenAI",
  "purposes": ["training"],
  "robotsTxt": { "token": "GPTBot", "respects": "yes" },
  "userAgent": { "tokens": ["GPTBot"], "examples": ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot"] },
  "docs": ["https://developers.openai.com/api/docs/bots"],
  "verification": {
    "verified": true,
    "ipRanges": [{ "url": "https://openai.com/gptbot.json", "snapshot": "openai-gptbot" }],
    "reverseDns": []
  },
  "lastChecked": "2026-12-20"
}
```

- `purposes`: `training`, `search`, `user-fetch` (a person asked for the page), `agent` (a browser or agent acting for a person), `ads`, `dataset`, `other`.
- `robotsTxt.respects`: `yes` (the operator says so), `may-ignore` (the operator says it may not, usually because a user asked), `not-documented`.
- `verification.verified`: `true` when the operator publishes an IP list or reverse DNS hostnames.
- `userAgent.examples`: copied exactly from the operator's page, placeholders such as `Chrome/W.X.Y.Z` included.

The [schema](data/crawlers.schema.json) documents every field.

## Crawlers and sources

39 entries from 15 operators. 27 can be verified against an official IP list, and 10 of those also by reverse DNS. Two more (YouBot and Kagibot) can be verified by reverse DNS only, because their operators list their addresses on a web page rather than in a file. Eight crawlers have no published way to verify them (Meta's four, MistralAI-Training, AI2Bot and Diffbot's two), and two entries are robots.txt control tokens with nothing to verify (Google-Extended, Applebot-Extended). Every row links to the official page it was taken from; `lastChecked` in the data says when.

<!-- crawlers:start (generated by npm run build:data) -->

| Crawler | Operator | Purpose | robots.txt token: follows it? | Official IP list (snapshot) | Reverse DNS | Source |
| --- | --- | --- | --- | --- | --- | --- |
| GPTBot | OpenAI | training | `GPTBot`: yes | [openai-gptbot](data/ip-ranges/openai-gptbot.json) |  | [docs](https://developers.openai.com/api/docs/bots) |
| OAI-SearchBot | OpenAI | search | `OAI-SearchBot`: yes | [openai-searchbot](data/ip-ranges/openai-searchbot.json) |  | [docs](https://developers.openai.com/api/docs/bots) |
| ChatGPT-User | OpenAI | user-fetch | `ChatGPT-User`: may ignore | [openai-chatgpt-user](data/ip-ranges/openai-chatgpt-user.json) |  | [docs](https://developers.openai.com/api/docs/bots) |
| OAI-AdsBot | OpenAI | ads | `OAI-AdsBot`: not documented | [openai-adsbot](data/ip-ranges/openai-adsbot.json) |  | [docs](https://developers.openai.com/api/docs/bots) |
| ClaudeBot | Anthropic | training | `ClaudeBot`: yes | [anthropic-bots](data/ip-ranges/anthropic-bots.json) |  | [docs](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) |
| Claude-User | Anthropic | user-fetch | `Claude-User`: yes | [anthropic-bots](data/ip-ranges/anthropic-bots.json) |  | [docs](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) |
| Claude-SearchBot | Anthropic | search | `Claude-SearchBot`: yes | [anthropic-bots](data/ip-ranges/anthropic-bots.json) |  | [docs](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) |
| Claude-Agent | Anthropic | agent | none (not documented) | [anthropic-claude-agent-sail](data/ip-ranges/anthropic-claude-agent-sail.json) |  | [docs](https://support.claude.com/en/articles/18234133-how-do-anthropic-hosted-browsers-identify-themselves-when-they-browse-the-web-on-a-user-s-behalf) |
| Googlebot | Google | search | `Googlebot`: yes | [google-common-crawlers](data/ip-ranges/google-common-crawlers.json) | `googlebot.com` | [docs](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests) |
| Google-Extended | Google | training | `Google-Extended`: yes | none published |  | [docs](https://developers.google.com/crawling/docs/google-extended), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers) |
| GoogleOther | Google | other | `GoogleOther`: yes | [google-common-crawlers](data/ip-ranges/google-common-crawlers.json) | `googlebot.com` | [docs](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests) |
| Google-CloudVertexBot | Google | other | `Google-CloudVertexBot`: yes | [google-common-crawlers](data/ip-ranges/google-common-crawlers.json) | `googlebot.com` | [docs](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests) |
| Google-Agent | Google | agent | none (may ignore) | [google-user-triggered-agents](data/ip-ranges/google-user-triggered-agents.json) | `google.com` | [docs](https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/allow-google-agent), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests) |
| Google-GeminiNotebook | Google | user-fetch | none (may ignore) | [google-user-triggered-fetchers-google](data/ip-ranges/google-user-triggered-fetchers-google.json) | `google.com` | [docs](https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests) |
| Google-Pinpoint | Google | user-fetch | none (may ignore) | [google-user-triggered-fetchers-google](data/ip-ranges/google-user-triggered-fetchers-google.json) | `google.com` | [docs](https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests) |
| Google-Read-Aloud | Google | user-fetch | none (may ignore) | [google-user-triggered-fetchers-google](data/ip-ranges/google-user-triggered-fetchers-google.json) | `google.com` | [docs](https://developers.google.com/crawling/docs/crawlers-fetchers/read-aloud-user-agent), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers), [more](https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests) |
| PerplexityBot | Perplexity | search | `PerplexityBot`: yes | [perplexity-perplexitybot](data/ip-ranges/perplexity-perplexitybot.json) |  | [docs](https://docs.perplexity.ai/docs/resources/perplexity-crawlers) |
| Perplexity-User | Perplexity | user-fetch | `Perplexity-User`: may ignore | [perplexity-perplexity-user](data/ip-ranges/perplexity-perplexity-user.json) |  | [docs](https://docs.perplexity.ai/docs/resources/perplexity-crawlers) |
| Applebot | Apple | search, training | `Applebot`: yes | [apple-applebot](data/ip-ranges/apple-applebot.json) | `applebot.apple.com` | [docs](https://support.apple.com/en-us/119829) |
| Applebot-Extended | Apple | training | `Applebot-Extended`: yes | none published |  | [docs](https://support.apple.com/en-us/119829) |
| Bingbot | Microsoft | search | `bingbot`: yes | [microsoft-bingbot](data/ip-ranges/microsoft-bingbot.json) | `search.msn.com` | [docs](https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0), [more](https://www.bing.com/webmasters/help/how-to-verify-bingbot-3905dc26) |
| Meta-ExternalAgent | Meta | training, other | `meta-externalagent`: yes | none published |  | [docs](https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers) |
| Meta-WebIndexer | Meta | search | `meta-webindexer`: yes | none published |  | [docs](https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers) |
| Meta-ExternalFetcher | Meta | user-fetch, agent | `meta-externalfetcher`: may ignore | none published |  | [docs](https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers) |
| Meta-ExternalAds | Meta | ads | `meta-externalads`: yes | none published |  | [docs](https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers) |
| Amazonbot | Amazon | training, other | `Amazonbot`: yes | [amazon-amazonbot](data/ip-ranges/amazon-amazonbot.json) |  | [docs](https://developer.amazon.com/docs/amazonbot/amazonbot) |
| Amzn-SearchBot | Amazon | search | `Amzn-SearchBot`: yes | [amazon-amzn-searchbot](data/ip-ranges/amazon-amzn-searchbot.json) |  | [docs](https://developer.amazon.com/docs/amazonbot/amazonbot) |
| Amzn-User | Amazon | user-fetch | `Amzn-User`: may ignore | [amazon-amzn-user](data/ip-ranges/amazon-amzn-user.json) |  | [docs](https://developer.amazon.com/docs/amazonbot/amazonbot) |
| CCBot | Common Crawl | dataset | `CCBot`: yes | [commoncrawl-ccbot](data/ip-ranges/commoncrawl-ccbot.json) | `crawl.commoncrawl.org` | [docs](https://commoncrawl.org/ccbot) |
| MistralAI-User | Mistral AI | user-fetch | `MistralAI-User`: yes | [mistral-mistralai-user](data/ip-ranges/mistral-mistralai-user.json) |  | [docs](https://docs.mistral.ai/robots) |
| MistralAI-Index | Mistral AI | search | `MistralAI-Index`: yes | [mistral-mistralai-index](data/ip-ranges/mistral-mistralai-index.json) |  | [docs](https://docs.mistral.ai/robots) |
| MistralAI-Training | Mistral AI | training | `MistralAI-Training`: yes | none published |  | [docs](https://docs.mistral.ai/robots) |
| DuckAssistBot | DuckDuckGo | search | `DuckAssistBot`: yes | [duckduckgo-duckassistbot](data/ip-ranges/duckduckgo-duckassistbot.json) |  | [docs](https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot) |
| DuckDuckBot | DuckDuckGo | search | `DuckDuckBot`: yes | [duckduckgo-duckduckbot](data/ip-ranges/duckduckgo-duckduckbot.json) |  | [docs](https://duckduckgo.com/duckduckgo-help-pages/results/duckduckbot) |
| AI2Bot | Allen Institute for AI | training | `AI2Bot`: not documented | none published |  | [docs](https://allenai.org/crawler) |
| YouBot | You.com | search | `YouBot`: yes | none published | `search.you.com` | [docs](https://docs.you.com/youbot) |
| Kagibot | Kagi | search | `Kagibot`: yes | none published | `kagibot.org` | [docs](https://kagi.com/bot) |
| Diffbot | Diffbot | search | `Diffbot`: yes | none published |  | [docs](https://www.diffbot.com/docs/crawl/faq/robots-txt) |
| Diffbot-User | Diffbot | user-fetch | `Diffbot-User`: not documented | none published |  | [docs](https://www.diffbot.com/docs/crawl/faq/robots-txt) |

<!-- crawlers:end -->

### Not included, and why

- **Bytespider (ByteDance).** We could not open an official ByteDance page that documents it. The pages that describe it are third-party directories. It will be added when someone finds the operator's own documentation.
- **cohere-ai / Coherebot (Cohere).** Cohere's [crawler page](https://docs.cohere.com/docs/cohere-web-crawlers) says it does not currently use bots to crawl for training and lists none. Its example token `Coherebot` is for a future crawler.
- **Signed agents without a user-agent token**, such as ChatGPT's cloud browser, which OpenAI identifies with [Web Bot Auth signatures](https://developers.openai.com/commerce/agent-access) rather than a token. A future version may add these.

## Relationship to next-indexing-kit

[next-indexing-kit](https://github.com/victor-studios/next-indexing-kit) groups crawler names for robots.txt and indexing rules. Every name it lists today is in this dataset (a test checks this), and it is planned to read its lists from here instead of keeping its own.

## Related

[verify-ai-bot](https://github.com/victor-studios/verify-ai-bot) (middleware for Express, Fastify, Hono, Next.js and fetch that uses this dataset to tell real AI crawlers from spoofed ones); [next-indexing-kit](https://github.com/victor-studios/next-indexing-kit) (robots.txt and indexing rules for Next.js); [indexnow-action](https://github.com/victor-studios/indexnow-action) (submit the sitemap to IndexNow after each deploy).

## Contributing

Corrections and new crawlers are welcome, with one hard rule: **every fact must come from the operator's official documentation**, and the pull request must link it. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE) for the code and the data. The IP range snapshots are copies of lists the operators publish for this purpose; each snapshot names its source.
