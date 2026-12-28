export const WaIcon = ({ size = 22 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M3.2 20.8 4.5 16A9 9 0 1 1 8 19.5z" />
    <path d="M8.6 8.2c-.5 2.9 3.8 7.4 7 7.1.9-.1 1.4-.9 1.3-1.6l-2.1-1.1-1 1c-1.300-.5-2.500-1.700-3-3l1-1-1-2.100c-.8-.2-2 .1-2.200.7z" fill="currentColor" stroke="none" />
  </svg>
);
export const Arrow = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const Logo = () => (
  <span className="logo">
    <svg viewBox="0 0 44 32" width="44" height="32" aria-hidden="true">
      <path d="M2 24V8h22v16z" fill="#fff" /><path d="M27 24V12h8l6 6v6z" fill="#ef741b" />
      <circle cx="11" cy="25" r="4.500" fill="#0b1f3a" stroke="#fff" strokeWidth="2" /><circle cx="33" cy="25" r="4.500" fill="#0b1f3a" stroke="#ef741b" strokeWidth="2" />
    </svg>
    <span><b>JRC</b><small>Jain Road Carriers</small></span>
  </span>
);
