type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-canvas text-muted border-border',
  accent: 'bg-accent text-primary border-accent',
  success: 'bg-success-bg text-success-ink border-success-bg',
  warning: 'bg-warning-bg text-warning-ink border-warning-bg',
  danger: 'bg-danger-bg text-danger-ink border-danger-bg',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
