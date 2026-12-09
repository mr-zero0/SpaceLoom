export type Vec3Tuple = readonly [number, number, number]

export type AngularCandidate = {
  id: string
  name: string
  posRel: Vec3Tuple
  radiusUnits: number
}

export type ScopeProjection = {
  visible: boolean
  offScreen: boolean
  dirX: number
  dirY: number
  arrowDeg: number
  angleDeg: number
}

const RAD_TO_DEG = 180 / Math.PI
const DEG_TO_RAD = Math.PI / 180

/** Picks whichever candidate vector aligns closest with the normalized forward `lookDir`. */
export function selectBestAngularCandidate<T extends AngularCandidate>(
  candidates: readonly T[],
  lookDir: Vec3Tuple,
): T | null {
  let bestDot = -2
  let best: T | null = null
  const [lx, ly, lz] = lookDir

  for (const c of candidates) {
    const [px, py, pz] = c.posRel
    const lenSq = px * px + py * py + pz * pz
    if (lenSq < 1e-12) continue
    const invLen = 1 / Math.sqrt(lenSq)
    const dot = (px * lx + py * ly + pz * lz) * invLen
    if (dot > bestDot) {
      bestDot = dot
      best = c
    }
  }
  return best
}

/**
 * Projects a camera-local target coordinate (`x` right, `y` up, `-z` forward) onto normalized
 * frustum bounds, returning edge-compass vectors when off-screen or tiny when zoomed far out.
 */
export function projectScopeTarget(
  localX: number,
  localY: number,
  localZ: number,
  fovDeg: number,
  aspect: number,
  radiusUnits: number,
  tooFarOut: boolean,
): ScopeProjection {
  const dist = Math.hypot(localX, localY, localZ)
  const tanY = Math.tan(fovDeg * 0.5 * DEG_TO_RAD)
  const safeAspect = Math.max(aspect, 0.25)
  const tanX = tanY * safeAspect
  const behind = localZ >= -1e-12
  const fwd = Math.max(-localZ, 1e-12)
  const nx = behind ? (localX >= 0 ? 2 : -2) : localX / (fwd * tanX)
  const ny = behind ? (localY >= 0 ? 2 : -2) : localY / (fwd * tanY)
  const angRadiusRad = dist > radiusUnits && radiusUnits > 0 ? Math.asin(Math.min(1, radiusUnits / dist)) : 0
  const ndcRadiusX = Math.tan(angRadiusRad) / Math.max(tanX, 1e-9)
  const ndcRadiusY = Math.tan(angRadiusRad) / Math.max(tanY, 1e-9)

  const offScreen = behind || Math.abs(nx) - ndcRadiusX > 0.96 || Math.abs(ny) - ndcRadiusY > 0.96
  const tinyDisc = tooFarOut && ndcRadiusY * 2 < 0.015

  if (!offScreen && !tinyDisc) {
    return { visible: false, offScreen: false, dirX: 0, dirY: 0, arrowDeg: 0, angleDeg: 0 }
  }

  let dx = behind ? localX / safeAspect : nx
  let dy = behind ? localY : ny
  const len = Math.hypot(dx, dy)
  if (len < 1e-6) {
    dx = 0
    dy = 1
  } else {
    dx /= len
    dy /= len
  }

  const clampedDot = dist > 1e-12 ? Math.max(-1, Math.min(1, -localZ / dist)) : 1
  return {
    visible: true,
    offScreen,
    dirX: dx,
    dirY: dy,
    arrowDeg: Math.atan2(dx, dy) * RAD_TO_DEG,
    angleDeg: Math.acos(clampedDot) * RAD_TO_DEG,
  }
}
