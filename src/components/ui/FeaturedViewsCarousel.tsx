import { useMemo, useState } from 'react'
import { getBody, getCraft, getExoplanet, getStarVantage, landingConfig } from '../../config'
import { decodeView } from '../../lib/shareState'
import { FlexCarousel, type FlexCarouselItem } from './FlexCarousel'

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
 * Curated moments showcase powered by React Bits <FlexCarousel /> (ogl WebGL2 liquid lens).
 */
export function FeaturedViewsCarousel({ heading, moments, onOpenView }: FeaturedViewsCarouselProps) {
  const [active, setActive] = useState(0)
  const fc = landingConfig.flexCarousel
  const thumbs = landingConfig.momentThumbnails

  const items = useMemo<FlexCarouselItem[]>(
    () =>
      moments.map((m) => ({
        src: thumbs[m.id] ?? '',
        alt: m.title,
        title: m.title,
        subtitle: momentTelemetryBadge(m.view),
      })),
    [moments, thumbs],
  )

  const currentMoment = moments[active] ?? moments[0]
  if (items.length === 0 || !currentMoment) return null

  return (
    <section aria-labelledby="featured-views-heading" className="border-t border-hairline pt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 id="featured-views-heading" className="font-mono text-micro uppercase text-ink-faint">
            {heading}
          </h2>
          <span className="rounded-full border border-hairline liquid-glass-control px-3 py-1 font-mono text-micro text-signal tabular-nums">
            {String(active + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
          </span>
        </div>
        <span className="hidden rounded-full border border-hairline liquid-glass-control px-3 py-1 font-mono text-[10px] uppercase text-ink-faint sm:inline-block">
          Drag or click a side card to center · click centered card to open
        </span>
      </div>

      <div className="relative h-[380px] w-full sm:h-[470px]">
        <FlexCarousel
          items={items}
          preset={fc.preset}
          intro={fc.intro}
          fit={fc.fit}
          cardHeight={fc.cardHeight}
          gap={fc.gap}
          radius={fc.radius}
          squeeze={fc.squeeze}
          focusOnClick={fc.focusOnClick}
          captions={fc.captions}
          captureWheel={fc.captureWheel}
          onChange={(idx) => setActive(idx)}
          onSelect={(idx) => {
            const m = moments[idx]
            if (m) onOpenView(m.view)
          }}
        />
      </div>

      <div className="mx-auto mt-2 flex max-w-xl flex-col items-center gap-3 rounded-panel border border-hairline liquid-glass px-5 py-3.5 text-center">
        <p className="text-xs leading-relaxed text-ink-muted">{currentMoment.blurb}</p>
        <button
          type="button"
          onClick={() => onOpenView(currentMoment.view)}
          className="liquid-glass-signal cursor-pointer rounded-panel border border-signal/60 px-4 py-1.5 font-mono text-micro uppercase text-ink transition-all hover:border-signal focus-visible:outline-1 focus-visible:outline-signal"
        >
          Open {currentMoment.title} →
        </button>
      </div>
    </section>
  )
}
