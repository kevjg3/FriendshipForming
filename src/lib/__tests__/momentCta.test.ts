import { expect, it } from 'vitest'
import { momentCta } from '../../components/momentCta'
import { buildSeed } from '../../data/seed'
import { relationship } from '../selectors'

const seed = buildSeed(Date.now())
const momentOf = (id: string) => seed.moments.find((moment) => moment.id === id)!

it('offers to connect with strangers, and to add to the shared space with friends', () => {
  const stranger = momentOf('ruth-office')
  expect(relationship(seed, 'maya', stranger.ownerId).kind).toBe('none')
  expect(momentCta(seed, 'maya', stranger)).toMatchObject({ label: 'Connect with Ruth', variant: 'primary' })

  const friend = momentOf('nia-studio')
  expect(relationship(seed, 'maya', friend.ownerId).kind).toBe('friends')
  expect(momentCta(seed, 'maya', friend)).toMatchObject({ label: 'Add to our space', variant: 'secondary', to: '/connect/nia-studio' })
})
