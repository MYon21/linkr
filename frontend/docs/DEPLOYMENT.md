# Deployment

## Local Node

```sh
cd frontend
npm install
npm run dev
```

For a single long-running Node process that should keep ciphertext across restarts:

```sh
LINKR_STORE=sqlite
LINKR_DATA_DIR=/var/lib/linkr
```

Put that directory on a volume that is not included in long-term backups, or accept that backups may retain ciphertext after a message is read.

Terminate TLS in front of the process. Linkr does not terminate HTTPS itself.

## Cloudflare / the default Vite build

`npm run build` targets the existing Nitro Cloudflare output. The default `LINKR_STORE=memory` store does not survive another isolate or a restart, and two isolates can both reveal the same message. Do not use that build as the production message store.

A production deployment needs one shared transactional database. The SQLite store is the local version of that. Hosted Postgres or Cloudflare D1 would replace `createSqliteStore` behind the same `SecretStore` methods: create, status, reveal, revoke. Reveal must be a single transaction that returns the ciphertext to only one caller.

## Headers still to add at the edge

- HTTP Strict Transport Security
- A nonce-based Content Security Policy. The app does not set one today because inline hydration scripts would break.

## Release check

```sh
npm test
npm run test:ui
npm run build
```

Ship only if the concurrent retrieval test passes. This repository has not had an independent security review.
