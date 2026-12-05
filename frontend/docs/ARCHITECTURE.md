# Architecture

Linkr is a TanStack Start application. The browser encrypts. The server stores ciphertext and deletes it on the first successful reveal.

## Link shape

`https://host/m/MESSAGE_ID#DECRYPTION_KEY`

The fragment is not sent to the server. A separate revocation URL is `https://host/revoke/MESSAGE_ID#REVOCATION_TOKEN`. The server stores only `SHA-256(token)`.

## Encryption

- AES-256-GCM via Web Crypto.
- A random 12-byte nonce is stored with the ciphertext. It is not secret.
- The message id is AES-GCM additional data, so a payload cannot be moved to another id.
- With a password, PBKDF2-HMAC-SHA256 (600,000 iterations) feeds HKDF. One derived key encrypts. A second derived key produces an HMAC verifier. The server stores the salt, iteration count, and verifier. It does not store the password or the AES key.
- A wrong verifier returns 401 and does not delete the payload. Eight failures lock attempts for 15 minutes.

## Retrieval

`GET /api/messages/:id` reports `available`, `consumed`, `expired`, `revoked`, or `missing`. It never returns ciphertext.

`POST /api/messages/:id` with header `X-Linkr-Intent: reveal` is the only consume operation. The default store performs that delete synchronously on one Node thread, so overlapping requests on that process cannot both observe the payload. `LINKR_STORE=sqlite` performs the check and delete inside `BEGIN IMMEDIATE`.

Opening the page, fetching status, and link-preview bots do not consume a message.

## What is stored

- Random id
- Ciphertext and nonce
- Created and expiry timestamps
- Revocation hash
- Optional password salt, verifier, and KDF iterations
- Optional on-screen clear duration
- Attempt counters
- A tombstone (`consumed` or `revoked`) without ciphertext for up to 24 hours, so a later visit can say why the link failed

Not stored: plaintext, raw decryption key, plaintext password, sender identity, recipient identity.

## Network failure

The payload is deleted before the response is finished. If the response is lost, the recipient cannot try again. The waiting screen says so before reveal.

## Headers

API responses send `Cache-Control: no-store` and `Referrer-Policy: no-referrer`. Message and revocation pages are `noindex`. A strict Content-Security-Policy is not enabled because TanStack Start hydrates with inline scripts. Adding a nonce-based CSP is a deployment follow-up.

## Cleanup

Expired ciphertext is wiped on the next status or reveal even if the timer has not run. Tombstones older than 24 hours are deleted. The SQLite file and any host backup can still retain old ciphertext until those backups expire. Exclude `.data/` from backups if you do not want that retention.
