import type { ReactNode } from 'react';

/**
 * 统一 SVG 图标集：替代 emoji（跨平台渲染不一致、随字体缩放漂移）。
 * 16×16 viewBox，stroke/fill 跟随 currentColor；默认 14px（h-3.5 w-3.5），
 * 调用方传 className 时完全接管尺寸（不传尺寸类则用默认 14px）。
 */

function S({ d, className }: { d: string; className?: string }): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

function F({ d, className }: { d: string; className?: string }): ReactNode {
  return (
    <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="currentColor">
      <path d={d} />
    </svg>
  );
}

interface IcProps {
  className?: string;
}

export const IcClose = ({ className }: IcProps) => <S className={className} d="M4 4l8 8M12 4l-8 8" />;
export const IcEdit = ({ className }: IcProps) => <S className={className} d="M11.3 2.7l2 2L6 12l-2.6.8L4.2 10z" />;
export const IcTrash = ({ className }: IcProps) => <S className={className} d="M4 5h8M6.5 5V3.5h3V5M5.5 5l.5 8.5h4L10.5 5M7 7v4.5M9 7v4.5" />;
export const IcCopy = ({ className }: IcProps) => <S className={className} d="M6 6h6.5v6.5H6zM4 10H3V3h7v1" />;
export const IcCut = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <circle cx="5" cy="5.8" r="1.6" />
    <circle cx="5" cy="10.2" r="1.6" />
    <path d="M6.3 6.8L13.5 12M6.3 9.2L13.5 4" />
  </svg>
);
export const IcBolt = ({ className }: IcProps) => <F className={className} d="M9.2 1.5L4 9h3l-1.2 5.5L11.8 7H8.6z" />;
export const IcRefresh = ({ className }: IcProps) => <S className={className} d="M12.7 8a4.7 4.7 0 1 1-1.4-3.3M12.7 2.3v3h-3" />;
export const IcPlay = ({ className }: IcProps) => <F className={className} d="M5.2 3.2v9.6l7.6-4.8z" />;
export const IcPause = ({ className }: IcProps) => <F className={className} d="M5 3.5h2.2v9H5zM8.8 3.5H11v9H8.8z" />;
export const IcRobot = ({ className }: IcProps) => <S className={className} d="M4 6.5h8v5.5H4zM8 6.5V4.2M8 4.2a1.3 1.3 0 1 0-.01 0M6.2 8.8v1M9.8 8.8v1M2.3 8.5H4M12 8.5h1.7" />;
export const IcFolder = ({ className }: IcProps) => <F className={className} d="M2 4.2h4.2l1.4 1.6H14v6.6H2z" />;
export const IcFolderOpen = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
    <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.6l1.4 1.6H13a1.5 1.5 0 0 1 1.5 1.5V8" />
    <path d="M15.6 9.1H4.1L2 13.5h12z" />
  </svg>
);
export const IcFile = ({ className }: IcProps) => <F className={className} d="M4 2h5.2L12 4.8V14H4z" />;
export const IcEye = ({ className }: IcProps) => <S className={className} d="M2 8s2.5-4.2 6-4.2S14 8 14 8s-2.5 4.2-6 4.2S2 8 2 8zM8 6.6a1.4 1.4 0 1 1-.01 2.8 1.4 1.4 0 0 1 .01-2.8z" />;
export const IcPin = ({ className }: IcProps) => <S className={className} d="M8 14.5S4.8 9.8 4.8 7.2a3.2 3.2 0 1 1 6.4 0c0 2.6-3.2 7.3-3.2 7.3z" />;
export const IcDownload = ({ className }: IcProps) => <S className={className} d="M8 2.5v7.5M5 7.2l3 3 3-3M3.5 13.5h9" />;
export const IcUpload = ({ className }: IcProps) => <S className={className} d="M8 9.5v-7M5 5.2l3-3 3 3M3.5 13.5h9" />;
export const IcTerminal = ({ className }: IcProps) => <S className={className} d="M2.5 4l4 4-4 4M8.5 12h5" />;
export const IcPlug = ({ className }: IcProps) => <S className={className} d="M6 2v3.2M10 2v3.2M4.5 5.2h7v1.8a3.5 3.5 0 0 1-7 0zM8 10.5V14" />;
export const IcCheck = ({ className }: IcProps) => <S className={className} d="M3 8.5l3.5 3.5L13 4.5" />;
export const IcWarn = ({ className }: IcProps) => <S className={className} d="M8 2.5L14.5 13.5h-13zM8 6.5v3.5M8 11.6v.01" />;
export const IcXCircle = ({ className }: IcProps) => <S className={className} d="M8 14.5a6.5 6.5 0 1 0-.01-13 6.5 6.5 0 0 0 .01 13zM5.5 5.5l5 5M10.5 5.5l-5 5" />;
export const IcClock = ({ className }: IcProps) => <S className={className} d="M8 14.5a6.5 6.5 0 1 0-.01-13 6.5 6.5 0 0 0 .01 13zM8 4.5V8l2.5 1.5" />;
export const IcKey = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <circle cx="10.7" cy="5.3" r="3.4" />
    <path d="M8.2 7.8L3 13M4.9 11.1l1.6 1.6" />
  </svg>
);
export const IcLock = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4.2" y="7" width="7.6" height="6.5" rx="1" />
    <path d="M5.8 7V5.2a2.2 2.2 0 0 1 4.4 0V7M8 9.8v1.4" />
  </svg>
);
export const IcDesktop = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.2" y="2.8" width="11.6" height="8" rx="1" />
    <path d="M8 10.8v2.4M5.4 13.2h5.2" />
  </svg>
);
export const IcBan = ({ className }: IcProps) => <S className={className} d="M8 14.5a6.5 6.5 0 1 0-.01-13 6.5 6.5 0 0 0 .01 13zM4.2 4.2l7.6 7.6" />;
export const IcChart = ({ className }: IcProps) => <S className={className} d="M2.5 2.5v11h11M4.5 11l3-3.5 2.5 2.5L13.5 5" />;
export const IcInbox = ({ className }: IcProps) => <S className={className} d="M2.5 9.5V13h11V9.5M2.5 9.5L4.3 4h7.4l1.8 5.5M2.5 9.5h3.6v2h3.8v-2h3.6" />;
export const IcLink = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <path d="M6.2 9.8l3.6-3.6" />
    <path d="M7.5 5.2l1.4-1.4a2.6 2.6 0 0 1 3.7 3.7l-1.4 1.4" />
    <path d="M8.5 10.8l-1.4 1.4a2.6 2.6 0 0 1-3.7-3.7l1.4-1.4" />
  </svg>
);
export const IcArchive = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
    <rect x="2.5" y="3" width="11" height="3" rx="0.5" />
    <path d="M3.5 6v7h9V6M6.5 8.5h3" />
  </svg>
);
export const IcDice = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
    <rect x="2.8" y="2.8" width="10.4" height="10.4" rx="2" />
    <circle cx="6" cy="6" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="10" cy="6" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="6" cy="10" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="10" cy="10" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);
export const IcKeyboard = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
    <rect x="1.8" y="4.5" width="12.4" height="7" rx="1" />
    <path d="M4 6.8h.01M6.4 6.8h.01M8.8 6.8h.01M11.2 6.8h.01M4 9.2h.01M6.4 9.2h3.2M11.2 9.2h.01" />
  </svg>
);
export const IcClone = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
    <path d="M10.5 5.5H4A1.5 1.5 0 0 1 2.5 4V3.5A1.5 1.5 0 0 1 4 2h5a1.5 1.5 0 0 1 1.5 1.5z" />
  </svg>
);
export const IcJump = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 3.5h6a3 3 0 0 1 3 3v5" />
    <path d="M11.6 10l1.9 1.9 1.9-1.9" />
  </svg>
);
export const IcArrowReturn = ({ className }: IcProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className ?? 'h-3.5 w-3.5'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11.5 13.5V6.5a2.5 2.5 0 0 0-2.5-2.5H5.5" />
    <path d="M7.3 1.7L4 4l3.3 2.3" />
  </svg>
);
export const IcTri = ({ className }: IcProps) => <F className={className} d="M5.5 3.5v9l6.5-4.5z" />;
