import { createContext, useContext } from 'react'
import type { Group, Quaternion, Vector3 } from 'three'
import type { Vec3 } from '../../lib/frames'

/** Observer parked near another star: directions (scene axes) seen from there. */
export type StarView = {
  starDir: Vector3
  sunDir: Vector3
  sunDistancePc: number
  starName: string
  color: [number, number, number]
  /** Standing on an exoplanet: the local vertical (null when floating near a star). */
  up: Vector3 | null
}

/** Per-frame simulation state shared by refs, so 60 fps updates never trigger React renders. */
export type SimFrame = {
  date: Date
  /** Bodies by id and spacecraft by `craft:<id>`, scene units, Sun at origin. */
  positions: Map<string, Vec3>
  /** Root group translated by -focus: the focused body sits at the origin (floating origin). */
  world: { current: Group | null }
  /** Id at the origin. Differs from the selection in the Solar / Milky Way views and first person. */
  focusId: string
  /** 0 = stars on the sky sphere, 1 = stars at their true 3D positions (Milky Way context). */
  galacticMix: number
  /** Local Group view: kpc-scale point the camera orbits (a galaxy, or the Sun). */
  localGroupFocus: Vector3
  /** Set by the starfield while the observer is at another star. */
  starView: StarView | null
  /** DOM label elements, positioned per frame by BodyLabelProjector. */
  labels: Map<string, HTMLElement>
  /** Standing on a world at eye level; null otherwise. Written by the camera rig. */
  ground: Ground | null
  /** 0 = night sky, 1 = full daylight glare (fades stars and planet points). */
  daylight: number
  /** Fraction of the Sun's disc not hidden by another body (eclipses), from the eye. */
  sunlight: number
  /** Star catalog and the observer's position in it, for labelling named stars. */
  stars: { positions3d: Float32Array; absMags: Float32Array; names: Record<string, number>; vantage: Vector3 } | null
}

/**
 * Eye-level frame. The camera sits at the origin; the ground's local axes are X = east, Y = up,
 * Z = south, in metres, scaled into scene units by `unitsPerM`.
 */
export type Ground = {
  bodyId: string
  /** Standing point as a body-fixed unit normal (for texture lookup). */
  localUp: Vector3
  quaternion: Quaternion
  /** Metres walked from the entry point, east (x) and south (z): the terrain noise is anchored there. */
  walkX: number
  walkZ: number
  /** Eye height above the reference sphere, metres (terrain height + eye height). */
  eyeAboveSphereM: number
  radiusM: number
  unitsPerM: number
  terrain: boolean
  sunDir: Vector3
  earthDir: Vector3
}

export const SimContext = createContext<SimFrame | null>(null)

export function useSim(): SimFrame {
  const sim = useContext(SimContext)
  if (!sim) throw new Error('useSim must be used inside <SpaceScene>')
  return sim
}

/** useFrame priorities: ephemeris, spacecraft, then camera/origin, then bodies (default 0). */
export const FRAME_PRIORITY = { ephemeris: -3, craft: -2, camera: -1 } as const

/** Latest frame for DOM consumers outside the canvas (FDE inspector). Written once per frame. */
export const frameStats = { fps: 0, drawCalls: 0, triangles: 0 }

/** Live scroll/flight navigation & gravity telemetry written per frame (0 React re-renders). */
export const navTelemetry = {
  /** Instantaneous camera travel speed in physical km/s. */
  speedKmS: 0,
  /** Monotonic timestamp (performance.now) of the most recent scroll or flight impulse. */
  lastImpulseMs: 0,
  /** Current spatial regime label ('Planetary' | 'Solar System' | 'Interstellar' | 'Intergalactic'). */
  regime: 'Solar System',
  /** Nearest massive body or galaxy identifier. */
  nearestId: 'earth',
  /** Whether the nearest landmark is a Solar System body or an extragalactic target. */
  nearestKind: 'body' as 'body' | 'galaxy',
  /** Nearest massive body or galaxy name. */
  nearestName: 'Earth',
  /** Distance to nearest body in km. */
  nearestDistanceKm: 0,
  /** Local gravitational pull g (m/s²) from Solar System bodies at camera location. */
  gravityMs2: 0,
  /** Fractional gravitational time dilation at camera location (ms per Earth year). */
  dilationMsPerYr: 0,
  /** True when camera has crossed into intergalactic free-flight coordinates. */
  intergalactic: false,
}

/** Smooth autopilot warp request triggered when clicking a body or galaxy in Free Flight. */
export const freeFlightWarp: { kind: 'body' | 'galaxy'; id: string; nonce: number } = { kind: 'body', id: '', nonce: 0 }

/** Incremented on Return to Earth so Orbital view cleanly re-centers even if already on Earth. */
export const orbitReset = { nonce: 0 }

/** Live off-screen target direction & scope steering state written per frame (0 React re-renders). */
export const scopeTarget = {
  /** True when the active target lies outside the camera frustum (or is tiny after extreme zoom-out). */
  visible: false,
  /** True when the camera is pointed away or panned past the target edge (vs just tiny far away). */
  offScreen: false,
  /** Target display name (planet, spacecraft, or galaxy). */
  name: 'Earth',
  /** Edge direction unit vector in screen coordinates: x right (+1) / left (-1), y up (+1) / down (-1). */
  dirX: 0,
  dirY: 0,
  /** Angle in degrees clockwise from screen-up (+Y) for rotating the pointer arrow. */
  arrowDeg: 0,
  /** Angular separation from camera center in degrees. */
  angleDeg: 0,
}

/** Incremented when user clicks the edge compass or presses C to smoothly re-aim onto the active target. */
export const scopeSteer = { nonce: 0 }

/** Star vantage geometry for the HUD (outside the canvas): observer position, ecliptic AU, Sun at origin. */
export const liveStarVantage: { observerEclAu: [number, number, number] | null; sunDistancePc: number } = { observerEclAu: null, sunDistancePc: 0 }

/** Analog walk input from the on-screen pad (x = strafe right, z = forward), each -1..1. */
export const walkInput = { x: 0, z: 0 }

/** Analog 360° directional pan input when optically zoomed (x = right, y = up), each -1..1. */
export const panInput = { x: 0, y: 0 }

/** Postcard capture: renders one frame and reads it back, plus the visible DOM labels to draw on top. */
export type SnapshotLabel = { text: string; x: number; y: number; star: boolean }
export const snapshot: { capture: (() => { png: string; width: number; height: number; cssWidth: number; cssHeight: number; labels: SnapshotLabel[] }) | null } = {
  capture: null,
}

/** First-person tap on the sky, in normalised device coordinates. Set by the identify layer. */
export const skyTap: { handler: ((ndcX: number, ndcY: number) => void) | null } = { handler: null }

export const GALACTIC_CENTER_LABEL_ID = 'galactic-center'
/** Look target meaning "the star you are visiting" in a star vantage. */
export const VANTAGE_STAR_TARGET = 'vantage-star'
export const galaxyKey = (id: string) => `galaxy:${id}`
export const starKey = (name: string) => `star:${name}`
