type BrandLogoProps = {
  onClick?: (() => void) | undefined
  labelAsSpan?: boolean
}

/**
 * Animated vector emblem + custom geometric wordmark for UniAtlas.
 * Orbital motion and light sweep are pure CSS and pause cleanly under `prefers-reduced-motion: reduce`.
 */
export function BrandLogo({ onClick, labelAsSpan = false }: BrandLogoProps = {}) {
  const cls = 'uniatlas-brand group mr-auto flex items-center gap-2.5 select-none'
  const inner = (
    <>
      <svg viewBox="0 0 156 32" fill="none" aria-hidden="true" className="h-7 w-auto shrink-0 overflow-visible">
        <defs>
          <g id="uniatlas-letters" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round">
            {/* U N I */}
            <path d="M 40 10 V 18.2 A 4.5 3.8 0 0 0 49 18.2 V 10" />
            <path d="M 54.5 22 V 10 L 63.5 22 V 10" />
            <path d="M 69 10 V 22" />
            {/* Aerospace chevron A T L A S */}
            <path d="M 80.5 22 L 85.5 10 L 90.5 22" />
            <path d="M 95 10 H 104 M 99.5 10 V 22" />
            <path d="M 108.5 10 V 22 H 116.5" />
            <path d="M 120.5 22 L 125.5 10 L 130.5 22" />
            <path d="M 144.5 12 C 144.5 10.7 143.2 10 141.2 10 H 139.2 C 137.4 10 136.4 11 136.4 12.6 C 136.4 14.3 137.6 15.2 139.5 15.6 L 142.1 16.2 C 144 16.6 145.2 17.6 145.2 19.4 C 145.2 21 144 22 142 22 H 139.2 C 137.4 22 136.2 21.2 136.2 19.8" />
          </g>

          <linearGradient id="uniatlas-mask-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <mask id="uniatlas-sweep-mask" maskUnits="userSpaceOnUse" x="38" y="8" width="112" height="18">
            <rect className="uniatlas-sweep-rect" x="0" y="8" width="40" height="18" fill="url(#uniatlas-mask-grad)" />
          </mask>

          <clipPath id="uniatlas-back-half">
            <rect x="-24" y="-24" width="48" height="24" />
          </clipPath>
          <clipPath id="uniatlas-front-half">
            <rect x="-24" y="0" width="48" height="24" />
          </clipPath>
        </defs>

        {/* Animated armillary emblem centered at (16, 16) */}
        <g transform="translate(16 16)">
          {/* Cardinal reticle ticks */}
          <g className="uniatlas-reticle" stroke="#8AB8FF" strokeWidth="1.25" strokeLinecap="round">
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
            <g clipPath="url(#uniatlas-back-half)">
              <g transform="scale(1 0.348485)">
                <g className="uniatlas-orbit-spin">
                  <g transform="translate(13.2 0)">
                    <g className="uniatlas-orbit-counter">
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
            <g clipPath="url(#uniatlas-front-half)">
              <g transform="scale(1 0.348485)">
                <g className="uniatlas-orbit-spin">
                  <g transform="translate(13.2 0)">
                    <g className="uniatlas-orbit-counter">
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
        <use href="#uniatlas-letters" stroke="#DCE6F5" />
        <g mask="url(#uniatlas-sweep-mask)" className="uniatlas-sweep-layer">
          <use href="#uniatlas-letters" stroke="#9CC3FF" />
        </g>

        {/* Solar amber telemetry pip + subtle telemetry baseline under ATLAS */}
        <circle cx="74.8" cy="16" r="1.45" fill="#F5C26B" className="uniatlas-pip" />
        <line x1="80.5" y1="25.5" x2="145" y2="25.5" stroke="#8AB8FF" strokeOpacity="0.25" strokeWidth="0.9" />
      </svg>
      {labelAsSpan ? <span className="sr-only">UniAtlas</span> : <h1 className="sr-only">UniAtlas</h1>}
    </>
  )
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="UniAtlas home"
        title="Back to overview"
        className={`${cls} cursor-pointer rounded-panel focus-visible:outline-1 focus-visible:outline-signal`}
      >
        {inner}
      </button>
    )
  }
  return <div className={cls}>{inner}</div>
}
