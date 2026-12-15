import { Button } from 'glisse'
import { aiConfig, landingConfig } from '../../config'
import type { AudienceProfile } from '../../schemas/audienceUi'

type ScrollTelemetryChapterProps = {
  ageTierId: string
  activeProfile: AudienceProfile
  onSelectTier: (id: string) => void
}

const STAT_FORMATTER = new Intl.NumberFormat('en-US')

/** Format a telemetry stat value cleanly for initial/reduced-motion render and JS odometer updates. */
export function formatTelemetryStat(value: number, suffix: string): string {
  return `${STAT_FORMATTER.format(Math.round(value))}${suffix}`
}

/**
 * Chapter 2: Scroll-scrubbed editorial statement, hairline odometer telemetry grid
 * (inspired by landonorris.com/on-track), and inline Audience calibration strip.
 */
export function ScrollTelemetryChapter({ ageTierId, activeProfile, onSelectTier }: ScrollTelemetryChapterProps) {
  const { statement, telemetryStats } = landingConfig.scrollExperience
  const words = statement.split(' ')

  return (
    <section
      data-chapter="02 // TELEMETRY"
      aria-label="Observatory telemetry"
      className="relative border-t border-hairline bg-void/75 px-4 py-20 sm:px-8 sm:py-28 lg:py-36"
    >
      <div className="mx-auto max-w-6xl space-y-16 sm:space-y-24">
        {/* Scroll-scrubbed word-by-word editorial statement */}
        <div className="max-w-4xl space-y-5">
          <div className="flex items-center gap-3 font-mono text-micro uppercase text-signal">
            <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-signal" />
            <span>02 · REAL-TIME EPHEMERIS ENGINE</span>
          </div>
          <p className="text-2xl font-medium leading-[1.22] tracking-[-0.025em] text-ink sm:text-4xl lg:text-[2.75rem]">
            {words.map((word, idx) => (
              <span key={`${word}-${idx}`} className="js-scrub-word inline-block transition-opacity">
                {word}
                {idx < words.length - 1 ? '\u00A0' : ''}
              </span>
            ))}
          </p>
        </div>

        {/* 4-column hairline telemetry odometer grid */}
        <div className="grid grid-cols-1 border-y border-hairline sm:grid-cols-2 lg:grid-cols-4">
          {telemetryStats.map((stat, idx) => (
            <div
              key={stat.label}
              className="js-stat-cell group relative flex flex-col justify-between gap-8 border-b border-hairline px-5 py-7 transition-colors hover:bg-panel/60 sm:border-b-0 sm:border-r sm:last:border-r-0 lg:px-6 lg:py-9"
            >
              {/* Animated SVG micro-reticle in corner */}
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                  0{idx + 1} · {stat.meta}
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 28 28"
                  className="h-6 w-6 text-signal/55 transition-transform duration-500 group-hover:rotate-45 group-hover:text-signal"
                >
                  <circle cx="14" cy="14" r="11" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
                  <circle cx="14" cy="14" r="2.2" fill="currentColor" />
                </svg>
              </div>

              <div className="space-y-2">
                <div
                  data-target={stat.value}
                  data-suffix={stat.suffix}
                  className="js-odometer font-mono text-3xl font-medium tracking-[-0.03em] text-ink tabular-nums sm:text-4xl"
                >
                  {formatTelemetryStat(stat.value, stat.suffix)}
                </div>
                <p className="font-mono text-micro uppercase text-ink-muted">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Inline Audience level selector */}
        <div className="js-reveal-block flex flex-col gap-5 border-b border-hairline pb-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <p className="font-mono text-micro uppercase text-signal">Audience Calibration</p>
            <p className="text-sm text-ink-muted">{activeProfile.summary}</p>
          </div>

          <div role="radiogroup" aria-label="Audience level" className="flex flex-wrap gap-2">
            {aiConfig.tiers.map((t) => (
              <Button
                key={t.id}
                variant={ageTierId === t.id ? 'filled' : 'glass'}
                size="sm"
                role="radio"
                aria-checked={ageTierId === t.id}
                onClick={() => onSelectTier(t.id)}
                className="font-mono text-[10px] uppercase sm:text-micro"
                {...(ageTierId === t.id ? { tint: '#2f66c4' } : {})}
              >
                {t.label} · {t.ages}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
