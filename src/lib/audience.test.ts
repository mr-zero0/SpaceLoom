import { describe, expect, it } from 'vitest'
import { getAudienceProfile } from '../config'
import {
  formatAudienceAngle,
  formatAudienceBrightness,
  formatAudienceDistance,
  formatAudienceKelvin,
  formatAudienceMass,
  formatAudienceOrbitalPeriod,
  formatAudienceStarDistance,
} from './audience'

describe('audience formatting', () => {
  const explorer = getAudienceProfile('explorer')
  const cadet = getAudienceProfile('cadet')
  const astro = getAudienceProfile('astrophysicist')

  it('formats distances for Explorer without AU and Astrophysicist with AU', () => {
    expect(formatAudienceDistance(149_597_870.7, explorer.units.distanceMode)).toBe('149.6 million km')
    expect(formatAudienceDistance(149_597_870.7, astro.units.distanceMode)).toBe('1 AU')
    expect(formatAudienceStarDistance(1.3, explorer.units.starDistanceUnit)).toContain('light-years')
    expect(formatAudienceStarDistance(1.3, astro.units.starDistanceUnit)).toBe('1.3 pc')
  })

  it('formats brightness, angles, Kelvin, mass, and orbital periods per tier', () => {
    expect(formatAudienceBrightness(-2.2, explorer.units.brightnessMode)).toBe('Very bright')
    expect(formatAudienceBrightness(-2.2, cadet.units.brightnessMode)).toContain('mag -2.2')
    expect(formatAudienceBrightness(-2.2, astro.units.brightnessMode)).toBe('mag -2.2')

    expect(formatAudienceAngle(14, explorer.units.angleMode)).toBe('Pinpoint disc')
    expect(formatAudienceAngle(14, astro.units.angleMode)).toBe('14.0″')

    expect(formatAudienceKelvin(255, explorer.units.temperatureMode)).toBe('-18 °C')
    expect(formatAudienceKelvin(255, astro.units.temperatureMode)).toBe('255 K')

    expect(formatAudienceMass(6.4171e23, 5.9722e24, explorer.units.massMode)).toBeNull()
    expect(formatAudienceMass(6.4171e23, 5.9722e24, cadet.units.massMode)).toBe('0.11× Earth')
    expect(formatAudienceMass(6.4171e23, 5.9722e24, astro.units.massMode)).toContain('kg')

    expect(formatAudienceOrbitalPeriod(687, explorer.units.distanceMode)).toBe('687 Earth days')
    expect(formatAudienceOrbitalPeriod(4332.6, explorer.units.distanceMode)).toBe('11.9 Earth years')
    expect(formatAudienceOrbitalPeriod(687, astro.units.distanceMode)).toBe('687 d')
  })
})
