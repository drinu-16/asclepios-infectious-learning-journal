CREATE TABLE public.news_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL,
  source_type text NOT NULL,
  region text NOT NULL,
  kind text NOT NULL DEFAULT 'news',
  title text NOT NULL,
  url text NOT NULL UNIQUE,
  summary text NOT NULL DEFAULT '',
  published_at timestamptz NOT NULL DEFAULT now(),
  fetched_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX news_items_published_idx ON public.news_items (published_at DESC, id);
CREATE INDEX news_items_kind_published_idx ON public.news_items (kind, published_at DESC);
GRANT SELECT ON public.news_items TO authenticated;
GRANT ALL ON public.news_items TO service_role;
ALTER TABLE public.news_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read news" ON public.news_items FOR SELECT TO authenticated USING (true);

CREATE TABLE public.spotlights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spotlight_date date UNIQUE,
  topic text NOT NULL,
  content jsonb NOT NULL,
  requested_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX spotlights_created_idx ON public.spotlights (created_at DESC);
GRANT SELECT ON public.spotlights TO authenticated;
GRANT ALL ON public.spotlights TO service_role;
ALTER TABLE public.spotlights ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read spotlights" ON public.spotlights FOR SELECT TO authenticated USING (true);

CREATE TABLE public.app_state (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.app_state TO service_role;
ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  case_date date NOT NULL DEFAULT current_date,
  title text NOT NULL,
  setting text NOT NULL DEFAULT '',
  curriculum_area text NOT NULL DEFAULT '',
  diagnosis text NOT NULL DEFAULT '',
  organism text NOT NULL DEFAULT '',
  summary text NOT NULL DEFAULT '',
  learning_points text NOT NULL DEFAULT '',
  reflection text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cases_user_date_idx ON public.cases (user_id, case_date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cases TO authenticated;
GRANT ALL ON public.cases TO service_role;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage their cases" ON public.cases FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  achieved_on date NOT NULL DEFAULT current_date,
  kind text NOT NULL DEFAULT 'Other',
  title text NOT NULL,
  details text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX achievements_user_date_idx ON public.achievements (user_id, achieved_on DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.achievements TO authenticated;
GRANT ALL ON public.achievements TO service_role;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage their achievements" ON public.achievements FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.question_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  topic text NOT NULL,
  question text NOT NULL,
  is_correct boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX question_attempts_user_idx ON public.question_attempts (user_id, created_at DESC);
GRANT SELECT, INSERT ON public.question_attempts TO authenticated;
GRANT ALL ON public.question_attempts TO service_role;
ALTER TABLE public.question_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their attempts" ON public.question_attempts FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Owners add their attempts" ON public.question_attempts FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.mentor_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  question text NOT NULL,
  answer text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mentor_answers_user_idx ON public.mentor_answers (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.mentor_answers TO authenticated;
GRANT ALL ON public.mentor_answers TO service_role;
ALTER TABLE public.mentor_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their mentor answers" ON public.mentor_answers FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Owners add their mentor answers" ON public.mentor_answers FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners delete their mentor answers" ON public.mentor_answers FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));