import { create } from 'zustand'
import { aiConfig, getBody, registry, rootBody, sceneConfig } from '../config'
import { COMPACT_QUERY } from '../hooks/useMediaQuery'
import type { Pov, ScaleJumpLevel, ScaleMode } from '../schemas/scene'
import { anchorAt, simTimeMs, type SimClock } from '../lib/simClock'
import { orbitReset, VANTAGE_STAR_TARGET } from '../components/canvas/simContext'

export type Panel = 'guide' | 'gallery' | 'explore' | null

/** Where the first-person camera stands: on a body, near another star, on an exoplanet, or aboard a spacecraft. */
export type Vantage = {
  kind: 'body' | 'star' | 'craft' | 'exoplanet'
  id: string
  /** Override for how high the target stands above the horizon (Earthrise). */
  elevationDeg?: number
  /** Stand at a fixed place instead (eclipse paths), degrees, east longitude. */
  latDeg?: number
  lonDeg?: number
}

/** Look targets are body ids or `craft:<id>`. */
export const craftKey = (id: string) => `craft:${id}`

type SpaceState = SimClock & {
  selectedBodyId: string
  scaleMode: ScaleMode
  pov: Pov
  scaleJumpLevel: ScaleJumpLevel
  ageTierId: string
  panel: Panel
  fdeOpen: boolean
  sidebarOpen: boolean
  /** Rate to restore when un-pausing. */
  resumeRate: number
  vantage: Vantage
  /** Target the telescope tracks; null once the user looks around by hand. */
  lookTargetId: string | null
  fovDeg: number
  /** Scale mode to restore on leaving first person (first person is always true scale). */
  scaleBeforeVantage: ScaleMode
  galaxyFocusId: string | null
  /** Orbital view around a spacecraft (outside view of its 3D model) instead of a body. */
  craftFocusId: string | null
  /** First person: what was tapped in the sky (identify card). Stars by catalog name. */
  identified: { kind: 'body' | 'star' | 'craft'; id: string } | null
  setIdentified: (v: { kind: 'body' | 'star' | 'craft'; id: string } | null) => void
  /** First person: name planets and bright stars in the sky. */
  showLabels: boolean
  toggleLabels: () => void
  /** Spacetime curvature grid overlay + gravitational deflection in Free Flight. */
  spacetimeOpen: boolean
  toggleSpacetime: () => void
  inspectCraft: (id: string) => void
  select: (id: string) => void
  returnToEarth: () => void
  cycleSelection: (step: 1 | -1) => void
  setScaleMode: (mode: ScaleMode) => void
  setPov: (pov: Pov) => void
  setScaleJumpLevel: (level: ScaleJumpLevel) => void
  setAgeTier: (id: string) => void
  setPanel: (panel: Panel) => void
  toggleFde: () => void
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  setTimeRate: (rate: number) => void
  togglePause: () => void
  jumpTo: (ms: number) => void
  resetToNow: () => void
  setVantage: (v: Vantage) => void
  setLookTarget: (id: string | null) => void
  setFov: (deg: number) => void
  setGalaxyFocus: (id: string | null) => void
}

const ids = registry.bodies.map((b) => b.id)
const now = () => performance.now()
const { optics, vantage: vantageCfg } = sceneConfig

export const hasSurfacePov = (id: string): boolean => getBody(id).kind !== 'star'
export const clampFov = (deg: number) => Math.min(optics.maxFovDeg, Math.max(optics.minFovDeg, deg))
export const hasDebugParam = (search: string): boolean => new URLSearchParams(search).get('debug') === '1'

