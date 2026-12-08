import { describe, expect, it } from 'vitest'
import { EXPLORE_HASH, shouldStartInExplorer } from './entryMode'

describe('shouldStartInExplorer', () => {
  it('shows the landing page on bare root', () => {
    expect(shouldStartInExplorer('', '')).toBe(false)
    expect(shouldStartInExplorer('#', '')).toBe(false)
  })

  it('opens the explorer directly for #explore and ?debug=1', () => {
    expect(shouldStartInExplorer(EXPLORE_HASH, '')).toBe(true)
    expect(shouldStartInExplorer('', '?debug=1')).toBe(true)
  })

  it('opens the explorer directly for valid shared view hashes', () => {
    expect(shouldStartInExplorer('#v=orbital&b=earth&r=1', '')).toBe(true)
    expect(shouldStartInExplorer('#v=vantage&b=mars&vk=body&vid=mars&t=earth&f=60', '')).toBe(true)
  })

  it('ignores malformed hashes without a valid view mode', () => {
    expect(shouldStartInExplorer('#walkthrough', '')).toBe(false)
    expect(shouldStartInExplorer('#b=mars', '')).toBe(false)
  })
})
