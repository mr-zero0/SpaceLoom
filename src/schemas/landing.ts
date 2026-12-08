import { z } from 'zod'

const NonEmpty = z.string().min(1)
const LocalAsset = z.string().startsWith('/')

/** Schema for the minimalistic landing page configuration. */
export const LandingConfigSchema = z.object({
  version: z.literal(1),
  kicker: NonEmpty,
  tagline: NonEmpty,
  subtitle: NonEmpty,
  primaryCtaLabel: NonEmpty,
  secondaryCtaLabel: NonEmpty,
  video: z.object({
    src: LocalAsset,
    poster: LocalAsset,
    label: NonEmpty,
    caption: NonEmpty,
  }),
  stepsHeading: NonEmpty,
  steps: z
    .array(
      z.object({
        index: NonEmpty,
        title: NonEmpty,
        detail: NonEmpty,
      }),
    )
    .min(1),
  featuredHeading: NonEmpty,
  featuredMomentIds: z.array(NonEmpty).min(1),
  dataCredits: z.array(NonEmpty).min(1),
})
