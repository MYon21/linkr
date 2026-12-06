CREATE TABLE public.secrets (
  id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{22}$'),
  ciphertext text NOT NULL CHECK (length(ciphertext) BETWEEN 1 AND 60000),
  iv text NOT NULL CHECK (length(iv) = 16),
  kdf_salt text CHECK (kdf_salt IS NULL OR length(kdf_salt) = 22),
  access_hash text NOT NULL CHECK (access_hash ~ '^[0-9a-f]{64}$'),
  revoke_hash text CHECK (revoke_hash IS NULL OR revoke_hash ~ '^[0-9a-f]{64}$'),
  view_seconds integer NOT NULL CHECK (view_seconds BETWEEN 5 AND 600),
  failed_attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX secrets_expires_at_idx ON public.secrets (expires_at);
GRANT ALL ON public.secrets TO service_role;
ALTER TABLE public.secrets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.secret_rate_limits (
  bucket text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket, window_start)
);
CREATE INDEX secret_rate_limits_window_idx ON public.secret_rate_limits (window_start);
GRANT ALL ON public.secret_rate_limits TO service_role;
ALTER TABLE public.secret_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.hit_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  w timestamptz := to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds);
  n integer;
BEGIN
  DELETE FROM public.secret_rate_limits WHERE window_start < now() - interval '1 day';
  INSERT INTO public.secret_rate_limits (bucket, window_start) VALUES (p_bucket, w)
  ON CONFLICT (bucket, window_start) DO UPDATE SET hits = public.secret_rate_limits.hits + 1
  RETURNING hits INTO n;
  RETURN n <= p_limit;
END $$;

CREATE FUNCTION public.create_secret(p_id text, p_ciphertext text, p_iv text, p_kdf_salt text, p_access_hash text, p_revoke_hash text, p_view_seconds integer, p_ttl_seconds integer)
RETURNS timestamptz LANGUAGE plpgsql SET search_path = public AS $$
DECLARE exp timestamptz;
BEGIN
  IF p_ttl_seconds < 60 OR p_ttl_seconds > 604800 THEN
    RAISE EXCEPTION 'ttl out of range';
  END IF;
  DELETE FROM public.secrets WHERE expires_at <= now();
  INSERT INTO public.secrets (id, ciphertext, iv, kdf_salt, access_hash, revoke_hash, view_seconds, expires_at)
  VALUES (p_id, p_ciphertext, p_iv, p_kdf_salt, p_access_hash, p_revoke_hash, p_view_seconds, now() + make_interval(secs => p_ttl_seconds))
  RETURNING expires_at INTO exp;
  RETURN exp;
END $$;

CREATE FUNCTION public.peek_secret(p_id text)
RETURNS TABLE (kdf_salt text, view_seconds integer, expires_at timestamptz)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT s.kdf_salt, s.view_seconds, s.expires_at FROM public.secrets s WHERE s.id = p_id AND s.expires_at > now();
$$;

-- One statement removes the row and returns it, so only one caller can ever receive the payload.
CREATE FUNCTION public.consume_secret(p_id text, p_access_hash text)
RETURNS TABLE (status text, ciphertext text, iv text, view_seconds integer)
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE r public.secrets%ROWTYPE; n integer;
BEGIN
  DELETE FROM public.secrets s WHERE s.id = p_id AND s.access_hash = p_access_hash AND s.expires_at > now() RETURNING s.* INTO r;
  IF FOUND THEN
    RETURN QUERY SELECT 'ok'::text, r.ciphertext, r.iv, r.view_seconds;
    RETURN;
  END IF;
  UPDATE public.secrets s SET failed_attempts = s.failed_attempts + 1 WHERE s.id = p_id AND s.expires_at > now() RETURNING s.failed_attempts INTO n;
  IF NOT FOUND THEN
    DELETE FROM public.secrets s WHERE s.id = p_id;
    RETURN QUERY SELECT 'unavailable'::text, NULL::text, NULL::text, NULL::integer;
    RETURN;
  END IF;
  IF n >= 10 THEN
    DELETE FROM public.secrets s WHERE s.id = p_id;
    RETURN QUERY SELECT 'unavailable'::text, NULL::text, NULL::text, NULL::integer;
    RETURN;
  END IF;
  RETURN QUERY SELECT 'denied'::text, NULL::text, NULL::text, NULL::integer;
END $$;

CREATE FUNCTION public.revoke_secret(p_id text, p_revoke_hash text)
RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  DELETE FROM public.secrets s WHERE s.id = p_id AND s.revoke_hash = p_revoke_hash;
  RETURN FOUND;
END $$;

REVOKE EXECUTE ON FUNCTION public.hit_rate_limit(text, integer, integer) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_secret(text, text, text, text, text, text, integer, integer) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.peek_secret(text) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.consume_secret(text, text) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.revoke_secret(text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hit_rate_limit(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_secret(text, text, text, text, text, text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.peek_secret(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_secret(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.revoke_secret(text, text) TO service_role;