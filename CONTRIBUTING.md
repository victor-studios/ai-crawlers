# Contributing

Thanks for helping. This dataset is only useful if people can trust it, so the rules for data changes are strict. Code changes follow the usual rules: one focused change, with tests.

## The rule for data: official sources only

Every fact in `data/crawlers.json` must be on the **operator's own documentation**: a page on the operator's website or developer docs, or an IP list it links from there.

- **Every pull request that adds or changes data must link that page** in the description, and the URL must be in the entry's `docs`.
- Not accepted as a source: bot directories, blog posts by third parties, Stack Overflow, AI chat answers, other datasets (including this project's siblings), or your server logs. Logs can tell us a crawler exists; they cannot tell us who runs it or what it is for.
- Copy user-agent examples **exactly** as the page shows them, placeholders such as `Chrome/W.X.Y.Z` included.
- If the page does not say something (for example whether the crawler follows robots.txt), use `"not-documented"` or leave the list empty. Do not fill gaps from memory or common knowledge.
- If the operator publishes no IP list and no reverse DNS hostname, set `"verified": false` and say so in `verification.note`.
- Set `lastChecked` to the date you read the page.

Maintainers re-read the linked page before merging.

## Adding a crawler

1. Add an entry to `data/crawlers.json`. Keep entries from the same operator together. The [schema](data/crawlers.schema.json) describes every field; `id` is lowercase with hyphens and never changes once released.
2. If the operator publishes an IP list, add it under `verification.ipRanges` with a `snapshot` name (`operator-crawler`), then fetch it:

   ```sh
   node scripts/update-ip-ranges.js <id>
   ```

3. Regenerate the bundled module and the README table, then run the tests:

   ```sh
   npm run build:data
   npm test
   ```

   No `npm install` is needed: the project has no dependencies.

4. Add a line under "Unreleased" in `CHANGELOG.md`.

The tests check the schema, that every example user agent matches its own entry and no other, that every IP list has a snapshot, and that the generated files are up to date.

## IP range snapshots

Do not edit files in `data/ip-ranges/` by hand. They are written by `scripts/update-ip-ranges.js`, which a workflow runs every Monday; it opens a pull request when a list changes. The script keeps the old snapshot if a list fails to download, comes back empty or shrinks by more than half, and reports it for a person to check.

## How pull requests are merged

Your commits are merged as your own commits, with your name on them. Maintainers do not squash contributions into bot or maintainer commits. If a change needs fixing, we ask you, or we add a separate commit on top of yours.

## Security issues

If you find a way to make `isVerifiedIp`, `isVerifiedHostname` or `verifyDns` accept an address or hostname that is not the operator's, **do not open a public issue**. Follow [SECURITY.md](SECURITY.md).

## Code of conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
