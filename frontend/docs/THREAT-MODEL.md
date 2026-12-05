# Threat model

Linkr protects a message from the server operator and from anyone who does not have the full link. It does not protect a message from the recipient, and it does not hide the fact that a link was created.

## Assets

- Plaintext message
- Decryption key
- Optional password
- Revocation token

## Trusted

- The sender's browser while composing
- The recipient's browser after an intentional reveal
- One application server process for the atomic delete

## Not trusted

- The server operator, who can see ciphertext, ids, timestamps, and request metadata
- Other visitors
- Link-preview bots, which are allowed to fetch status only
- The network, beyond HTTPS in production

## Mitigations

| Threat | Mitigation |
| --- | --- |
| Server reads the message | AES-GCM key stays in the URL fragment. Password, when set, is mixed into that key. |
| Preview bot consumes a link | Consumption is a POST with a custom header, not a GET. |
| Two readers race | Synchronous delete, or a SQLite immediate transaction. Only one response contains ciphertext. |
| Replay | Ciphertext is removed. Later calls return consumed, expired, revoked, or missing. |
| Wrong password burns the message | Verifier is checked before delete. |
| Stolen revocation link | Token is a separate 256-bit secret. The recipient link does not include it. |
| XSS via message body | React text rendering. The revealed string is not HTML. |
| Cross-site consume | Custom header forces a preflight. Mismatched `Origin` is rejected. No CORS allow-list is set. |
| Cached payload | `Cache-Control: no-store` on API and message routes. |
| Secret in Referer | `Referrer-Policy: no-referrer`. The fragment is not in the Referer anyway. |
| Error reports | Reports send a redacted path, not the fragment or message body. |
| Brute force password | Eight attempts, then a 15-minute lock, per message. This is per server process. |
| Spam creation | 30 create requests per 10 minutes per client key. |

## Not mitigated

- Anyone with the full link, and the password if there is one, can reveal it first.
- Screenshots, forwarding, and malware on a device.
- A malicious server swapping ciphertext. GCM authentication fails closed, but the message is still consumed if the user confirms reveal.
- A lost response after delete.
- Multi-process or multi-region hosting on the memory store. Two processes can both read before either deletes.
- `X-Forwarded-For` can be spoofed if the app is exposed without a trusted proxy, which weakens rate limits.
- Fonts load from Google. With `no-referrer`, that request should not include the message path. It is still a third-party request.
- Backups of the database can keep ciphertext after the app deletes it.
- No independent security review has been done. Do not describe this build as production-ready.

## Logging

Handlers do not log request bodies, links, keys, or plaintext. A test spies on `console.error` during reveal and checks that the sample plaintext and key are absent.
