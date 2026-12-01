grant delete on public.comments to authenticated;
create policy remove_comment on public.comments for delete to authenticated
using (user_id = auth.uid() or exists (
  select from public.moments m where m.id = comments.moment_id and m.owner_id = auth.uid()
));
