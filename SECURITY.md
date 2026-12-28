# Security policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Use GitHub's **private
vulnerability reporting** on this repository (*Security → Report a vulnerability*).

This is a fully client-side static site: there is no backend, no account system and no
collection of user data. The relevant surface is the static bundle, the third-party
dependencies and the HTTP security headers (`public/_headers`).

## Scope notes

- The app stores the current project only in the browser's `localStorage`; imported
  project JSON is validated by `src/domain/projectParser.ts` before use.
- No analytics, cookies or third-party network requests are performed at runtime.
