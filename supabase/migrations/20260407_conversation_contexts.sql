-- ============================================================
-- Zanmi: Hierarchical Conversation Memory System
-- Three-tier context: micro (every 5), macro (every 200), meta (accumulated)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.conversation_contexts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  partner_id      uuid REFERENCES public.partners(id) ON DELETE CASCADE NOT NULL,

  -- 'micro': rolling summary, revised every 5 messages (single active record)
  -- 'macro': locked 200-message capsule (one per batch, never deleted)
  -- 'meta':  accumulated synthesis of all macros (single active record)
  type            text NOT NULL CHECK (type IN ('micro', 'macro', 'meta')),

  content         text NOT NULL,          -- AI-generated summary
  message_count   int  NOT NULL DEFAULT 0, -- total messages this context covers
  batch_index     int  NOT NULL DEFAULT 0, -- which 200-msg batch (macro only)

  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conversation_contexts_user_type
  ON public.conversation_contexts(user_id, type, updated_at DESC);

-- RLS
ALTER TABLE public.conversation_contexts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own contexts" ON public.conversation_contexts;
CREATE POLICY "Users can manage their own contexts"
  ON public.conversation_contexts FOR ALL
  USING (auth.uid() = user_id);
