import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector2, Vector3, type Camera } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { galaxiesConfig, getBody, getCraft, getExoplanet, getStarVantage, registry, rootBody, sceneConfig, spacecraftConfig } from '../../config'
import { bodyOrientation } from '../../lib/ephemeris'
import { gravitationalAccelerationMs2, timeLossPerYearMs } from '../../lib/relativity'
import { scaleDistanceAu, scaleRadiusKm } from '../../lib/scale'
import { craftRadiusUnits } from '../../lib/spacecraft'
import { terrainHeightM } from '../../lib/terrain'
import { latLonToLocal, rotateLook, standingNormal } from '../../lib/vantage'
import { sunlightFraction } from '../../lib/eclipse'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { craftKey, useSpaceStore } from '../../store/useSpaceStore'
import type { ScaleMode } from '../../schemas/scene'
import { LOCAL_GROUP, MILKY_WAY_ID, localGroupFocus } from './LocalGroup'
import { FRAME_PRIORITY, VANTAGE_STAR_TARGET, freeFlightWarp, navTelemetry, orbitReset, panInput, scopeSteer, scopeTarget, skyTap, useSim, walkInput, type Ground, type SimFrame } from './simContext'

const cam = sceneConfig.camera
const { scaleJump } = sceneConfig.pov
const { vantage: vantageCfg, optics, physics, freeFlight: ffCfg } = sceneConfig
const UP = new Vector3(0, 1, 0)
const DEG = Math.PI / 180
const OVERVIEW_ELEVATION = 0.8
const GALAXY_FRAME_MULTIPLE = 2.2
// Pointer travel below this is a tap (identify), not a drag (look around).
const TAP_SLOP_PX = 8
// Closest zoom in the Local Group view, as a fraction of the framing distance.
const LG_MIN_DISTANCE_FRACTION = 0.05

type FramingDir = 'lit' | 'keep' | 'overview'
type FreeFlightState = {
  initialized: boolean
  intergalactic: boolean
  pos: Vector3
  lgPos: Vector3
  vel: Vector3
  look: Vector3
  lastWarpNonce: number
  lastBodyId: string
  warp: {
    kind: 'body' | 'galaxy'
    id: string
    progress: number
    startPos: Vector3
    startLook: Vector3
  } | null
}

type Rig = {
  lastKey: string | null
  lastMode: string | null
  focusSnap: boolean
  /** null = the user owns the camera; otherwise ease toward a framing. */
  framing: { dir: FramingDir; snap: boolean } | null
  /** First person: standing point as a body-fixed surface normal, so the ground turns with the planet. */
  standLocal: Vector3 | null
  look: Vector3
  up: Vector3
  anchor: Vector3
  east: Vector3
  south: Vector3
  /** Metres walked from the entry point: x east, y south. */
  walk: Vector2
  keys: Set<string>
  basis: Matrix4
  ground: Ground
  ff: FreeFlightState
  prevCamRel: Vector3
  prevFocusId: string
  prevIntergalactic: boolean
  smoothSpeedKmS: number
  lastOrbitResetNonce: number
  lastVantageTargetId: string | null
  lastSteerNonce: number
}

type Scratch = { focus: Vector3; target: Vector3; sun: Vector3; dir: Vector3; side: Vector3; off: Vector3; q: Quaternion; n: Vector3; lg: Vector3 }

/**
 * Orbital, scale-jump and first-person cameras with a floating origin: the focus is always at
 * (0,0,0) and the world group is shifted by -focus, so true-scale distances keep float32 precision.
 */
