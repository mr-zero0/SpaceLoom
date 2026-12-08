type BrandLogoProps = {
  onClick?: (() => void) | undefined
  labelAsSpan?: boolean
}

/**
 * Animated vector emblem + custom geometric wordmark for Skyloom.
 * Orbital motion and light sweep are pure CSS and pause cleanly under `prefers-reduced-motion: reduce`.
 */
export function BrandLogo({ onClick, labelAsSpan = false }: BrandLogoProps = {}) {
  const cls = 'skyloom-brand group mr-auto flex items-center gap-2.5 select-none'
  const inner = (
    <>
      <svg viewBox="0 0 142 32" fill="none" aria-hidden="true" className="h-7 w-auto shrink-0 overflow-visible">
        <defs>
          <g id="skyloom-letters" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round">
            {/* S K Y */}
            <path d="M 48.2 11.8 C 48.2 10.6 46.9 10 45 10 H 43.2 C 41.4 10 40.3 11 40.3 12.5 C 40.3 14.2 41.5 15.1 43.4 15.5 L 45.9 16.1 C 47.8 16.5 48.8 17.5 48.8 19.3 C 48.8 21 47.6 22 45.6 22 H 43 C 41.2 22 40 21.2 40 19.8" />
            <path d="M 53.5 10 V 22 M 62 10 L 53.8 16 L 62.5 22" />
            <path d="M 66 10 L 70.3 16.2 L 74.6 10 M 70.3 16.2 V 22" />
            {/* Aerospace L O O M */}
            <path d="M 81.5 10 V 22 H 89" />
            <path d="M 97.5 10 C 100.2 10 102 12.4 102 16 C 102 19.6 100.2 22 97.5 22 C 94.8 22 93 19.6 93 16 C 93 12.4 94.8 10 97.5 10 Z" />
            <path d="M 111 10 C 113.7 10 115.5 12.4 115.5 16 C 115.5 19.6 113.7 22 111 22 C 108.3 22 106.5 19.6 106.5 16 C 106.5 12.4 108.3 10 111 10 Z" />
            <path d="M 120.5 22 V 10 L 127 18.2 L 133.5 10 V 22" />
          </g>

          <linearGradient id="skyloom-mask-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <mask id="skyloom-sweep-mask" maskUnits="userSpaceOnUse" x="38" y="8" width="100" height="18">
            <rect className="skyloom-sweep-rect" x="0" y="8" width="40" height="18" fill="url(#skyloom-mask-grad)" />
          </mask>

          <clipPath id="skyloom-back-half">
            <rect x="-24" y="-24" width="48" height="24" />
          </clipPath>
          <clipPath id="skyloom-front-half">
            <rect x="-24" y="0" width="48" height="24" />
          </clipPath>
        </defs>

        {/* Animated armillary emblem centered at (16, 16) */}
        <g transform="translate(16 16)">
          {/* Cardinal reticle ticks */}
          <g className="skyloom-reticle" stroke="#8AB8FF" strokeWidth="1.25" strokeLinecap="round">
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
            <g clipPath="url(#skyloom-back-half)">
              <g transform="scale(1 0.348485)">
                <g className="skyloom-orbit-spin">
                  <g transform="translate(13.2 0)">
                    <g className="skyloom-orbit-counter">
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
            <g clipPath="url(#skyloom-front-half)">
              <g transform="scale(1 0.348485)">
                <g className="skyloom-orbit-spin">
                  <g transform="translate(13.2 0)">
                    <g className="skyloom-orbit-counter">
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
        <use href="#skyloom-letters" stroke="#DCE6F5" />
        <g mask="url(#skyloom-sweep-mask)" className="skyloom-sweep-layer">
          <use href="#skyloom-letters" stroke="#9CC3FF" />
        </g>

        {/* Solar amber telemetry pip + subtle telemetry baseline under LOOM */}
        <circle cx="77.6" cy="16" r="1.4" fill="#F5C26B" className="skyloom-pip" />
        <line x1="81.5" y1="25.5" x2="133.5" y2="25.5" stroke="#8AB8FF" strokeOpacity="0.25" strokeWidth="0.9" />
      </svg>
      {labelAsSpan ? <span className="sr-only">Skyloom</span> : <h1 className="sr-only">Skyloom</h1>}
    </>
  )
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="Skyloom home"
        title="Back to overview"
        className={`${cls} cursor-pointer rounded-panel focus-visible:outline-1 focus-visible:outline-signal`}
      >
        {inner}
      </button>
    )
  }
  return <div className={cls}>{inner}</div>
}
