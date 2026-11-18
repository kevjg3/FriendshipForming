-- People can list the photos in their own folder. Deleting an account removes every file there
-- first, and storage only returns the files a person is allowed to see: with no rule for that,
-- the list came back empty and the photos stayed behind. Public viewing by link is unchanged.
do $block$
begin
  if to_regclass('storage.objects') is not null then
    execute $p$create policy "people list their own photos" on storage.objects for select to authenticated
      using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  end if;
end
$block$;
