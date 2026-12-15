import { useState } from 'react'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { AiChat02Icon, LaptopIcon, Orbit01Icon, SmartPhone01Icon, Telescope01Icon } from '@hugeicons/core-free-icons'
import { landingConfig } from '../../config'
import type { HowItWorksStep, StepIconKey } from './HowItWorksStack'

type ScrollWalkthroughChapterProps = {
  devicePreview: 'laptop' | 'phone'
  videoPaused: boolean
  hoveredPause: boolean
  reducedMotion: boolean
  videoRef: React.RefObject<HTMLVideoElement | null>
  onSelectDevice: (device: 'laptop' | 'phone') => void
  onToggleVideo: () => void
  onVideoEnter: () => void
  onVideoLeave: () => void
  onPlayStateChange: (playing: boolean) => void
}

const STEP_ICONS: Record<StepIconKey, IconSvgElement> = {
  orbit: Orbit01Icon,
  telescope: Telescope01Icon,
  'ai-chat': AiChat02Icon,
}

/**
 * Chapter 3: Scroll-scrubbed Walkthrough device showcase & animated SVG orbital step sequence.
 */
export function ScrollWalkthroughChapter({
  devicePreview,
  videoPaused,
  hoveredPause,
  reducedMotion,
  videoRef,
  onSelectDevice,
  onToggleVideo,
  onVideoEnter,
  onVideoLeave,
  onPlayStateChange,
}: ScrollWalkthroughChapterProps) {
  const [activeStep, setActiveStep] = useState(0)
  const steps: readonly HowItWorksStep[] = landingConfig.steps
  const currentStep = steps[activeStep] ?? steps[0]

  return (
    <section
      id="walkthrough"
      data-chapter="03 // WALKTHROUGH"
      aria-label="Live walkthrough and workflow"
      className="relative border-t border-hairline bg-void/80 px-4 py-20 sm:px-8 sm:py-28 lg:py-36"
    >
      <div className="mx-auto max-w-6xl space-y-20 sm:space-y-28">
        {/* Part A: Scroll-scrubbed Device Stage */}
        <div className="space-y-8">
          <div className="js-reveal-block flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 font-mono text-micro uppercase text-signal">
                <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-signal" />
                <span>03 · {landingConfig.video.label}</span>
                <span className="rounded-full border border-hairline bg-panel px-2 py-0.5 text-[9px] text-ink-faint">
                  {videoPaused ? (hoveredPause ? 'Paused on hover' : 'Paused') : 'Live preview'}
                </span>
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-4xl">
                Built for deep exploration.
              </h2>
            </div>

            <div role="radiogroup" aria-label="Preview device" className="flex items-center gap-1 rounded-full border border-hairline bg-panel p-0.5">
              <button
                type="button"
                role="radio"
                aria-checked={devicePreview === 'laptop'}
                aria-label="Laptop view"
                title="Laptop view"
                onClick={() => onSelectDevice('laptop')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[10px] uppercase transition-colors ${
                  devicePreview === 'laptop' ? 'border border-signal/50 bg-signal/20 text-ink' : 'border border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                <HugeiconsIcon icon={LaptopIcon} size={14} strokeWidth={1.8} />
                <span>Laptop</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={devicePreview === 'phone'}
                aria-label="Phone view"
                title="Phone view"
                onClick={() => onSelectDevice('phone')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[10px] uppercase transition-colors ${
                  devicePreview === 'phone' ? 'border border-signal/50 bg-signal/20 text-ink' : 'border border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                <HugeiconsIcon icon={SmartPhone01Icon} size={14} strokeWidth={1.8} />
                <span>Phone</span>
              </button>
            </div>
          </div>

          <div className="js-walkthrough-stage [perspective:1200px]">
            <div className={devicePreview === 'laptop' ? 'mx-auto w-full max-w-4xl' : 'mx-auto w-64 sm:w-72'}>
              <div
                className={
                  devicePreview === 'laptop'
                    ? 'rounded-t-2xl border border-white/15 bg-panel p-2.5 shadow-2xl sm:p-3.5'
                    : 'rounded-[2.2rem] border-2 border-white/20 bg-panel p-2.5 shadow-2xl'
                }
              >
                {devicePreview === 'laptop' ? (
                  <div className="mb-2 flex items-center justify-center">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full border border-white/15 bg-white/15" />
                  </div>
                ) : (
                  <div className="mx-auto mb-2 flex h-3.5 w-20 items-center justify-end rounded-full border border-white/10 bg-void px-1.5">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-signal/40" />
                  </div>
                )}

                <button
                  type="button"
                  onClick={onToggleVideo}
                  onMouseEnter={onVideoEnter}
                  onMouseLeave={onVideoLeave}
                  aria-label={videoPaused ? 'Play walkthrough video' : 'Pause walkthrough video'}
                  aria-pressed={!videoPaused}
                  className={`group relative block w-full cursor-pointer overflow-hidden border border-white/10 bg-void text-left focus-visible:outline-1 focus-visible:outline-signal ${
                    devicePreview === 'laptop' ? 'aspect-video rounded-[6px]' : 'aspect-[390/844] rounded-[1.5rem]'
                  }`}
                >
                  <video
                    key={devicePreview}
                    ref={videoRef}
                    src={devicePreview === 'laptop' ? landingConfig.video.src : landingConfig.video.phoneSrc}
                    poster={devicePreview === 'laptop' ? landingConfig.video.poster : landingConfig.video.phonePoster}
                    autoPlay={!reducedMotion}
                    muted
                    loop
                    playsInline
                    preload="auto"
                    onPlay={() => onPlayStateChange(true)}
                    onPause={() => onPlayStateChange(false)}
                    aria-label={`SpaceLoom ${devicePreview} walkthrough video`}
                    className="block h-full w-full bg-void object-cover"
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute rounded-panel border px-2.5 py-1 font-mono uppercase transition-opacity ${
                      devicePreview === 'laptop' ? 'right-3 bottom-3 text-[10px]' : 'inset-x-2.5 bottom-2.5 text-center text-[9px]'
                    } ${
                      videoPaused
                        ? 'liquid-glass-signal border-signal/65 text-ink opacity-100'
                        : 'liquid-glass-control border-hairline text-ink-muted opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {hoveredPause
                      ? 'Paused on hover · Leave to play'
                      : videoPaused
                        ? 'Paused · Click to play'
                        : devicePreview === 'laptop'
                          ? 'Hover pauses · Click to toggle'
                          : 'Hover or tap to pause'}
                  </span>
                </button>

                {devicePreview === 'phone' && (
                  <div aria-hidden="true" className="mx-auto mt-2 h-1 w-20 rounded-full bg-white/30" />
                )}
              </div>

              {devicePreview === 'laptop' && (
                <div
                  aria-hidden="true"
                  className="relative mx-auto -mt-px flex h-3.5 w-full items-start justify-center rounded-b-xl border-x border-b border-white/15 bg-gradient-to-b from-[#252b38] to-[#0f131b] shadow-lg sm:w-[104%] sm:-translate-x-[2%]"
                >
                  <span className="h-1 w-16 rounded-b-md bg-black/55" />
                </div>
              )}
            </div>

            <p className="mx-auto mt-5 max-w-2xl text-center font-mono text-xs leading-relaxed text-ink-muted">
              {landingConfig.video.caption}
            </p>
          </div>
        </div>

        {/* Part B: Animated SVG Orbital Trajectory + 3-Step Sequence */}
        <div className="space-y-8 border-t border-hairline pt-12">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-mono text-micro uppercase text-ink-faint">{landingConfig.stepsHeading}</h3>
            <span className="font-mono text-micro tabular-nums text-signal">
              {String(activeStep + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}
            </span>
          </div>

          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="relative lg:col-span-5">
              {/* Vertical SVG trajectory line scrubbed by scroll */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 320"
                preserveAspectRatio="none"
                className="pointer-events-none absolute top-4 bottom-4 left-4 hidden h-[calc(100%-2rem)] w-6 sm:block"
              >
                <line x1="12" y1="0" x2="12" y2="320" stroke="rgb(255 255 255 / 0.12)" strokeWidth="1" strokeDasharray="4 5" />
                <line
                  x1="12"
                  y1="0"
                  x2="12"
                  y2="320"
                  stroke="#9cc3ff"
                  strokeWidth="1.5"
                  className="js-orbit-draw"
                  pathLength={1}
                  strokeDasharray="1"
                  strokeDashoffset="0"
                />
              </svg>

              <div role="tablist" aria-label={landingConfig.stepsHeading} className="space-y-4 sm:pl-12">
                {steps.map((step, index) => {
                  const isActive = index === activeStep
                  const Icon = STEP_ICONS[step.icon]
                  return (
                    <button
                      key={step.index}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveStep(index)}
                      className={`js-step-row group relative flex w-full cursor-pointer items-start gap-4 border-b border-hairline py-5 text-left transition-colors focus-visible:outline-1 focus-visible:outline-signal ${
                        isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isActive ? 'border-signal bg-signal/15 text-signal' : 'border-hairline text-ink-faint group-hover:border-hairline-strong'
                        }`}
                      >
                        <HugeiconsIcon icon={Icon} size={16} strokeWidth={1.8} />
                      </span>
                      <span className="min-w-0 flex-1 space-y-1.5">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-base font-medium tracking-tight text-ink sm:text-lg">{step.title}</span>
                          <span className={`font-mono text-micro tabular-nums ${isActive ? 'text-signal' : 'text-ink-faint'}`}>
                            {step.index}
                          </span>
                        </span>
                        <span className="block text-xs leading-relaxed text-ink-muted sm:text-sm">{step.detail}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {currentStep && (
              <div className="js-step-preview lg:col-span-7">
                <div className="relative overflow-hidden rounded-panel border border-hairline bg-panel">
                  <img
                    key={currentStep.image}
                    src={currentStep.image}
                    alt={currentStep.imageAlt}
                    className="aspect-[16/10] w-full object-cover transition-transform duration-700"
                  />
                  <div className="flex items-center justify-between gap-3 border-t border-hairline bg-void/90 px-4 py-3">
                    <span className="font-mono text-micro uppercase text-signal">Step {currentStep.index}</span>
                    <span className="truncate font-mono text-micro text-ink-muted">{currentStep.title}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
