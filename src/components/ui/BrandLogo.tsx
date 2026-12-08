type BrandLogoProps = {
  onClick?: (() => void) | undefined
  labelAsSpan?: boolean
}

/**
 * Animated vector emblem + custom geometric wordmark for SpaceLoom.
 * Orbital motion and light sweep are pure CSS and pause cleanly under `prefers-reduced-motion: reduce`.
 */
export function BrandLogo({ onClick, labelAsSpan = false }: BrandLogoProps = {}) {
  const cls = 'spaceloom-brand group mr-auto flex items-center gap-2.5 select-none'
  const inner = (
    <>
      <svg viewBox="0 0 168 32" fill="none" aria-hidden="true" className="h-7 w-auto shrink-0 overflow-visible">
        <defs>
          <g id="spaceloom-letters" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round">
            {/* S P A C E */}
            <path d="M 48.2 11.8 C 48.2 10.6 46.9 10 45 10 H 43.2 C 41.4 10 40.3 11 40.3 12.5 C 40.3 14.2 41.5 15.1 43.4 15.5 L 45.9 16.1 C 47.8 16.5 48.8 17.5 48.8 19.3 C 48.8 21 47.6 22 45.6 22 H 43 C 41.2 22 40 21.2 40 19.8" />
            <path d="M 53.5 22 V 10 H 58.6 C 60.8 10 62 11.3 62 13.3 C 62 15.3 60.8 16.6 58.6 16.6 H 53.5" />
            <path d="M 65.5 22 L 70 10 L 74.5 22" />
            <path d="M 87.2 11.6 C 86.2 10.5 84.8 10 83.2 10 C 80.5 10 79 12.3 79 16 C 79 19.7 80.5 22 83.2 22 C 84.8 22 86.2 21.5 87.2 20.4" />
            <path d="M 99.2 10 H 91.8 V 22 H 99.2 M 91.8 16 H 97.6" />
            {/* Aerospace L O O M */}
            <path d="M 107.6 10 V 22 H 115" />
            <path d="M 123.5 10 C 126.2 10 128 12.4 128 16 C 128 19.6 126.2 22 123.5 22 C 120.8 22 119 19.6 119 16 C 119 12.4 120.8 10 123.5 10 Z" />
            <path d="M 137 10 C 139.7 10 141.5 12.4 141.5 16 C 141.5 19.6 139.7 22 137 22 C 134.3 22 132.5 19.6 132.5 16 C 132.5 12.4 134.3 10 137 10 Z" />
            <path d="M 146.5 22 V 10 L 153 18.2 L 159.5 10 V 22" />
          </g>

          <linearGradient id="spaceloom-mask-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <mask id="spaceloom-sweep-mask" maskUnits="userSpaceOnUse" x="38" y="8" width="126" height="18">
            <rect className="spaceloom-sweep-rect" x="0" y="8" width="40" height="18" fill="url(#spaceloom-mask-grad)" />
          </mask>

          <clipPath id="spaceloom-back-half">
            <rect x="-24" y="-24" width="48" height="24" />
          </clipPath>
          <clipPath id="spaceloom-front-half">
            <rect x="-24" y="0" width="48" height="24" />
          </clipPath>
        </defs>

        {/* Animated armillary emblem centered at (16, 16) */}
        <g transform="translate(16 16)">
          {/* Cardinal reticle ticks */}
          <g className="spaceloom-reticle" stroke="#8AB8FF" strokeWidth="1.25" strokeLinecap="round">
            <line x1="0" y1="-13.5" x2="0" y2="-11.3" />
            <line x1="0" y1="11.3" x2="0" y2="13.5" />
            <line x1="-13.5" y1="0" x2="-11.3" y2="0" />
            <line x1="11.3" y1="0" x2="13.5" y2="0" />
          </g>

          {/* Outer atlas sphere + meridian + equator */}
          <circle cx="0" cy="0" r="9.6" stroke="#E8EEF8" strokeOpacity="0.88" strokeWidth="1.35" />
          <ellipse cx="0" cy="0" rx="4.4" ry="9.6" stroke="#8AB8FF" strokeOpacity="0.42" strokeWidth="1.1" />
          <line x1="-9.6" y1="0" x2="9.6" y2="0" stroke="#8AB8FF" strokeOpacity="0.25" strokeWidth="0.9" />

          {/* Tilted Keplerian orbit back half + planet occluded behind Sun */}
          <g transform="rotate(-26)">
            <path d="M -13.2 0 A 13.2 4.6 0 0 1 13.2 0" stroke="#8AB8FF" strokeOpacity="0.35" strokeWidth="1.2" />
            <g clipPath="url(#spaceloom-back-half)">
              <g transform="scale(1 0.348485)">
                <g className="spaceloom-orbit-spin">
                  <g transform="translate(13.2 0)">
                    <g className="spaceloom-orbit-counter">
                      <g transform="scale(1 2.869565)">
                        <circle cx="0" cy="0" r="2.1" fill="#6F9FE8" />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>

          {/* Solar core */}
          <circle cx="0" cy="0" r="3" fill="#F5C26B" />
          <circle cx="0" cy="0" r="1.3" fill="#FFE8B8" />

          {/* Tilted Keplerian orbit front half + orbiting vantage planet passing in front */}
          <g transform="rotate(-26)">
            <path d="M 11.8 2 A 13.2 4.6 0 0 1 -11.8 2" stroke="#06080D" strokeWidth="2.7" strokeLinecap="butt" />
            <path d="M 13.2 0 A 13.2 4.6 0 0 1 -13.2 0" stroke="#8AB8FF" strokeWidth="1.35" strokeLinecap="round" />
            <g clipPath="url(#spaceloom-front-half)">
              <g transform="scale(1 0.348485)">
                <g className="spaceloom-orbit-spin">
                  <g transform="translate(13.2 0)">
                    <g className="spaceloom-orbit-counter">
                      <g transform="scale(1 2.869565)">
                        <circle cx="0" cy="0" r="3" fill="#06080D" />
                        <circle cx="0" cy="0" r="2.1" fill="#8AB8FF" />
                        <circle cx="-0.55" cy="-0.55" r="0.65" fill="#E8EEF8" />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>

        {/* Base wordmark + soft periodic light-sweep overlay */}
        <use href="#spaceloom-letters" stroke="#DCE6F5" />
        <g mask="url(#spaceloom-sweep-mask)" className="spaceloom-sweep-layer">
          <use href="#spaceloom-letters" stroke="#9CC3FF" />
        </g>

        {/* Solar amber telemetry pip + subtle telemetry baseline under LOOM */}
        <circle cx="103.4" cy="16" r="1.4" fill="#F5C26B" className="spaceloom-pip" />
        <line x1="107.6" y1="25.5" x2="159.5" y2="25.5" stroke="#8AB8FF" strokeOpacity="0.25" strokeWidth="0.9" />
      </svg>
      {labelAsSpan ? <span className="sr-only">SpaceLoom</span> : <h1 className="sr-only">SpaceLoom</h1>}
    </>
  )
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="SpaceLoom home"
        title="Back to overview"
        className={`${cls} cursor-pointer rounded-panel focus-visible:outline-1 focus-visible:outline-signal`}
      >
        {inner}
      </button>
    )
  }
  return <div className={cls}>{inner}</div>
}
