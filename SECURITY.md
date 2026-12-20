# Security Policy

## Supported versions

Only the latest released version of `@victor-studios/ai-crawlers` receives security fixes.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Report it privately through GitHub: on this repository open **Security → Advisories → Report a vulnerability**. Include:

- what the problem is and what an attacker could do with it,
- a minimal reproduction (input, code, or a failing test),
- the version you tested.

We aim to acknowledge a report within 3 working days and to tell you within 10 working days whether we accept it and how we plan to fix it. We will credit you in the release notes unless you ask us not to.

## What counts as a security issue here

- `isVerifiedIp`, `isVerifiedHostname` or `verifyDns` returning true for an address or hostname the operator does not publish (for example a parsing bug in IPv6 or CIDR handling).
- A way to get a wrong IP list into a release, for example through the update workflow.

A crawler entry that is out of date with its operator's documentation is a normal bug: open an issue or a pull request.