export function CameraRig() {
  const sim = useSim()
  const gl = useThree((s) => s.gl)
  const controls = useRef<OrbitControlsImpl>(null)
  const reduced = useReducedMotion()
  const pov = useSpaceStore((s) => s.pov)
  const rig = useRef<Rig>({
    lastKey: null,
    lastMode: null,
    focusSnap: true,
    framing: null,
    standLocal: null,
    look: new Vector3(0, 0, -1),
    up: UP.clone(),
    anchor: new Vector3(),
    east: new Vector3(),
    south: new Vector3(),
    walk: new Vector2(),
    keys: new Set(),
    basis: new Matrix4(),
    ground: { bodyId: '', localUp: new Vector3(0, 1, 0), quaternion: new Quaternion(), walkX: 0, walkZ: 0, eyeAboveSphereM: 0, radiusM: 1, unitsPerM: 1, terrain: false, sunDir: new Vector3(), earthDir: new Vector3() },
    ff: {
      initialized: false,
      intergalactic: false,
      pos: new Vector3(),
      lgPos: new Vector3(),
      vel: new Vector3(),
      look: new Vector3(0, 0, -1),
      lastWarpNonce: 0,
      lastBodyId: '',
      warp: null,
    },
    prevCamRel: new Vector3(),
    prevFocusId: '',
    prevIntergalactic: false,
    smoothSpeedKmS: 0,
    lastOrbitResetNonce: orbitReset.nonce,
    lastVantageTargetId: null,
    lastSteerNonce: scopeSteer.nonce,
  })
  const v = useMemo<Scratch>(
    () => ({ focus: new Vector3(), target: new Vector3(), sun: new Vector3(), dir: new Vector3(), side: new Vector3(), off: new Vector3(), q: new Quaternion(), n: new Vector3(), lg: new Vector3() }),
    [],
  )

  // First person: drag to look around (grab-the-sky), wheel or pinch to zoom the optics, tap to identify.
  useEffect(() => {
    if (pov !== 'vantage') return
    const el = gl.domElement
    const pointers = new Map<number, { x: number; y: number; startX: number; startY: number }>()
    let dragging = false
    let pinch: { dist: number; fov: number } | null = null
    const spread = () => {
      const [a, b] = [...pointers.values()]
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
    }
    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY })
      el.setPointerCapture(e.pointerId)
      if (pointers.size === 2) pinch = { dist: spread(), fov: useSpaceStore.getState().fovDeg }
    }
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId)
      if (!p) return
      const st = useSpaceStore.getState()
      const dx = e.clientX - p.x
      const dy = e.clientY - p.y
      p.x = e.clientX
      p.y = e.clientY
      if (pinch && pointers.size === 2) {
        const d = spread()
        if (d > 0) st.setFov(pinch.fov * (pinch.dist / d))
        return
      }
      // A small wobble is still a tap; only a real drag takes the camera off its target.
      if (!dragging && Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < TAP_SLOP_PX) return
      dragging = true
      // One pixel of drag = one pixel of sky at the current zoom, so telescopes stay controllable.
      const radPerPx = (st.fovDeg * DEG) / el.clientHeight
      rotateLook(rig.current.look, rig.current.up, dx * radPerPx, dy * radPerPx, vantageCfg.maxPitchDeg * DEG)
      if (st.lookTargetId) st.setLookTarget(null)
    }
    const up = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId)
      pointers.delete(e.pointerId)
      if (pointers.size < 2) pinch = null
      if (p && !dragging && pointers.size === 0 && e.type === 'pointerup') {
        const r = el.getBoundingClientRect()
        skyTap.handler?.(((p.startX - r.left) / r.width) * 2 - 1, -(((p.startY - r.top) / r.height) * 2 - 1))
      }
      if (pointers.size === 0) dragging = false
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const st = useSpaceStore.getState()
      st.setFov(st.fovDeg * Math.exp(e.deltaY * optics.wheelZoomPerDeltaY))
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
    }
  }, [pov, gl])

  // Keyboard controls across all modes: WASD / arrows (+ Q/E in space), Shift boosts. Ignored while typing.
  useEffect(() => {
    const keys = rig.current.keys
    const typing = (e: KeyboardEvent) => e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')
    const down = (e: KeyboardEvent) => {
      if (!typing(e)) keys.add(e.code)
    }
    const up = (e: KeyboardEvent) => keys.delete(e.code)
    const clear = () => keys.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      keys.clear()
    }
  }, [])

  // Free Flight pointer look + scroll thrust, plus Alt+Wheel optical zoom & Orbit/ScaleJump scroll impulse tracking.
  useEffect(() => {
    const el = gl.domElement
    if (pov !== 'freeFlight') {
      const stampWheel = (e: WheelEvent) => {
        if (e.altKey) {
          e.preventDefault()
          const st = useSpaceStore.getState()
          const baseFov = st.fovDeg > cam.fovDeg ? cam.fovDeg : st.fovDeg
          st.setFov(baseFov * Math.exp(e.deltaY * optics.wheelZoomPerDeltaY))
          return
        }
        navTelemetry.lastImpulseMs = performance.now()
      }
      el.addEventListener('wheel', stampWheel, { passive: false })
      return () => el.removeEventListener('wheel', stampWheel)
    }

    const pointers = new Map<number, { x: number; y: number; startX: number; startY: number }>()
    let dragging = false
    let pinchDist = 0
    const spread = () => {
      const [a, b] = [...pointers.values()]
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
    }
    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY })
      el.setPointerCapture(e.pointerId)
      if (pointers.size === 2) pinchDist = spread()
    }
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x
      const dy = e.clientY - p.y
      p.x = e.clientX
      p.y = e.clientY
      if (pointers.size === 2) {
        const d = spread()
        if (d > 0 && pinchDist > 0) {
          const ff = rig.current.ff
          const impulse = ((d - pinchDist) / 40) * freeFlightScaleUnits(ff, sim, useSpaceStore.getState().scaleMode) * ffCfg.scrollBoost
          ff.vel.addScaledVector(ff.look, impulse)
          ff.warp = null
          navTelemetry.lastImpulseMs = performance.now()
        }
        pinchDist = d
        return
      }
      if (!dragging && Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < TAP_SLOP_PX) return
      dragging = true
      rig.current.ff.warp = null
      const st = useSpaceStore.getState()
      const activeFov = Math.min(cam.fovDeg, st.fovDeg)
      const sens = ffCfg.dragSensitivity * Math.max(activeFov / cam.fovDeg, 0.00001)
      rotateLook(rig.current.ff.look, UP, dx * sens, dy * sens, vantageCfg.maxPitchDeg * DEG)
    }
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      if (pointers.size < 2) pinchDist = 0
      if (pointers.size === 0) dragging = false
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.altKey) {
        const st = useSpaceStore.getState()
        const baseFov = st.fovDeg > cam.fovDeg ? cam.fovDeg : st.fovDeg
        st.setFov(baseFov * Math.exp(e.deltaY * optics.wheelZoomPerDeltaY))
        return
      }
      const ff = rig.current.ff
      ff.warp = null
      const norm = Math.abs(e.deltaY) < 4 ? Math.sign(e.deltaY) * 0.25 : Math.min(Math.abs(e.deltaY), 160) / 100
      const step = -Math.sign(e.deltaY) * norm
      const scaleRef = freeFlightScaleUnits(ff, sim, useSpaceStore.getState().scaleMode)
      ff.vel.addScaledVector(ff.look, step * scaleRef * ffCfg.scrollBoost)
      navTelemetry.lastImpulseMs = performance.now()
    }

    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', onWheel)
    }
  }, [pov, gl, sim])

  useFrame(({ camera }, delta) => {
    const st = useSpaceStore.getState()
    const k = reduced ? 1 : 1 - Math.exp(-cam.transitionLambda * delta)
    if (st.pov === 'vantage') {
      rig.current.ff.initialized = false
      navTelemetry.intergalactic = false
      navTelemetry.speedKmS = 0
      firstPerson(camera, sim, rig.current, v, reduced ? 1 : 1 - Math.exp(-vantageCfg.trackLambda * delta), delta)
      return
    }
    if (st.pov === 'freeFlight') {
      freeFlightFrame(camera, sim, rig.current, v, delta, reduced)
      return
    }
    if (rig.current.ff.initialized) {
      rig.current.ff.initialized = false
      navTelemetry.intergalactic = false
    }
    const activeFov = Math.min(cam.fovDeg, st.fovDeg)
    const zoomScale = Math.max(activeFov / cam.fovDeg, 0.00001)
    setFov(camera, activeFov)
    sim.ground = null
    sim.daylight = 0
    const r = rig.current
    if (controls.current) {
      controls.current.rotateSpeed = cam.controls.rotateSpeed * zoomScale
      controls.current.panSpeed = Math.max(0.0001, 1.35 * zoomScale)
    }
    if (r.lastKey?.startsWith('vantage|')) {
      camera.up.copy(UP)
      r.lastKey = null
    }

    const { selectedBodyId: id, scaleMode: mode, pov: p, scaleJumpLevel: level, galaxyFocusId } = st
    const jump = p === 'scaleJump'
    const world = sim.world.current

    if (jump && level === 'localGroup') {
      const key = `lg|${galaxyFocusId ?? ''}`
      const entry = LOCAL_GROUP.find((e) => e.id === galaxyFocusId)
      const desired = entry ? entry.diameter * GALAXY_FRAME_MULTIPLE : galaxiesConfig.cameraDistanceKpc * galaxiesConfig.unitsPerKpc
      if (r.lastKey !== key) {
        r.framing = { dir: 'overview', snap: reduced }
        r.lastKey = key
        controls.current?.target.set(0, 0, 0)
      }
      if (scopeSteer.nonce !== r.lastSteerNonce) {
        r.lastSteerNonce = scopeSteer.nonce
        r.framing = { dir: 'overview', snap: reduced }
        controls.current?.target.set(0, 0, 0)
      }
      localGroupFocus(galaxyFocusId, v.lg)
      sim.localGroupFocus.lerp(v.lg, k)
      if (r.framing) frameOrbit(camera, r, v, desired, false, k)
      applyOrbitPan(camera, controls.current, r, v, activeFov, cam.fovDeg, delta, k)
      if (world) world.visible = false
      setNear(camera, cam.near)
      if (controls.current) controls.current.minDistance = desired * LG_MIN_DISTANCE_FRACTION
      updateOrbitNavTelemetry(camera, r, delta, mode, id, true, sim)
      const lgEntry = entry ?? LOCAL_GROUP[0]
      if (lgEntry) {
        _tmpTargetPos.copy(lgEntry.frame.position).sub(sim.localGroupFocus)
        updateScopeTarget(camera, _tmpTargetPos, lgEntry.name, lgEntry.diameter * 0.5, camera.position.length() > desired * 3.5)
      }
      return
    }

    const craftId = !jump ? st.craftFocusId : null
    const focusId = craftId ? craftKey(craftId) : jump && level !== 'planetary' ? rootBody.id : id
    const pos = sim.positions.get(focusId)
    const s = sim.positions.get(rootBody.id)
    if (!pos || !s) return
    const radius = craftId ? craftRadiusUnits(craftId, mode) : scaleRadiusKm(getBody(focusId).telemetry.radiusKm, mode, sceneConfig)
    // Portrait screens have a narrow horizontal field: back off so the body fits the width too.
    const portraitFit = camera instanceof PerspectiveCamera && camera.aspect < 1 ? 1 / camera.aspect : 1
    const desired = (craftId ? radius * cam.orbitDistanceInRadii : desiredDistance(sim.positions, focusId, radius, mode, jump ? level : null)) * portraitFit
    // A 3 m probe at true scale is ~1e-9 units: pull the near plane in with the camera (log depth keeps precision).
    setNear(camera, Math.min(cam.near, camera.position.length() * cam.nearFractionOfDistance))
    v.target.set(pos[0], pos[1], pos[2])
    v.sun.set(s[0] - pos[0], s[1] - pos[1], s[2] - pos[2]).normalize()

    const key = `${focusId}|${p}|${jump ? level : ''}`
    if (orbitReset.nonce !== r.lastOrbitResetNonce) {
      r.lastOrbitResetNonce = orbitReset.nonce
      r.lastSteerNonce = scopeSteer.nonce
      r.framing = { dir: 'lit', snap: reduced }
      r.focusSnap = true
      controls.current?.target.set(0, 0, 0)
    } else if (scopeSteer.nonce !== r.lastSteerNonce) {
      r.lastSteerNonce = scopeSteer.nonce
      r.framing = { dir: p === 'orbital' ? 'lit' : 'overview', snap: reduced }
      r.focusSnap = true
      controls.current?.target.set(0, 0, 0)
    } else if (r.lastKey !== key) {
      const first = r.lastKey === null
      const instant = first || reduced
      r.focusSnap = instant
      r.framing = { dir: p === 'orbital' ? 'lit' : jump ? 'overview' : 'keep', snap: instant }
      r.lastKey = key
      r.lastMode = mode
      controls.current?.target.set(0, 0, 0)
    } else if (r.lastMode !== mode) {
      r.focusSnap = true
      r.framing = { dir: 'keep', snap: true }
      r.lastMode = mode
    }
    sim.focusId = focusId

    if (r.focusSnap) v.focus.copy(v.target)
    else {
      v.focus.lerp(v.target, k)
      if (v.focus.distanceTo(v.target) < Math.max(desired, radius) * cam.transitionSettleRatio) r.focusSnap = true
    }
    if (r.framing) frameOrbit(camera, r, v, desired, focusId !== rootBody.id, k)
    applyOrbitPan(camera, controls.current, r, v, activeFov, cam.fovDeg, delta, k)

    if (world) {
      world.position.set(-v.focus.x, -v.focus.y, -v.focus.z)
      // Planets are sub-pixel from the Milky Way view; hide them once the camera is far enough out.
      world.visible = !(jump && level === 'galactic' && camera.position.length() > solarDistance(mode) * 2)
    }
    if (controls.current) controls.current.minDistance = radius * cam.minDistanceInRadii
    updateOrbitNavTelemetry(camera, r, delta, mode, focusId, false, sim)
    const targetName = craftId ? (getCraft(craftId)?.name ?? craftId) : getBody(focusId).name
    _tmpTargetPos.copy(v.target).sub(v.focus)
    const zoomedWayOut = p === 'orbital' && camera.position.length() > desired * 6
    updateScopeTarget(camera, _tmpTargetPos, targetName, radius, zoomedWayOut)
  }, FRAME_PRIORITY.camera)

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={pov !== 'vantage' && pov !== 'freeFlight'}
      enablePan
      screenSpacePanning
      enableDamping={!reduced}
      dampingFactor={cam.controls.dampingFactor}
      rotateSpeed={cam.controls.rotateSpeed}
      zoomSpeed={cam.controls.zoomSpeed}
      onStart={() => {
        // The user grabbed the camera: stop auto-framing but keep tracking the body.
        rig.current.framing = null
      }}
    />
  )
}

