export type IconName = 'compass' | 'wallet' | 'read' | 'eye' | 'choose' | 'coins' | 'clock' | 'check' | 'lock' | 'repeat' | 'shield' | 'medal' | 'flag' | 'chat' | 'video' | 'warning' | 'list' | 'arrow' | 'info' | 'scales'
const paths: Record<IconName, React.ReactNode> = {
  compass: <><circle cx="12" cy="12" r="9" /><path d="m16 8-2 6-6 2 2-6Z" /></>,
  wallet: <><path d="M20 8V5L4 3v17h17V8H4" /><path d="M21 11h-6v5h6M18 13.5h.01" /></>,
  read: <><path d="M5 3h9l5 5v13H5ZM14 3v6h5M8 12h8M8 16h6" /></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  choose: <><path d="M9 12V4a2 2 0 0 1 4 0v7l2-1 5 3v5l-3 4h-6l-6-8a2 2 0 0 1 3-2l1 1" /></>,
  coins: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 4 16 4 16 0V5M4 10c0 4 16 4 16 0M4 15c0 4 16 4 16 0" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 6v6h5" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="m7 12 3 3 7-7" /></>,
  lock: <><rect x="5" y="10" width="14" height="12" rx="2" /><path d="M8 10V6a4 4 0 0 1 8 0v4M12 15v3" /></>,
  repeat: <><path d="M20 9a8 8 0 0 0-14-3L3 9m0-6v6h6M4 15a8 8 0 0 0 14 3l3-3m0 6v-6h-6" /></>,
  shield: <path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Z" />,
  medal: <><path d="m7 3 3 7m7-7-3 7M5 2h14l-4 8H9Z" /><circle cx="12" cy="16" r="6" /><path d="m12 13 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" /></>,
  flag: <><path d="M13 12V2l8 2-8 3M2 21l7-12 5 8 3-4 5 8ZM6 14l3 2 2-3" /></>,
  chat: <><path d="M21 11a9 9 0 0 1-9 9H8l-5 3 1-7a9 9 0 1 1 17-5Z" /><path d="M8 10h.01M12 10h.01M16 10h.01" /></>,
  video: <><rect x="2" y="3" width="20" height="18" rx="2" /><path d="M6 3v18M18 3v18M2 8h4M2 16h4M18 8h4M18 16h4m-12-9 5 5-5 5Z" /></>,
  warning: <><path d="m12 2 10 19H2ZM12 9v5M12 17h.01" /></>,
  list: <><rect x="3" y="2" width="18" height="20" rx="2" /><path d="m6 7 1 1 2-3m-3 8 1 1 2-3m-3 8 1 1 2-3M12 7h5M12 13h5M12 19h5" /></>,
  arrow: <path d="M20 12H4m6-6-6 6 6 6" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>,
  scales: <><path d="M12 3v18M7 21h10M3 7h18M5 7l-3 8h6Zm14 0-3 8h6Z" /></>,
}
export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return <svg className={`icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
