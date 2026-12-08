import { useState } from 'react'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { AiChat02Icon, Orbit01Icon, Telescope01Icon } from '@hugeicons/core-free-icons'
import { Carousel, type CarouselEffect, type CarouselIndicator, type CarouselItem } from './Carousel'

export type StepIconKey = 'orbit' | 'telescope' | 'ai-chat'

export type HowItWorksStep = {
  readonly index: string
  readonly icon: StepIconKey
  readonly title: string
  readonly detail: string
}

export type HowItWorksCarouselConfig = {
  readonly baseWidth: number
  readonly aspectRatio: number
  readonly effect: CarouselEffect
  readonly indicator: CarouselIndicator
  readonly arrows: boolean
  readonly loop: boolean
  readonly autoplay: boolean
  readonly autoplayDelay: number
  readonly pauseOnHover: boolean
  readonly gap: number
  readonly radius: number
  readonly frame: boolean
}

type HowItWorksStackProps = {
  readonly heading: string
  readonly steps: readonly HowItWorksStep[]
  readonly carousel: HowItWorksCarouselConfig
}

const STEP_ICONS: Record<StepIconKey, IconSvgElement> = {
  orbit: Orbit01Icon,
  telescope: Telescope01Icon,
  'ai-chat': AiChat02Icon,
}

function formatCounter(active: number, total: number): string {
  const current = String(active + 1).padStart(2, '0')
  const count = String(total).padStart(2, '0')
  return `${current} / ${count}`
}

/**
 * Interactive 3-step onboarding rail paired with React Bits' tilt Carousel.
 * Clicking any step on the left rail syncs the Carousel, and dragging, clicking
 * arrows, or letting autoplay advance the Carousel syncs the step rail.
 */
export function HowItWorksStack({ heading, steps, carousel }: HowItWorksStackProps) {
  const [active, setActive] = useState(0)

  if (steps.length === 0) return null

  const items: CarouselItem[] = steps.map((step) => ({
    id: step.index,
    badge: `Step ${step.index}`,
    title: step.title,
    description: step.detail,
    icon: <HugeiconsIcon icon={STEP_ICONS[step.icon]} size={18} strokeWidth={1.8} />,
  }))

  return (
    <section aria-label={heading} className="space-y-5">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
        <h2 className="text-[11px] font-medium tracking-[0.22em] uppercase text-[#7f90aa]">
          {heading}
        </h2>
        <span
          aria-live="polite"
          className="font-mono text-[11px] tracking-[0.18em] text-[#9cc3ff]"
        >
          {formatCounter(active, steps.length)}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:items-center">
        <div role="tablist" aria-label={heading} className="flex flex-col gap-2.5">
          {steps.map((step, index) => {
            const isActive = index === active
            const Icon = STEP_ICONS[step.icon]

            return (
              <button
                key={step.index}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActive(index)}
                className={`group relative flex w-full items-start gap-3.5 rounded-xl border px-4 py-3.5 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9cc3ff]/60 ${
                  isActive
                    ? 'border-[#9cc3ff]/45 bg-[#121a28]'
                    : 'border-white/10 bg-[#0b0f17]/90 hover:border-white/20 hover:bg-[#0e1420]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    isActive
                      ? 'border-[#9cc3ff]/40 bg-[#9cc3ff]/12 text-[#9cc3ff]'
                      : 'border-white/10 bg-white/[0.03] text-[#7f90aa] group-hover:text-[#c7d3e6]'
                  }`}
                >
                  <HugeiconsIcon icon={Icon} size={16} strokeWidth={1.8} />
                </span>

                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium tracking-[-0.01em] text-[#eef2f9]">
                      {step.title}
                    </span>
                    <span
                      className={`font-mono text-[10px] tracking-[0.18em] ${
                        isActive ? 'text-[#9cc3ff]' : 'text-[#5b6b84]'
                      }`}
                    >
                      {step.index}
                    </span>
                  </span>

                  <span
                    className={`line-clamp-1 text-xs leading-relaxed transition-colors ${
                      isActive ? 'text-[#9fb0c8]' : 'text-[#6c7d96]'
                    }`}
                  >
                    {step.detail}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex min-w-0 justify-center lg:justify-end">
          <Carousel
            items={items}
            baseWidth={carousel.baseWidth}
            aspectRatio={carousel.aspectRatio}
            effect={carousel.effect}
            indicator={carousel.indicator}
            arrows={carousel.arrows}
            loop={carousel.loop}
            autoplay={carousel.autoplay}
            autoplayDelay={carousel.autoplayDelay}
            pauseOnHover={carousel.pauseOnHover}
            gap={carousel.gap}
            radius={carousel.radius}
            frame={carousel.frame}
            theme="dark"
            targetIndex={active}
            onChange={setActive}
          />
        </div>
      </div>
    </section>
  )
}
