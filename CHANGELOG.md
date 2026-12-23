# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). A new crawler or a changed field value is a minor version; removing or renaming a field or an `id` is a major version. Weekly IP range updates are released as patch versions.

## [Unreleased]

## [0.1.1] - 2026-12-23

### Changed

- Updated the IP range snapshot for Claude-Agent from Anthropic's SAIL list: 68 ranges, up from 10. With the older snapshot, requests from the newer addresses were not verified.
- The entries listed as unreleased until now were already part of 0.1.0. They have moved to that section.

## [0.1.0] - 2026-12-20

### Added

- 33 entries from 12 operators: OpenAI, Anthropic, Google, Perplexity, Apple, Microsoft, Meta, Amazon, Common Crawl, Mistral AI, DuckDuckGo and the Allen Institute for AI, each citing the operator's documentation.
- Snapshots of 22 official IP lists in `data/ip-ranges/`, including Anthropic's SAIL list for Claude-Agent.
- JSON Schema for `data/crawlers.json`.
- `match`, `matchAll`, `verify`, `isVerifiedIp`, `hasIpRanges`, `isVerifiedHostname`, `byPurpose`, `robotsTokens`, `getCrawler` and `parseIp`, with types and no dependencies.
- `@victor-studios/ai-crawlers/dns`: `verifyDns` for reverse-then-forward DNS checks in Node.
- Weekly workflow that refreshes the IP snapshots and opens a pull request.
- Google-Pinpoint and Google-Read-Aloud (former token `google-speakr`), Google user-triggered fetchers, verified with Google's `user-triggered-fetchers-google.json` list.
- YouBot (You.com) and Kagibot (Kagi), verified by reverse DNS (`search.you.com`, `kagibot.org`). Both operators list their IP addresses on their pages rather than in a file; the addresses are in each entry's note.
- Diffbot and Diffbot-User. Diffbot publishes no way to verify them, so they are `verified: false`.
- A note on the Amazon entries that Amazon publishes no reverse DNS hostname.

### Fixed

- Google-Agent and Google-GeminiNotebook no longer accept `gae.googleusercontent.com` hostnames, and Google-GeminiNotebook no longer uses `user-triggered-fetchers.json`. Google's verification page says that fetchers Google controls come from `user-triggered-fetchers-google.json` and resolve to `google.com`, while `user-triggered-fetchers.json` (`gae.googleusercontent.com`) is used by sites that customers run on Google Cloud. Accepting those addresses let any Google Cloud app pass as a verified Google fetcher.
- Google-Agent now also cites Google's "Allow Google-Agent traffic" page.

### Removed

- The `google-user-triggered-fetchers` IP snapshot (`ip-ranges/google-user-triggered-fetchers.json`), which no entry uses any more.

