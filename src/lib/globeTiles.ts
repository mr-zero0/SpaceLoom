import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import type { TileProjection } from '../schemas/celestial'

const DEG2RAD = Math.PI / 180
const RAD2DEG = 180 / Math.PI
const MAX_MERCATOR_LAT = 85.0511287798066
const TILE_PX = 256

export interface TileCoord {
  z: number
  x: number
  y: number
}

export interface TileSelectionInput {
  projection: TileProjection
  minZoom: number
  maxZoom: number
  centerLatDeg: number
  centerLonDeg: number
  radPerPx: number
  viewportDiagPx: number
  maxTiles?: number
}

const clamp = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max)
const wrapMod = (n: number, m: number): number => ((n % m) + m) % m

/** Unit-sphere Cartesian coordinate matching Three.js SphereGeometry UV orientation. */
export function latLonToUnitVec(latDeg: number, lonDeg: number, out = new Vector3()): Vector3 {
  const lat = latDeg * DEG2RAD
  const lon = lonDeg * DEG2RAD
  const cosLat = Math.cos(lat)
  return out.set(cosLat * Math.cos(lon), Math.sin(lat), -cosLat * Math.sin(lon))
}

/** Inverse of latLonToUnitVec, returning geocentric latitude and longitude in degrees. */
export function unitVecToLatLon(v: Vector3): { latDeg: number; lonDeg: number } {
  const len = v.length() || 1
  const nx = v.x / len
  const ny = clamp(v.y / len, -1, 1)
  const nz = v.z / len
  return {
    latDeg: Math.asin(ny) * RAD2DEG,
    lonDeg: Math.atan2(-nz, nx) * RAD2DEG,
  }
}

export function mercatorTToLatDeg(t: number): number {
  const rad = 2 * Math.atan(Math.exp(Math.PI * (1 - 2 * t))) - Math.PI / 2
  return clamp(rad * RAD2DEG, -MAX_MERCATOR_LAT, MAX_MERCATOR_LAT)
}

export function latDegToMercatorT(latDeg: number): number {
  const clamped = clamp(latDeg, -MAX_MERCATOR_LAT, MAX_MERCATOR_LAT)
  const sinLat = Math.sin(clamped * DEG2RAD)
  return 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)
}

export function gridSize(projection: TileProjection, z: number): { cols: number; rows: number } {
  const rows = 1 << z
  return { cols: projection === 'mercator3857' ? rows : rows * 2, rows }
}

/** Exact geographic bounds and normalized vertical parameter [tTop, tBottom] for a WMTS tile. */
export function tileBounds(
  projection: TileProjection,
  z: number,
  x: number,
  y: number,
): { lonMin: number; lonMax: number; latMin: number; latMax: number; tTop: number; tBottom: number } {
  const { cols, rows } = gridSize(projection, z)
  const wx = wrapMod(x, cols)
  const lonMin = (wx / cols) * 360 - 180
  const lonMax = ((wx + 1) / cols) * 360 - 180
  const tTop = y / rows
  const tBottom = (y + 1) / rows
  const latMax = projection === 'mercator3857' ? mercatorTToLatDeg(tTop) : 90 - tTop * 180
  const latMin = projection === 'mercator3857' ? mercatorTToLatDeg(tBottom) : 90 - tBottom * 180
  return { lonMin, lonMax, latMin, latMax, tTop, tBottom }
}

export function formatTileUrl(template: string, coord: TileCoord): string {
  return template
    .replace('{z}', String(coord.z))
    .replace('{x}', String(coord.x))
    .replace('{y}', String(coord.y))
}

export function tileKey(projection: TileProjection, coord: TileCoord): string {
  return `${projection}:${coord.z}/${coord.x}/${coord.y}`
}

/** Computes target WMTS zoom level from surface radians per screen pixel. */
export function computeDesiredZoom(input: Pick<TileSelectionInput, 'projection' | 'minZoom' | 'maxZoom' | 'centerLatDeg' | 'radPerPx'>): number {
  const radPerPx = Math.max(input.radPerPx, 1e-8)
  const cosLat = clamp(Math.cos(input.centerLatDeg * DEG2RAD), 0.25, 1)
  // One zoom-0 tile spans 2*PI*cos(lat) lon radians for Mercator or PI lat radians for 2:1 EQ.
  const worldSpanRad = input.projection === 'mercator3857' ? 2 * Math.PI * cosLat : Math.PI
  const neededRows = worldSpanRad / (radPerPx * TILE_PX)
  const rawZ = Math.floor(Math.log2(Math.max(1, neededRows)))
  return clamp(rawZ, input.minZoom, input.maxZoom)
}

