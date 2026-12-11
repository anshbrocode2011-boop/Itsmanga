import React from 'react';

export type IconName =
  | 'settings'
  | 'dashboard'
  | 'lock'
  | 'chart'
  | 'chat'
  | 'help'
  | 'info'
  | 'book'
  | 'search'
  | 'left'
  | 'right'
  | 'menu'
  | 'close'
  | 'heart'
  | 'comment'
  | 'eye'
  | 'bot'
  | 'send'
  | 'layers'
  | 'expand'
  | 'shrink';

export function Icon({ name, className = 'ic' }: { name: IconName; className?: string }) {
  switch (name) {
    case 'settings':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" />
          <circle cx="12" cy="12" r="7" />
        </svg>
      );
    case 'dashboard':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z" />
        </svg>
      );
    case 'lock':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="10" width="14" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 018 0v3" />
        </svg>
      );
    case 'chart':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 4v16h17M9 16v-5M13 16V8M18 16v-7" />
        </svg>
      );
    case 'chat':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 4h13v10H8l-5 4zM19 9h2v12l-4-3h-8v-2" />
        </svg>
      );
    case 'help':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.2 9.2a2.9 2.9 0 115 2c-1.2 1-2.2 1.4-2.2 3M12 17.5v.1" />
        </svg>
      );
    case 'info':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 11v6M12 7.5v.1" />
        </svg>
      );
    case 'book':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 6c-2-2-6-2-9-1v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1zM12 6v14" />
        </svg>
      );
    case 'search':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="7" />
          <path d="M16 16l5 5" />
        </svg>
      );
    case 'left':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 4l-8 8 8 8" />
        </svg>
      );
    case 'right':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 4l8 8-8 8" />
        </svg>
      );
    case 'menu':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 6h18M3 12h18M3 18h18" />
        </svg>
      );
    case 'close':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5l14 14M19 5L5 19" />
        </svg>
      );
    case 'heart':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path
            className="fill"
            d="M12 21C5 15.5 2 12.3 2 8.5 2 5.5 4.4 3 7.4 3c1.8 0 3.6.9 4.6 2.4C13 3.9 14.8 3 16.6 3 19.6 3 22 5.5 22 8.5c0 3.8-3 7-10 12.5z"
          />
        </svg>
      );
    case 'comment':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path
            className="fill"
            d="M12 3c5.5 0 10 3.6 10 8s-4.5 8-10 8c-1.2 0-2.4-.2-3.4-.5L3 21l1.6-4.5C3 15.1 2 13.1 2 11c0-4.4 4.5-8 10-8z"
          />
        </svg>
      );
    case 'eye':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
          <circle className="fill" cx="12" cy="12" r="3" />
        </svg>
      );
    case 'bot':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="7" width="16" height="12" rx="4" />
          <path d="M12 3v4M9 12h.01M15 12h.01M9.5 15.5c1 .8 4 .8 5 0" />
        </svg>
      );
    case 'send':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
        </svg>
      );
    case 'layers':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 12l10 5 10-5M2 17l10 5 10-5" />
        </svg>
      );
    case 'expand':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3" />
        </svg>
      );
    case 'shrink':
      return (
        <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7" />
        </svg>
      );
  }
}
