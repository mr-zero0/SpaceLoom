import { useState } from 'react'
import { Glass } from 'glisse'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { AiChat02Icon, Orbit01Icon, Telescope01Icon } from '@hugeicons/core-free-icons'
import { Carousel, type CarouselEffect, type CarouselIndicator, type CarouselItem } from './Carousel'

export type StepIconKey = 'orbit' | 'telescope' | 'ai-chat'

export type HowItWorksStep = {
  readonly index: string
  readonly icon: StepIconKey
  readonly title: string
  readonly detail: string
  readonly image: string
  readonly imageAlt: string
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
    image: step.image,
    alt: step.imageAlt,
    icon: <HugeiconsIcon icon={STEP_ICONS[step.icon]} size={18} strokeWidth={1.8} />,
  }))

  return (
    <section aria-label={heading} className="space-y-5 border-t border-hairline pt-8">
      <div className="flex items-center justify-between gap-4 border-b border-hairline pb-3">
        <h2 className="font-mono text-micro uppercase text-ink-faint">{heading}</h2>
        <Glass variant="clear" className="rounded-full border border-hairline px-3 py-1">
          <span aria-live="polite" className="font-mono text-[11px] tracking-[0.18em] text-signal tabular-nums">
            {formatCounter(active, steps.length)}
          </span>
        </Glass>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:items-center">
        <div role="tablist" aria-label={heading} className="flex flex-col gap-3">
          {steps.map((step, index) => {
            const isActive = index === active
            const Icon = STEP_ICONS[step.icon]

            return (
              <Glass
                key={step.index}
                variant={isActive ? 'regular' : 'clear'}
                interactive
                className={`rounded-panel border transition-colors duration-200 ${
                  isActive ? 'border-signal/55' : 'border-hairline hover:border-hairline-strong'
                }`}
                {...(isActive ? { tint: '#152542' } : {})}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActive(index)}
                  className="group relative flex w-full cursor-pointer items-start gap-3.5 rounded-panel px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
                >
                  <Glass
                    variant={isActive ? 'regular' : 'clear'}
                    aria-hidden="true"
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                      isActive ? 'border-signal/55 text-signal' : 'border-hairline text-ink-muted group-hover:text-ink'
                    }`}
                    {...(isActive ? { tint: '#234680' } : {})}
                  >
                    <HugeiconsIcon icon={Icon} size={16} strokeWidth={1.8} />
                  </Glass>

                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium tracking-[-0.01em] text-ink">{step.title}</span>
                      <span className={`font-mono text-[10px] tracking-[0.18em] ${isActive ? 'text-signal' : 'text-ink-faint'}`}>
                        {step.index}
                      </span>
                    </span>

                    <span className={`line-clamp-1 text-xs leading-relaxed transition-colors ${isActive ? 'text-ink-muted' : 'text-ink-faint'}`}>
                      {step.detail}
                    </span>
                  </span>
                </button>
              </Glass>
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
