import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix4,
  PerspectiveCamera,
  SRGBColorSpace,
  Texture,
  Vector3,
  type BufferGeometry,
  type Group,
} from 'three'
import { sceneConfig } from '../../config'
import {
  buildTilePatchGeometry,
  formatTileUrl,
  tileKey,
  selectVisibleTiles,
  unitVecToLatLon,
  type TileCoord,
} from '../../lib/globeTiles'
import type { TileProjection, TileSourceConfig } from '../../schemas/celestial'
import { useSpaceStore } from '../../store/useSpaceStore'
import { surfaceShader } from './shaders'

const { lighting } = sceneConfig
const MAX_CACHED_TILES = 72
const MAX_CONCURRENT_FETCHES = 6
const ERROR_RETRY_COOLDOWN_MS = 15_000
const UPDATE_INTERVAL_MS = 140

const _center = new Vector3()
const _toBody = new Vector3()
const _forward = new Vector3()
const _invMat = new Matrix4()
const _localCam = new Vector3()
const _localDir = new Vector3()
const _aim = new Vector3()

interface CachedTile {
  key: string
  coord: TileCoord
  status: 'loading' | 'ready' | 'error'
  texture: Texture | null
  geometry: BufferGeometry | null
  failedAt: number
  lastUsed: number
}

function parentCoord(projection: TileProjection, c: TileCoord): TileCoord {
  // Both 2^z x 2^z Mercator and 2^(z+1) x 2^z EQ double cols & rows per zoom step.
  void projection
  return { z: c.z - 1, x: c.x >> 1, y: c.y >> 1 }
}

function TilePatch({
  entry,
  night,
  sunDir,
}: {
  entry: CachedTile
  night?: Texture | undefined
  sunDir: { value: Vector3 }
}) {
  const uniforms = useMemo(
    () => ({
      uMap: { value: entry.texture },
      uNight: { value: night ?? null },
      uSunDir: sunDir,
      uAmbient: { value: lighting.ambient },
      uSunIntensity: { value: lighting.sunIntensity },
      uSoftness: { value: lighting.terminatorSoftness },
      uNightIntensity: { value: lighting.nightLightsIntensity },
      uCloudAlpha: { value: 1 },
    }),
    [entry.texture, night, sunDir],
  )

  if (!entry.texture || !entry.geometry) return null

  return (
    <mesh
      raycast={() => null}
      geometry={entry.geometry}
      renderOrder={2 + entry.coord.z}
    >
      <shaderMaterial
        vertexShader={surfaceShader.vertex}
        fragmentShader={surfaceShader.fragment}
        uniforms={uniforms}
        defines={night ? { USE_NIGHT: '', TILE_OVERLAY: '' } : { TILE_OVERLAY: '' }}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-(entry.coord.z + 1)}
        polygonOffsetUnits={-(entry.coord.z + 1)}
      />
    </mesh>
  )
}

interface GlobeTileLayerProps {
  bodyId: string
  spinRef: RefObject<Group | null>
  radius: number
  tileSource: TileSourceConfig
  sunDir: { value: Vector3 }
  night?: Texture | undefined
}

