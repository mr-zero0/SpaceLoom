import { useMemo, useState } from 'react'
import { getBody, getCraft, getExoplanet, getStarVantage, landingConfig } from '../../config'
import { decodeView } from '../../lib/shareState'
import { DepthCarousel, type DepthCarouselItem } from './DepthCarousel'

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
 * 3D perspective showcase for curated moments powered by React Bits <DepthCarousel />.
 */
export function FeaturedViewsCarousel({ heading, moments, onOpenView }: FeaturedViewsCarouselProps) {
  const [active, setActive] = useState(0)
  const dc = landingConfig.depthCarousel
  const thumbs = landingConfig.momentThumbnails

  const items = useMemo<DepthCarouselItem[]>(
    () =>
      moments.map((m) => ({
        id: m.id,
        image: thumbs[m.id] ?? '',
        alt: m.title,
        badge: momentTelemetryBadge(m.view),
        title: m.title,
        blurb: m.blurb,
        actionLabel: 'Open view →',
      })),
    [moments, thumbs],
  )

  if (items.length === 0) return null

  return (
    <section aria-labelledby="featured-views-heading" className="border-t border-hairline pt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 id="featured-views-heading" className="font-mono text-micro uppercase text-ink-faint">
            {heading}
          </h2>
          <span className="font-mono text-micro text-signal tabular-nums">
            {String(active + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase text-ink-faint">Drag, scroll, or click front card to launch</span>
      </div>

      <div className="relative h-[430px] w-full sm:h-[450px]">
        <DepthCarousel
          items={items}
          cardWidth={dc.cardWidth}
          cardHeight={dc.cardHeight}
          radius={dc.radius}
          tint={dc.tint}
          depth={dc.depth}
          spread={dc.spread}
          tilt={dc.tilt}
          tiltDirection={dc.tiltDirection}
          perspective={dc.perspective}
          visibleCards={dc.visibleCards}
          falloff={dc.falloff}
          blur={dc.blur}
          duration={dc.duration}
          ease={dc.ease}
          loop
          onChange={(idx) => setActive(idx)}
          onActivate={(idx) => {
            const m = moments[idx]
            if (m) onOpenView(m.view)
          }}
        />
      </div>
    </section>
  )
}
