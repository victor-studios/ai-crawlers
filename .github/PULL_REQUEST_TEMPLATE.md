## What this changes

<!-- For example: "Adds ExampleBot (Example Inc.)" or "GPTBot: new user-agent version". -->

## Official source

<!-- Required for any data change: the operator's own documentation page that shows this. Not a blog, directory or log file. -->

## Checklist

- [ ] Every new or changed fact is on the operator's official page linked above, and that URL is in the entry's `docs`.
- [ ] User-agent examples are copied exactly from that page.
- [ ] `lastChecked` is set to the date I read the page.
- [ ] I ran `npm run build:data` (and `node scripts/update-ip-ranges.js <id>` if I added an IP list) and `npm test` passes.
- [ ] A line under "Unreleased" in `CHANGELOG.md`.
