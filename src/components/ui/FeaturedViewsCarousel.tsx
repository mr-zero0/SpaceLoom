import { useCallback, useEffect, useRef, useState } from 'react'
import { getBody, getCraft, getExoplanet, getStarVantage } from '../../config'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { decodeView } from '../../lib/shareState'
import { SpotlightCard } from './primitives/SpotlightCard'

export type MomentItem = {
  id: string
  title: string
  blurb: string
  view: string
}

type FeaturedViewsCarouselProps = {
  heading: string
  moments: readonly MomentItem[]
  onOpenView: (viewHash: string) => void
}

const dateBadgeFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })

/** Builds a concise telemetry tag directly from the encoded view hash (zero hardcoding). */
function momentTelemetryBadge(viewHash: string): string {
  const v = decodeView(viewHash)
  if (!v?.vantage) return 'CURATED VIEW'
  const { kind, id } = v.vantage
  const place =
    kind === 'body'
      ? getBody(id).name
      : kind === 'craft'
        ? (getCraft(id)?.name ?? id)
        : kind === 'star'
          ? (getStarVantage(id)?.name ?? id)
          : (getExoplanet(id)?.name ?? id)
  const parts = [place.toUpperCase()]
  if (v.dateMs !== undefined) parts.push(dateBadgeFmt.format(new Date(v.dateMs)).toUpperCase())
  if (v.fovDeg !== undefined) parts.push(`${v.fovDeg}° FOV`)
  return parts.join(' · ')
}

/**
 * Horizontal snap-scroll showcase carousel for curated moments.
 * Contrasts cleanly with the stacked card deck in HowItWorksStack.
 */
export function FeaturedViewsCarousel({ heading, moments, onOpenView }: FeaturedViewsCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const reducedMotion = useReducedMotion()
  const count = moments.length

  const syncActive = useCallback(() => {
    const el = trackRef.current
    if (!el || count === 0) return
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) {
      setActive(count - 1)
      return
    }
    let bestIdx = 0
    let bestDist = Infinity
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement | undefined
      if (!child) continue
      const d = Math.abs(child.offsetLeft - el.scrollLeft)
      if (d < bestDist) {
        bestDist = d
        bestIdx = i
      }
    }
    setActive(bestIdx)
  }, [count])

  useEffect(() => {
    window.addEventListener('resize', syncActive)
    return () => window.removeEventListener('resize', syncActive)
  }, [syncActive])

  const scrollToIndex = (index: number) => {
    const el = trackRef.current
    if (!el) return
    const clamped = Math.min(count - 1, Math.max(0, index))
    const card = el.children[clamped] as HTMLElement | undefined
    if (card) {
      el.scrollTo({
        left: card.offsetLeft,
        behavior: reducedMotion ? 'auto' : 'smooth',
      })
    }
    setActive(clamped)
  }

  if (count === 0) return null

  return (
    <section aria-labelledby="featured-views-heading" className="border-t border-hairline pt-8">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 id="featured-views-heading" className="font-mono text-micro uppercase text-ink-faint">
            {heading}
          </h2>
          <span className="font-mono text-micro text-signal tabular-nums">
            {String(active + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollToIndex(active - 1)}
            disabled={active === 0}
            aria-label="Scroll featured views left"
            className="hud-button cursor-pointer px-2.5 py-1 font-mono text-xs transition-colors hover:border-hairline-strong disabled:cursor-default disabled:opacity-35"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => scrollToIndex(active + 1)}
            disabled={active >= count - 1}
            aria-label="Scroll featured views right"
            className="hud-button cursor-pointer px-2.5 py-1 font-mono text-xs transition-colors hover:border-hairline-strong disabled:cursor-default disabled:opacity-35"
          >
            →
          </button>
        </div>
      </div>

      <div className="relative">
        <div
          ref={trackRef}
          onScroll={syncActive}
          className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {moments.map((m, idx) => (
            <SpotlightCard
              key={m.id}
              className="group flex w-[82vw] shrink-0 snap-start flex-col justify-between bg-panel/90 p-0 sm:w-[330px]"
            >
              <button
                type="button"
                onClick={() => onOpenView(m.view)}
                className="flex h-full w-full cursor-pointer flex-col justify-between p-4 text-left focus-visible:outline-1 focus-visible:outline-signal"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[10px] uppercase text-signal">{momentTelemetryBadge(m.view)}</span>
                    <span className="shrink-0 font-mono text-[10px] text-ink-faint tabular-nums">#{String(idx + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-ink group-hover:text-signal">{m.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{m.blurb}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-hairline pt-2.5">
                  <span className="font-mono text-[10px] uppercase text-ink-faint">First-person vantage</span>
                  <span className="font-mono text-micro uppercase text-ink-muted group-hover:text-signal">Open view →</span>
                </div>
              </button>
            </SpotlightCard>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-1.5" role="tablist" aria-label="Featured view pages">
        {moments.map((m, idx) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={idx === active}
            aria-label={`Jump to ${m.title}`}
            onClick={() => scrollToIndex(idx)}
            className={`h-1.5 cursor-pointer rounded-full ${reducedMotion ? '' : 'transition-all duration-200'} ${
              idx === active ? 'w-7 bg-signal' : 'w-2.5 bg-hairline-strong hover:bg-ink-muted'
            }`}
          />
        ))}
      </div>
    </section>
  )
}
