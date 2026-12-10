import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import {
  buildTilePatchGeometry,
  computeDesiredZoom,
  formatTileUrl,
  gridSize,
  latLonToUnitVec,
  selectVisibleTiles,
  tileBounds,
  unitVecToLatLon,
} from './globeTiles'

describe('globeTiles geodetic math', () => {
  it('round-trips lat/lon through unit-sphere coordinates matching Three.js SphereGeometry', () => {
    const samples = [
      { lat: 0, lon: 0 },
      { lat: 0, lon: 90 },
      { lat: 0, lon: -90 },
      { lat: 28.6139, lon: 77.209 },
      { lat: -33.8688, lon: 151.2093 },
      { lat: 51.5074, lon: -0.1278 },
    ]
    for (const s of samples) {
      const v = latLonToUnitVec(s.lat, s.lon)
      expect(v.length()).toBeCloseTo(1, 5)
      const back = unitVecToLatLon(v)
      expect(back.latDeg).toBeCloseTo(s.lat, 4)
      expect(back.lonDeg).toBeCloseTo(s.lon, 4)
    }

    // Prime meridian (+X) and +90E (-Z) axis checks match Three.js equirectangular SphereGeometry UVs.
    expect(latLonToUnitVec(0, 0).x).toBeCloseTo(1, 5)
    expect(latLonToUnitVec(0, 90).z).toBeCloseTo(-1, 5)
  })

  it('uses 2^z x 2^z for Web Mercator and 2^(z+1) x 2^z for NASA Trek equirectangular', () => {
    expect(gridSize('mercator3857', 4)).toEqual({ cols: 16, rows: 16 })
    expect(gridSize('equirectangular4326', 4)).toEqual({ cols: 32, rows: 16 })

    const eqWest = tileBounds('equirectangular4326', 0, 0, 0)
    expect(eqWest.lonMin).toBe(-180)
    expect(eqWest.lonMax).toBe(0)
    expect(eqWest.latMax).toBe(90)
    expect(eqWest.latMin).toBe(-90)

    const mercTop = tileBounds('mercator3857', 1, 0, 0)
    expect(mercTop.lonMin).toBe(-180)
    expect(mercTop.lonMax).toBe(0)
    expect(mercTop.latMin).toBeCloseTo(0, 4)
    expect(mercTop.latMax).toBeGreaterThan(85)
  })

  it('scales desired zoom up smoothly as radPerPx shrinks and caps cleanly', () => {
    const farZoom = computeDesiredZoom({
      projection: 'mercator3857',
      minZoom: 3,
      maxZoom: 14,
      centerLatDeg: 20,
      radPerPx: 0.002,
    })
    const closeZoom = computeDesiredZoom({
      projection: 'mercator3857',
      minZoom: 3,
      maxZoom: 14,
      centerLatDeg: 20,
      radPerPx: 0.00001,
    })
    expect(farZoom).toBe(3)
    expect(closeZoom).toBe(11)

    const extremeZoom = computeDesiredZoom({
      projection: 'mercator3857',
      minZoom: 3,
      maxZoom: 14,
      centerLatDeg: 0,
      radPerPx: 1e-8,
    })
    expect(extremeZoom).toBe(14)
  })

  it('wraps longitudes cleanly across the antimeridian and limits tile count', () => {
    const res = selectVisibleTiles({
      projection: 'mercator3857',
      minZoom: 3,
      maxZoom: 14,
      centerLatDeg: 10,
      centerLonDeg: 179.9,
      radPerPx: 0.0008,
      viewportDiagPx: 1200,
      maxTiles: 16,
    })
    expect(res.tiles.length).toBeGreaterThan(0)
    expect(res.tiles.length).toBeLessThanOrEqual(16)
    const { cols } = gridSize('mercator3857', res.zoom)
    const xs = new Set(res.tiles.map((t) => t.x))
    // Antimeridian view should bridge col cols-1 and col 0.
    expect(xs.has(0) && xs.has(cols - 1)).toBe(true)
  })

  it('builds outward-facing curved patch geometry with valid tile and global UVs', () => {
    const geo = buildTilePatchGeometry('mercator3857', { z: 4, x: 8, y: 7 }, 8)
    const pos = geo.getAttribute('position')
    const nrm = geo.getAttribute('normal')
    const uv = geo.getAttribute('uv')
    const globeUv = geo.getAttribute('aGlobeUv')
    expect(pos.count).toBe(81)
    expect(uv.getX(0)).toBe(0)
    expect(uv.getY(0)).toBe(1)
    expect(globeUv.getX(0)).toBeCloseTo(0.5, 4)

    // Verify first triangle normal points radially outward.
    const idx = geo.getIndex()!
    const vA = new Vector3().fromBufferAttribute(pos, idx.getX(0))
    const vB = new Vector3().fromBufferAttribute(pos, idx.getX(1))
    const vC = new Vector3().fromBufferAttribute(pos, idx.getX(2))
    const faceN = vB.clone().sub(vA).cross(vC.clone().sub(vA)).normalize()
    const vertN = new Vector3().fromBufferAttribute(nrm, idx.getX(0))
    expect(faceN.dot(vertN)).toBeGreaterThan(0.95)
    geo.dispose()

    expect(formatTileUrl('https://x/{z}/{y}/{x}.jpg', { z: 3, x: 4, y: 2 })).toBe('https://x/3/2/4.jpg')
  })
})