function setNear(camera: Camera, near: number) {
  if (camera instanceof PerspectiveCamera && camera.near !== near) {
    camera.near = near
    camera.updateProjectionMatrix()
  }
}

function setFov(camera: Camera, fov: number) {
  if (camera instanceof PerspectiveCamera && camera.fov !== fov) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
}

/** Direction from the camera to a look target, in world-group-relative coordinates. */
function targetDirection(sim: SimFrame, id: string, camera: Camera, focus: Vector3, out: Vector3): Vector3 | null {
  if (sim.starView) {
    if (id === VANTAGE_STAR_TARGET) return out.copy(sim.starView.starDir)
    if (id === rootBody.id) return out.copy(sim.starView.sunDir)
    return null
  }
  const p = sim.positions.get(id)
  if (!p) return null
  return out.set(p[0] - focus.x, p[1] - focus.y, p[2] - focus.z).sub(camera.position).normalize()
}

const UNITS_PER_M = sceneConfig.scaleModes.true.unitsPerKm / 1000
const POLE = new Vector3(0, 1, 0)
const EARTH_RADIUS_M = getBody(vantageCfg.earthId).telemetry.radiusKm * 1000

/** East at a body-local surface normal (falls back at the poles, where east is undefined). */
function localEast(up: Vector3, out: Vector3): Vector3 {
  out.crossVectors(POLE, up)
  if (out.lengthSq() < 1e-12) out.set(1, 0, 0)
  return out.normalize()
}

const _east = new Vector3()
/** World-space up / east / south at a body-local surface normal, given the body's orientation. */
function tangentFrame(localUp: Vector3, q: Quaternion, up: Vector3, east: Vector3, south: Vector3) {
  up.copy(localUp).applyQuaternion(q)
  east.copy(localEast(localUp, _east)).applyQuaternion(q)
  south.crossVectors(east, up).normalize()
}
const WALK_KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
}

function readDirectionalPan(r: Rig): { x: number; y: number; boost: number } {
  let x = panInput.x
  let y = panInput.y
  for (const code of r.keys) {
    const d = WALK_KEYS[code]
    if (d) {
      x += d[0]
      y += d[1]
    }
  }
  const len = Math.hypot(x, y)
  if (len > 1) {
    x /= len
    y /= len
  }
  const boost = r.keys.has('ShiftLeft') || r.keys.has('ShiftRight') ? 2.5 : 1
  return { x, y, boost }
}

const _panTargetZero = new Vector3()
const _invQ = new Quaternion()
const _localScope = new Vector3()

const _candDir = new Vector3()
const _candPos = new Vector3()
const _bestPos = new Vector3()

function findNearestSkyTarget(
  sim: SimFrame,
  focus: Vector3,
  lookDir: Vector3,
  standKind: string,
  standId: string,
  starHostName: string,
): { id: string; name: string; posRel: Vector3; radiusUnits: number } | null {
  if (sim.starView) {
    const sunDot = sim.starView.sunDir.dot(lookDir)
    const starDot = sim.starView.starDir.dot(lookDir)
    if (sunDot > starDot) {
      return { id: rootBody.id, name: rootBody.name, posRel: _candPos.copy(sim.starView.sunDir).multiplyScalar(100), radiusUnits: 0 }
    }
    return { id: VANTAGE_STAR_TARGET, name: starHostName, posRel: _candPos.copy(sim.starView.starDir).multiplyScalar(100), radiusUnits: 0 }
  }

  let bestDot = -2
  let bestId = ''
  let bestName = ''
  let bestRadius = 0

  for (const b of registry.bodies) {
    if (standKind === 'body' && b.id === standId) continue
    const p = sim.positions.get(b.id)
    if (!p) continue
    _candPos.set((p[0] ?? 0) - focus.x, (p[1] ?? 0) - focus.y, (p[2] ?? 0) - focus.z)
    if (_candPos.lengthSq() < 1e-12) continue
    const dot = _candDir.copy(_candPos).normalize().dot(lookDir)
    if (dot > bestDot) {
      bestDot = dot
      bestId = b.id
      bestName = b.name
      bestRadius = scaleRadiusKm(b.telemetry.radiusKm, 'true', sceneConfig)
      _bestPos.copy(_candPos)
    }
  }

  for (const c of spacecraftConfig.craft) {
    const key = craftKey(c.id)
    if (standKind === 'craft' && c.id === standId) continue
    const p = sim.positions.get(key)
    if (!p) continue
    _candPos.set((p[0] ?? 0) - focus.x, (p[1] ?? 0) - focus.y, (p[2] ?? 0) - focus.z)
    if (_candPos.lengthSq() < 1e-12) continue
    const dot = _candDir.copy(_candPos).normalize().dot(lookDir)
    if (dot > bestDot) {
      bestDot = dot
      bestId = key
      bestName = c.name
      bestRadius = craftRadiusUnits(c.id, 'true')
      _bestPos.copy(_candPos)
    }
  }

  if (!bestId) return null
  return { id: bestId, name: bestName, posRel: _candPos.copy(_bestPos), radiusUnits: bestRadius }
}

function findNearestSpaceTarget(
  sim: SimFrame,
  camPos: Vector3,
  lookDir: Vector3,
  mode: ScaleMode,
  intergalactic: boolean,
): { id: string; name: string; posRel: Vector3; radiusUnits: number } {
  let bestDot = -2
  let bestId = ''
  let bestName = ''
  let bestRadius = 0

  if (intergalactic) {
    for (const g of LOCAL_GROUP) {
      _candPos.copy(g.frame.position).sub(camPos)
      if (_candPos.lengthSq() < 1e-12) continue
      const dot = _candDir.copy(_candPos).normalize().dot(lookDir)
      if (dot > bestDot) {
        bestDot = dot
        bestId = g.id
        bestName = g.name
        bestRadius = g.diameter * 0.5
        _bestPos.copy(_candPos)
      }
    }
    return { id: bestId || MILKY_WAY_ID, name: bestName || 'Milky Way', posRel: _candPos.copy(_bestPos), radiusUnits: bestRadius }
  }

  for (const b of registry.bodies) {
    const p = sim.positions.get(b.id)
    if (!p) continue
    _candPos.set((p[0] ?? 0) - camPos.x, (p[1] ?? 0) - camPos.y, (p[2] ?? 0) - camPos.z)
    if (_candPos.lengthSq() < 1e-12) continue
    const dot = _candDir.copy(_candPos).normalize().dot(lookDir)
    if (dot > bestDot) {
      bestDot = dot
      bestId = b.id
      bestName = b.name
      bestRadius = scaleRadiusKm(b.telemetry.radiusKm, mode, sceneConfig)
      _bestPos.copy(_candPos)
    }
  }
  return { id: bestId || rootBody.id, name: bestName || rootBody.name, posRel: _candPos.copy(_bestPos), radiusUnits: bestRadius }
}

