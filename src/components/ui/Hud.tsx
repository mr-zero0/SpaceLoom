import { Suspense, lazy, useEffect } from 'react'
import { Button } from 'glisse'
import { HugeiconsIcon } from '@hugeicons/react'
import { AiChat02Icon } from '@hugeicons/core-free-icons'
import { getAudienceProfile, sceneConfig } from '../../config'
import { useSpaceStore } from '../../store/useSpaceStore'
import { ErrorBoundary } from '../ErrorBoundary'
import { BottomDock } from './BottomDock'
import { CraftPanel } from './CraftPanel'
import { TelemetryPanel } from './TelemetryPanel'
import { TopBar } from './TopBar'
import { VantagePanel } from './VantagePanel'
import { PanelSheet } from './primitives/PanelSheet'
import { ScopeCompass } from './ScopeCompass'
import { SpeedHud } from './SpeedHud'
import { TouchWalkPad } from './TouchWalkPad'
import { scopeSteer } from '../canvas/simContext'
import { IdentifyCard } from './IdentifyCard'
import { useCompact } from '../../hooks/useMediaQuery'
import { decodeView } from '../../lib/shareState'
import { applyView } from '../../store/viewActions'

const AiGuideDrawer = lazy(() => import('./AiGuideDrawer'))
const NasaGalleryModal = lazy(() => import('./NasaGalleryModal'))
const FdeInspector = lazy(() => import('./FdeInspector'))
const ExplorePanel = lazy(() => import('./ExplorePanel'))

const panelFailed = (name: string) => (
  <p role="alert" className="pointer-events-auto rounded-panel border border-hairline liquid-glass p-3 text-xs text-ink-muted">
    {name} failed to load. The 3D view still works.
  </p>
)

const TYPING_TARGETS = 'input, textarea, select, [contenteditable="true"], [role="radiogroup"]'

export function Hud({ onHome }: { onHome?: (() => void) | undefined }) {
  const cycle = useSpaceStore((s) => s.cycleSelection)
  const panel = useSpaceStore((s) => s.panel)
  const sidebarOpen = useSpaceStore((s) => s.sidebarOpen)
  const setPanel = useSpaceStore((s) => s.setPanel)
  const fdeOpen = useSpaceStore((s) => s.fdeOpen)
  const pov = useSpaceStore((s) => s.pov)
  const craftFocusId = useSpaceStore((s) => s.craftFocusId)
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const compact = useCompact()
  const { panelTitles, dockLabels } = getAudienceProfile(ageTierId).controls

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const s = useSpaceStore.getState()
        if (s.panel) s.setPanel(null)
        else if (s.fdeOpen) s.toggleFde()
        return
      }
      // Target can be window or document, not only an Element.
      if (e.target instanceof Element && e.target.closest(TYPING_TARGETS)) return
      if (e.key === '[') {
        useSpaceStore.getState().toggleSidebar()
        return
      }
      if ((e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        scopeSteer.nonce += 1
        return
      }
      // In first person, free flight, or zoomed optics, arrow keys steer/pan the view instead of switching bodies.
      const st = useSpaceStore.getState()
      if (st.pov === 'vantage' || st.pov === 'freeFlight' || st.fovDeg < sceneConfig.camera.fovDeg - 0.1) return
      if (e.key === 'ArrowRight') cycle(1)
      else if (e.key === 'ArrowLeft') cycle(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cycle])

  // Shared links: open the view in the URL hash on load and whenever the hash changes.
  useEffect(() => {
    const open = () => {
      const view = decodeView(location.hash)
      if (view) applyView(view)
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])

  return (
    <div className="hud pointer-events-none absolute inset-0 z-hud flex flex-col">
      <TopBar onHome={onHome} />
      <div className="relative flex min-h-0 flex-1 items-end gap-4 p-3 sm:items-start sm:p-6">
        <TouchWalkPad />
        {pov === 'vantage' && <IdentifyCard />}
        <ScopeCompass />
        <SpeedHud />
        {/* On phones the guide drawer takes the space; the details sheet steps aside. */}
        {!(compact && (panel === 'guide' || panel === 'explore')) && (
          <ErrorBoundary label="telemetry" fallback={panelFailed('Telemetry')}>
            <PanelSheet title={pov === 'vantage' ? panelTitles.vantage : craftFocusId ? panelTitles.craft : panelTitles.telemetry}>
              {pov === 'vantage' ? <VantagePanel /> : craftFocusId ? <CraftPanel id={craftFocusId} /> : <TelemetryPanel />}
            </PanelSheet>
          </ErrorBoundary>
        )}
        {fdeOpen && (
          <ErrorBoundary label="fde" fallback={panelFailed('Diagnostics')}>
            <Suspense fallback={null}>
              <FdeInspector />
            </Suspense>
          </ErrorBoundary>
        )}
        {panel === 'explore' && (
          <ErrorBoundary label="explore" fallback={panelFailed('Explore')}>
            <Suspense fallback={null}>
              <ExplorePanel />
            </Suspense>
          </ErrorBoundary>
        )}
        {panel === 'guide' && (
          <ErrorBoundary label="guide" fallback={panelFailed('AI guide')}>
            <Suspense fallback={null}>
              <AiGuideDrawer />
            </Suspense>
          </ErrorBoundary>
        )}
        {panel !== 'guide' && !(compact && (sidebarOpen || panel === 'explore')) && (
          <div className="pointer-events-auto absolute right-3 bottom-3 z-20 sm:right-6 sm:bottom-5">
            <Button
              variant="filled"
              tint="#1e4fa3"
              size="lg"
              aria-label="AI guide"
              title={dockLabels.guideTitle}
              onClick={() => setPanel('guide')}
              icon={
                <span className="relative flex items-center justify-center text-white">
                  <HugeiconsIcon icon={AiChat02Icon} size={19} strokeWidth={1.9} />
                  <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-signal shadow-[0_0_8px_#9cc3ff]" />
                </span>
              }
              className="ai-fab-glow font-mono text-[11px] font-medium tracking-[0.12em] uppercase"
            >
              Ask AI
            </Button>
          </div>
        )}
      </div>
      <BottomDock />
      {panel === 'gallery' && (
        <ErrorBoundary label="gallery" fallback={panelFailed('Mission gallery')}>
          <Suspense fallback={null}>
            <NasaGalleryModal />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  )
}
