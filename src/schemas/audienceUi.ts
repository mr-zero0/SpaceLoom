import { z } from 'zod'

const NonEmpty = z.string().min(1)

export const PhysicalFieldKeySchema = z.enum([
  'radius',
  'mass',
  'gravity',
  'escapeVelocity',
  'rotation',
  'orbit',
  'temperature',
  'tilt',
])
export type PhysicalFieldKey = z.infer<typeof PhysicalFieldKeySchema>

export const AudienceProfileSchema = z.object({
  id: NonEmpty,
  summary: NonEmpty,
  units: z.object({
    distanceMode: z.enum(['km_only', 'km_or_million', 'km_au']),
    starDistanceUnit: z.enum(['ly', 'pc']),
    brightnessMode: z.enum(['words', 'words_and_mag', 'mag']),
    angleMode: z.enum(['words', 'deg_arc']),
    temperatureMode: z.enum(['c_only', 'c_from_k', 'raw']),
    massMode: z.enum(['hidden', 'earth_multiple', 'scientific']),
  }),
  controls: z.object({
    scaleLabels: z.object({ navigable: NonEmpty, true: NonEmpty }),
    scaleTitle: z.object({ navigable: NonEmpty, true: NonEmpty }),
    povLabels: z.object({ orbital: NonEmpty, vantage: NonEmpty, scaleJump: NonEmpty, freeFlight: NonEmpty }),
    povTitle: z.object({ orbital: NonEmpty, vantage: NonEmpty, scaleJump: NonEmpty, freeFlight: NonEmpty }),
    scaleLevelLabels: z.object({
      planetary: NonEmpty,
      solar: NonEmpty,
      galactic: NonEmpty,
      localGroup: NonEmpty,
    }),
    dockLabels: z.object({ explore: NonEmpty, gallery: NonEmpty, galleryCompact: NonEmpty, guideTitle: NonEmpty, spacetime: NonEmpty }),
    panelTitles: z.object({ vantage: NonEmpty, craft: NonEmpty, telemetry: NonEmpty }),
  }),
  telemetry: z.object({
    liveHeading: NonEmpty,
    physicalHeading: NonEmpty,
    showPhysicalFields: z.array(PhysicalFieldKeySchema).min(1),
    showMissions: z.boolean(),
    fromSun: NonEmpty,
    fromEarth: NonEmpty,
    lightTime: NonEmpty,
    speed: NonEmpty,
    radius: NonEmpty,
    mass: NonEmpty,
    gravity: NonEmpty,
    escapeVelocity: NonEmpty,
    rotation: NonEmpty,
    orbit: NonEmpty,
    temperature: NonEmpty,
    tilt: NonEmpty,
    retrogradeTag: NonEmpty,
    missionsLabel: NonEmpty,
    sourceNote: NonEmpty,
  }),
  vantage: z.object({
    heading: NonEmpty,
    earthriseCta: NonEmpty,
    walkHint: NonEmpty,
    skyLabelsLabel: NonEmpty,
    goToHeading: NonEmpty,
    opticsHeading: NonEmpty,
    pointAtHeading: NonEmpty,
    showMagnitudeLimit: z.boolean(),
    showSunSeparation: z.boolean(),
    showIllumination: z.boolean(),
    opticsLabels: z.object({
      eye: NonEmpty,
      binoculars: NonEmpty,
      telescope: NonEmpty,
      observatory: NonEmpty,
      deepSpace: NonEmpty,
      max: NonEmpty,
    }),
    distanceLabel: NonEmpty,
    sizeLabel: NonEmpty,
    brightnessLabel: NonEmpty,
    litLabel: NonEmpty,
    fromSunLabel: NonEmpty,
    controlsHint: NonEmpty,
    craftRideCta: NonEmpty,
    craftOutsideCta: NonEmpty,
    signalTimeLabel: NonEmpty,
    exoplanetSimpleMode: z.boolean(),
  }),
  identify: z.object({
    distance: NonEmpty,
    lightTime: NonEmpty,
    lightLeft: NonEmpty,
    brightness: NonEmpty,
    size: NonEmpty,
    lit: NonEmpty,
    surfaceTemp: NonEmpty,
    launched: NonEmpty,
    pointCta: NonEmpty,
    explainCta: NonEmpty,
  }),
})

export const AudienceUiConfigSchema = z.object({
  version: z.literal(1),
  landingHeading: NonEmpty,
  profiles: z.array(AudienceProfileSchema).min(1),
})

export type AudienceProfile = z.infer<typeof AudienceProfileSchema>
