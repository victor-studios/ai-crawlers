# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). A new crawler or a changed field value is a minor version; removing or renaming a field or an `id` is a major version. Weekly IP range updates are released as patch versions.

## [Unreleased]

## [0.1.0] - 2026-12-20

### Added

- 33 entries from 12 operators: OpenAI, Anthropic, Google, Perplexity, Apple, Microsoft, Meta, Amazon, Common Crawl, Mistral AI, DuckDuckGo and the Allen Institute for AI, each citing the operator's documentation.
- Snapshots of 22 official IP lists in `data/ip-ranges/`, including Anthropic's SAIL list for Claude-Agent.
- JSON Schema for `data/crawlers.json`.
- `match`, `matchAll`, `verify`, `isVerifiedIp`, `hasIpRanges`, `isVerifiedHostname`, `byPurpose`, `robotsTokens`, `getCrawler` and `parseIp`, with types and no dependencies.
- `ai-crawlers/dns`: `verifyDns` for reverse-then-forward DNS checks in Node.
- Weekly workflow that refreshes the IP snapshots and opens a pull request.
