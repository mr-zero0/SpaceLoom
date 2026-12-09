import { describe, expect, it } from 'vitest'
import sceneJson from '../../config/scene-config.json'
import { SceneConfigSchema } from '../schemas/scene'
import { layoutPostcardBand, wrapText } from './postcard'

describe('postcard caption wrap', () => {
  const measure = (s: string) => s.length

  it('breaks at word boundaries within the width', () => {
    expect(wrapText('On Proxima Centauri b, looking at Proxima Centauri', 20, measure)).toEqual(['On Proxima Centauri', 'b, looking at', 'Proxima Centauri'])
  })

  it('keeps a word longer than the line whole', () => {
    expect(wrapText('a supercalifragilistic b', 5, measure)).toEqual(['a', 'supercalifragilistic', 'b'])
  })

  it('leaves short lines alone', () => {
    expect(wrapText('On Mars', 40, measure)).toEqual(['On Mars'])
  })

  it('lays out footer tagline with SpaceLoom GitHub link and expands band height', () => {
    const cfg = SceneConfigSchema.parse(sceneJson).postcard
    const noFooter = layoutPostcardBand(['Orbiting Earth'], undefined, cfg.footerCredit, 400, 1, (s) => s.length * 6)
    const withFooter = layoutPostcardBand(['Orbiting Earth'], cfg.footerTagline, cfg.footerCredit, 400, 1, (s) => s.length * 6)
    expect(withFooter.footerLines.join(' ')).toContain('Clicked from SpaceLoom')
    expect(withFooter.footerLines.join(' ')).toContain('github.com/mr-zero0/SpaceLoom')
    expect(withFooter.bandHeightPx).toBeGreaterThan(noFooter.bandHeightPx)
  })
})