function updateScopeTarget(
  camera: Camera,
  targetRelCamOrigin: Vector3,
  name: string,
  radiusUnits: number,
  tooFarOut: boolean,
) {
  if (!(camera instanceof PerspectiveCamera)) {
    scopeTarget.visible = false
    return
  }
  _localScope.copy(targetRelCamOrigin).sub(camera.position).applyQuaternion(_invQ.copy(camera.quaternion).invert())
  const dist = _localScope.length()
  const tanY = Math.tan(MathUtils.degToRad(camera.fov * 0.5))
  const tanX = tanY * Math.max(camera.aspect, 0.25)
  const behind = _localScope.z >= -1e-12
  const fwd = Math.max(-_localScope.z, 1e-12)
  const nx = behind ? (_localScope.x >= 0 ? 2 : -2) : _localScope.x / (fwd * tanX)
  const ny = behind ? (_localScope.y >= 0 ? 2 : -2) : _localScope.y / (fwd * tanY)
  const angRadiusRad = dist > radiusUnits && radiusUnits > 0 ? Math.asin(Math.min(1, radiusUnits / dist)) : 0
  const ndcRadiusX = Math.tan(angRadiusRad) / Math.max(tanX, 1e-9)
  const ndcRadiusY = Math.tan(angRadiusRad) / Math.max(tanY, 1e-9)

  const offScreen = behind || Math.abs(nx) - ndcRadiusX > 0.96 || Math.abs(ny) - ndcRadiusY > 0.96
  const tinyDisc = tooFarOut && ndcRadiusY * 2 < 0.015

  if (!offScreen && !tinyDisc) {
    scopeTarget.visible = false
    return
  }

  let dx = behind ? _localScope.x / Math.max(camera.aspect, 0.25) : nx
  let dy = behind ? _localScope.y : ny
  if (Math.hypot(dx, dy) < 1e-6) {
    dx = 0
    dy = 1
  } else {
    const len = Math.hypot(dx, dy)
    dx /= len
    dy /= len
  }

  scopeTarget.visible = true
  scopeTarget.offScreen = offScreen
  scopeTarget.name = name
  scopeTarget.dirX = dx
  scopeTarget.dirY = dy
  scopeTarget.arrowDeg = MathUtils.radToDeg(Math.atan2(dx, dy))
  scopeTarget.angleDeg = dist > 1e-12 ? MathUtils.radToDeg(Math.acos(MathUtils.clamp(-_localScope.z / dist, -1, 1))) : 0
}

function applyOrbitPan(
  camera: Camera,
  orbitControls: OrbitControlsImpl | null,
  r: Rig,
  v: Scratch,
  activeFov: number,
  wideFov: number,
  delta: number,
  k: number,
) {
  const pan = readDirectionalPan(r)
  if (pan.x === 0 && pan.y === 0) {
    // When zoomed back out to wide view cleanly decay manual pan offset back toward centered target.
    if (activeFov >= wideFov - 2 && orbitControls && orbitControls.target.lengthSq() > 1e-12 && !r.framing) {
      orbitControls.target.lerp(_panTargetZero, Math.min(1, k * 1.8))
      if (orbitControls.target.lengthSq() < 1e-10) orbitControls.target.set(0, 0, 0)
    }
    return
  }
  const fromJoy = panInput.x !== 0 || panInput.y !== 0
  if (!fromJoy && activeFov >= wideFov - 0.1) return

  r.framing = null
  const target = orbitControls?.target
  const dist = Math.max(camera.position.distanceTo(target ?? _panTargetZero), 1e-9)
  const step = dist * Math.tan(MathUtils.degToRad(activeFov * 0.5)) * 1.35 * pan.boost * delta
  v.side.setFromMatrixColumn(camera.matrixWorld, 0).normalize()
  v.off.setFromMatrixColumn(camera.matrixWorld, 1).normalize()
  camera.position.addScaledVector(v.side, pan.x * step).addScaledVector(v.off, pan.y * step)
  target?.addScaledVector(v.side, pan.x * step).addScaledVector(v.off, pan.y * step)
}

/** WASD / arrows / touch pad: moves `r.walk` (metres east, south) relative to where you look. Shift runs. */
function walkStep(r: Rig, east: Vector3, south: Vector3, delta: number): boolean {
  let fx = walkInput.x
  let fz = walkInput.z
  for (const code of r.keys) {
    const d = WALK_KEYS[code]
    if (d) {
      fx += d[0]
      fz += d[1]
    }
  }
  if (!fx && !fz) return false
  const speed = vantageCfg.walkSpeedMs * (r.keys.has('ShiftLeft') || r.keys.has('ShiftRight') ? vantageCfg.runMultiplier : 1) * delta
  // Forward = look direction flattened onto the ground, in the (east, south) frame.
  const lookE = r.look.dot(east)
  const lookS = r.look.dot(south)
  const len = Math.hypot(lookE, lookS) || 1
  const fe = lookE / len
  const fs = lookS / len
  // Right = forward x up = (-fs, fe) in the (east, south) frame.
  r.walk.x += (fe * fz - fs * fx) * speed
  r.walk.y += (fs * fz + fe * fx) * speed
  return true
}

/** Sun elevation -> how much daylight glare washes out stars (none without an atmosphere at night). */
function daylightFactor(sunElevationRad: number, hasSky: boolean): number {
  if (hasSky) return MathUtils.smoothstep(sunElevationRad, -0.1, 0.08)
  return sunElevationRad > 0 ? vantageCfg.airlessGlareStarFade : 0
}

