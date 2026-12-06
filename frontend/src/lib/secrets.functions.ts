// The secret API is the FastAPI service. These names stay so older imports
// still reach it. They are ordinary browser calls, not server functions.
export { createSecret, peekSecret, revealSecret, revokeSecret } from "./secrets.api";
export type { CreateResult, PeekResult, RevealResult, RevokeResult } from "./secrets.api";
