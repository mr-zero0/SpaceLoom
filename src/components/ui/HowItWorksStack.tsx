import { useCallback, useEffect, useRef, useState } from 'react'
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

const SWIPE_THRESHOLD_PX = 36

/**
 * React Bits-inspired interactive Card Stack paired with a vertical step rail.
 * Auto-advances calmly when unpaused and stops cleanly under `prefers-reduced-motion`.
 */
export function HowItWorksStack({ heading, steps, intervalMs }: HowItWorksStackProps) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const reducedMotion = useReducedMotion()
  const dragStartX = useRef<number | null>(null)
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

      <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
        {/* Step selector rail */}
        <div role="tablist" aria-label="Workflow steps" className="space-y-2 lg:col-span-5">
          {steps.map((step, i) => {
            const isCurrent = i === active
            return (
              <button
                key={step.index}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => setActive(i)}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-panel border px-3.5 py-3 text-left ${
                  reducedMotion ? '' : 'transition-colors'
                } ${
                  isCurrent
                    ? 'border-signal/60 bg-panel/95 text-ink'
                    : 'border-hairline bg-panel/50 text-ink-muted hover:border-hairline-strong hover:text-ink'
                }`}
              >
                <span className={`font-mono text-micro tabular-nums ${isCurrent ? 'text-signal' : 'text-ink-faint'}`}>{step.index}</span>
                <span className="text-sm font-medium">{step.title}</span>
              </button>
            )
          })}
        </div>

        {/* Layered interactive card deck */}
        <div className="relative min-h-[215px] pb-6 sm:min-h-[225px] lg:col-span-7">
          {steps.map((step, i) => {
            const offset = (i - active + count) % count
            const isFront = offset === 0
            const translateY = offset * 12
            const translateX = offset * 10
            const scale = 1 - offset * 0.035
            const opacity = offset === 0 ? 1 : offset === 1 ? 0.68 : 0.35

            return (
              <div
                key={step.index}
                aria-hidden={!isFront}
                style={{
                  transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`,
                  opacity,
                  zIndex: count - offset,
                  transformOrigin: 'top center',
                }}
                onPointerDown={(e) => {
                  if (isFront) dragStartX.current = e.clientX
                }}
                onPointerUp={(e) => {
                  if (!isFront || dragStartX.current === null) return
                  const dx = e.clientX - dragStartX.current
                  dragStartX.current = null
                  if (Math.abs(dx) >= SWIPE_THRESHOLD_PX) go(dx < 0 ? 1 : -1)
                  else go(1)
                }}
                className={`absolute inset-x-0 top-0 select-none ${isFront ? 'cursor-pointer' : 'pointer-events-none'} ${
                  reducedMotion ? '' : 'transition-all duration-300 ease-out'
                }`}
              >
                <SpotlightCard
                  className={`flex min-h-[190px] flex-col justify-between !bg-panel p-5 sm:p-6 ${
                    isFront ? 'border-hairline-strong' : 'border-hairline'
                  }`}
                >
                  <div className={isFront ? 'opacity-100' : 'opacity-0'}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-micro uppercase text-signal">Step {step.index}</span>
                      <span className="font-mono text-[10px] uppercase text-ink-faint">Click or swipe →</span>
                    </div>
                    <h3 className="mt-2.5 text-lg font-semibold text-ink sm:text-xl">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">{step.detail}</p>
                  </div>
                  <div className={`mt-5 flex items-center gap-1.5 ${isFront ? 'opacity-100' : 'opacity-0'}`}>
                    {steps.map((dot, idx) => (
                      <span
                        key={dot.index}
                        className={`h-1 rounded-full ${reducedMotion ? '' : 'transition-all duration-200'} ${
                          idx === active ? 'w-6 bg-signal' : 'w-2 bg-hairline-strong'
                        }`}
                      />
                    ))}
                  </div>
                </SpotlightCard>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
