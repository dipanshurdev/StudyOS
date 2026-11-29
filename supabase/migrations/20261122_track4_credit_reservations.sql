-- =============================================================================
-- Migration: Track 4 Credit Reservation, Idempotency & Atomic Finalization Engine
-- File: supabase/migrations/20261122_track4_credit_reservations.sql
-- =============================================================================
-- Description:
-- 1. Drops legacy permissive SELECT policy on public.users (Track 1)
-- 2. Hardens update_study_streak with secure search_path and revokes dead legacy permissions (Track 2)
-- 3. Creates private public.ai_credit_reservations table with RLS (Track 4A):
--    - Explicitly revokes ALL direct table access from PUBLIC, anon, authenticated, AND service_role
--    - Retains ALL privileges exclusively for table/function owner (postgres)
--    - Enforces explicitly named foreign keys to public.documents and public.ai_conversations with ON DELETE SET NULL
-- 4. Extends public.ai_requests with reservation_id and partial unique index
-- 5. Extends public.ai_messages with client_message_id and partial unique index
-- 6. Implements 5 atomic, fenced SECURITY DEFINER RPCs for credit management (Track 4B):
--    - try_consume_ai_credit (supports safe retry after release with fresh lease token & quota check)
--    - finalize_ai_request (validates lease token before settled replay; enforces complete chat finalization; atomically persists user + assistant messages)
--    - renew_ai_lease
--    - release_ai_credit
--    - reconcile_single_reservation
-- 7. Hardens least-privilege permissions:
--    - Revokes excessive TRUNCATE, DELETE, UPDATE on ai_requests, ai_messages, ai_conversations
--    - Restricts execution of all 5 RPCs exclusively to service_role
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. TRACK 1: DROP PERMISSIVE USERS SELECT POLICY
-- =============================================================================
-- Preserves "Users can view their own profile" and "Users can read own profile" (auth.uid() = id).
-- Eliminates cross-tenant profile exposure (SEC-1).
DROP POLICY IF EXISTS "Enable read access for all users" ON public.users;

