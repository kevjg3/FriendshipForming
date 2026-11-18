import { expect, it } from 'vitest'
import { ownedMomentPhotoPath, ownedPhotoPath } from '../photoPath'

it('cleans only a current-account moment upload from the configured project', () => {
  const origin = 'https://example.supabase.co'
  const url = `${origin}/storage/v1/object/public/photos/maya/moments/img-123-abc.jpg`
  expect(ownedMomentPhotoPath(url, origin, 'maya')).toBe('maya/moments/img-123-abc.jpg')
  for (const value of [url.replace('maya', 'alex'), url.replace('moments', 'avatars'), url.replace('example.supabase.co', 'evil.example'), url + '?v=1', url.replace('img-123-abc.jpg', '../avatars/img-123-abc.jpg'), 'data:image/jpeg;base64,abc', 'invalid']) {
    expect(ownedMomentPhotoPath(value, origin, 'maya')).toBeNull()
  }
})

it('finds your own moment and avatar files, and nobody else’s, when deleting an account', () => {
  const origin = 'https://example.supabase.co'
  const base = `${origin}/storage/v1/object/public/photos/maya`
  expect(ownedPhotoPath(`${base}/moments/img-1.jpg`, origin, 'maya')).toBe('maya/moments/img-1.jpg')
  expect(ownedPhotoPath(`${base}/avatars/img-2.jpg`, origin, 'maya')).toBe('maya/avatars/img-2.jpg')
  for (const value of [`${base}/avatars/img-2.jpg`.replace('/maya/', '/alex/'), `${base}/other/img-3.jpg`, `${base}/avatars/../moments/x.jpg`, 'https://images.unsplash.com/photo-1', '']) {
    expect(ownedPhotoPath(value, origin, 'maya')).toBeNull()
  }
})
