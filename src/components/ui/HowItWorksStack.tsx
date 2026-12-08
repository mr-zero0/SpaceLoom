import { useCallback, useEffect, useState } from 'react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { SpotlightCard } from './primitives/SpotlightCard'

export type StepItem = {
  index: string
  title: string
  detail: string
}

type HowItWorksStackProps = {
  heading: string
  steps: readonly StepItem[]
  intervalMs: number
}

/**
 * Horizontal observatory timeline for "How it works", contrasting cleanly
 * with the 3D DepthCarousel section below.
 */
export function HowItWorksStack({ heading, steps, intervalMs }: HowItWorksStackProps) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const reducedMotion = useReducedMotion()
  const count = steps.length

  const go = useCallback(
    (delta: number) => {
      if (count === 0) return
      setActive((prev) => (prev + delta + count) % count)
    },
    [count],
  )

  useEffect(() => {
    if (reducedMotion || paused || intervalMs <= 0 || count < 2) return
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % count)
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [reducedMotion, paused, intervalMs, count])

  if (count === 0) return null

  return (
    <section
      aria-labelledby="how-it-works-heading"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="border-t border-hairline pt-8"
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 id="how-it-works-heading" className="font-mono text-micro uppercase text-ink-faint">
          {heading}
        </h2>
        <div className="flex items-center gap-2">
          <span className="font-mono text-micro text-signal tabular-nums">
            {String(active + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous step"
            className="hud-button cursor-pointer px-2.5 py-1 font-mono text-xs transition-colors hover:border-hairline-strong"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next step"
            className="hud-button cursor-pointer px-2.5 py-1 font-mono text-xs transition-colors hover:border-hairline-strong"
          >
            →
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3" role="tablist" aria-label="Workflow steps">
        {steps.map((step, i) => {
          const isCurrent = i === active
          return (
            <SpotlightCard
              key={step.index}
              className={`p-0 ${reducedMotion ? '' : 'transition-colors duration-200'} ${
                isCurrent ? 'border-signal/65 bg-panel/95' : 'border-hairline bg-panel/75 hover:border-hairline-strong'
              }`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => setActive(i)}
                className="flex h-full w-full cursor-pointer flex-col justify-between p-4 text-left focus-visible:outline-1 focus-visible:outline-signal"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono text-micro tabular-nums ${isCurrent ? 'text-signal' : 'text-ink-faint'}`}>
                      STEP {step.index}
                    </span>
                    <span className={`h-1.5 w-1.5 rounded-full ${isCurrent ? 'bg-signal' : 'bg-hairline-strong'}`} />
                  </div>
                  <h3 className={`mt-2 text-sm font-semibold ${isCurrent ? 'text-ink' : 'text-ink/85'}`}>{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{step.detail}</p>
                </div>
                <div className="mt-4 h-0.5 w-full overflow-hidden rounded-full bg-hairline">
                  <div
                    className={`h-full bg-signal ${reducedMotion ? '' : 'transition-all duration-300'} ${
                      isCurrent ? 'w-full opacity-90' : 'w-0 opacity-0'
                    }`}
                  />
                </div>
              </button>
            </SpotlightCard>
          )
        })}
      </div>
    </section>
  )
}
