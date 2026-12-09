export type PhysicsConstants = {
  readonly gravitationalConstant: number
  readonly speedOfLightKms: number
  readonly auInKm: number
  readonly lyInKm: number
  readonly kpcInKm: number
  readonly secondsPerYear: number
}

const ARCSEC_PER_RAD = (180 * 3600) / Math.PI

/** Newtonian surface/radial gravitational acceleration g = G*M / r^2 (m/s²). */
export function gravitationalAccelerationMs2(massKg: number, distanceKm: number, G: number): number {
  if (distanceKm <= 0 || massKg <= 0) return 0
  const rM = distanceKm * 1000
  return (G * massKg) / (rM * rM)
}

/** Schwarzschild radius r_s = 2*G*M / c² (metres). */
export function schwarzschildRadiusM(massKg: number, G: number, cKms: number): number {
  if (massKg <= 0 || cKms <= 0) return 0
  const cMs = cKms * 1000
  return (2 * G * massKg) / (cMs * cMs)
}

/** Weak-field / exact gravitational time dilation fractional clock slow-down 1 - sqrt(1 - r_s/r). */
export function gravitationalTimeDilationFraction(massKg: number, distanceKm: number, G: number, cKms: number): number {
  if (distanceKm <= 0 || massKg <= 0 || cKms <= 0) return 0
  const rM = distanceKm * 1000
  const cMs = cKms * 1000
  const phiOverC2 = (G * massKg) / (rM * cMs * cMs)
  // Avoid catastrophic cancellation (1 - sqrt(1 - 2x)) for tiny planetary potentials x ~ 1e-9.
  if (phiOverC2 < 1e-5) return phiOverC2 + 0.5 * phiOverC2 * phiOverC2
  const clamped = Math.min(phiOverC2, 0.499999)
  return 1 - Math.sqrt(1 - 2 * clamped)
}

/** Milliseconds lost per Julian Earth year compared to flat zero-gravity deep space. */
export function timeLossPerYearMs(massKg: number, distanceKm: number, physics: PhysicsConstants): number {
  return (
    gravitationalTimeDilationFraction(massKg, distanceKm, physics.gravitationalConstant, physics.speedOfLightKms) *
    physics.secondsPerYear *
    1000
  )
}

/** General Relativistic Einstein light deflection angle Δθ = 4*G*M / (c² * b) in arcseconds. */
export function einsteinDeflectionArcsec(massKg: number, impactKm: number, G: number, cKms: number): number {
  if (impactKm <= 0 || massKg <= 0 || cKms <= 0) return 0
  const bM = impactKm * 1000
  const cMs = cKms * 1000
  const rad = (4 * G * massKg) / (bM * cMs * cMs)
  return rad * ARCSEC_PER_RAD
}

export function formatTimeDilation(msPerYear: number): string {
  if (msPerYear <= 0) return '0 ms/yr'
  if (msPerYear >= 1000) return `−${(msPerYear / 1000).toFixed(2)} s/yr`
  if (msPerYear >= 1) return `−${msPerYear.toFixed(1)} ms/yr`
  return `−${(msPerYear * 1000).toFixed(1)} µs/yr`
}

export function formatDeflectionAngle(arcsec: number): string {
  if (arcsec <= 0) return '0"'
  if (arcsec >= 0.01) return `${arcsec.toFixed(3)}"`
  if (arcsec >= 1e-5) return `${(arcsec * 1000).toFixed(2)} mas`
  return `${(arcsec * 1e6).toFixed(2)} µas`
}

export type SpeedReadout = {
  value: string
  unit: string
  lightLabel: string | null
  warpRatio: number
}

/** Formats instantaneous camera navigation velocity cleanly across 15 orders of magnitude. */
export function formatCosmicSpeed(speedKmS: number, physics: PhysicsConstants): SpeedReadout {
  if (speedKmS < 1e-3) {
    return { value: '0', unit: 'km/s', lightLabel: null, warpRatio: 0 }
  }
  const cRatio = speedKmS / physics.speedOfLightKms
  const lightLabel =
    cRatio >= 1000
      ? null
      : cRatio >= 1
        ? `${cRatio.toFixed(cRatio >= 10 ? 1 : 2)}× c`
        : cRatio >= 0.01
          ? `${(cRatio * 100).toFixed(1)}% c`
          : null

  // Normalized logarithmic warp meter from 1 km/s (0.05) -> 10 Mpc/s (~3e20 km/s -> 1.0)
  const warpRatio = Math.min(1, Math.max(0.04, (Math.log10(Math.max(1, speedKmS)) / 20.5)))

  const kpcPerS = speedKmS / physics.kpcInKm
  if (kpcPerS >= 1000) {
    const mpcPerS = kpcPerS / 1000
    return { value: mpcPerS.toFixed(mpcPerS >= 10 ? 1 : 2), unit: 'Mpc/s', lightLabel, warpRatio }
  }
  if (kpcPerS >= 0.01) {
    return { value: kpcPerS.toFixed(kpcPerS >= 10 ? 1 : 2), unit: 'kpc/s', lightLabel, warpRatio }
  }
  const lyPerS = speedKmS / physics.lyInKm
  if (lyPerS >= 0.01) {
    return { value: lyPerS.toFixed(lyPerS >= 10 ? 1 : 2), unit: 'ly/s', lightLabel, warpRatio }
  }
  const auPerS = speedKmS / physics.auInKm
  if (auPerS >= 0.05) {
    return { value: auPerS.toFixed(auPerS >= 10 ? 1 : 2), unit: 'AU/s', lightLabel, warpRatio }
  }
  if (speedKmS >= 1000) {
    return { value: Math.round(speedKmS).toLocaleString('en-US'), unit: 'km/s', lightLabel, warpRatio }
  }
  return { value: speedKmS >= 10 ? speedKmS.toFixed(1) : speedKmS.toFixed(2), unit: 'km/s', lightLabel, warpRatio }
}
