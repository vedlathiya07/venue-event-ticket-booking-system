import { Drama, Mic2, Music, Palette, Sparkles, Trophy } from 'lucide-react';
import type { EventCategory } from '../../lib/api/types';

const CATEGORY_META: Record<
  EventCategory,
  {
    label: string;
    bgClass: string;
    inkClass: string;
    Icon: typeof Music;
  }
> = {
  CONCERT: {
    label: 'Concert',
    bgClass: 'bg-[#E3EFE7]',
    inkClass: 'text-[#205344]',
    Icon: Music,
  },
  CONFERENCE: {
    label: 'Conference',
    bgClass: 'bg-[#E8ECE9]',
    inkClass: 'text-[#294037]',
    Icon: Mic2,
  },
  SPORTS: {
    label: 'Sports',
    bgClass: 'bg-[#E6EFE4]',
    inkClass: 'text-[#255736]',
    Icon: Trophy,
  },
  THEATRE: {
    label: 'Theatre',
    bgClass: 'bg-[#EDEAE4]',
    inkClass: 'text-[#4B3F31]',
    Icon: Drama,
  },
  WORKSHOP: {
    label: 'Workshop',
    bgClass: 'bg-[#EAEFE9]',
    inkClass: 'text-[#2A4E43]',
    Icon: Palette,
  },
  FESTIVAL: {
    label: 'Festival',
    bgClass: 'bg-[#E2ECE6]',
    inkClass: 'text-[#1D4E40]',
    Icon: Sparkles,
  },
};

export function getCategoryLabel(category: EventCategory): string {
  return CATEGORY_META[category]?.label ?? category;
}

export function CategoryVisual({
  category,
  eventName,
}: {
  category: EventCategory;
  eventName: string;
}) {
  const meta = CATEGORY_META[category] ?? CATEGORY_META.CONCERT;
  const Icon = meta.Icon;

  return (
    <div
      className={`relative flex h-28 items-center justify-between overflow-hidden rounded-t-xl border-b border-border px-5 ${meta.bgClass}`}
      role="img"
      aria-label={`${meta.label} artwork for ${eventName}`}
    >
      <span className="inline-flex items-center gap-1.5 rounded-md bg-surface/90 px-2.5 py-1 text-xs font-medium text-ink border border-border/70">
        <Icon className={`h-3.5 w-3.5 ${meta.inkClass}`} aria-hidden="true" />
        {meta.label}
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 120 80"
        className={`h-20 w-28 opacity-20 ${meta.inkClass}`}
        fill="none"
      >
        <circle cx="88" cy="40" r="28" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="88" cy="40" r="16" stroke="currentColor" strokeWidth="1.5" />
        <path d="M20 68 C45 20, 75 20, 105 68" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
