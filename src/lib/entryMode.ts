import { decodeView } from './shareState'

export const EXPLORE_HASH = '#explore'

/** True when the URL points straight into the 3D explorer rather than the landing page. */
export function shouldStartInExplorer(hash: string, search: string): boolean {
  if (hash === EXPLORE_HASH) return true
  if (new URLSearchParams(search).get('debug') === '1') return true
  return decodeView(hash) !== null
}
