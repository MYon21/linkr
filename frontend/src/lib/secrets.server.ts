import { getRequestHeader, setResponseHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

function decodeB64Url(text: string): ArrayBuffer {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer as ArrayBuffer;
}

export const hashToken = async (token: string) => hex(await crypto.subtle.digest("SHA-256", decodeB64Url(token)));

/** Secret responses must never be cached anywhere. */
export function noStore() {
  setResponseHeader("Cache-Control", "no-store");
  setResponseHeader("Referrer-Policy", "no-referrer");
}

/** Counts a visit against an anonymised (hashed) address. Returns false when over the limit. */
export async function allow(action: string, limit: number, windowSeconds: number): Promise<boolean> {
  const ip = getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const bucket = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${action}|${ip}`)));
  const { data, error } = await supabaseAdmin.rpc("hit_rate_limit", { p_bucket: bucket, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) {
    console.error("rate limit check failed", error.code);
    return true;
  }
  return data !== false;
}

export { supabaseAdmin };
