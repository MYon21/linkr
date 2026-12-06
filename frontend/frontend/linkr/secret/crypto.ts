// Browser-side encryption for Linkr secrets (Web Crypto only).
// The link key lives in the URL fragment, which browsers never send to a server.

export type SecretContent = { from: string; to: string; subject: string; message: string };

const PBKDF2_ROUNDS = 600_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

const ab = (u: Uint8Array): ArrayBuffer => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
const utf8 = (s: string) => ab(enc.encode(s));

export function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function fromB64Url(text: string): Uint8Array {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const toHex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256Hex(b64url: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", ab(fromB64Url(b64url))));
}

/** Derives the message key and the proof-of-access token from the link key (and password, if any). */
async function deriveKeys(id: string, linkKey: string, password: string | null, kdfSalt: string | null) {
  let ikm = fromB64Url(linkKey);
  if (password !== null && kdfSalt !== null) {
    const pw = await crypto.subtle.importKey("raw", utf8(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
    const stretched = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: ab(fromB64Url(kdfSalt)), iterations: PBKDF2_ROUNDS }, pw, 256));
    const joined = new Uint8Array(ikm.length + stretched.length);
    joined.set(ikm);
    joined.set(stretched, ikm.length);
    ikm = joined;
  }
  const base = await crypto.subtle.importKey("raw", ab(ikm), "HKDF", false, ["deriveKey", "deriveBits"]);
  const hkdf = (info: string) => ({ name: "HKDF", hash: "SHA-256", salt: utf8(id), info: utf8(info) });
  const key = await crypto.subtle.deriveKey(hkdf("linkr/v1/message"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const accessToken = toB64Url(new Uint8Array(await crypto.subtle.deriveBits(hkdf("linkr/v1/access"), base, 256)));
  return { key, accessToken };
}

const aad = (id: string) => utf8(`linkr/v1/${id}`);

export type SealedSecret = {
  id: string;
  linkKey: string;
  ciphertext: string;
  iv: string;
  kdfSalt: string | null;
  accessHash: string;
  revokeToken: string | null;
  revokeHash: string | null;
};

export async function sealSecret(content: SecretContent, opts: { password: string | null; revocable: boolean }): Promise<SealedSecret> {
  const id = toB64Url(random(16));
  const linkKey = toB64Url(random(32));
  const kdfSalt = opts.password !== null ? toB64Url(random(16)) : null;
  const { key, accessToken } = await deriveKeys(id, linkKey, opts.password, kdfSalt);
  const iv = random(12);
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv: ab(iv), additionalData: aad(id) }, key, utf8(JSON.stringify(content)));
  const revokeToken = opts.revocable ? toB64Url(random(32)) : null;
  return {
    id,
    linkKey,
    ciphertext: toB64Url(new Uint8Array(sealed)),
    iv: toB64Url(iv),
    kdfSalt,
    accessHash: await sha256Hex(accessToken),
    revokeToken,
    revokeHash: revokeToken ? await sha256Hex(revokeToken) : null,
  };
}

/** The token the server checks before it hands over (and deletes) the stored payload. */
export async function accessTokenFor(id: string, linkKey: string, password: string | null, kdfSalt: string | null) {
  return (await deriveKeys(id, linkKey, password, kdfSalt)).accessToken;
}

export async function openSecret(input: { id: string; linkKey: string; password: string | null; kdfSalt: string | null; ciphertext: string; iv: string }): Promise<SecretContent> {
  const { key } = await deriveKeys(input.id, input.linkKey, input.password, input.kdfSalt);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ab(fromB64Url(input.iv)), additionalData: aad(input.id) }, key, ab(fromB64Url(input.ciphertext)));
  const data = JSON.parse(dec.decode(plain)) as Partial<SecretContent>;
  return { from: String(data.from ?? ""), to: String(data.to ?? ""), subject: String(data.subject ?? ""), message: String(data.message ?? "") };
}
