interface VenueLogoProps {
  variant?: 'full' | 'icon';
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: { box: 'h-7 w-7', text: 'text-lg' },
  md: { box: 'h-8 w-8', text: 'text-xl' },
  lg: { box: 'h-10 w-10', text: 'text-2xl' },
} as const;

export function VenueLogo({
  variant = 'full',
  tone = 'light',
  size = 'md',
  className = '',
}: VenueLogoProps) {
  const { box, text } = SIZE_CLASSES[size];
  const isDarkSurface = tone === 'dark';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={`${box} shrink-0`}
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={isDarkSurface ? 'rgba(255, 255, 255, 0.14)' : '#205344'}
          stroke={isDarkSurface ? 'rgba(220, 233, 223, 0.35)' : 'none'}
        />
        <path
          d="M7.5 9.5H11.5L16 20.8L20.5 9.5H24.5L18.2 24.5H13.8L7.5 9.5Z"
          fill="#FFFFFF"
        />
        <circle cx="16" cy="9.5" r="2.1" fill="#DCE9DF" />
      </svg>
      {variant === 'full' && (
        <span
          className={`font-serif font-semibold tracking-tight ${text} ${
            isDarkSurface ? 'text-white' : 'text-[var(--color-ink)]'
          }`}
        >
          Venue
        </span>
      )}
    </span>
  );
}
