import { aiConfig, audienceUiConfig, getAudienceProfile, landingConfig, momentsConfig } from '../../config'
import { useSpaceStore } from '../../store/useSpaceStore'
import { BrandLogo } from './BrandLogo'
import { ObservatoryBackdrop } from './ObservatoryBackdrop'
import { SpotlightCard } from './primitives/SpotlightCard'

type LandingPageProps = {
  onLaunch: () => void
  onOpenView: (viewHash: string) => void
}

/** Minimalistic observatory overview shown at `/` before launching the 3D WebGL scene. */
export function LandingPage({ onLaunch, onOpenView }: LandingPageProps) {
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const setAgeTier = useSpaceStore((s) => s.setAgeTier)
  const activeProfile = getAudienceProfile(ageTierId)
  const featuredMoments = landingConfig.featuredMomentIds
    .map((id) => momentsConfig.moments.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))

  return (
    <div className="relative min-h-full bg-void text-ink flex flex-col">
      <ObservatoryBackdrop />
      <header className="relative z-10 border-b border-hairline bg-void/85 px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <BrandLogo labelAsSpan />
          <span className="hidden font-mono text-micro uppercase text-ink-faint sm:inline">{landingConfig.tagline}</span>
          <button
            type="button"
            onClick={onLaunch}
            className="cursor-pointer rounded-panel border border-signal/55 bg-signal/15 px-3.5 py-1.5 font-mono text-micro uppercase text-ink transition-colors hover:border-signal hover:bg-signal/25 focus-visible:outline-1 focus-visible:outline-signal"
          >
            {landingConfig.primaryCtaLabel}
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:space-y-12 sm:px-8 sm:py-12">
        <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-5">
            <p className="font-mono text-micro uppercase text-signal">{landingConfig.kicker}</p>
            <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{landingConfig.tagline}</h1>
            <p className="text-sm leading-relaxed text-ink-muted sm:text-base">{landingConfig.subtitle}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onLaunch}
                className="cursor-pointer rounded-panel border border-signal/65 bg-signal/20 px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-signal hover:bg-signal/30 focus-visible:outline-1 focus-visible:outline-signal"
              >
                {landingConfig.primaryCtaLabel} →
              </button>
              <a
                href="#walkthrough"
                onClick={(e) => {
                  e.preventDefault()
                  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
                  document.getElementById('walkthrough')?.scrollIntoView({ behavior })
                }}
                className="hud-button text-sm transition-colors hover:border-hairline-strong"
              >
                {landingConfig.secondaryCtaLabel}
              </a>
            </div>
            <div className="rounded-panel border border-hairline bg-panel/90 p-3">
              <p className="font-mono text-micro uppercase text-ink-faint">{audienceUiConfig.landingHeading}</p>
              <div role="radiogroup" aria-label="Audience level" className="mt-2 flex flex-wrap gap-1.5">
                {aiConfig.tiers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={ageTierId === t.id}
                    onClick={() => setAgeTier(t.id)}
                    className={`cursor-pointer rounded-panel border px-2.5 py-1 font-mono text-micro uppercase ${
                      ageTierId === t.id
                        ? 'border-signal bg-signal/15 text-ink'
                        : 'border-hairline text-ink-muted hover:border-hairline-strong hover:text-ink'
                    }`}
                  >
                    {t.label} · {t.ages}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-muted">{activeProfile.summary}</p>
            </div>
          </div>

          <div id="walkthrough" className="overflow-hidden rounded-panel border border-hairline bg-panel/95 lg:col-span-7">
            <video
              src={landingConfig.video.src}
              poster={landingConfig.video.poster}
              controls
              playsInline
              preload="metadata"
              aria-label="SpaceLoom walkthrough video"
              className="block aspect-video w-full bg-void object-cover"
            />
            <div className="flex flex-col gap-1 border-t border-hairline px-3.5 py-2.5">
              <span className="font-mono text-micro uppercase text-signal">{landingConfig.video.label}</span>
              <span className="text-xs leading-relaxed text-ink-muted">{landingConfig.video.caption}</span>
            </div>
          </div>
        </section>

        <section aria-labelledby="how-it-works-heading" className="border-t border-hairline pt-8">
          <h2 id="how-it-works-heading" className="mb-4 font-mono text-micro uppercase text-ink-faint">
            {landingConfig.stepsHeading}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {landingConfig.steps.map((step) => (
              <SpotlightCard key={step.index} className="p-4">
                <span className="font-mono text-micro text-signal tabular-nums">{step.index}</span>
                <h3 className="mt-1.5 text-sm font-semibold text-ink">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{step.detail}</p>
              </SpotlightCard>
            ))}
          </div>
        </section>

        <section aria-labelledby="featured-views-heading" className="border-t border-hairline pt-8">
          <h2 id="featured-views-heading" className="mb-4 font-mono text-micro uppercase text-ink-faint">
            {landingConfig.featuredHeading}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {featuredMoments.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onOpenView(m.view)}
                className="group flex cursor-pointer flex-col justify-between rounded-panel border border-hairline bg-panel/90 p-4 text-left transition-colors hover:border-hairline-strong hover:bg-panel focus-visible:border-signal focus-visible:outline-none"
              >
                <div>
                  <span className="block text-sm font-semibold text-ink group-hover:text-signal">{m.title}</span>
                  <span className="mt-1.5 block text-xs leading-relaxed text-ink-muted">{m.blurb}</span>
                </div>
                <span className="mt-3 block font-mono text-micro uppercase text-ink-faint group-hover:text-signal">Open view →</span>
              </button>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-hairline bg-void/80 px-4 py-5 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 font-mono text-micro text-ink-faint sm:flex-row sm:items-center sm:justify-between">
          <span className="shrink-0">SpaceLoom · {landingConfig.tagline}</span>
          <span>{landingConfig.dataCredits.join(' · ')}</span>
        </div>
      </footer>
    </div>
  )
}
