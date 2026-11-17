/**
 * Starter interests: interest (0) → subtopic (1) → preference (2). People add their own on top of
 * these (see lib/interests.ts); these only make sure a new community is not blank.
 */
export interface Interest {
  id: string
  name: string
  parentId: string | null
  level: 0 | 1 | 2
}

export const ROOT_IDS = ['books', 'coffee', 'food', 'music', 'art'] as const
export type RootId = (typeof ROOT_IDS)[number]

type Leaf = [id: string, name: string]
type Branch = [id: string, name: string, leaves: Leaf[]]
type Root = [id: RootId, name: string, branches: Branch[]]

const TREE: Root[] = [
  ['books', 'Books', [
    ['indie-bookstores', 'Indie bookstores', [['used-rare', 'Used & rare finds'], ['staff-picks', 'Staff picks']]],
    ['book-clubs', 'Book clubs', [['scifi-circle', 'Sci-fi circles'], ['translated-fiction', 'Translated fiction']]],
    ['poetry-zines', 'Poetry & zines', [['open-mics', 'Open mic nights'], ['riso-zines', 'Risograph zines']]],
  ]],
  ['coffee', 'Coffee', [
    ['pour-over', 'Pour-over', [['light-roasts', 'Light roasts'], ['single-origin', 'Single-origin beans']]],
    ['work-cafes', 'Cafés to work from', [['quiet-corners', 'Quiet corners'], ['late-hours', 'Open late']]],
    ['espresso-bars', 'Espresso bars', [['cortados', 'Cortados'], ['standing-bars', 'Standing bars']]],
  ]],
  ['food', 'Food', [
    ['patio-dining', 'Patio dining', [['sunset-tables', 'Sunset tables'], ['byob', 'BYOB spots']]],
    ['night-markets', 'Night markets', [['street-tacos', 'Street tacos'], ['dessert-stalls', 'Dessert stalls']]],
    ['noodles-dumplings', 'Noodles & dumplings', [['hand-pulled', 'Hand-pulled noodles'], ['soup-dumplings', 'Soup dumplings']]],
  ]],
  ['music', 'Music', [
    ['vinyl', 'Vinyl digging', [['soul-70s', '70s soul'], ['dollar-bins', 'Dollar bins']]],
    ['live-jazz', 'Live jazz', [['late-sets', 'Late sets'], ['jam-sessions', 'Jam sessions']]],
    ['house-shows', 'House shows', [['indie-folk', 'Indie folk'], ['diy-venues', 'DIY venues']]],
  ]],
  ['art', 'Art', [
    ['open-studios', 'Open studios', [['ceramics', 'Ceramics'], ['printmaking', 'Printmaking']]],
    ['galleries', 'Galleries', [['first-fridays', 'First Fridays'], ['photography', 'Photography']]],
    ['murals', 'Murals & street art', [['mural-walks', 'Mural walks'], ['sticker-art', 'Sticker & paste-up art']]],
  ]],
]

export const INTERESTS: Interest[] = TREE.flatMap(([rootId, rootName, branches]) => [
  { id: rootId, name: rootName, parentId: null, level: 0 as const },
  ...branches.flatMap(([branchId, branchName, leaves]) => [
    { id: branchId, name: branchName, parentId: rootId, level: 1 as const },
    ...leaves.map(([leafId, leafName]) => ({ id: leafId, name: leafName, parentId: branchId, level: 2 as const })),
  ]),
])

export const NEIGHBORHOODS = [
  'Rittenhouse', 'Graduate Hospital', 'Fishtown', 'Old City', 'Northern Liberties', 'Queen Village',
  'Passyunk', 'South Philly', 'West Philly', 'University City', 'Fairmount', 'Kensington', 'Chinatown',
] as const
