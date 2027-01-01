import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

export const PencilIcon: React.FC<IconProps> = ({ className = '', size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

export const PunchIcon: React.FC<IconProps> = ({ className = '', size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    {/* Compact clenched fighting fist */}
    <path d="M5 10.5C5 9.4 5.9 8.5 7 8.5h1.5V7.2c0-.95.77-1.7 1.72-1.7.72 0 1.34.44 1.6 1.07.28-.37.73-.62 1.24-.62.78 0 1.44.57 1.56 1.32.24-.16.53-.27.84-.27.86 0 1.56.7 1.56 1.56V9h.48c1.1 0 2 .9 2 2v3.3c0 2.6-2.1 4.7-4.7 4.7H9.6C7.06 19 5 16.94 5 14.4v-3.9Z" />
    <path d="M3.5 11.2c0-.66.54-1.2 1.2-1.2H6v5.2H4.7c-.66 0-1.2-.54-1.2-1.2v-2.8Z" opacity="0.82" />
    <path d="M9.5 13h6.8M8.8 15.6h5.6" stroke="#09090b" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.55" />
  </svg>
);

export const HeavyPunchIcon: React.FC<IconProps> = ({ className = '', size = 26 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    {/* Impact burst rays around heavy fist */}
    <path
      d="M12 1.8l1.1 3.1M19.2 4.6l-2.3 2.3M22.2 11.8l-3.1.4M4.8 4.6l2.3 2.3M1.8 11.8l3.1.4"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      fill="none"
    />
    {/* Power fist */}
    <path d="M6.4 12.2c0-1.1.9-2 2-2h.9V8.8c0-.88.72-1.6 1.6-1.6.6 0 1.13.34 1.4.83.27-.28.65-.45 1.08-.45.7 0 1.3.48 1.46 1.13.2-.1.42-.16.66-.16.84 0 1.52.68 1.52 1.52v.88h.3c1.05 0 1.9.85 1.9 1.9v2.7c0 2.6-2.1 4.7-4.7 4.7h-3.6c-2.54 0-4.6-2.06-4.6-4.6v-3.45Z" />
    <path d="M9.6 14.5h5.8" stroke="#09090b" strokeWidth="1.35" strokeLinecap="round" fill="none" opacity="0.6" />
  </svg>
);

export const KickIcon: React.FC<IconProps> = ({ className = '', size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Extended kicking leg + speed trail */}
    <path d="M4 17l3.5-4.5 5.2 1.2L20 7.5" />
    <path d="M20 7.5l-1.3 3.2" />
    <path d="M7.5 12.5l-2.2-3.5" />
    <path d="M13 6.2l3.8-1.6" strokeWidth={1.6} opacity={0.75} />
    <path d="M15.8 14.6l4.2-2.2" strokeWidth={1.6} opacity={0.7} />
    <circle cx="8.2" cy="5.5" r="1.8" fill="currentColor" stroke="none" />
  </svg>
);

export const HeavyKickIcon: React.FC<IconProps> = ({ className = '', size = 26 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.3}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Arc shockwave sweep */}
    <path d="M15.5 2.5a9.5 9.5 0 0 1 5.8 9.2" strokeWidth={1.9} opacity={0.9} />
    <path d="M17.5 5.2l3.8-1.4M18.8 9.5l3.5-.4M17 13.8l3.2 1.6" strokeWidth={1.6} opacity={0.75} />
    {/* Dynamic high kick */}
    <path d="M4.5 20.5l2.5-6.2 4.6-1.4L18 6.4" />
    <path d="M18 6.4l-0.6 3.5" />
    <path d="M7 14.3l-2.6-3.2" />
    <circle cx="6.2" cy="6.6" r="1.9" fill="currentColor" stroke="none" />
  </svg>
);

export const JumpIcon: React.FC<IconProps> = ({ className = '', size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.4}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 19V6" />
    <path d="M6.5 11.5L12 6l5.5 5.5" />
    <path d="M7.5 19.5h9" opacity={0.65} strokeWidth={2} />
    <path d="M8.5 15.8L12 12.3l3.5 3.5" opacity={0.55} strokeWidth={1.8} />
  </svg>
);

export const BlockIcon: React.FC<IconProps> = ({ className = '', size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 2.4L4.2 5.6v5.7c0 5.1 3.3 9.7 7.8 11.1 4.5-1.4 7.8-6 7.8-11.1V5.6L12 2.4Z" />
    <path d="M12 4.9v14.8c3.1-1.3 5.3-4.7 5.3-8.4V7.1L12 4.9Z" fill="#09090b" opacity="0.28" />
    <path d="M12 7.2v7.6M8.7 10.6h6.6" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.45" fill="none" />
  </svg>
);

export const SpecialIcon: React.FC<IconProps> = ({ className = '', size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    {/* Radiating outer energy halo lines */}
    <path
      d="M12 1.2v2.4M12 20.4v2.4M1.2 12h2.4M20.4 12h2.4M4.3 4.3l1.7 1.7M18 18l1.7 1.7M19.7 4.3L18 6M6 18l-1.7 1.7"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      fill="none"
      opacity="0.72"
    />
    {/* Bold energy lightning bolt */}
    <path d="M13.5 2.5L5.8 13.1h5.3l-1.1 8.4 8.2-11.1h-5.3l.6-7.9Z" />
  </svg>
);
