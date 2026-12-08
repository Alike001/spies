/** Spies mark: a face-down tile with a keyhole: a secret only the owner can open. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect x="3" y="3" width="26" height="26" rx="6" fill="#FFD208" />
      <rect x="6.5" y="6.5" width="19" height="19" rx="3.5" fill="#0E0E0E" />
      <circle cx="16" cy="14" r="3.2" fill="#FFD208" />
      <path d="M14.6 16.4h2.8l1.1 5.6h-5z" fill="#FFD208" />
    </svg>
  );
}
