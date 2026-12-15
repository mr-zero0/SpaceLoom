import { Button } from 'glisse'
import { HugeiconsIcon } from '@hugeicons/react'
import { GithubIcon } from '@hugeicons/core-free-icons'
import { landingConfig } from '../../config'
import { momentTelemetryBadge } from '../../lib/momentBadge'
import type { MomentItem } from './FeaturedViewsCarousel'

type ScrollMomentsChapterProps = {
  moments: readonly MomentItem[]
  onOpenView: (viewHash: string) => void
  onLaunch: () => void
}

/**
 * Chapter 4: Scroll-driven horizontal moment track (desktop pinned scrub, mobile snap rail),
 * oversized closing editorial statement, and minimal observatory footer.
 */
export function ScrollMomentsChapter({ moments, onOpenView, onLaunch }: ScrollMomentsChapterProps) {
  const thumbs = landingConfig.momentThumbnails
  const { closingHeadline, closingSubline } = landingConfig.scrollExperience

  return (
    <>
      <section
        data-chapter="04 // MOMENTS"
        aria-labelledby="featured-views-heading"
        className="js-moments-pin relative border-t border-hairline bg-void/85 py-16 sm:py-24 lg:flex lg:min-h-screen lg:flex-col lg:justify-center lg:overflow-hidden lg:py-16"
      >
        <div className="mx-auto mb-8 w-full max-w-6xl px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 font-mono text-micro uppercase text-signal">
                <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-signal" />
                <span>04 · {landingConfig.featuredHeading}</span>
              </div>
              <h2 id="featured-views-heading" className="text-2xl font-semibold tracking-tight text-ink sm:text-4xl">
                Jump straight into orbit or twilight.
              </h2>
            </div>

            <div className="flex items-center gap-3 font-mono text-micro uppercase text-ink-faint">
              <span className="hidden lg:inline">Keep scrolling to glide across views</span>
              <span className="lg:hidden">Swipe to explore views</span>
              <span className="rounded-full border border-hairline px-2.5 py-0.5 text-signal tabular-nums">
                {String(moments.length).padStart(2, '0')} VIEWS
              </span>
            </div>
          </div>
        </div>

        {/* Horizontal scroll track (GSAP x-scrubbed on >=1024px, touch-snap on smaller screens) */}
        <div className="js-moments-viewport w-full overflow-x-auto px-4 no-scrollbar sm:px-8 lg:overflow-visible lg:px-0">
          <div className="js-moments-track flex snap-x snap-mandatory gap-5 lg:w-max lg:snap-none lg:gap-8 lg:px-12">
            {moments.map((m, idx) => {
              const badge = momentTelemetryBadge(m.view)
              const imgSrc = thumbs[m.id] ?? ''
              return (
                <article
                  key={m.id}
                  className="js-moment-card group relative flex w-[82vw] max-w-[440px] shrink-0 snap-center flex-col overflow-hidden rounded-panel border border-hairline bg-panel transition-colors hover:border-signal/60 sm:w-[64vw] lg:w-[34vw] lg:max-w-[500px]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenView(m.view)}
                    className="flex flex-1 cursor-pointer flex-col text-left focus-visible:outline-1 focus-visible:outline-signal"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-void">
                      {imgSrc && (
                        <img
                          src={imgSrc}
                          alt={m.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-panel via-transparent to-transparent opacity-80" />
                      <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
                        <span className="rounded-full border border-hairline bg-void/75 px-2.5 py-1 font-mono text-[10px] uppercase text-signal">
                          {badge}
                        </span>
                        <span className="font-mono text-[10px] tabular-nums text-ink-faint">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                      <div className="space-y-2">
                        <h3 className="text-lg font-semibold tracking-tight text-ink sm:text-xl">{m.title}</h3>
                        <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">{m.blurb}</p>
                      </div>
                      <div className="flex items-center justify-between border-t border-hairline pt-3 font-mono text-micro uppercase text-signal">
                        <span>Open in 3D</span>
                        <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
                          →
                        </span>
                      </div>
                    </div>
                  </button>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* Closing Editorial Statement */}
      <section
        data-chapter="05 // LAUNCH"
        aria-label="Launch SpaceLoom"
        className="relative border-t border-hairline bg-void/70 px-4 py-24 sm:px-8 sm:py-36"
      >
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-10 lg:flex-row lg:items-end">
          <div className="js-closing-block space-y-4">
            <p className="font-mono text-micro uppercase text-signal">{closingSubline}</p>
            <h2 className="text-[clamp(2.75rem,7.5vw,6.25rem)] font-semibold leading-[0.9] tracking-[-0.04em] text-ink">
              {closingHeadline}
            </h2>
          </div>

          <Button variant="filled" tint="#2f66c4" size="lg" onClick={onLaunch} className="shrink-0 font-medium">
            {landingConfig.primaryCtaLabel} →
          </Button>
        </div>
      </section>

      <footer className="relative z-10 border-t border-hairline bg-void/90 px-4 py-6 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 font-mono text-micro text-ink-faint sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="shrink-0">SpaceLoom · {landingConfig.tagline}</span>
            <a
              href={landingConfig.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-ink-muted transition-colors hover:text-ink focus-visible:text-ink"
            >
              <HugeiconsIcon icon={GithubIcon} size={15} strokeWidth={1.8} />
              <span>{landingConfig.repoLabel}</span>
            </a>
          </div>
          <span>{landingConfig.dataCredits.join(' · ')}</span>
        </div>
      </footer>
    </>
  )
}
