import React from 'react';

/**
 * Architectural 3D isometric stacked paper-envelope specimen with a single
 * red-orange botanical stem and blueprint glass grid planes.
 * Uses pure SVG + CSS transform float animation (6s ease-in-out infinite).
 */
export const EnvelopeSpecimen: React.FC = () => {
  return (
    <div
      className="relative flex flex-col items-center justify-center select-none"
      data-testid="hero-3d-specimen"
      aria-hidden="true"
    >
      {/* Floating object */}
      <div className="relative animate-float-specimen">
        <svg
          viewBox="0 0 380 330"
          className="w-[260px] h-[226px] sm:w-[330px] sm:h-[286px] lg:w-[370px] lg:h-[320px] overflow-visible"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="paperTop" x1="60" y1="115" x2="310" y2="245" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="var(--eb-bg)" />
              <stop offset="100%" stopColor="var(--eb-surface)" />
            </linearGradient>
            <linearGradient id="paperMid" x1="80" y1="160" x2="300" y2="270" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="var(--eb-surface)" />
              <stop offset="100%" stopColor="var(--eb-bg)" />
            </linearGradient>
            <linearGradient id="darkSlab" x1="90" y1="190" x2="290" y2="300" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E1E1C" />
              <stop offset="100%" stopColor="#0B0B0B" />
            </linearGradient>
          </defs>

          {/* Subtle blueprint bounding registration marks */}
          <path d="M56 120H64M60 116V124" stroke="var(--eb-muted)" strokeWidth="1" />
          <path d="M316 254H324M320 250V258" stroke="var(--eb-muted)" strokeWidth="1" />

          {/* Bottom-most isometric dark mineral/paper base slab */}
          <polygon
            points="190,192 316,238 190,294 64,238"
            fill="url(#darkSlab)"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.2"
          />
          <polygon
            points="64,238 190,294 190,308 64,252"
            fill="#111110"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.2"
          />
          <polygon
            points="190,294 316,238 316,252 190,308"
            fill="#262624"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.2"
          />

          {/* Layer 2: Stacked archival paper sheet */}
          <polygon
            points="190,152 308,196 190,250 72,196"
            fill="url(#paperMid)"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.2"
          />
          <polygon
            points="72,196 190,250 190,262 72,208"
            fill="var(--eb-surface)"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.2"
          />
          <polygon
            points="190,250 308,196 308,208 190,262"
            fill="var(--eb-bg)"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.2"
          />

          {/* Layer 3: Upper envelope body */}
          <polygon
            points="190,114 300,156 190,208 80,156"
            fill="url(#paperTop)"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.3"
          />
          <polygon
            points="80,156 190,208 190,220 80,168"
            fill="var(--eb-surface)"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.2"
          />
          <polygon
            points="190,208 300,156 300,168 190,220"
            fill="var(--eb-bg)"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.2"
          />

          {/* Envelope diagonal fold seams */}
          <line
            x1="80"
            y1="156"
            x2="190"
            y2="162"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.1"
          />
          <line
            x1="300"
            y1="156"
            x2="190"
            y2="162"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.1"
          />
          <polygon
            points="190,114 300,156 190,174 80,156"
            fill="var(--eb-bg)"
            fillOpacity="0.88"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.2"
          />

          {/* Minimalist red-orange flower & stem emerging from envelope seal */}
          <path
            d="M190 156 C190 128, 194 102, 198 78"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M192 134 C176 122, 166 112, 160 100"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <path
            d="M194 122 C208 112, 218 104, 224 94"
            stroke="var(--eb-hairline-strong)"
            strokeWidth="1.1"
            strokeLinecap="round"
          />

          {/* Red-orange blossom */}
          <g transform="translate(199, 68)">
            <ellipse cx="0" cy="-9" rx="6" ry="10" fill="#E8442A" />
            <ellipse cx="9" cy="-3" rx="10" ry="5.5" transform="rotate(-18 9 -3)" fill="#E8442A" />
            <ellipse cx="-9" cy="-3" rx="10" ry="5.5" transform="rotate(18 -9 -3)" fill="#E8442A" />
            <ellipse cx="6" cy="6" rx="7" ry="5" transform="rotate(24 6 6)" fill="#C9351E" />
            <ellipse cx="-6" cy="6" rx="7" ry="5" transform="rotate(-24 -6 6)" fill="#C9351E" />
            <circle cx="0" cy="0" r="3.5" fill="#0B0B0B" />
          </g>

          {/* Small red-orange seal square on the envelope flap */}
          <rect x="186" y="168" width="8" height="8" fill="#E8442A" />

          {/* Reference-inspired translucent blueprint square grid overlays */}
          <rect
            x="166"
            y="128"
            width="42"
            height="42"
            fill="var(--eb-bg)"
            fillOpacity="0.16"
            stroke="var(--eb-hairline-strong)"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <rect
            x="208"
            y="170"
            width="44"
            height="44"
            fill="var(--eb-bg)"
            fillOpacity="0.12"
            stroke="var(--eb-hairline-strong)"
            strokeOpacity="0.4"
            strokeWidth="1"
          />
          <rect
            x="166"
            y="170"
            width="42"
            height="44"
            fill="var(--eb-bg)"
            fillOpacity="0.08"
            stroke="var(--eb-hairline-strong)"
            strokeOpacity="0.3"
            strokeWidth="1"
          />
        </svg>
      </div>

      {/* Soft shadow beneath the floating specimen */}
      <div
        className="w-48 sm:w-56 h-5 rounded-full blur-md animate-float-shadow -mt-3"
        style={{ backgroundColor: 'var(--eb-ink)' }}
      />
    </div>
  );
};