function firstPerson(camera: Camera, sim: SimFrame, r: Rig, v: Scratch, k: number, delta: number) {
  const st = useSpaceStore.getState()
  const vt = st.vantage
  const focusId = vt.kind === 'body' ? vt.id : vt.kind === 'craft' ? craftKey(vt.id) : rootBody.id
  const p = sim.positions.get(focusId)
  const world = sim.world.current
  sim.focusId = focusId
  // Near another star (or on one of its planets) the Solar System is a single point of light.
  if (world) world.visible = vt.kind !== 'star' && vt.kind !== 'exoplanet'
  setFov(camera, st.fovDeg)
  // Eye level: the nearest ground is ~1 m away; the log depth buffer copes with the 1e-12 near plane.
  setNear(camera, vt.kind === 'body' || vt.kind === 'exoplanet' ? UNITS_PER_M * cam.nearFractionOfDistance : cam.near)
  if (!p) return
  camera.position.set(0, 0, 0)

  const key = `vantage|${vt.kind}|${vt.id}|${vt.elevationDeg ?? ''}|${vt.latDeg ?? ''}|${vt.lonDeg ?? ''}`
  const entering = r.lastKey !== key
  if (entering) {
    r.lastKey = key
    r.framing = null
    r.standLocal = null
    r.walk.set(0, 0)
    r.lastVantageTargetId = st.lookTargetId
  } else if (st.lookTargetId) {
    r.lastVantageTargetId = st.lookTargetId
  }

  if (vt.kind === 'body') {
    const body = getBody(vt.id)
    bodyOrientation(body, sim.date, v.q)
    const s = sim.positions.get(rootBody.id)
    v.sun.set(s ? s[0] - p[0] : 1, s ? s[1] - p[1] : 0, s ? s[2] - p[2] : 0).normalize()
    if (!r.standLocal) {
      // Stand where the default target is above the horizon with the Sun set, then stay put.
      const t = sim.positions.get(st.lookTargetId ?? vantageCfg.earthId)
      v.target.set(t ? t[0] - p[0] : 0, t ? t[1] - p[1] : 1, t ? t[2] - p[2] : 0).normalize()
      const inv = v.q.clone().invert()
      if (vt.latDeg !== undefined && vt.lonDeg !== undefined) {
        // A real place on the body (eclipse paths): fixed latitude / longitude.
        r.standLocal = latLonToLocal(vt.latDeg, vt.lonDeg)
      } else {
        const n = standingNormal(
          v.target,
          v.sun,
          (vt.elevationDeg ?? vantageCfg.targetElevationDeg) * DEG,
          vantageCfg.twilightSunDepthDeg * DEG,
          v.n,
          sceneConfig.events.sunTogetherDeg * DEG,
        )
        r.standLocal = n.clone().applyQuaternion(inv)
      }
      // Body-fixed tangent frame at the entry point: X east, Z south (Y is the local up).
      localEast(r.standLocal, r.east)
      r.south.crossVectors(r.east, r.standLocal).normalize()
      r.anchor.copy(r.standLocal)
      r.look.copy(v.target)
    }

    const radiusM = body.telemetry.radiusKm * 1000
    const terrain = !vantageCfg.noTerrainBodyIds.includes(body.id)
    tangentFrame(r.standLocal, v.q, v.n, v.side, v.dir)
    if (st.fovDeg >= optics.eyepieceBelowFovDeg && walkStep(r, v.side, v.dir, delta)) {
      // shortcut: the terrain frame stays tangent at the entry point; fine for a few km of walking.
      r.standLocal.copy(r.anchor).addScaledVector(r.east, r.walk.x / radiusM).addScaledVector(r.south, r.walk.y / radiusM).normalize()
    }

    const groundM = terrain ? terrainHeightM(r.walk.x, r.walk.y, vantageCfg.terrain.octaves) : 0
    const eyeAboveSphereM = groundM + vantageCfg.eyeHeightM
    tangentFrame(r.standLocal, v.q, v.n, v.side, v.dir)
    r.up.copy(v.n)
    // Camera-centred origin: shift the world so the eye is at (0,0,0); metres and AU then share one float32 scene.
    const radiusUnits = scaleRadiusKm(body.telemetry.radiusKm, 'true', sceneConfig)
    v.focus.set(p[0], p[1], p[2]).addScaledVector(v.n, radiusUnits + eyeAboveSphereM * UNITS_PER_M)

    const earth = sim.positions.get(vantageCfg.earthId)
    const g = r.ground
    g.bodyId = body.id
    g.localUp.copy(r.standLocal)
    g.quaternion.setFromRotationMatrix(r.basis.makeBasis(v.side, v.n, v.dir))
    g.walkX = r.walk.x
    g.walkZ = r.walk.y
    g.eyeAboveSphereM = eyeAboveSphereM
    g.radiusM = radiusM
    g.unitsPerM = UNITS_PER_M
    g.terrain = terrain
    g.sunDir.copy(v.sun)
    if (earth) g.earthDir.set(earth[0] - p[0], earth[1] - p[1], earth[2] - p[2]).normalize()
    sim.ground = g
    // Eclipses: how much of the Sun's disc other bodies hide, seen from the eye (scene units).
    const sunPos = sim.positions.get(rootBody.id)
    const occluders: { vec: number[]; radius: number }[] = []
    for (const b of registry.bodies) {
      const bp = sim.positions.get(b.id)
      if (!bp || b.id === body.id || b.id === rootBody.id) continue
      occluders.push({ vec: [bp[0] - v.focus.x, bp[1] - v.focus.y, bp[2] - v.focus.z], radius: scaleRadiusKm(b.telemetry.radiusKm, 'true', sceneConfig) })
    }
    sim.sunlight = sunPos
      ? sunlightFraction([sunPos[0] - v.focus.x, sunPos[1] - v.focus.y, sunPos[2] - v.focus.z], scaleRadiusKm(rootBody.telemetry.radiusKm, 'true', sceneConfig), occluders)
      : 1
    sim.daylight = daylightFactor(Math.asin(MathUtils.clamp(v.n.dot(v.sun), -1, 1)), Boolean(sceneConfig.skies.bodies[body.id])) * sim.sunlight
  } else if (vt.kind === 'exoplanet' && sim.starView?.up) {
    // Tidally locked and not orbiting here: the ground frame is fixed in the scene.
    const ex = getExoplanet(vt.id)
    const up = sim.starView.up
    v.focus.set(p[0], p[1], p[2])
    if (entering) r.look.copy(sim.starView.starDir)
    localEast(up, v.side)
    v.dir.crossVectors(v.side, up).normalize()
    if (st.fovDeg >= optics.eyepieceBelowFovDeg) walkStep(r, v.side, v.dir, delta)
    r.up.copy(up)
    const g = r.ground
    g.bodyId = vt.id
    g.localUp.copy(up)
    g.quaternion.setFromRotationMatrix(r.basis.makeBasis(v.side, up, v.dir))
    g.walkX = r.walk.x
    g.walkZ = r.walk.y
    g.eyeAboveSphereM = terrainHeightM(r.walk.x, r.walk.y, vantageCfg.terrain.octaves) + vantageCfg.eyeHeightM
    g.radiusM = (ex?.planet.radiusEarth ?? 1) * EARTH_RADIUS_M
    g.unitsPerM = UNITS_PER_M
    g.terrain = true
    // The host star lights the ground; the Sun is one more star in the sky.
    g.sunDir.copy(sim.starView.starDir)
    g.earthDir.copy(sim.starView.sunDir)
    sim.ground = g
    sim.sunlight = 1
    sim.daylight = daylightFactor(Math.asin(MathUtils.clamp(up.dot(sim.starView.starDir), -1, 1)), true) * (ex?.illustrative.visibleLight ?? 1)
  } else {
    v.focus.set(p[0], p[1], p[2])
    r.up.copy(UP)
    sim.ground = null
    sim.daylight = 0
    sim.sunlight = 1
  }
  world?.position.set(-v.focus.x, -v.focus.y, -v.focus.z)

  const pan = readDirectionalPan(r)
  const telescopePan = st.fovDeg < optics.eyepieceBelowFovDeg
  let steerNow = false
  if (scopeSteer.nonce !== r.lastSteerNonce) {
    r.lastSteerNonce = scopeSteer.nonce
    steerNow = true
  } else if ((telescopePan || panInput.x !== 0 || panInput.y !== 0) && (pan.x !== 0 || pan.y !== 0)) {
    if (st.lookTargetId) st.setLookTarget(null)
    const panRad = st.fovDeg * DEG * 0.75 * pan.boost * delta
    rotateLook(r.look, r.up, -pan.x * panRad, pan.y * panRad, vantageCfg.maxPitchDeg * DEG)
  } else if (st.lookTargetId) {
    const d = targetDirection(sim, st.lookTargetId, camera, v.focus, v.dir)
    if (d) {
      if (entering) r.look.copy(d)
      else r.look.lerp(d, k).normalize()
    }
  }
  camera.up.copy(r.up)
  v.off.copy(r.look)
  camera.lookAt(v.off)

  const starHostName = (vt.kind === 'exoplanet' ? getExoplanet(vt.id)?.host.name : getStarVantage(vt.id)?.name) ?? 'Star'
  const aimId = st.lookTargetId
  if (aimId) {
    const dir = targetDirection(sim, aimId, camera, v.focus, v.dir)
    if (dir) {
      let aimName: string
      let radiusUnits = 0
      if (aimId === VANTAGE_STAR_TARGET) {
        aimName = starHostName
        _tmpTargetPos.copy(dir).multiplyScalar(100)
      } else if (aimId.startsWith('craft:')) {
        const cid = aimId.slice('craft:'.length)
        aimName = getCraft(cid)?.name ?? cid
        const bp = sim.positions.get(aimId)
        if (bp) {
          _tmpTargetPos.set((bp[0] ?? 0) - v.focus.x, (bp[1] ?? 0) - v.focus.y, (bp[2] ?? 0) - v.focus.z)
          radiusUnits = craftRadiusUnits(cid, 'true')
        } else _tmpTargetPos.copy(dir).multiplyScalar(100)
      } else {
        const b = getBody(aimId)
        aimName = b.name
        const bp = sim.positions.get(aimId)
        if (bp) {
          _tmpTargetPos.set((bp[0] ?? 0) - v.focus.x, (bp[1] ?? 0) - v.focus.y, (bp[2] ?? 0) - v.focus.z)
          radiusUnits = scaleRadiusKm(b.telemetry.radiusKm, 'true', sceneConfig)
        } else _tmpTargetPos.copy(dir).multiplyScalar(100)
      }
      updateScopeTarget(camera, _tmpTargetPos, aimName, radiusUnits, false)
    } else scopeTarget.visible = false
  } else {
    const nearest = findNearestSkyTarget(sim, v.focus, r.look, vt.kind, vt.id, starHostName)
    if (nearest) {
      r.lastVantageTargetId = nearest.id
      if (steerNow) st.setLookTarget(nearest.id)
      updateScopeTarget(camera, nearest.posRel, nearest.name, nearest.radiusUnits, false)
    } else {
      scopeTarget.visible = false
    }
  }
}
function frameOrbit(camera: Camera, r: Rig, v: Scratch, desired: number, lit: boolean, k: number) {
  if (!r.framing) return
  v.off.copy(camera.position)
  const len = v.off.length() || desired
  const dir = r.framing.dir
  if (dir === 'lit' && lit) {
    // Three-quarter view from the sunlit side, so the terminator is in frame.
    v.side.crossVectors(v.sun, UP).normalize()
    const a = MathUtils.degToRad(cam.litViewAngleDeg)
    v.dir.copy(v.sun).multiplyScalar(Math.cos(a)).addScaledVector(v.side, Math.sin(a)).addScaledVector(UP, cam.litViewElevation).normalize()
  } else if (dir === 'overview') {
    v.dir.set(v.off.x, 0, v.off.z)
    if (v.dir.lengthSq() < 1e-12) v.dir.set(0, 0, 1)
    v.dir.normalize().addScaledVector(UP, OVERVIEW_ELEVATION).normalize()
  } else v.dir.copy(v.off).normalize()

  if (r.framing.snap) {
    camera.position.copy(v.dir).multiplyScalar(desired)
    r.framing = null
  } else {
    // Ease distance in log space: transitions span 6+ orders of magnitude at true scale.
    const nextLen = Math.exp(MathUtils.lerp(Math.log(len), Math.log(desired), k))
    v.off.normalize().lerp(v.dir, k).normalize()
    camera.position.copy(v.off).multiplyScalar(nextLen)
    if (Math.abs(nextLen - desired) < desired * cam.framingSettleRatio && v.off.angleTo(v.dir) < cam.framingSettleAngleRad) {
      r.framing = null
    }
  }
  camera.lookAt(0, 0, 0)
}

