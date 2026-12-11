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

function CategoryMotif({ category }: { category: EventCategory }) {
  switch (category) {
    case 'CONCERT':
      return (
        <>
          <path d="M18 58 Q38 18 58 58 T98 58" stroke="currentColor" strokeWidth="1.5" />
          <path d="M28 66 Q48 34 68 66 T108 66" stroke="currentColor" strokeWidth="1.2" />
        </>
      );
    case 'CONFERENCE':
      return (
        <>
          <rect x="64" y="16" width="40" height="48" rx="4" stroke="currentColor" strokeWidth="1.5" />
          <line x1="72" y1="28" x2="96" y2="28" stroke="currentColor" strokeWidth="1.5" />
          <line x1="72" y1="38" x2="92" y2="38" stroke="currentColor" strokeWidth="1.5" />
          <line x1="72" y1="48" x2="88" y2="48" stroke="currentColor" strokeWidth="1.5" />
        </>
      );
    case 'SPORTS':
      return (
        <>
          <path d="M22 62 L52 22 L82 62 L112 22" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="88" cy="48" r="14" stroke="currentColor" strokeWidth="1.5" />
        </>
      );
    case 'THEATRE':
      return (
        <>
          <path d="M24 68 C24 26, 62 26, 62 68" stroke="currentColor" strokeWidth="1.5" />
          <path d="M58 68 C58 26, 96 26, 96 68" stroke="currentColor" strokeWidth="1.5" />
        </>
      );
    case 'WORKSHOP':
      return (
        <>
          <circle cx="84" cy="40" r="22" stroke="currentColor" strokeWidth="1.5" />
          <rect x="72" y="28" width="24" height="24" stroke="currentColor" strokeWidth="1.3" />
        </>
      );
    case 'FESTIVAL':
      return (
        <>
          <path d="M84 12 L84 68 M56 40 L112 40" stroke="currentColor" strokeWidth="1.5" />
          <path d="M64 20 L104 60 M104 20 L64 60" stroke="currentColor" strokeWidth="1.2" />
        </>
      );
  }
}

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
        className={`h-20 w-28 opacity-25 ${meta.inkClass}`}
        fill="none"
      >
        <CategoryMotif category={category} />
      </svg>
    </div>
  );
}