-- =============================================================================
-- 2. TRACK 2: STORED FUNCTION SECURITY & PRIVILEGE HARDENING
-- =============================================================================
-- Hardens update_study_streak with secure search_path (pg_catalog), schema-qualified
-- table references (public.users), and execution restricted exclusively to postgres.
CREATE OR REPLACE FUNCTION public.update_study_streak(user_id_param uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  last_date date;
  current_date_val date := current_date;
  current_streak int;
BEGIN
  -- Get last study date
  SELECT last_study_date INTO last_date
  FROM public.users
  WHERE id = user_id_param;

  -- If no last study date or it's not today/yesterday, reset or start streak
  IF last_date IS NULL THEN
    -- First study session
    UPDATE public.users
    SET study_streak = 1,
        last_study_date = current_date_val,
        longest_streak = greatest(longest_streak, 1)
    WHERE id = user_id_param;
  ELSIF last_date = current_date_val THEN
    -- Already studied today, no change needed
    RETURN;
  ELSIF last_date = current_date_val - INTERVAL '1 day' THEN
    -- Continuing streak
    SELECT study_streak INTO current_streak
    FROM public.users
    WHERE id = user_id_param;

    UPDATE public.users
    SET study_streak = study_streak + 1,
        last_study_date = current_date_val,
        longest_streak = greatest(longest_streak, study_streak + 1)
    WHERE id = user_id_param;
  ELSE
    -- Streak broken, start new streak
    UPDATE public.users
    SET study_streak = 1,
        last_study_date = current_date_val
    WHERE id = user_id_param;
  END IF;
END;
$$;

-- Revoke all execute permissions from external/service roles and grant solely to postgres
REVOKE ALL ON FUNCTION public.update_study_streak(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_study_streak(uuid) TO postgres;

-- Revoke all execute permissions (including service_role) on dead function increment_ai_credits
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p 
    JOIN pg_namespace n ON p.pronamespace = n.oid 
    WHERE n.nspname = 'public' AND p.proname = 'increment_ai_credits'
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.increment_ai_credits(uuid) FROM PUBLIC, anon, authenticated, service_role;';
  END IF;
END $$;

-- =============================================================================
-- 3. TRACK 4A: SCHEMA EXTENSIONS & PRIVATE RESERVATION STORAGE
-- =============================================================================

-- A. Create private public.ai_credit_reservations table
-- Note: Foreign keys for document_id and conversation_id are intentionally defined via the
-- idempotent DO block below to prevent duplicate constraints on fresh or rerun migrations.
CREATE TABLE IF NOT EXISTS public.ai_credit_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('summarize', 'explain', 'questions', 'flashcards', 'mindmap', 'chat')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'settled', 'released')),
  document_id UUID NULL,
  conversation_id UUID NULL,
  client_message_id UUID NULL,
  credit_period DATE NOT NULL,
  lease_token UUID NOT NULL DEFAULT gen_random_uuid(),
  lease_expires_at TIMESTAMPTZ NOT NULL,
  result JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Ensure explicitly named foreign keys exist with ON DELETE SET NULL (idempotent addition)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conrelid = 'public.ai_credit_reservations'::regclass 
      AND conname = 'fk_ai_credit_res_document'
  ) THEN
    ALTER TABLE public.ai_credit_reservations
      ADD CONSTRAINT fk_ai_credit_res_document
      FOREIGN KEY (document_id) REFERENCES public.documents(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conrelid = 'public.ai_credit_reservations'::regclass 
      AND conname = 'fk_ai_credit_res_conversation'
  ) THEN
    ALTER TABLE public.ai_credit_reservations
      ADD CONSTRAINT fk_ai_credit_res_conversation
      FOREIGN KEY (conversation_id) REFERENCES public.ai_conversations(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Unique constraint ensuring exactly one reservation per idempotency key per user
CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_credit_res_user_key 
  ON public.ai_credit_reservations(user_id, idempotency_key);

-- Index for background lease expiry audits and reconciliation
CREATE INDEX IF NOT EXISTS idx_ai_credit_res_pending_leases 
  ON public.ai_credit_reservations(status, lease_expires_at) 
  WHERE status = 'pending';

-- Strict Least-Privilege Table Security on ai_credit_reservations:
-- Direct table access revoked from ALL external and service roles:
-- PUBLIC, anon, authenticated, and service_role.
-- Table is accessible ONLY via SECURITY DEFINER RPCs executing with postgres ownership.
ALTER TABLE public.ai_credit_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ai_credit_reservations FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.ai_credit_reservations TO postgres;

-- B. Extend public.ai_requests with reservation_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'ai_requests' AND column_name = 'reservation_id'
  ) THEN
    ALTER TABLE public.ai_requests ADD COLUMN reservation_id UUID NULL REFERENCES public.ai_credit_reservations(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Partial unique index ensuring 1:1 binding between a reservation and its logged request
CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_requests_reservation_id 
  ON public.ai_requests(reservation_id) 
  WHERE reservation_id IS NOT NULL;

-- Composite index to optimize analytics queries (user_id, created_at DESC)
CREATE INDEX IF NOT EXISTS idx_ai_requests_user_created 
  ON public.ai_requests(user_id, created_at DESC);

-- Revoke excessive privileges on ai_requests (prevent unauthorized TRUNCATE/DELETE)
REVOKE TRUNCATE, DELETE, UPDATE ON TABLE public.ai_requests FROM anon, authenticated;

-- C. Extend public.ai_messages with client_message_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'ai_messages' AND column_name = 'client_message_id'
  ) THEN
    ALTER TABLE public.ai_messages ADD COLUMN client_message_id UUID NULL;
  END IF;
END $$;

-- Scoped partial unique index preventing duplicate message persistence across retries
CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_messages_conv_client_msg 
  ON public.ai_messages(conversation_id, client_message_id) 
  WHERE client_message_id IS NOT NULL;

-- Revoke excessive privileges on ai_messages & ai_conversations
REVOKE INSERT, TRUNCATE, DELETE, UPDATE ON TABLE public.ai_messages FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.ai_conversations FROM anon, authenticated;

