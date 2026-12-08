import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { ErrorBoundary } from './components/ErrorBoundary'
import { EyepieceFrame } from './components/ui/EyepieceFrame'
import { Hud } from './components/ui/Hud'
import { LandingPage } from './components/ui/LandingPage'
import { EXPLORE_HASH, shouldStartInExplorer } from './lib/entryMode'

const SpaceScene = lazy(() => import('./components/canvas/SpaceScene').then((m) => ({ default: m.SpaceScene })))

const CanvasFallback = (
  <div role="alert" className="grid h-full place-items-center px-6 text-center text-sm text-ink-muted">
    3D view failed to start. This browser may not support WebGL 2.
  </div>
)

export default function App() {
  const [entered, setEntered] = useState(() =>
    typeof window !== 'undefined' ? shouldStartInExplorer(window.location.hash, window.location.search) : false,
  )

  useEffect(() => {
    const sync = () => setEntered(shouldStartInExplorer(window.location.hash, window.location.search))
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  const launchExplorer = useCallback(() => {
    window.location.hash = EXPLORE_HASH
    setEntered(true)
  }, [])

  const openView = useCallback((viewHash: string) => {
    window.location.hash = `#${viewHash}`
    setEntered(true)
  }, [])

  const returnHome = useCallback(() => {
    window.history.pushState(null, '', `${window.location.pathname}${window.location.search}`)
    setEntered(false)
  }, [])

  if (!entered) {
    return <LandingPage onLaunch={launchExplorer} onOpenView={openView} />
  }

  return (
    <main className="fixed inset-0 bg-void text-ink">
      <div className="absolute inset-0 z-canvas">
        <ErrorBoundary label="canvas" fallback={CanvasFallback}>
          <Suspense fallback={null}>
            <SpaceScene />
          </Suspense>
        </ErrorBoundary>
      </div>
      <EyepieceFrame />
      <ErrorBoundary label="hud" fallback={null}>
        <Hud onHome={returnHome} />
      </ErrorBoundary>
    </main>
  )
}
