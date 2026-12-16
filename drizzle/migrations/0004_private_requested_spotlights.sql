ALTER POLICY "Signed-in users read spotlights" ON public.spotlights USING (
 (spotlight_date IS NOT NULL AND requested_by IS NULL)
 OR requested_by = (SELECT auth.uid())
);
CREATE INDEX IF NOT EXISTS spotlights_requested_by_created_at_idx ON public.spotlights(requested_by, created_at DESC);