/** Selects the center-outward list of tiles covering the visible surface cap. */
export function selectVisibleTiles(input: TileSelectionInput): { zoom: number; tiles: TileCoord[] } {
  const zoom = computeDesiredZoom(input)
  const maxTiles = input.maxTiles ?? 16
  const { cols, rows } = gridSize(input.projection, zoom)

  const capRad = clamp((input.viewportDiagPx * 0.55) * input.radPerPx, 0.0005, 1.25)
  const capDeg = capRad * RAD2DEG

  const maxLatBound = input.projection === 'mercator3857' ? MAX_MERCATOR_LAT : 89.9
  const latHi = clamp(input.centerLatDeg + capDeg, -maxLatBound, maxLatBound)
  const latLo = clamp(input.centerLatDeg - capDeg, -maxLatBound, maxLatBound)

  const tMin = input.projection === 'mercator3857' ? latDegToMercatorT(latHi) : (90 - latHi) / 180
  const tMax = input.projection === 'mercator3857' ? latDegToMercatorT(latLo) : (90 - latLo) / 180
  const yStart = clamp(Math.floor(tMin * rows), 0, rows - 1)
  const yEnd = clamp(Math.floor(tMax * rows), 0, rows - 1)

  const nearPole = Math.abs(input.centerLatDeg) + capDeg >= 85
  const cosMin = nearPole ? 0.1 : clamp(Math.cos(Math.max(Math.abs(latHi), Math.abs(latLo)) * DEG2RAD), 0.15, 1)
  const lonHalfSpanDeg = nearPole ? 180 : clamp(capDeg / cosMin, 0.01, 180)

  const xFloatCenter = ((input.centerLonDeg + 180) / 360) * cols
  const xRadius = Math.min(Math.floor(cols / 2), Math.ceil((lonHalfSpanDeg / 360) * cols))
  const xCenter = Math.floor(xFloatCenter)

  const centerVec = latLonToUnitVec(input.centerLatDeg, input.centerLonDeg)
  const tileVec = new Vector3()
  const candidates: { coord: TileCoord; dot: number }[] = []

  const seenX = new Set<number>()
  for (let dx = -xRadius; dx <= xRadius; dx++) {
    const x = wrapMod(xCenter + dx, cols)
    if (seenX.has(x)) continue
    seenX.add(x)
    for (let y = yStart; y <= yEnd; y++) {
      const b = tileBounds(input.projection, zoom, x, y)
      const midLat = (b.latMin + b.latMax) * 0.5
      const midLon = (b.lonMin + b.lonMax) * 0.5
      latLonToUnitVec(midLat, midLon, tileVec)
      candidates.push({ coord: { z: zoom, x, y }, dot: centerVec.dot(tileVec) })
    }
  }

  candidates.sort((a, b) => b.dot - a.dot)
  return { zoom, tiles: candidates.slice(0, maxTiles).map((c) => c.coord) }
}

/**
 * Builds a curved unit-sphere mesh patch matching the exact projection of tile (z, x, y).
 * Outputs standard `uv` for sampling the tile image and `aGlobeUv` for global night-map alignment.
 */
export function buildTilePatchGeometry(
  projection: TileProjection,
  coord: TileCoord,
  subdivisions = 12,
  radiusScale = 1.00015,
): BufferGeometry {
  const { lonMin, lonMax, tTop, tBottom } = tileBounds(projection, coord.z, coord.x, coord.y)
  const vertsPerSide = subdivisions + 1
  const count = vertsPerSide * vertsPerSide
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const uvs = new Float32Array(count * 2)
  const globeUvs = new Float32Array(count * 2)
  const p = new Vector3()

  let vi = 0
  for (let row = 0; row <= subdivisions; row++) {
    const vFrac = row / subdivisions
    const t = tTop + (tBottom - tTop) * vFrac
    const latDeg = projection === 'mercator3857' ? mercatorTToLatDeg(t) : 90 - t * 180
    const globalV = (latDeg + 90) / 180
    const tileV = 1 - vFrac

    for (let col = 0; col <= subdivisions; col++) {
      const uFrac = col / subdivisions
      const lonDeg = lonMin + (lonMax - lonMin) * uFrac
      latLonToUnitVec(latDeg, lonDeg, p)

      positions[vi * 3] = p.x * radiusScale
      positions[vi * 3 + 1] = p.y * radiusScale
      positions[vi * 3 + 2] = p.z * radiusScale

      normals[vi * 3] = p.x
      normals[vi * 3 + 1] = p.y
      normals[vi * 3 + 2] = p.z

      uvs[vi * 2] = uFrac
      uvs[vi * 2 + 1] = tileV

      globeUvs[vi * 2] = (lonDeg + 180) / 360
      globeUvs[vi * 2 + 1] = globalV
      vi++
    }
  }

  const indices: number[] = []
  for (let row = 0; row < subdivisions; row++) {
    for (let col = 0; col < subdivisions; col++) {
      const a = row * vertsPerSide + col
      const b = a + 1
      const c = a + vertsPerSide
      const d = c + 1
      // Outward CCW winding matching Three.js SphereGeometry (+U east, +V north).
      indices.push(a, c, b)
      indices.push(b, c, d)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('normal', new BufferAttribute(normals, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.setAttribute('aGlobeUv', new BufferAttribute(globeUvs, 2))
  geo.setIndex(indices)
  geo.computeBoundingSphere()
  return geo
}
