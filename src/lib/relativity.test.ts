import { describe, expect, it } from 'vitest'
import { getBody, sceneConfig } from '../config'
import {
  einsteinDeflectionArcsec,
  formatCosmicSpeed,
  gravitationalAccelerationMs2,
  schwarzschildRadiusM,
  timeLossPerYearMs,
} from './relativity'

const physics = sceneConfig.physics

describe('relativity & gravity physics', () => {
  it('computes Einstein solar limb light deflection ≈ 1.75 arcseconds', () => {
    const sun = getBody('sun')
    const arcsec = einsteinDeflectionArcsec(
      sun.telemetry.massKg,
      sun.telemetry.radiusKm,
      physics.gravitationalConstant,
      physics.speedOfLightKms,
    )
    expect(arcsec).toBeGreaterThan(1.74)
    expect(arcsec).toBeLessThan(1.76)
  })

  it('computes Earth surface gravity ≈ 9.81 m/s² and clock lag ≈ 21.9 ms/yr', () => {
    const earth = getBody('earth')
    const g = gravitationalAccelerationMs2(earth.telemetry.massKg, earth.telemetry.radiusKm, physics.gravitationalConstant)
    const lossMs = timeLossPerYearMs(earth.telemetry.massKg, earth.telemetry.radiusKm, physics)
    expect(g).toBeGreaterThan(9.78)
    expect(g).toBeLessThan(9.84)
    expect(lossMs).toBeGreaterThan(21.5)
    expect(lossMs).toBeLessThan(22.4)
  })

  it('computes Solar Schwarzschild radius ≈ 2.95 km', () => {
    const sun = getBody('sun')
    const rsM = schwarzschildRadiusM(sun.telemetry.massKg, physics.gravitationalConstant, physics.speedOfLightKms)
    expect(rsM).toBeGreaterThan(2940)
    expect(rsM).toBeLessThan(2965)
  })

  it('formats cosmic speeds continuously across km/s, c, AU/s, ly/s, kpc/s, and Mpc/s', () => {
    expect(formatCosmicSpeed(0, physics).value).toBe('0')

    const orb = formatCosmicSpeed(29.78, physics)
    expect(orb.unit).toBe('km/s')
    expect(orb.lightLabel).toBeNull()

    const rel = formatCosmicSpeed(physics.speedOfLightKms * 0.5, physics)
    expect(rel.unit).toBe('km/s')
    expect(rel.lightLabel).toBe('50.0% c')

    const au = formatCosmicSpeed(physics.auInKm * 2, physics)
    expect(au.unit).toBe('AU/s')

    const ly = formatCosmicSpeed(physics.lyInKm * 1.5, physics)
    expect(ly.unit).toBe('ly/s')

    const kpc = formatCosmicSpeed(physics.kpcInKm * 5, physics)
    expect(kpc.unit).toBe('kpc/s')

    const mpc = formatCosmicSpeed(physics.kpcInKm * 2500, physics)
    expect(mpc.unit).toBe('Mpc/s')
  })
})
