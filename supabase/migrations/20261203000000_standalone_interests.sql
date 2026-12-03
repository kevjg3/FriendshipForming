-- keep existing relationships for matching and require new interests to stand alone
alter policy "people start interests" on public.interests
  with check (created_by = auth.uid() and parent_id is null);
