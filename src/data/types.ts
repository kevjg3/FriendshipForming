import { z } from 'zod'

/** Zod schemas are the source of truth; data loaded from storage is validated against them. */
const id = z.string().min(1)

const profileSchema = z.object({
  id,
  name: z.string().min(1),
  avatar: z.string(),
  neighborhood: z.string(),
  bio: z.string(),
  interestIds: z.array(id),
})

const interestSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: z.string().min(1).max(40),
  parentId: id.nullable(),
  /** Null for the starter interests that came with the app. */
  createdBy: id.nullable(),
})

const momentSchema = z.object({
  taggedFriendIds: z.array(id).optional(),
  id,
  ownerId: id,
  photo: z.string().min(1),
  caption: z.string(),
  place: z.string(),
  neighborhood: z.string(),
  date: z.string(),
  interestIds: z.array(id),
  activity: z.string(),
  createdAt: z.number(),
})

const connectionSchema = z.object({
  id,
  fromUserId: id,
  toUserId: id,
  fromMomentId: id,
  toMomentId: id,
  sharedInterestIds: z.array(id),
  note: z.string(),
  status: z.enum(['pending', 'accepted', 'declined', 'cancelled']),
  spaceId: id.nullable(),
  createdAt: z.number(),
  respondedAt: z.number().nullable(),
})

const spaceSchema = z.object({
  id,
  kind: z.enum(['pair', 'group']),
  name: z.string(),
  ownerId: id,
  memberIds: z.array(id),
  invitedIds: z.array(id),
  requestedIds: z.array(id),
  interestIds: z.array(id),
  isPublic: z.boolean(),
  createdAt: z.number(),
})

const spaceNodeSchema = z.object({ spaceId: id, momentId: id, x: z.number(), y: z.number(), addedBy: id })

const spaceLinkSchema = z.object({
  id,
  spaceId: id,
  a: id,
  b: id,
  createdBy: id,
  reasonIds: z.array(id),
})

const messageSchema = z.object({
  id,
  spaceId: id,
  authorId: id,
  body: z.string(),
  momentId: id.nullable(),
  system: z.boolean(),
  createdAt: z.number(),
})

const rsvpSchema = z.enum(['going', 'maybe', 'no'])

const planSchema = z.object({
  id,
  spaceId: id,
  title: z.string(),
  date: z.string(),
  status: z.enum(['draft', 'proposed', 'cancelled', 'archived']),
  revision: z.number().int().nonnegative().optional(),
  proposedBy: id.nullable(),
  rsvps: z.record(z.string(), rsvpSchema),
})

const planStopSchema = z.object({
  id,
  planId: id,
  momentId: id.nullable(),
  title: z.string(),
  place: z.string(),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  durationMin: z.number().int().positive(),
})

export const dbSchema = z.object({
  version: z.number(),
  profiles: z.array(profileSchema),
  interests: z.array(interestSchema),
  moments: z.array(momentSchema),
  reactions: z.array(z.object({ userId: id, momentId: id, kind: z.enum(["Like", "Love", "Celebrate"]) })).default([]),
  comments: z.array(z.object({ id, userId: id, momentId: id, body: z.string().min(1).max(500), createdAt: z.number() })).default([]),
  saves: z.array(z.object({ userId: id, momentId: id })),
  connections: z.array(connectionSchema),
  spaces: z.array(spaceSchema),
  spaceNodes: z.array(spaceNodeSchema),
  spaceLinks: z.array(spaceLinkSchema),
  messages: z.array(messageSchema),
  plans: z.array(planSchema),
  planStops: z.array(planStopSchema),
  readMarkers: z.array(z.object({ spaceId: id, userId: id, lastReadAt: z.number() })).default([]),
  blocks: z.array(z.object({ blockerId: id, blockedId: id })).default([]),
  reports: z.array(z.object({ id, reporterId: id, subjectId: id, reason: z.string().min(1).max(1000), createdAt: z.number() })).default([]),
})

export type Id = string
export type Profile = z.infer<typeof profileSchema>
export type InterestRecord = z.infer<typeof interestSchema>
export type Moment = z.infer<typeof momentSchema>
export type Connection = z.infer<typeof connectionSchema>
export type Space = z.infer<typeof spaceSchema>
export type SpaceNode = z.infer<typeof spaceNodeSchema>
export type SpaceLink = z.infer<typeof spaceLinkSchema>
export type Message = z.infer<typeof messageSchema>
export type Rsvp = z.infer<typeof rsvpSchema>
export type Plan = z.infer<typeof planSchema>
export type PlanStop = z.infer<typeof planStopSchema>
export type Db = z.infer<typeof dbSchema>
