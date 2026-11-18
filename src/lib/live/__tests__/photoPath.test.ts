import { expect, it } from 'vitest'
import { ownedMomentPhotoPath } from '../photoPath'

it('cleans only a current-account moment upload from the configured project', () => {
  const origin = 'https://example.supabase.co'
  const url = `${origin}/storage/v1/object/public/photos/maya/moments/img-123-abc.jpg`
  expect(ownedMomentPhotoPath(url, origin, 'maya')).toBe('maya/moments/img-123-abc.jpg')
  for (const value of [url.replace('maya', 'alex'), url.replace('moments', 'avatars'), url.replace('example.supabase.co', 'evil.example'), url + '?v=1', url.replace('img-123-abc.jpg', '../avatars/img-123-abc.jpg'), 'data:image/jpeg;base64,abc', 'invalid']) {
    expect(ownedMomentPhotoPath(value, origin, 'maya')).toBeNull()
  }
})
