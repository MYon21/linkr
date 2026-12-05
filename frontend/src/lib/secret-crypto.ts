const text = new TextEncoder();

/** OWASP recommends at least 600,000 for PBKDF2-HMAC-SHA256. */
export const KDF_ITERATIONS = 600_000;
export const MAX_PLAINTEXT = 5_000;
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

const AES = "linkr-aes-v1";
const VERIFY = "linkr-verify-v1";

export function randomBytes(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function base64UrlToBytes(value: string): Uint8Array {
  const pad = value.length % 4 === 0 ? "" : "=".repeat(4 - (value.length % 4));
  const binary = atob(value.replaceAll("-", "+").replaceAll("_", "/") + pad);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function randomId(): string {
  return bytesToBase64Url(randomBytes(16));
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", text.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(left: string, right: string): boolean {
  const a = text.encode(left);
  const b = text.encode(right);
  const length = Math.max(a.length, b.length, 1);
  let diff = a.length ^ b.length;
  for (let index = 0; index < length; index += 1) diff |= (a[index] ?? 0) ^ (b[index] ?? 0);
  return diff === 0;
}

async function importRaw(bytes: Uint8Array, usages: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", bytesToBuffer(bytes), "HKDF", false, usages);
}

function bytesToBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function hkdf(ikm: Uint8Array, salt: Uint8Array, info: string): Promise<Uint8Array> {
  const key = await importRaw(ikm, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: bytesToBuffer(salt), info: text.encode(info) },
    key,
    256,
  );
  return new Uint8Array(bits);
}

async function passwordBits(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", text.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: bytesToBuffer(salt), iterations, hash: "SHA-256" },
    key,
    256,
  );
  return new Uint8Array(bits);
}

async function aesKey(
  fragment: Uint8Array,
  password: string | undefined,
  salt: Uint8Array | null,
  iterations: number | null,
): Promise<CryptoKey> {
  const raw =
    password && salt && iterations
      ? await hkdf(fragment, await passwordBits(password, salt, iterations), AES)
      : fragment;
  return crypto.subtle.importKey("raw", bytesToBuffer(raw), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function makeVerifier(
  fragment: Uint8Array,
  messageId: string,
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<string> {
  const bits = await hkdf(fragment, await passwordBits(password, salt, iterations), VERIFY);
  const key = await crypto.subtle.importKey(
    "raw",
    bytesToBuffer(bits),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, text.encode(messageId));
  return bytesToBase64Url(new Uint8Array(mac));
}

export type SealedMessage = {
  id: string;
  key: string;
  ciphertext: string;
  nonce: string;
  passwordSalt: string | null;
  passwordVerifier: string | null;
  kdfIterations: number | null;
  revokeToken: string;
  revokeHash: string;
};

export async function sealMessage(plaintext: string, password?: string): Promise<SealedMessage> {
  if (plaintext.length < 1 || plaintext.length > MAX_PLAINTEXT) {
    throw new Error("Message length is outside the allowed range.");
  }
  const trimmed = password?.trim() ?? "";
  if (password && (trimmed.length < MIN_PASSWORD || trimmed.length > MAX_PASSWORD)) {
    throw new Error("Password length is outside the allowed range.");
  }
  const id = randomId();
  const fragment = randomBytes(32);
  const nonce = randomBytes(12);
  const salt = trimmed ? randomBytes(16) : null;
  const iterations = trimmed ? KDF_ITERATIONS : null;
  const key = await aesKey(fragment, trimmed || undefined, salt, iterations);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: bytesToBuffer(nonce), additionalData: text.encode(id) },
    key,
    text.encode(plaintext),
  );
  const revokeToken = bytesToBase64Url(randomBytes(32));
  return {
    id,
    key: bytesToBase64Url(fragment),
    ciphertext: bytesToBase64Url(new Uint8Array(encrypted)),
    nonce: bytesToBase64Url(nonce),
    passwordSalt: salt ? bytesToBase64Url(salt) : null,
    passwordVerifier:
      salt && iterations ? await makeVerifier(fragment, id, trimmed, salt, iterations) : null,
    kdfIterations: iterations,
    revokeToken,
    revokeHash: await sha256Hex(revokeToken),
  };
}

export async function verifierForLink(
  key: string,
  messageId: string,
  password: string,
  salt: string,
  iterations: number,
): Promise<string> {
  return makeVerifier(
    base64UrlToBytes(key),
    messageId,
    password.trim(),
    base64UrlToBytes(salt),
    iterations,
  );
}

export async function openMessage(input: {
  key: string;
  ciphertext: string;
  nonce: string;
  messageId: string;
  password?: string;
  salt?: string | null;
  iterations?: number | null;
}): Promise<string> {
  const fragment = base64UrlToBytes(input.key);
  const salt = input.salt ? base64UrlToBytes(input.salt) : null;
  const key = await aesKey(
    fragment,
    input.password?.trim() || undefined,
    salt,
    input.iterations ?? null,
  );
  const clear = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: bytesToBuffer(base64UrlToBytes(input.nonce)),
      additionalData: text.encode(input.messageId),
    },
    key,
    bytesToBuffer(base64UrlToBytes(input.ciphertext)),
  );
  return new TextDecoder().decode(clear);
}
