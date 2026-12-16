CREATE TABLE public.practice_question_keys (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 topic text NOT NULL,
 question jsonb NOT NULL,
 selected_index integer,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX practice_question_keys_user_id_idx ON public.practice_question_keys(user_id);
GRANT ALL ON public.practice_question_keys TO service_role;
REVOKE ALL ON public.practice_question_keys FROM anon, authenticated;
ALTER TABLE public.practice_question_keys ENABLE ROW LEVEL SECURITY;
REVOKE INSERT ON public.question_attempts FROM anon, authenticated;
CREATE OR REPLACE FUNCTION public.submit_practice_answer(p_question_id uuid, p_selected_index integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
 q public.practice_question_keys%ROWTYPE;
 caller uuid := auth.uid();
 correct boolean;
BEGIN
 IF caller IS NULL THEN RAISE EXCEPTION 'Sign in to answer questions'; END IF;
 SELECT * INTO q FROM public.practice_question_keys WHERE id = p_question_id AND user_id = caller FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Question unavailable'; END IF;
 IF p_selected_index IS NULL OR p_selected_index < 0 OR p_selected_index >= jsonb_array_length(q.question->'options') THEN
  RAISE EXCEPTION 'Invalid answer option';
 END IF;
 IF q.selected_index IS NULL THEN
  q.selected_index := p_selected_index;
  correct := q.selected_index = (q.question->>'answer_index')::integer;
  INSERT INTO public.question_attempts(user_id, topic, question, is_correct)
   VALUES(caller, q.topic, q.question->>'stem', correct);
  UPDATE public.practice_question_keys SET selected_index = q.selected_index WHERE id = q.id;
 ELSE
  correct := q.selected_index = (q.question->>'answer_index')::integer;
 END IF;
 RETURN jsonb_build_object('selected_index', q.selected_index, 'is_correct', correct,
  'answer_index', (q.question->>'answer_index')::integer,
  'explanation', q.question->>'explanation', 'reference', q.question->>'reference');
END;
$$;
REVOKE ALL ON FUNCTION public.submit_practice_answer(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_practice_answer(uuid, integer) TO authenticated;