const solarDistance = (mode: ScaleMode) => scaleDistanceAu(scaleJump.solarFrameAu, mode, sceneConfig) / Math.sin(MathUtils.degToRad(cam.fovDeg) / 2)

function desiredDistance(
  positions: Map<string, readonly number[]>,
  focusId: string,
  radius: number,
  mode: ScaleMode,
  level: 'planetary' | 'solar' | 'galactic' | 'localGroup' | null,
): number {
  const body = getBody(focusId)
  if (level === 'solar') return solarDistance(mode)
  if (level === 'galactic') return scaleJump.galacticCameraDistancePc * sceneConfig.starfield.unitsPerParsec
  if (level === 'planetary') {
    // Frame the body and its moons.
    const p = positions.get(focusId)
    let farthest = 0
    for (const child of registry.bodies) {
      const c = positions.get(child.id)
      if (child.parentId !== focusId || !c || !p) continue
      farthest = Math.max(farthest, Math.hypot((c[0] ?? 0) - (p[0] ?? 0), (c[1] ?? 0) - (p[1] ?? 0), (c[2] ?? 0) - (p[2] ?? 0)))
    }
    return Math.max(radius * scaleJump.planetaryFrameInRadii, farthest * scaleJump.moonFrameMultiple)
  }
  // Frame the rings too, not just the globe.
  const extent = Math.max(1, (body.render.ring?.outerRadiusKm ?? 0) / body.telemetry.radiusKm)
  return radius * extent * cam.orbitDistanceInRadii
}

const MAJOR_GRAVITY_IDS = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] as const
const _tmpDelta = new Vector3()
const _tmpDir = new Vector3()
const _tmpSide = new Vector3()
const _tmpUp = new Vector3()
const _tmpTargetPos = new Vector3()
const _tmpTargetLook = new Vector3()

function unitsToAu(units: number, mode: ScaleMode): number {
  if (units <= 0) return 0
  if (mode === 'true') return units / (physics.auInKm * sceneConfig.scaleModes.true.unitsPerKm)
  const d = sceneConfig.scaleModes.navigable.distance
  return Math.pow(units / d.unitsPerAuPow, 1 / d.exponent)
}

function unitsToPhysicalKm(
  units: number,
  fromOriginUnits: number,
  mode: ScaleMode,
  intergalactic: boolean,
): number {
  if (units <= 0) return 0
  if (intergalactic) {
    return (units / galaxiesConfig.unitsPerKpc) * physics.kpcInKm
  }
  if (mode === 'true') {
    return units / sceneConfig.scaleModes.true.unitsPerKm
  }
  // Navigable mode is nonlinear r ~ au^exp; compute radial AU span around the camera's solar radius.
  const auA = unitsToAu(Math.max(fromOriginUnits, 1e-6), mode)
  const auB = unitsToAu(Math.max(fromOriginUnits + units, 1e-6), mode)
  return Math.abs(auB - auA) * physics.auInKm
}

function physicalDistanceToBodyKm(
  camWorldPos: Vector3,
  bodyPos: readonly number[],
  bodyRadiusKm: number,
  mode: ScaleMode,
  isSun = false,
): number {
  const dx = camWorldPos.x - (bodyPos[0] ?? 0)
  const dy = camWorldPos.y - (bodyPos[1] ?? 0)
  const dz = camWorldPos.z - (bodyPos[2] ?? 0)
  const distUnits = Math.hypot(dx, dy, dz)
  if (mode === 'true') {
    return Math.max(bodyRadiusKm, distUnits / sceneConfig.scaleModes.true.unitsPerKm)
  }
  const rUnits = Math.max(scaleRadiusKm(bodyRadiusKm, mode, sceneConfig), 1e-9)
  if (isSun && distUnits > rUnits * 2) {
    return Math.max(bodyRadiusKm, unitsToAu(distUnits, mode) * physics.auInKm)
  }
  return Math.max(bodyRadiusKm, (distUnits / rUnits) * bodyRadiusKm)
}

function computeNearestAndGravity(
  camWorldPos: Vector3,
  mode: ScaleMode,
  sim: SimFrame,
  extraBodyId?: string,
) {
  let nearestId = rootBody.id
  let nearestName = rootBody.name
  let nearestDistUnits = Infinity
  let nearestDistKm = 0
  let totalG = 0
  let totalDilation = 0

  const seen = new Set<string>()
  const check = (id: string) => {
    if (seen.has(id)) return
    seen.add(id)
    const p = sim.positions.get(id)
    if (!p) return
    const b = getBody(id)
    const dUnits = Math.hypot(camWorldPos.x - (p[0] ?? 0), camWorldPos.y - (p[1] ?? 0), camWorldPos.z - (p[2] ?? 0))
    const dKm = physicalDistanceToBodyKm(camWorldPos, p, b.telemetry.radiusKm, mode, id === rootBody.id)
    totalG += gravitationalAccelerationMs2(b.telemetry.massKg, dKm, physics.gravitationalConstant)
    totalDilation += timeLossPerYearMs(b.telemetry.massKg, dKm, physics)
    if (dUnits < nearestDistUnits) {
      nearestDistUnits = dUnits
      nearestDistKm = dKm
      nearestId = b.id
      nearestName = b.name
    }
  }

  for (const id of MAJOR_GRAVITY_IDS) check(id)
  if (extraBodyId && registry.bodies.some((b) => b.id === extraBodyId)) check(extraBodyId)

  return { nearestId, nearestName, nearestDistUnits, nearestDistKm, totalG, totalDilation }
}

function nearestGalaxyEntry(lgPos: Vector3) {
  let best = LOCAL_GROUP[0]!
  let bestDist = Infinity
  for (const entry of LOCAL_GROUP) {
    const gx = entry.frame.position.x
    const gy = entry.frame.position.y
    const gz = entry.frame.position.z
    const d = Math.hypot(lgPos.x - gx, lgPos.y - gy, lgPos.z - gz)
    if (d < bestDist) {
      bestDist = d
      best = entry
    }
  }
  return { entry: best, distUnits: bestDist }
}

function freeFlightScaleUnits(ff: FreeFlightState, sim: SimFrame, mode: ScaleMode): number {
  if (ff.intergalactic) {
    const { entry, distUnits } = nearestGalaxyEntry(ff.lgPos)
    return Math.max(distUnits, entry.diameter * 0.35, 0.5 * galaxiesConfig.unitsPerKpc)
  }
  let best = Math.max(ff.pos.length(), 1e-4)
  for (const b of registry.bodies) {
    const p = sim.positions.get(b.id)
    if (!p) continue
    const r = scaleRadiusKm(b.telemetry.radiusKm, mode, sceneConfig)
    const d = Math.hypot(ff.pos.x - (p[0] ?? 0), ff.pos.y - (p[1] ?? 0), ff.pos.z - (p[2] ?? 0))
    best = Math.min(best, Math.max(d, r * 0.65))
  }
  return Math.max(best, ffCfg.minSpeedUnitsPerSec)
}

function updateOrbitNavTelemetry(
  camera: Camera,
  r: Rig,
  delta: number,
  mode: ScaleMode,
  focusId: string,
  intergalactic: boolean,
  sim: SimFrame,
) {
  const safeDelta = Math.max(delta, 1 / 120)
  const sameContext = r.prevFocusId === focusId && r.prevIntergalactic === intergalactic
  if (!sameContext) {
    r.prevCamRel.copy(camera.position)
    r.prevFocusId = focusId
    r.prevIntergalactic = intergalactic
    r.smoothSpeedKmS = 0
  } else {
    _tmpDelta.copy(camera.position).sub(r.prevCamRel)
    const dUnits = _tmpDelta.length()
    r.prevCamRel.copy(camera.position)
    const stepKm = unitsToPhysicalKm(dUnits, camera.position.length(), mode, intergalactic)
    const rawKmS = stepKm / safeDelta
    const decay = 1 - Math.exp(-8 * safeDelta)
    r.smoothSpeedKmS += (rawKmS - r.smoothSpeedKmS) * decay
  }

  navTelemetry.speedKmS = r.smoothSpeedKmS < 1e-3 ? 0 : r.smoothSpeedKmS
  navTelemetry.intergalactic = false

  if (intergalactic) {
    const worldLg = _tmpDelta.copy(sim.localGroupFocus).add(camera.position)
    const { entry, distUnits } = nearestGalaxyEntry(worldLg)
    navTelemetry.regime = 'Intergalactic'
    navTelemetry.nearestId = entry.id
    navTelemetry.nearestKind = 'galaxy'
    navTelemetry.nearestName = entry.name
    navTelemetry.nearestDistanceKm = (distUnits / galaxiesConfig.unitsPerKpc) * physics.kpcInKm
    navTelemetry.gravityMs2 = 0
    navTelemetry.dilationMsPerYr = 0
    return
  }

  const camWorld = _tmpDelta.copy(camera.position)
  const focusPos = sim.positions.get(focusId)
  if (focusPos) {
    camWorld.x += focusPos[0] ?? 0
    camWorld.y += focusPos[1] ?? 0
    camWorld.z += focusPos[2] ?? 0
  }
  const grav = computeNearestAndGravity(camWorld, mode, sim, focusId)
  const sunDistAu = unitsToAu(camWorld.length(), mode)
  navTelemetry.regime = sunDistAu > 100 ? 'Interstellar' : sunDistAu > 0.05 ? 'Solar System' : 'Planetary'
  navTelemetry.nearestId = grav.nearestId
  navTelemetry.nearestKind = 'body'
  navTelemetry.nearestName = grav.nearestName
  navTelemetry.nearestDistanceKm = grav.nearestDistKm
  navTelemetry.gravityMs2 = grav.totalG
  navTelemetry.dilationMsPerYr = grav.totalDilation
}

