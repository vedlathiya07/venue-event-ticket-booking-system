import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

type AlertTone = 'error' | 'success' | 'info';

const toneConfig: Record<AlertTone, { classes: string; Icon: typeof AlertCircle }> = {
  error: {
    classes: 'bg-danger-bg text-danger-ink border-[#F5C2C2]',
    Icon: AlertCircle,
  },
  success: {
    classes: 'bg-success-bg text-success-ink border-[#BFE3CC]',
    Icon: CheckCircle2,
  },
  info: {
    classes: 'bg-accent/50 text-ink border-border',
    Icon: Info,
  },
};

export function Alert({
  tone = 'info',
  title,
  children,
  action,
  className = '',
}: {
  tone?: AlertTone;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const { classes, Icon } = toneConfig[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${classes} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
