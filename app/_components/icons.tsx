const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', viewBox: '0 0 24 24', 'aria-hidden': true } as const;

export const SearchIcon = () => <svg {...base}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
export const TicketIcon = () => <svg {...base}><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4Z" /><path d="M10 5v12" strokeDasharray="2 2" /></svg>;
export const ScissorsIcon = () => <svg {...base}><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M8.1 8.1 20 20M8.1 15.9 20 4" /></svg>;
export const UserIcon = () => <svg {...base}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
export const ShieldIcon = () => <svg {...base}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z" /><path d="m9 12 2 2 4-4" /></svg>;
export const CheckIcon = () => <svg {...base} strokeWidth={2.6}><path d="m5 12 5 5 9-10" /></svg>;
export const BladeIcon = () => (
  <svg viewBox="0 0 512 512" aria-hidden className="wordmark-blade">
    <rect width="512" height="512" rx="112" fill="var(--bottle)" />
    <g transform="translate(20 20) scale(0.92)">
      <path d="M150 96h236v84H250v52h116v80H250v104H150Z" fill="var(--paper)" />
      <path d="M90 360 430 150" stroke="var(--bottle)" strokeWidth="22" />
      <path d="M118 372 430 180" stroke="var(--pole)" strokeWidth="10" />
    </g>
  </svg>
);
