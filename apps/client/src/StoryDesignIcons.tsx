import React from 'react';
export function Icon({
  name,
  size = 24,
}: {
  name:
    | 'back'
    | 'forward'
    | 'pause'
    | 'play'
    | 'settings'
    | 'close'
    | 'sound'
    | 'sparkles'
    | 'share'
    | 'home'
    | 'replay'
    | 'quiz'
    | 'book';
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  if (name === 'share')
    return (
      <svg {...common}>
        <path d="M12 16V3m-4 4 4-4 4 4M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8" />
      </svg>
    );
  if (name === 'back')
    return (
      <svg {...common}>
        <path d="m15 18-6-6 6-6" />
      </svg>
    );
  if (name === 'forward')
    return (
      <svg {...common}>
        <path d="m9 18 6-6-6-6" />
      </svg>
    );
  if (name === 'pause')
    return (
      <svg {...common}>
        <path d="M9 5v14M15 5v14" />
      </svg>
    );
  if (name === 'play')
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <path d="m8 5 11 7-11 7V5Z" />
      </svg>
    );
  if (name === 'close')
    return (
      <svg {...common}>
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    );
  if (name === 'sound')
    return (
      <svg {...common}>
        <path d="M11 5 6 9H3v6h3l5 4V5ZM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12" />
      </svg>
    );
  if (name === 'sparkles')
    return (
      <svg {...common}>
        <path d="m12 3 1.15 3.1L16 7.5l-2.85 1.4L12 12l-1.15-3.1L8 7.5l2.85-1.4L12 3Z" />
        <path d="m18.2 12 .75 2.05L21 15l-2.05.95L18.2 18l-.75-2.05L15.4 15l2.05-.95L18.2 12ZM5.2 13l.95 2.55L8.6 16.7l-2.45 1.15L5.2 20.4l-.95-2.55L1.8 16.7l2.45-1.15L5.2 13Z" />
      </svg>
    );
  if (name === 'home')
    return (
      <svg {...common}>
        <path d="m3 11 9-8 9 8" />
        <path d="M5 10v10h14V10M9 20v-6h6v6" />
      </svg>
    );
  if (name === 'replay')
    return (
      <svg {...common}>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </svg>
    );
  if (name === 'quiz')
    return (
      <svg {...common}>
        <path d="M8 3h8l1 3h3v15H4V6h3l1-3Z" />
        <path d="M9 12a3 3 0 1 1 4.6 2.5c-1 .6-1.6 1.1-1.6 2M12 19h.01" />
      </svg>
    );
  if (name === 'book')
    return (
      <svg {...common}>
        <path d="M3.5 5.5c3.1-.5 5.8.2 8.5 2.4v11c-2.7-2.2-5.4-2.9-8.5-2.4v-11Z" />
        <path d="M20.5 5.5c-3.1-.5-5.8.2-8.5 2.4v11c2.7-2.2 5.4-2.9 8.5-2.4v-11Z" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.55V21h-4v-.08a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3v-4h.08a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63a1.7 1.7 0 0 0 1-1.55V3h4v.08a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9a1.7 1.7 0 0 0 1.55 1H21v4h-.08a1.7 1.7 0 0 0-1.52 1Z" />
    </svg>
  );
}
