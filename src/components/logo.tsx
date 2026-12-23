export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 112 112" aria-hidden="true">
      <rect width="112" height="112" rx="26" fill="#E0245E" />
      <path d="M56 34 C50 21 40 18 32 21 C40 25 48 29 56 34 Z" fill="#fff" opacity=".8" />
      <path d="M56 34 C62 21 72 18 80 21 C72 25 64 29 56 34 Z" fill="#fff" />
      <circle cx="45" cy="66" r="23" fill="#fff" />
      <circle cx="67" cy="66" r="23" fill="#fff" opacity=".72" />
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-3 font-mark text-xl font-bold tracking-[-0.04em] text-cream">
      <LogoMark size={size} />
      <span>collab<span className="text-berry-bright">berry</span></span>
    </span>
  );
}
