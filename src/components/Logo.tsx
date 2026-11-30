export default function Logo({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#logo-g)" />
      <circle cx="8.5" cy="16" r="3.5" fill="none" stroke="#fff" strokeWidth="2" />
      <rect x="13" y="12" width="8" height="8" rx="2" fill="none" stroke="#fff" strokeWidth="2" />
      <path d="M25 12l4 4-4 4-4-4z" fill="#fff" />
    </svg>
  );
}
