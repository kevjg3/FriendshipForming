import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import type { Id, Moment } from '../../data/types'
import { rootOf, rootsOf } from '../../lib/interests'

export type ExploreMode = 'constellation' | 'feed' | 'stream'
export type GraphView = 'interests' | 'moments' | 'people'

const MODES: ExploreMode[] = ['constellation', 'feed', 'stream']
const VIEWS: GraphView[] = ['interests', 'moments', 'people']
export const MAX_SELECTED = 2

export interface ExploreState {
  mode: ExploreMode
  view: GraphView
  /** Selected interests (at most two). A pair means "where these overlap". */
  interests: Id[]
  /** A moment or person the graph should centre on and pulse. */
  focus: Id | null
}

interface ExplorePatch extends Partial<ExploreState> {}

function parse(params: URLSearchParams): ExploreState {
  const mode = params.get('mode') as ExploreMode | null
  const view = params.get('view') as GraphView | null
  // Older map links used only the interest, level or focused node in their URL.
  const legacyMap = ['i', 'view', 'focus'].some((key) => params.has(key))
  return {
    mode: mode && MODES.includes(mode) ? mode : legacyMap ? 'constellation' : 'feed',
    view: view && VIEWS.includes(view) ? view : 'interests',
    interests: (params.get('i') ?? '').split(',').filter((id) => rootOf(id) !== null).slice(0, MAX_SELECTED),
    focus: params.get('focus'),
  }
}

function serialize(state: ExploreState, base?: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(base)
  const put = (key: string, value: string | null) => (value ? params.set(key, value) : params.delete(key))
  put('mode', state.mode)
  put('view', state.view === 'interests' ? null : state.view)
  put('i', state.interests.join(',') || null)
  put('focus', state.focus)
  return params
}

/** Link to Explore in a given state: used by "See in graph" and similar jumps from other screens. */
export function exploreHref(patch: ExplorePatch): string {
  const query = serialize({ mode: 'constellation', view: 'interests', interests: [], focus: null, ...patch }).toString()
  return query ? `/?${query}` : '/'
}

export function postInterestHref(ids: readonly string[]): string {
  return `/post?${new URLSearchParams({ i: ids.join(',') })}`
}

/** Where a moment lives in the constellation. */
export function momentGraphHref(moment: Moment): string {
  return exploreHref({ view: 'moments', interests: rootsOf(moment.interestIds).slice(0, MAX_SELECTED), focus: moment.id })
}

/**
 * Explore keeps its state in the URL, so the selected interests survive switching between
 * Constellation, Feed and Stream, refreshing, and sharing a link.
 */
export function useExplore() {
  const [params, setParams] = useSearchParams()
  const state = useMemo(() => parse(params), [params])

  const set = useCallback(
    (patch: ExplorePatch, options: { replace?: boolean } = {}) => {
      setParams((current) => serialize({ ...parse(current), ...patch }, current), { replace: options.replace ?? (patch.mode === undefined && patch.view === undefined) })
    },
    [setParams],
  )

  /** Toggle an interest by its top-level interest. Choosing a third replaces the one picked first. */
  const toggleInterest = useCallback(
    (rootId: Id) => {
      setParams((current) => {
        const now = parse(current)
        const without = now.interests.filter((id) => rootOf(id) !== rootId)
        const interests = without.length < now.interests.length ? without : [...now.interests, rootId].slice(-MAX_SELECTED)
        return serialize({ ...now, interests, focus: null }, current)
      }, { replace: true })
    },
    [setParams],
  )

  const openBrowser = (scope: 'all' | 'more') => {
    setParams((current) => {
      const next = serialize(parse(current), current)
      next.set('browse', scope)
      next.delete('q')
      return next
    }, { state: { openedInterestBrowser: true } })
  }
  return { ...state, set, toggleInterest, openBrowser }
}

/** Open or close the moment detail sheet, which lives in the URL as `?m=<id>` on any screen. */
export function useMomentSheet() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const openId = params.get('m')
  const openedFromScreen = Boolean(location.state?.openedMomentSheet)
  const open = useCallback(
    (momentId: Id) => {
      setParams((current) => {
        const next = new URLSearchParams(current)
        next.set('m', momentId)
        return next
      }, { replace: Boolean(openId), state: { ...location.state, openedMomentSheet: !openId || openedFromScreen } })
    },
    [setParams, openId, location.state, openedFromScreen],
  )
  const close = useCallback(() => {
    if (openedFromScreen) {
      navigate(-1)
      return
    }
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('m')
      return next
    }, { replace: true, state: location.state })
  }, [setParams, openedFromScreen, navigate, location.state])
  return { openId, open, close }
}
