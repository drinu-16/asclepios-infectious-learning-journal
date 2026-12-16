CREATE TABLE public.briefings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  briefing_date date NOT NULL,
  status text NOT NULL DEFAULT 'preparing' CHECK (status IN ('preparing','ready','failed')),
  error text,
  lease_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, briefing_date)
);
CREATE TABLE public.briefing_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  briefing_id uuid NOT NULL REFERENCES public.briefings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  position integer NOT NULL,
  title text NOT NULL,
  material text NOT NULL,
  target_words integer NOT NULL,
  script text,
  audio_path text,
  duration_seconds integer,
  UNIQUE (briefing_id, position)
);
CREATE INDEX briefing_segments_user_id_idx ON public.briefing_segments (user_id);
GRANT SELECT ON public.briefings, public.briefing_segments TO authenticated;
GRANT ALL ON public.briefings, public.briefing_segments TO service_role;
ALTER TABLE public.briefings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.briefing_segments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their briefings" ON public.briefings FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Owners read their briefing segments" ON public.briefing_segments FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));