const TIER_STORAGE_KEY = 'spaceloom.ageTierId'
function readStoredTier(): string {
  try {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(TIER_STORAGE_KEY) : null
    if (saved && aiConfig.tiers.some((t) => t.id === saved)) return saved
  } catch {
    // Private browsing or non-DOM test environment.
  }
  return aiConfig.defaultTierId
}
function writeStoredTier(id: string) {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(TIER_STORAGE_KEY, id)
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

export function defaultLookTarget(v: Vantage): string {
  if (v.kind === 'star') return rootBody.id
  if (v.kind === 'exoplanet') return VANTAGE_STAR_TARGET
  if (v.kind === 'body' && v.id === vantageCfg.earthId) return vantageCfg.earthVantageTargetId
  return vantageCfg.earthId
}

export const useSpaceStore = create<SpaceState>()((set, get) => ({
  ...anchorAt(Date.now(), sceneConfig.time.defaultRate, now()),
  resumeRate: sceneConfig.time.defaultRate,
  selectedBodyId: sceneConfig.camera.initialBodyId,
  scaleMode: 'navigable',
  pov: 'orbital',
  scaleJumpLevel: 'planetary',
  ageTierId: readStoredTier(),
  panel: null,
  fdeOpen: typeof window !== 'undefined' ? hasDebugParam(window.location.search) : false,
  sidebarOpen: typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? !window.matchMedia(COMPACT_QUERY).matches : true,
  vantage: { kind: 'body', id: sceneConfig.vantage.earthId },
  lookTargetId: null,
  fovDeg: optics.eyeFovDeg,
  scaleBeforeVantage: 'navigable',
  galaxyFocusId: null,
  craftFocusId: null,
  identified: null,
  setIdentified: (identified) => set({ identified }),
  showLabels: true,
  toggleLabels: () => set({ showLabels: !get().showLabels }),
  spacetimeOpen: false,
  toggleSpacetime: () => set({ spacetimeOpen: !get().spacetimeOpen }),
  inspectCraft: (id) => {
    const s = get()
    if (s.pov === 'vantage') s.setPov('orbital')
    set({ pov: 'orbital', craftFocusId: id })
  },
  // In first person, picking a body points the telescope at it; in freeFlight, aims smoothly toward it; elsewhere focuses orbital camera.
  select: (id) => {
    const p = get().pov
    if (p === 'vantage') set({ selectedBodyId: id, lookTargetId: id })
    else if (p === 'freeFlight') set({ selectedBodyId: id, galaxyFocusId: null, craftFocusId: null })
    else set({ selectedBodyId: id, pov: 'orbital', craftFocusId: null })
  },
  returnToEarth: () => {
    const s = get()
    orbitReset.nonce += 1
    set({
      selectedBodyId: vantageCfg.earthId,
      pov: 'orbital',
      fovDeg: optics.eyeFovDeg,
      galaxyFocusId: null,
      craftFocusId: null,
      identified: null,
      lookTargetId: null,
      ...(s.pov === 'vantage' ? { scaleMode: s.scaleBeforeVantage } : {}),
    })
  },
  cycleSelection: (step) => {
    const i = ids.indexOf(get().selectedBodyId)
    const next = ids[(i + step + ids.length) % ids.length]
    if (next) get().select(next)
  },
  setScaleMode: (scaleMode) => {
    if (get().pov !== 'vantage') set({ scaleMode })
  },
  setPov: (pov) => {
    const s = get()
    if (pov === s.pov) return
    if (pov === 'vantage') {
      const id = hasSurfacePov(s.selectedBodyId) ? s.selectedBodyId : vantageCfg.earthId
      s.setVantage({ kind: 'body', id })
      return
    }
    set({ pov, craftFocusId: null, ...(s.pov === 'vantage' ? { scaleMode: s.scaleBeforeVantage, fovDeg: optics.eyeFovDeg } : {}) })
  },
  setVantage: (vantage) => {
    if (vantage.kind === 'body' && !hasSurfacePov(vantage.id)) return
    const s = get()
    set({
      vantage,
      pov: 'vantage',
      craftFocusId: null,
      identified: null,
      lookTargetId: defaultLookTarget(vantage),
      scaleBeforeVantage: s.pov === 'vantage' ? s.scaleBeforeVantage : s.scaleMode,
      scaleMode: 'true',
      ...(vantage.kind === 'body' ? { selectedBodyId: vantage.id } : {}),
    })
  },
  setLookTarget: (lookTargetId) => set({ lookTargetId }),
  setFov: (deg) => set({ fovDeg: clampFov(deg) }),
  setScaleJumpLevel: (scaleJumpLevel) => {
    if (get().pov === 'vantage') get().setPov('scaleJump')
    // Picking a level (even the current one) returns the Local Group view to its overview.
    set({ pov: 'scaleJump', scaleJumpLevel, galaxyFocusId: null, craftFocusId: null })
  },
  setGalaxyFocus: (galaxyFocusId) => set({ galaxyFocusId }),
  setAgeTier: (ageTierId) => {
    writeStoredTier(ageTierId)
    set({ ageTierId })
  },
  setPanel: (panel) => set({ panel }),
  toggleFde: () => set({ fdeOpen: !get().fdeOpen }),
  toggleSidebar: () => set({ sidebarOpen: !get().sidebarOpen }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setTimeRate: (rate) => set({ ...anchorAt(simTimeMs(get(), now()), rate, now()), resumeRate: rate === 0 ? get().resumeRate : rate }),
  togglePause: () => {
    const s = get()
    s.setTimeRate(s.timeRate === 0 ? s.resumeRate : 0)
  },
  jumpTo: (ms) => set(anchorAt(ms, get().timeRate, now())),
  resetToNow: () => set(anchorAt(Date.now(), get().timeRate, now())),
}))

export function simDateNow(): Date {
  return new Date(simTimeMs(useSpaceStore.getState(), now()))
}
