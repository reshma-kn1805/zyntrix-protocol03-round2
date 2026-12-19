import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  light?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, light = true }) => {
  return (
    <span className="brand-logo" aria-label="BatchGuard">
      <svg
        width="36"
        height="36"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="brand-logo-mark"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill={light ? '#12315C' : '#0A1B33'} />
        <path
          d="M32 8L12 16v14c0 13.5 8.5 23.6 20 27 11.5-3.4 20-13.5 20-27V16L32 8Z"
          fill="#0E2545"
          stroke="#22D3EE"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <g transform="rotate(-38 32 32)">
          <rect x="24" y="19" width="16" height="26" rx="8" fill="#1D5FE0" />
          <path d="M24 32h16v5a8 8 0 0 1-16 0v-5Z" fill="#22D3EE" />
          <rect
            x="24"
            y="19"
            width="16"
            height="26"
            rx="8"
            stroke="#FFFFFF"
            strokeOpacity="0.9"
            strokeWidth="1.8"
          />
        </g>
      </svg>
      {!compact && (
        <span className="brand-logo-text">
          <span className="brand-logo-name" style={{ color: light ? '#FFFFFF' : '#0A1B33' }}>
            BatchGuard
          </span>
          <span className="brand-logo-tag" style={{ color: light ? '#9BC2EB' : '#546577' }}>
            Scan. Verify. Stay Informed.
          </span>
        </span>
      )}
    </span>
  );
};

