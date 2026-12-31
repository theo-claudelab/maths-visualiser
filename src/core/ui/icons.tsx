import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 18, ...rest }: IconProps, path: React.ReactNode) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      {path}
    </svg>
  );
}

export const SunIcon = (p: IconProps) =>
  base(p, <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>);
export const MoonIcon = (p: IconProps) => base(p, <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />);
export const LightbulbIcon = (p: IconProps) =>
  base(p, <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2V16h5v-.2c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3Z" /></>);
export const ChevronRightIcon = (p: IconProps) => base(p, <path d="m9 6 6 6-6 6" />);
export const ChevronLeftIcon = (p: IconProps) => base(p, <path d="m15 6-6 6 6 6" />);
export const RotateIcon = (p: IconProps) => base(p, <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></>);
export const EyeIcon = (p: IconProps) => base(p, <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>);
export const CheckIcon = (p: IconProps) => base(p, <path d="m5 12 5 5 9-10" />);
export const XIcon = (p: IconProps) => base(p, <path d="M6 6l12 12M18 6 6 18" />);
export const AlertIcon = (p: IconProps) =>
  base(p, <><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4M12 17h.01" /></>);
/** Share: a box with an arrow coming up out of it. */
export const ShareIcon = (p: IconProps) => base(p, <><path d="M12 15V3M8 7l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" /></>);
export const PlusIcon = (p: IconProps) => base(p, <path d="M12 5v14M5 12h14" />);
export const DiceIcon = (p: IconProps) =>
  base(p, <><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8.5" cy="8.5" r="1" fill="currentColor" /><circle cx="15.5" cy="15.5" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>);
export const KeyboardIcon = (p: IconProps) =>
  base(p, <><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></>);
/** Maths symbols: + − × ÷ in a little grid, for the symbols drawer. */
export const SymbolsIcon = (p: IconProps) =>
  base(
    p,
    <>
      <path d="M7 3.8v6.4M3.8 7h6.4" />
      <path d="M13.8 7h6.4" />
      <path d="M4.7 14.7l4.6 4.6M9.3 14.7l-4.6 4.6" />
      <path d="M13.8 17h6.4" />
      <circle cx="17" cy="14" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="17" cy="20" r="0.9" fill="currentColor" stroke="none" />
    </>,
  );
export const SlidersIcon = (p: IconProps) =>
  base(p, <><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>);
export const MenuIcon = (p: IconProps) => base(p, <path d="M4 7h16M4 12h16M4 17h16" />);
export const HistoryIcon = (p: IconProps) => base(p, <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>);
export const PinIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => base(p, <><path d="M9 3h6l-1 6 4 4v2H6v-2l4-4-1-6Z" fill={filled ? 'currentColor' : 'none'} /><path d="M12 15v6" /></>);
export const DownloadIcon = (p: IconProps) => base(p, <path d="M12 3v12M7 11l5 5 5-5M5 21h14" />);