-- =============================================================================
-- 4. TRACK 4B: STORED PROCEDURES (SECURITY DEFINER, STRICT SEARCH_PATH)
-- =============================================================================
-- Universal Lock Hierarchy:
-- 1. public.users
-- 2. public.ai_credit_reservations
-- 3. public.ai_requests / public.ai_messages

-- -----------------------------------------------------------------------------
-- RPC 1: try_consume_ai_credit
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.try_consume_ai_credit(
  p_user_id UUID,
  p_idempotency_key TEXT,
  p_request_hash TEXT,
  p_action_type TEXT,
  p_document_id UUID DEFAULT NULL,
  p_conversation_id UUID DEFAULT NULL,
  p_client_message_id UUID DEFAULT NULL,
  p_lease_duration_seconds INT DEFAULT 180
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_user RECORD;
  v_res RECORD;
  v_today DATE;
  v_reset_timestamp TIMESTAMP WITHOUT TIME ZONE;
  v_used_today INT;
  v_limit INT;
  v_new_used INT;
  v_lease_duration INT;
  v_lease_token UUID;
  v_reservation_id UUID;
  v_lease_expires_at TIMESTAMPTZ;
BEGIN
  -- Input validation
  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object('allowed', false, 'error', 'USER_ID_REQUIRED', 'http_status', 400);
  END IF;

  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) = 0 THEN
    RETURN jsonb_build_object('allowed', false, 'error', 'IDEMPOTENCY_KEY_REQUIRED', 'http_status', 400);
  END IF;

  IF p_request_hash IS NULL OR length(trim(p_request_hash)) = 0 THEN
    RETURN jsonb_build_object('allowed', false, 'error', 'REQUEST_HASH_REQUIRED', 'http_status', 400);
  END IF;

  IF p_action_type IS NULL OR p_action_type NOT IN ('summarize', 'explain', 'questions', 'flashcards', 'mindmap', 'chat') THEN
    RETURN jsonb_build_object('allowed', false, 'error', 'INVALID_ACTION_TYPE', 'http_status', 400);
  END IF;

  IF p_action_type = 'chat' AND (p_conversation_id IS NULL OR p_client_message_id IS NULL) THEN
    RETURN jsonb_build_object('allowed', false, 'error', 'CHAT_IDENTIFIERS_REQUIRED', 'http_status', 400);
  END IF;

  -- Bound lease duration between 10s and 300s
  v_lease_duration := GREATEST(10, LEAST(COALESCE(p_lease_duration_seconds, 180), 300));

  -- LOCK LEVEL 1: Lock user row first
  SELECT * INTO v_user
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('allowed', false, 'error', 'USER_NOT_FOUND', 'http_status', 404);
  END IF;

  -- Compute UTC daily quota and reset guard
  v_today := (now() AT TIME ZONE 'UTC')::date;

  IF v_user.last_credit_reset IS NULL OR v_user.last_credit_reset::date < v_today THEN
    v_used_today := 0;
    v_reset_timestamp := now() AT TIME ZONE 'UTC';
  ELSE
    v_used_today := COALESCE(v_user.ai_credits_used_today, 0);
    v_reset_timestamp := v_user.last_credit_reset;
  END IF;

  v_limit := CASE v_user.plan_type WHEN 'pro' THEN 100 WHEN 'enterprise' THEN 999 ELSE 10 END;

  -- LOCK LEVEL 2: Check for existing reservation under the user lock
  SELECT * INTO v_res
  FROM public.ai_credit_reservations
  WHERE user_id = p_user_id AND idempotency_key = p_idempotency_key
  FOR UPDATE;

  -- ---------------------------------------------------------------------------
  -- Existing Reservation Branch
  -- ---------------------------------------------------------------------------
  IF FOUND THEN
    -- Check payload hash integrity (must match across all attempts with same idempotency key)
    IF v_res.request_hash <> p_request_hash THEN
      RETURN jsonb_build_object(
        'allowed', false,
        'status', 'mismatch',
        'error', 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH',
        'http_status', 422
      );
    END IF;

    -- Settled Replay: return cached result immediately (never permit re-execution)
    IF v_res.status = 'settled' THEN
      RETURN jsonb_build_object(
        'allowed', true,
        'status', 'already_settled',
        'reservation_id', v_res.id,
        'result', v_res.result,
        'remaining_credits', GREATEST(0, v_limit - v_used_today),
        'limit', v_limit,
        'http_status', 200
      );
    END IF;

    -- Pending Reservation: check active lease
    IF v_res.status = 'pending' THEN
      IF v_res.lease_expires_at > now() THEN
        RETURN jsonb_build_object(
          'allowed', false,
          'status', 'in_flight',
          'error', 'CONCURRENT_REQUEST',
          'retry_after_seconds', 5,
          'http_status', 409
        );
      ELSE
        -- Expired pending lease: require explicit reconciliation, do not auto-refund in request path
        RETURN jsonb_build_object(
          'allowed', false,
          'status', 'lease_expired',
          'error', 'LEASE_EXPIRED_RECONCILIATION_REQUIRED',
          'http_status', 409
        );
      END IF;
    END IF;

    -- Released Reservation: SAFE RETRY ATTEMPT
    -- A previous attempt was released (e.g. upstream provider failure or client abort).
    -- Re-reserve a credit atomically under row locks, generate fresh lease token, and clear stale result.
    IF v_res.status = 'released' THEN
      -- Quota exceeded check for retry attempt
      IF v_used_today >= v_limit THEN
        IF v_reset_timestamp <> COALESCE(v_user.last_credit_reset, '1970-01-01'::timestamp) THEN
          UPDATE public.users 
          SET ai_credits_used_today = 0, 
              last_credit_reset = v_reset_timestamp, 
              updated_at = now() AT TIME ZONE 'UTC'
          WHERE id = p_user_id;
        END IF;

        RETURN jsonb_build_object(
          'allowed', false,
          'status', 'quota_exceeded',
          'error', 'DAILY_QUOTA_EXCEEDED',
          'limit', v_limit,
          'remaining_credits', 0,
          'http_status', 429
        );
      END IF;

      -- Deduct credit and generate fresh lease fencing token
      v_new_used := v_used_today + 1;
      v_lease_token := gen_random_uuid();
      v_lease_expires_at := now() + (v_lease_duration * INTERVAL '1 second');

      -- Update user usage under Lock 1
      UPDATE public.users
      SET ai_credits_used_today = v_new_used,
          last_credit_reset = v_reset_timestamp,
          updated_at = now() AT TIME ZONE 'UTC'
      WHERE id = p_user_id;

      -- Transition existing reservation from released -> pending under Lock 2
      UPDATE public.ai_credit_reservations
      SET status = 'pending',
          credit_period = v_today,
          lease_token = v_lease_token,
          lease_expires_at = v_lease_expires_at,
          result = NULL,
          action_type = p_action_type,
          document_id = p_document_id,
          conversation_id = p_conversation_id,
          client_message_id = p_client_message_id,
          updated_at = timezone('utc'::text, now())
      WHERE id = v_res.id;

      RETURN jsonb_build_object(
        'allowed', true,
        'status', 'reserved',
        'reservation_id', v_res.id,
        'lease_token', v_lease_token,
        'lease_expires_at', v_lease_expires_at,
        'remaining_credits', v_limit - v_new_used,
        'limit', v_limit,
        'http_status', 200
      );
    END IF;
  END IF;

  -- ---------------------------------------------------------------------------
  -- New Reservation Branch: Daily Quota Evaluation
  -- ---------------------------------------------------------------------------
  -- Quota exceeded check
  IF v_used_today >= v_limit THEN
    -- Persist reset timestamp if a new day occurred even though limit is reached
    IF v_reset_timestamp <> COALESCE(v_user.last_credit_reset, '1970-01-01'::timestamp) THEN
      UPDATE public.users 
      SET ai_credits_used_today = 0, 
          last_credit_reset = v_reset_timestamp, 
          updated_at = now() AT TIME ZONE 'UTC'
      WHERE id = p_user_id;
    END IF;

    RETURN jsonb_build_object(
      'allowed', false,
      'status', 'quota_exceeded',
      'error', 'DAILY_QUOTA_EXCEEDED',
      'limit', v_limit,
      'remaining_credits', 0,
      'http_status', 429
    );
  END IF;

  -- Deduct credit and generate lease
  v_new_used := v_used_today + 1;
  v_lease_token := gen_random_uuid();
  v_reservation_id := gen_random_uuid();
  v_lease_expires_at := now() + (v_lease_duration * INTERVAL '1 second');

  -- Update user record under Lock 1
  UPDATE public.users
  SET ai_credits_used_today = v_new_used,
      last_credit_reset = v_reset_timestamp,
      updated_at = now() AT TIME ZONE 'UTC'
  WHERE id = p_user_id;

  -- Insert pending reservation under Lock 2
  INSERT INTO public.ai_credit_reservations (
    id,
    user_id,
    idempotency_key,
    request_hash,
    action_type,
    status,
    document_id,
    conversation_id,
    client_message_id,
    credit_period,
    lease_token,
    lease_expires_at,
    created_at,
    updated_at
  ) VALUES (
    v_reservation_id,
    p_user_id,
    p_idempotency_key,
    p_request_hash,
    p_action_type,
    'pending',
    p_document_id,
    p_conversation_id,
    p_client_message_id,
    v_today,
    v_lease_token,
    v_lease_expires_at,
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
  );

  RETURN jsonb_build_object(
    'allowed', true,
    'status', 'reserved',
    'reservation_id', v_reservation_id,
    'lease_token', v_lease_token,
    'lease_expires_at', v_lease_expires_at,
    'remaining_credits', v_limit - v_new_used,
    'limit', v_limit,
    'http_status', 200
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- RPC 2: finalize_ai_request
-- -----------------------------------------------------------------------------
-- Drop previous 4-argument signature if present to ensure clean signature update
DROP FUNCTION IF EXISTS public.finalize_ai_request(UUID, UUID, JSONB, TEXT);

CREATE OR REPLACE FUNCTION public.finalize_ai_request(
  p_reservation_id UUID,
  p_lease_token UUID,
  p_result JSONB,
  p_chat_assistant_message TEXT DEFAULT NULL,
  p_chat_user_message TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_user_id UUID;
  v_user RECORD;
  v_res RECORD;
  v_conv_owner UUID;
  v_user_msg_id UUID;
  v_today DATE;
  v_last_study DATE;
  v_new_streak INT;
  v_longest INT;
BEGIN
  IF p_reservation_id IS NULL OR p_lease_token IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'MISSING_REQUIRED_PARAMETERS', 'http_status', 400);
  END IF;

  -- Retrieve reservation owner to enforce universal lock order
  SELECT user_id INTO v_user_id
  FROM public.ai_credit_reservations
  WHERE id = p_reservation_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'RESERVATION_NOT_FOUND', 'http_status', 404);
  END IF;

  -- LOCK LEVEL 1: Lock user row
  SELECT * INTO v_user
  FROM public.users
  WHERE id = v_user_id
  FOR UPDATE;

  -- LOCK LEVEL 2: Lock reservation row
  SELECT * INTO v_res
  FROM public.ai_credit_reservations
  WHERE id = p_reservation_id
  FOR UPDATE;

  -- ---------------------------------------------------------------------------
  -- Validation & Fencing Token Check (BEFORE settled replay)
  -- ---------------------------------------------------------------------------
  -- Lease fencing token validation: caller MUST prove possession of the active lease token.
  -- This prevents unauthorized or stale callers from reading cached replay data.
  IF v_res.lease_token <> p_lease_token THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_OR_STALE_LEASE_TOKEN', 'http_status', 409);
  END IF;

  -- Already settled check (idempotent replay for legitimate token holder)
  IF v_res.status = 'settled' THEN
    RETURN jsonb_build_object(
      'success', true,
      'status', 'already_settled',
      'reservation_id', v_res.id,
      'result', v_res.result,
      'http_status', 200
    );
  END IF;

  -- Released check
  IF v_res.status = 'released' THEN
    RETURN jsonb_build_object('success', false, 'error', 'RESERVATION_ALREADY_RELEASED', 'http_status', 409);
  END IF;

  -- Lease expiration validation (applies to pending reservations)
  IF v_res.lease_expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'LEASE_EXPIRED', 'http_status', 409);
  END IF;

  -- Complete Chat Finalization Validation & Conversation Ownership:
  -- For a reservation with action_type = 'chat', require conversation_id, client_message_id,
  -- user message content, assistant message content, and confirm ownership before settling.
  -- Rejects incomplete or unowned chat finalizations with structured error before any mutation.
  IF v_res.action_type = 'chat' THEN
    IF v_res.conversation_id IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'CHAT_CONVERSATION_ID_REQUIRED', 'http_status', 400);
    END IF;

    IF v_res.client_message_id IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'CHAT_CLIENT_MESSAGE_ID_REQUIRED', 'http_status', 400);
    END IF;

    IF p_chat_user_message IS NULL OR length(trim(p_chat_user_message)) = 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'CHAT_USER_MESSAGE_REQUIRED', 'http_status', 400);
    END IF;

    IF p_chat_assistant_message IS NULL OR length(trim(p_chat_assistant_message)) = 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'CHAT_ASSISTANT_MESSAGE_REQUIRED', 'http_status', 400);
    END IF;

    -- Enforce conversation ownership inside the RPC (database-level invariant)
    SELECT user_id INTO v_conv_owner
    FROM public.ai_conversations
    WHERE id = v_res.conversation_id;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'CONVERSATION_NOT_FOUND', 'http_status', 404);
    END IF;

    IF v_conv_owner <> v_res.user_id THEN
      RETURN jsonb_build_object('success', false, 'error', 'CONVERSATION_OWNERSHIP_MISMATCH', 'http_status', 403);
    END IF;
  END IF;

  -- ---------------------------------------------------------------------------
  -- LOCK LEVEL 3: Atomic Side Effects
  -- ---------------------------------------------------------------------------
  -- 1. If chat action, insert user message first and verify insertion (duplicate prevention)
  -- Enforces client_message_id deduplication via scoped partial unique index (no unconstrained fallback)
  IF v_res.action_type = 'chat' THEN
    INSERT INTO public.ai_messages (
      conversation_id,
      role,
      content,
      client_message_id,
      created_at
    ) VALUES (
      v_res.conversation_id,
      'user',
      trim(p_chat_user_message),
      v_res.client_message_id,
      timezone('utc'::text, now())
    )
    ON CONFLICT (conversation_id, client_message_id) WHERE client_message_id IS NOT NULL
    DO NOTHING
    RETURNING id INTO v_user_msg_id;

    -- If v_user_msg_id is NULL, the message already exists (client_message_id conflict)
    -- Abort immediately with 409 without inserting assistant message or settling reservation
    IF v_user_msg_id IS NULL THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'DUPLICATE_CLIENT_MESSAGE_ID',
        'http_status', 409
      );
    END IF;

    -- Insert assistant message 1ms after the user message; this orders the pair within this finalization, but does not guarantee global chronological ordering.
    INSERT INTO public.ai_messages (
      conversation_id,
      role,
      content,
      created_at
    ) VALUES (
      v_res.conversation_id,
      'assistant',
      trim(p_chat_assistant_message),
      timezone('utc'::text, now()) + INTERVAL '1 millisecond'
    );
  END IF;

  -- 2. Settle the reservation and cache result (executed ONLY after chat message persistence succeeds)
  UPDATE public.ai_credit_reservations
  SET status = 'settled',
      result = p_result,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id;

  -- 3. Insert into ai_requests (audit log)
  INSERT INTO public.ai_requests (
    user_id,
    document_id,
    action_type,
    reservation_id,
    created_at
  ) VALUES (
    v_res.user_id,
    v_res.document_id,
    v_res.action_type,
    v_res.id,
    timezone('utc'::text, now())
  );

  -- 4. Calculate study streak atomically with row lock
  v_today := (now() AT TIME ZONE 'UTC')::date;
  v_last_study := v_user.last_study_date;

  IF v_last_study IS NULL THEN
    v_new_streak := 1;
    v_longest := GREATEST(COALESCE(v_user.longest_streak, 0), 1);
  ELSIF v_last_study = v_today THEN
    v_new_streak := COALESCE(v_user.study_streak, 1);
    v_longest := GREATEST(COALESCE(v_user.longest_streak, 0), v_new_streak);
  ELSIF v_last_study = v_today - 1 THEN
    v_new_streak := COALESCE(v_user.study_streak, 0) + 1;
    v_longest := GREATEST(COALESCE(v_user.longest_streak, 0), v_new_streak);
  ELSE
    v_new_streak := 1;
    v_longest := GREATEST(COALESCE(v_user.longest_streak, 0), 1);
  END IF;

  UPDATE public.users
  SET study_streak = v_new_streak,
      longest_streak = v_longest,
      last_study_date = v_today,
      updated_at = now() AT TIME ZONE 'UTC'
  WHERE id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'settled',
    'reservation_id', p_reservation_id,
    'study_streak', v_new_streak,
    'longest_streak', v_longest,
    'http_status', 200
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- RPC 3: renew_ai_lease
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.renew_ai_lease(
  p_reservation_id UUID,
  p_lease_token UUID,
  p_extend_seconds INT DEFAULT 60
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_user_id UUID;
  v_res RECORD;
  v_extend INT;
  v_new_expires TIMESTAMPTZ;
BEGIN
  IF p_reservation_id IS NULL OR p_lease_token IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'MISSING_REQUIRED_PARAMETERS', 'http_status', 400);
  END IF;

  v_extend := GREATEST(10, LEAST(COALESCE(p_extend_seconds, 60), 120));

  SELECT user_id INTO v_user_id
  FROM public.ai_credit_reservations
  WHERE id = p_reservation_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'RESERVATION_NOT_FOUND', 'http_status', 404);
  END IF;

  -- LOCK LEVEL 1: Lock user row
  PERFORM 1 FROM public.users WHERE id = v_user_id FOR UPDATE;

  -- LOCK LEVEL 2: Lock reservation row
  SELECT * INTO v_res
  FROM public.ai_credit_reservations
  WHERE id = p_reservation_id
  FOR UPDATE;

  IF v_res.status <> 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'RESERVATION_NOT_PENDING', 'status', v_res.status, 'http_status', 409);
  END IF;

  IF v_res.lease_token <> p_lease_token THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_OR_STALE_LEASE_TOKEN', 'http_status', 409);
  END IF;

  IF v_res.lease_expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'LEASE_ALREADY_EXPIRED', 'http_status', 409);
  END IF;

  v_new_expires := now() + (v_extend * INTERVAL '1 second');

  UPDATE public.ai_credit_reservations
  SET lease_expires_at = v_new_expires,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'renewed',
    'lease_expires_at', v_new_expires,
    'http_status', 200
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- RPC 4: release_ai_credit
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_ai_credit(
  p_reservation_id UUID,
  p_lease_token UUID,
  p_reason TEXT DEFAULT 'upstream_failure'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_user_id UUID;
  v_user RECORD;
  v_res RECORD;
  v_today DATE;
  v_refunded BOOLEAN := false;
BEGIN
  IF p_reservation_id IS NULL OR p_lease_token IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'MISSING_REQUIRED_PARAMETERS', 'http_status', 400);
  END IF;

  SELECT user_id INTO v_user_id
  FROM public.ai_credit_reservations
  WHERE id = p_reservation_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'RESERVATION_NOT_FOUND', 'http_status', 404);
  END IF;

  -- LOCK LEVEL 1: Lock user row
  SELECT * INTO v_user
  FROM public.users
  WHERE id = v_user_id
  FOR UPDATE;

  -- LOCK LEVEL 2: Lock reservation row
  SELECT * INTO v_res
  FROM public.ai_credit_reservations
  WHERE id = p_reservation_id
  FOR UPDATE;

  IF v_res.status = 'released' THEN
    RETURN jsonb_build_object('success', true, 'status', 'already_released', 'http_status', 200);
  END IF;

  IF v_res.status = 'settled' THEN
    RETURN jsonb_build_object('success', false, 'error', 'CANNOT_RELEASE_SETTLED_RESERVATION', 'http_status', 409);
  END IF;

  IF v_res.lease_token <> p_lease_token THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_OR_STALE_LEASE_TOKEN', 'http_status', 409);
  END IF;

  -- Invalidate lease token and mark released (fencing token rotation)
  UPDATE public.ai_credit_reservations
  SET status = 'released',
      lease_token = gen_random_uuid(),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id;

  -- Evaluate credit refund: only within identical UTC day
  v_today := (now() AT TIME ZONE 'UTC')::date;
  IF v_res.credit_period = v_today THEN
    UPDATE public.users
    SET ai_credits_used_today = GREATEST(0, COALESCE(ai_credits_used_today, 1) - 1),
        updated_at = now() AT TIME ZONE 'UTC'
    WHERE id = v_user_id;
    v_refunded := true;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'released',
    'refunded', v_refunded,
    'reason', p_reason,
    'http_status', 200
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- RPC 5: reconcile_single_reservation
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reconcile_single_reservation(
  p_reservation_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_user_id UUID;
  v_res RECORD;
  v_today DATE;
  v_refunded BOOLEAN := false;
BEGIN
  IF p_reservation_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'RESERVATION_ID_REQUIRED', 'http_status', 400);
  END IF;

  SELECT user_id INTO v_user_id
  FROM public.ai_credit_reservations
  WHERE id = p_reservation_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'RESERVATION_NOT_FOUND', 'http_status', 404);
  END IF;

  -- LOCK LEVEL 1: Lock user row
  PERFORM 1 FROM public.users WHERE id = v_user_id FOR UPDATE;

  -- LOCK LEVEL 2: Lock reservation row
  SELECT * INTO v_res
  FROM public.ai_credit_reservations
  WHERE id = p_reservation_id
  FOR UPDATE;

  IF v_res.status <> 'pending' THEN
    RETURN jsonb_build_object('success', false, 'status', v_res.status, 'message', 'RESERVATION_NOT_PENDING', 'http_status', 409);
  END IF;

  -- Require lease to have expired before administrative recovery
  IF v_res.lease_expires_at > now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'LEASE_STILL_ACTIVE', 'http_status', 409);
  END IF;

  -- Fencing token rotation and release
  UPDATE public.ai_credit_reservations
  SET status = 'released',
      lease_token = gen_random_uuid(),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id;

  -- Refund credit if in current UTC period
  v_today := (now() AT TIME ZONE 'UTC')::date;
  IF v_res.credit_period = v_today THEN
    UPDATE public.users
    SET ai_credits_used_today = GREATEST(0, COALESCE(ai_credits_used_today, 1) - 1),
        updated_at = now() AT TIME ZONE 'UTC'
    WHERE id = v_user_id;
    v_refunded := true;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'reconciled_and_released',
    'refunded', v_refunded,
    'http_status', 200
  );
END;
$$;

-- =============================================================================
-- 5. RPC LEAST-PRIVILEGE PERMISSION GRANTS
-- =============================================================================
-- Revoke execution from PUBLIC, anon, and authenticated roles.
-- Grant execution solely to service_role (invoked server-side via supabaseAdmin).
REVOKE ALL ON FUNCTION public.try_consume_ai_credit(UUID, TEXT, TEXT, TEXT, UUID, UUID, UUID, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.try_consume_ai_credit(UUID, TEXT, TEXT, TEXT, UUID, UUID, UUID, INT) TO service_role;

REVOKE ALL ON FUNCTION public.finalize_ai_request(UUID, UUID, JSONB, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_ai_request(UUID, UUID, JSONB, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.renew_ai_lease(UUID, UUID, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.renew_ai_lease(UUID, UUID, INT) TO service_role;

REVOKE ALL ON FUNCTION public.release_ai_credit(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_ai_credit(UUID, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.reconcile_single_reservation(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_single_reservation(UUID) TO service_role;

COMMIT;