/** Streams progressive $0.00 CORS WMTS satellite tiles onto zoomed planetary spheres. */
export function GlobeTileLayer({
  bodyId,
  spinRef,
  radius,
  tileSource,
  sunDir,
  night,
}: GlobeTileLayerProps) {
  const maxAniso = useThree((s) => s.gl.capabilities.getMaxAnisotropy())
  const cacheRef = useRef<Map<string, CachedTile>>(new Map())
  const inFlightRef = useRef(0)
  const queueRef = useRef<TileCoord[]>([])
  const latestDesiredRef = useRef<TileCoord[]>([])
  const activeRef = useRef(false)
  const lastCheckRef = useRef(0)
  const visibleSigRef = useRef('')
  const mountedRef = useRef(true)
  const [visibleTiles, setVisibleTiles] = useState<CachedTile[]>([])

  useEffect(() => {
    mountedRef.current = true
    const cache = cacheRef.current
    const queue = queueRef.current
    return () => {
      mountedRef.current = false
      queue.length = 0
      for (const entry of cache.values()) {
        entry.texture?.dispose()
        entry.geometry?.dispose()
      }
      cache.clear()
    }
  }, [])

  const evictIfNeeded = () => {
    const cache = cacheRef.current
    if (cache.size <= MAX_CACHED_TILES) return
    const candidates = [...cache.values()]
      .filter((e) => e.status !== 'loading')
      .sort((a, b) => a.lastUsed - b.lastUsed)
    while (cache.size > MAX_CACHED_TILES && candidates.length > 0) {
      const oldest = candidates.shift()!
      oldest.texture?.dispose()
      oldest.geometry?.dispose()
      cache.delete(oldest.key)
    }
  }

  const refreshVisible = (desired: TileCoord[]) => {
    const cache = cacheRef.current
    const now = performance.now()
    const picked = new Map<string, CachedTile>()

    for (const coord of desired) {
      const key = tileKey(tileSource.projection, coord)
      const entry = cache.get(key)
      if (entry && entry.status === 'ready') {
        entry.lastUsed = now
        picked.set(key, entry)
        continue
      }
      // Keep any cached lower-zoom parent tile mounted underneath while child loads.
      let p = coord
      while (p.z > tileSource.minZoom) {
        p = parentCoord(tileSource.projection, p)
        const pKey = tileKey(tileSource.projection, p)
        const pEntry = cache.get(pKey)
        if (pEntry && pEntry.status === 'ready') {
          pEntry.lastUsed = now
          picked.set(pKey, pEntry)
          break
        }
      }
    }

    const list = [...picked.values()].sort((a, b) => a.coord.z - b.coord.z)
    const sig = list.map((e) => e.key).join('|')
    if (sig !== visibleSigRef.current) {
      visibleSigRef.current = sig
      setVisibleTiles(list)
    }
  }

  const pumpQueue = () => {
    const cache = cacheRef.current
    while (inFlightRef.current < MAX_CONCURRENT_FETCHES && queueRef.current.length > 0) {
      const coord = queueRef.current.shift()!
      const key = tileKey(tileSource.projection, coord)
      const existing = cache.get(key)
      if (existing && (existing.status === 'ready' || existing.status === 'loading')) continue

      const entry: CachedTile = {
        key,
        coord,
        status: 'loading',
        texture: null,
        geometry: null,
        failedAt: 0,
        lastUsed: performance.now(),
      }
      cache.set(key, entry)
      inFlightRef.current++

      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.decoding = 'async'
      img.onload = () => {
        inFlightRef.current = Math.max(0, inFlightRef.current - 1)
        if (!mountedRef.current) return
        const tex = new Texture(img)
        tex.colorSpace = SRGBColorSpace
        tex.anisotropy = maxAniso
        tex.wrapS = ClampToEdgeWrapping
        tex.wrapT = ClampToEdgeWrapping
        tex.minFilter = LinearMipmapLinearFilter
        tex.magFilter = LinearFilter
        tex.needsUpdate = true

        const subs = coord.z >= 10 ? 6 : 12
        entry.texture = tex
        entry.geometry = buildTilePatchGeometry(tileSource.projection, coord, subs)
        entry.status = 'ready'
        entry.lastUsed = performance.now()
        evictIfNeeded()
        refreshVisible(latestDesiredRef.current)
        pumpQueue()
      }
      img.onerror = () => {
        inFlightRef.current = Math.max(0, inFlightRef.current - 1)
        if (!mountedRef.current) return
        entry.status = 'error'
        entry.failedAt = performance.now()
        pumpQueue()
      }
      img.src = formatTileUrl(tileSource.urlTemplate, coord)
    }
  }

  useFrame(({ camera, size }) => {
    const now = performance.now()
    if (now - lastCheckRef.current < UPDATE_INTERVAL_MS) return
    lastCheckRef.current = now

    const spin = spinRef.current
    if (!spin || !(camera instanceof PerspectiveCamera)) return

    const st = useSpaceStore.getState()
    const standingHere = st.pov === 'vantage' && st.vantage.kind === 'body' && st.vantage.id === bodyId
    if (standingHere) {
      if (activeRef.current) {
        activeRef.current = false
        visibleSigRef.current = ''
        setVisibleTiles([])
      }
      return
    }

    spin.getWorldPosition(_center)
    const dist = Math.max(camera.position.distanceTo(_center), radius)
    const fovRad = MathUtils.degToRad(camera.fov)
    const radiusPx = (radius / dist) * (size.height / 2 / Math.tan(fovRad / 2))

    _toBody.copy(_center).sub(camera.position).normalize()
    camera.getWorldDirection(_forward)
    const inView =
      _toBody.angleTo(_forward) < MathUtils.degToRad(camera.fov * camera.aspect) + Math.asin(Math.min(1, radius / dist))

    const threshold = activeRef.current ? tileSource.activateAtRadiusPx * 0.85 : tileSource.activateAtRadiusPx
    const wantActive = inView && radiusPx > threshold

    if (!wantActive) {
      if (activeRef.current) {
        activeRef.current = false
        queueRef.current.length = 0
        if (visibleSigRef.current !== '') {
          visibleSigRef.current = ''
          setVisibleTiles([])
        }
      }
      return
    }
    activeRef.current = true

    // Convert camera ray into unit-sphere local planet coordinates so pan/joystick aims at the exact surface spot.
    _invMat.copy(spin.matrixWorld).invert()
    _localCam.copy(camera.position).applyMatrix4(_invMat)
    camera.getWorldDirection(_localDir).transformDirection(_invMat).normalize()

    const b = _localCam.dot(_localDir)
    const c = _localCam.lengthSq() - 1
    const disc = b * b - c
    let hitDist = _localCam.length() - 1
    if (disc >= 0) {
      const t = -b - Math.sqrt(disc)
      if (t > 0) {
        _aim.copy(_localCam).addScaledVector(_localDir, t).normalize()
        hitDist = t
      } else {
        _aim.copy(_localCam).normalize()
      }
    } else {
      _aim.copy(_localCam).normalize()
    }

    const safeDist = Math.max(hitDist, 0.0004)
    const radPerPx = (2 * safeDist * Math.tan(fovRad / 2)) / Math.max(size.height, 1)
    const { latDeg, lonDeg } = unitVecToLatLon(_aim)

    const { tiles } = selectVisibleTiles({
      projection: tileSource.projection,
      minZoom: tileSource.minZoom,
      maxZoom: tileSource.maxZoom,
      centerLatDeg: latDeg,
      centerLonDeg: lonDeg,
      radPerPx,
      viewportDiagPx: Math.hypot(size.width, size.height),
      maxTiles: 28,
    })

    latestDesiredRef.current = tiles
    const cache = cacheRef.current
    const missing: TileCoord[] = []
    for (const coord of tiles) {
      const key = tileKey(tileSource.projection, coord)
      const entry = cache.get(key)
      if (!entry) {
        missing.push(coord)
      } else if (entry.status === 'error' && now - entry.failedAt > ERROR_RETRY_COOLDOWN_MS) {
        cache.delete(key)
        missing.push(coord)
      }
    }

    if (missing.length > 0) {
      queueRef.current = missing
      pumpQueue()
    }
    refreshVisible(tiles)
  })

  if (visibleTiles.length === 0) return null

  return (
    <group>
      {visibleTiles.map((entry) => (
        <TilePatch key={entry.key} entry={entry} night={night} sunDir={sunDir} />
      ))}
    </group>
  )
}
