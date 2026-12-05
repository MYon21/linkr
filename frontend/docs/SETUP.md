# Linkr setup

Linkr creates encrypted, single-use messages. You need Node.js 22 or newer and npm.

```sh
cd frontend
npm install
npm run dev
```

Open http://localhost:8080/. Create a message at `/create`.

## Environment

Copy `.env.example` if you want to change storage. No third-party keys are required.

```
LINKR_STORE=memory
LINKR_DATA_DIR=.data
```

`memory` is the default. It is atomic inside one Node process and is cleared when that process stops.

`LINKR_STORE=sqlite` stores ciphertext in a local SQLite file. Use it on a single Node server. Do not point more than one server process at the file unless you have verified SQLite locking for that deployment.

## Checks

```sh
npm test
npm run test:ui
npm run build
```

`npm test` includes the concurrent retrieval test: many reveals, one payload.

## Documents

- `docs/ARCHITECTURE.md`
- `docs/THREAT-MODEL.md`
- `docs/DEPLOYMENT.md`
