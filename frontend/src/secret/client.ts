export type SecretJson = {
  state?: string;
  error?: string;
  id?: string;
  expiresAt?: number;
  passwordRequired?: boolean;
  passwordSalt?: string | null;
  kdfIterations?: number | null;
  viewSeconds?: number | null;
  ciphertext?: string;
  nonce?: string;
};

async function readJson(response: Response): Promise<SecretJson> {
  return (await response.json().catch(() => ({}))) as SecretJson;
}

export async function postSecret(url: string, intent: "create" | "reveal" | "revoke", body: unknown): Promise<{ ok: boolean; status: number; data: SecretJson }> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-linkr-intent": intent,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return { ok: response.ok, status: response.status, data: await readJson(response) };
}

export async function getSecretStatus(id: string): Promise<{ ok: boolean; status: number; data: SecretJson }> {
  const response = await fetch(`/api/messages/${id}`, { cache: "no-store" });
  return { ok: response.ok, status: response.status, data: await readJson(response) };
}