const FREE_KEYS: Record<string, [number, number, number]> = {
  KeyW: [0, 0, 1],
  ArrowUp: [0, 0, 1],
  KeyS: [0, 0, -1],
  ArrowDown: [0, 0, -1],
  KeyD: [1, 0, 0],
  ArrowRight: [1, 0, 0],
  KeyA: [-1, 0, 0],
  ArrowLeft: [-1, 0, 0],
  KeyE: [0, 1, 0],
  KeyQ: [0, -1, 0],
}

function freeFlightFrame(camera: Camera, sim: SimFrame, r: Rig, v: Scratch, delta: number, reduced: boolean) {
  const st = useSpaceStore.getState()
  const mode = st.scaleMode
  const ff = r.ff
  const safeDelta = Math.max(delta, 1 / 120)
  const world = sim.world.current

  setFov(camera, Math.min(cam.fovDeg, st.fovDeg))
  sim.ground = null
  sim.daylight = 0

  if (!ff.initialized) {
    ff.initialized = true
    ff.warp = null
    ff.vel.set(0, 0, 0)
    ff.lastWarpNonce = freeFlightWarp.nonce
    ff.lastBodyId = st.selectedBodyId
    if (r.lastKey?.startsWith('lg|')) {
      ff.intergalactic = true
      ff.lgPos.copy(sim.localGroupFocus).add(camera.position)
      ff.look.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize()
    } else {
      ff.intergalactic = false
      const focusPos = sim.positions.get(sim.focusId || st.selectedBodyId) ?? [0, 0, 0]
      ff.pos.set((focusPos[0] ?? 0) + camera.position.x, (focusPos[1] ?? 0) + camera.position.y, (focusPos[2] ?? 0) + camera.position.z)
      ff.look.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize()
      if (ff.look.lengthSq() < 1e-8) ff.look.set(0, 0, -1)
    }
  }

  // Trigger smooth autopilot warp if the user clicked a galaxy or body.
  if (freeFlightWarp.nonce !== ff.lastWarpNonce) {
    ff.lastWarpNonce = freeFlightWarp.nonce
    ff.vel.set(0, 0, 0)
    if (freeFlightWarp.kind === 'galaxy') {
      if (!ff.intergalactic) {
        ff.intergalactic = true
        const dir = ff.pos.lengthSq() > 1e-8 ? _tmpDir.copy(ff.pos).normalize() : _tmpDir.set(0, 0.35, 1).normalize()
        ff.lgPos.copy(dir).multiplyScalar(0.05 * galaxiesConfig.unitsPerKpc)
      }
      ff.warp = {
        kind: 'galaxy',
        id: freeFlightWarp.id,
        progress: 0,
        startPos: ff.lgPos.clone(),
        startLook: ff.look.clone(),
      }
    } else {
      if (ff.intergalactic) {
        ff.intergalactic = false
        const targetBody = sim.positions.get(freeFlightWarp.id) ?? [0, 0, 0]
        const offsetUnits = scaleRadiusKm(getBody(freeFlightWarp.id).telemetry.radiusKm, mode, sceneConfig) * cam.orbitDistanceInRadii * 4
        ff.pos.set((targetBody[0] ?? 0) + offsetUnits, (targetBody[1] ?? 0) + offsetUnits * 0.4, (targetBody[2] ?? 0) + offsetUnits)
      }
      ff.warp = {
        kind: 'body',
        id: freeFlightWarp.id,
        progress: 0,
        startPos: ff.pos.clone(),
        startLook: ff.look.clone(),
      }
    }
    ff.lastBodyId = st.selectedBodyId
    navTelemetry.lastImpulseMs = performance.now()
  } else if (st.selectedBodyId !== ff.lastBodyId) {
    ff.lastBodyId = st.selectedBodyId
    if (ff.intergalactic) {
      ff.intergalactic = false
      const targetBody = sim.positions.get(st.selectedBodyId) ?? [0, 0, 0]
      const offsetUnits = scaleRadiusKm(getBody(st.selectedBodyId).telemetry.radiusKm, mode, sceneConfig) * cam.orbitDistanceInRadii * 4
      ff.pos.set((targetBody[0] ?? 0) + offsetUnits, (targetBody[1] ?? 0) + offsetUnits * 0.4, (targetBody[2] ?? 0) + offsetUnits)
    }
    ff.vel.set(0, 0, 0)
    ff.warp = {
      kind: 'body',
      id: st.selectedBodyId,
      progress: 0,
      startPos: ff.pos.clone(),
      startLook: ff.look.clone(),
    }
    navTelemetry.lastImpulseMs = performance.now()
  }

  let speedUnitsPerSec: number

  if (ff.warp) {
    ff.warp.progress = Math.min(1, ff.warp.progress + (reduced ? 1 : safeDelta * 1.15))
    const t = ff.warp.progress
    const ease = 1 - Math.pow(1 - t, 3)

    if (ff.warp.kind === 'galaxy') {
      const entry = LOCAL_GROUP.find((g) => g.id === ff.warp?.id) ?? LOCAL_GROUP[0]!
      const frame = entry.frame
      const standOff = Math.max(entry.diameter * ffCfg.galaxyFocusMultiple * 0.72, 2.5 * galaxiesConfig.unitsPerKpc)
      // Approach along the tilted disc normal so spiral arms read dramatically in 3D.
      _tmpTargetPos.copy(frame.position).addScaledVector(frame.normal, standOff * 0.65).add(new Vector3(standOff * 0.45, standOff * 0.25, standOff * 0.45))
      _tmpTargetLook.copy(frame.position).sub(_tmpTargetPos).normalize()
      _tmpDelta.copy(ff.lgPos)
      ff.lgPos.lerpVectors(ff.warp.startPos, _tmpTargetPos, ease)
      ff.look.lerpVectors(ff.warp.startLook, _tmpTargetLook, ease).normalize()
      speedUnitsPerSec = ff.lgPos.distanceTo(_tmpDelta) / safeDelta
      navTelemetry.lastImpulseMs = performance.now()
    } else {
      const bId = ff.warp.id
      const bp = sim.positions.get(bId) ?? [0, 0, 0]
      const body = registry.bodies.some((b) => b.id === bId) ? getBody(bId) : rootBody
      const radiusUnits = scaleRadiusKm(body.telemetry.radiusKm, mode, sceneConfig)
      const standOff = radiusUnits * cam.orbitDistanceInRadii * Math.max(1, (body.render.ring?.outerRadiusKm ?? 0) / body.telemetry.radiusKm)
      _tmpDir.copy(ff.warp.startPos).sub(new Vector3(bp[0] ?? 0, bp[1] ?? 0, bp[2] ?? 0))
      if (_tmpDir.lengthSq() < 1e-12) _tmpDir.set(0.6, 0.3, 0.7)
      _tmpDir.normalize()
      _tmpTargetPos.set(bp[0] ?? 0, bp[1] ?? 0, bp[2] ?? 0).addScaledVector(_tmpDir, standOff)
      _tmpTargetLook.set(bp[0] ?? 0, bp[1] ?? 0, bp[2] ?? 0).sub(_tmpTargetPos).normalize()
      _tmpDelta.copy(ff.pos)
      ff.pos.lerpVectors(ff.warp.startPos, _tmpTargetPos, ease)
      ff.look.lerpVectors(ff.warp.startLook, _tmpTargetLook, ease).normalize()
      speedUnitsPerSec = ff.pos.distanceTo(_tmpDelta) / safeDelta
      navTelemetry.lastImpulseMs = performance.now()
    }

    if (t >= 1) ff.warp = null
  } else {
    const activeFov = Math.min(cam.fovDeg, st.fovDeg)
    const zoomed = activeFov < cam.fovDeg - 0.1
    const pan = readDirectionalPan(r)
    if (zoomed && (pan.x !== 0 || pan.y !== 0)) {
      const steerRad = activeFov * DEG * 0.75 * pan.boost * safeDelta
      rotateLook(ff.look, UP, -pan.x * steerRad, pan.y * steerRad, vantageCfg.maxPitchDeg * DEG)
    }

    // Keyboard thrust (WASD / Arrows when unzoomed, plus Q & E vertical anytime + Shift turbo).
    let ix = 0
    let iy = 0
    let iz = 0
    for (const code of r.keys) {
      const m = FREE_KEYS[code]
      if (m) {
        if (!zoomed) {
          ix += m[0]
          iz += m[2]
        }
        iy += m[1]
      }
    }
    if (ix || iy || iz) {
      const scaleRef = freeFlightScaleUnits(ff, sim, mode)
      const turbo = r.keys.has('ShiftLeft') || r.keys.has('ShiftRight') ? ffCfg.turboMultiplier : 1
      const thrust = scaleRef * ffCfg.keySpeedFactor * turbo * safeDelta * 3.5
      _tmpSide.crossVectors(ff.look, UP)
      if (_tmpSide.lengthSq() < 1e-8) _tmpSide.set(1, 0, 0)
      _tmpSide.normalize()
      _tmpUp.crossVectors(_tmpSide, ff.look).normalize()
      ff.vel.addScaledVector(ff.look, iz * thrust)
      ff.vel.addScaledVector(_tmpSide, ix * thrust)
      ff.vel.addScaledVector(_tmpUp, iy * thrust)
      navTelemetry.lastImpulseMs = performance.now()
    }

    // Subtle real inverse-square gravity curve inside the Solar System when the gravity grid is enabled.
    if (!ff.intergalactic && st.spacetimeOpen) {
      const grav = computeNearestAndGravity(ff.pos, mode, sim, st.selectedBodyId)
      if (grav.totalG > 0.01) {
        const sunPos = sim.positions.get(rootBody.id)
        const selPos = sim.positions.get(st.selectedBodyId)
        const target = selPos && st.selectedBodyId !== rootBody.id ? selPos : sunPos
        if (target) {
          _tmpDir.set((target[0] ?? 0) - ff.pos.x, (target[1] ?? 0) - ff.pos.y, (target[2] ?? 0) - ff.pos.z)
          const d = _tmpDir.length()
          if (d > 1e-6) {
            const pull = Math.min(grav.totalG * 1e-4, d * 0.08)
            ff.vel.addScaledVector(_tmpDir.normalize(), pull * safeDelta)
          }
        }
      }
    }

    // Integrate velocity with smooth space drag.
    const drag = Math.exp(-ffCfg.damping * safeDelta)
    if (ff.intergalactic) ff.lgPos.addScaledVector(ff.vel, safeDelta)
    else ff.pos.addScaledVector(ff.vel, safeDelta)
    ff.vel.multiplyScalar(drag)
    speedUnitsPerSec = ff.vel.length()
    if (speedUnitsPerSec < ffCfg.minSpeedUnitsPerSec && !(ix || iy || iz)) {
      ff.vel.set(0, 0, 0)
      speedUnitsPerSec = 0
    }
  }

  // Seamless crossing between Solar System / Interstellar and Intergalactic Local Group regimes.
  const triggerUnits = scaleDistanceAu(ffCfg.intergalacticTriggerAu, mode, sceneConfig)
  if (!ff.intergalactic && ff.pos.length() > triggerUnits) {
    ff.intergalactic = true
    _tmpDir.copy(ff.pos).normalize()
    ff.lgPos.copy(_tmpDir).multiplyScalar(0.05 * galaxiesConfig.unitsPerKpc)
    ff.vel.set(0, 0, 0)
  } else if (ff.intergalactic && ff.lgPos.length() < 0.012 * galaxiesConfig.unitsPerKpc && ff.vel.dot(ff.lgPos) < 0) {
    ff.intergalactic = false
    _tmpDir.copy(ff.lgPos).normalize()
    if (_tmpDir.lengthSq() < 1e-8) _tmpDir.set(0, 0, 1)
    ff.pos.copy(_tmpDir).multiplyScalar(triggerUnits * 0.85)
    ff.vel.set(0, 0, 0)
  }

  // Apply floating origin to scene.
  camera.position.set(0, 0, 0)
  camera.up.copy(UP)
  camera.lookAt(ff.look)
  navTelemetry.intergalactic = ff.intergalactic

  if (ff.intergalactic) {
    if (world) world.visible = false
    sim.localGroupFocus.copy(ff.lgPos)
    setNear(camera, cam.near)
    const { entry, distUnits } = nearestGalaxyEntry(ff.lgPos)
    const kmPerUnit = physics.kpcInKm / galaxiesConfig.unitsPerKpc
    const rawKmS = speedUnitsPerSec * kmPerUnit
    r.smoothSpeedKmS += (rawKmS - r.smoothSpeedKmS) * (1 - Math.exp(-10 * safeDelta))
    navTelemetry.speedKmS = r.smoothSpeedKmS < 1e-3 ? 0 : r.smoothSpeedKmS
    navTelemetry.regime = 'Intergalactic'
    navTelemetry.nearestId = entry.id
    navTelemetry.nearestKind = 'galaxy'
    navTelemetry.nearestName = entry.name
    navTelemetry.nearestDistanceKm = distUnits * kmPerUnit
    navTelemetry.gravityMs2 = 0
    navTelemetry.dilationMsPerYr = 0
  } else {
    sim.focusId = st.selectedBodyId
    v.focus.copy(ff.pos)
    if (world) {
      world.visible = true
      world.position.set(-ff.pos.x, -ff.pos.y, -ff.pos.z)
    }
    const grav = computeNearestAndGravity(ff.pos, mode, sim, st.selectedBodyId)
    setNear(camera, Math.min(cam.near, Math.max(grav.nearestDistUnits * cam.nearFractionOfDistance, 1e-12)))
    const rawKmS = unitsToPhysicalKm(speedUnitsPerSec, ff.pos.length(), mode, false)
    r.smoothSpeedKmS += (rawKmS - r.smoothSpeedKmS) * (1 - Math.exp(-10 * safeDelta))
    navTelemetry.speedKmS = r.smoothSpeedKmS < 1e-3 ? 0 : r.smoothSpeedKmS
    const sunDistAu = unitsToAu(ff.pos.length(), mode)
    navTelemetry.regime = sunDistAu > 100 ? 'Interstellar' : sunDistAu > 0.05 ? 'Solar System' : 'Planetary'
    navTelemetry.nearestId = grav.nearestId
    navTelemetry.nearestKind = 'body'
    navTelemetry.nearestName = grav.nearestName
    navTelemetry.nearestDistanceKm = grav.nearestDistKm
    navTelemetry.gravityMs2 = grav.totalG
    navTelemetry.dilationMsPerYr = grav.totalDilation
  }

  // Track angularly nearest landmark in Free Flight for off-screen edge compass and handle C / compass steering.
  const camSpacePos = ff.intergalactic ? ff.lgPos : ff.pos
  const nearest = findNearestSpaceTarget(sim, camSpacePos, ff.look, mode, ff.intergalactic)
  const gEntry = ff.intergalactic ? LOCAL_GROUP.find((g) => g.id === nearest.id) : null
  const farThreshold = gEntry ? gEntry.diameter * ffCfg.galaxyFocusMultiple * 3 : nearest.radiusUnits * cam.orbitDistanceInRadii * 6
  const farOut = nearest.posRel.length() > Math.max(farThreshold, 1e-6)
  if (scopeSteer.nonce !== r.lastSteerNonce) {
    r.lastSteerNonce = scopeSteer.nonce
    if (farOut) {
      freeFlightWarp.kind = ff.intergalactic ? 'galaxy' : 'body'
      freeFlightWarp.id = nearest.id
      freeFlightWarp.nonce += 1
      if (ff.intergalactic) st.setGalaxyFocus(nearest.id)
      else st.select(nearest.id)
    } else if (nearest.posRel.lengthSq() > 1e-8) {
      ff.look.copy(nearest.posRel).normalize()
      camera.lookAt(ff.look)
    }
  }
  updateScopeTarget(camera, nearest.posRel, nearest.name, nearest.radiusUnits, farOut)
}
