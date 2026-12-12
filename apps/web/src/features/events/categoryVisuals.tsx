import { Drama, Mic2, Music, Palette, Sparkles, Trophy } from 'lucide-react';
import type { EventCategory } from '../../lib/api/types';

const CATEGORY_META: Record<
  EventCategory,
  {
    label: string;
    imageSrc: string;
    bgClass: string;
    Icon: typeof Music;
  }
> = {
  CONCERT: {
    label: 'Concert',
    imageSrc: '/images/concert.webp',
    bgClass: 'bg-[#E3EFE7]',
    Icon: Music,
  },
  CONFERENCE: {
    label: 'Conference',
    imageSrc: '/images/conference.webp',
    bgClass: 'bg-[#E8ECE9]',
    Icon: Mic2,
  },
  SPORTS: {
    label: 'Sports',
    imageSrc: '/images/sports.webp',
    bgClass: 'bg-[#E6EFE4]',
    Icon: Trophy,
  },
  THEATRE: {
    label: 'Theatre',
    imageSrc: '/images/theatre.webp',
    bgClass: 'bg-[#EDEAE4]',
    Icon: Drama,
  },
  WORKSHOP: {
    label: 'Workshop',
    imageSrc: '/images/workshop.webp',
    bgClass: 'bg-[#EAEFE9]',
    Icon: Palette,
  },
  FESTIVAL: {
    label: 'Festival',
    imageSrc: '/images/festival.webp',
    bgClass: 'bg-[#E2ECE6]',
    Icon: Sparkles,
  },
};

export function getCategoryLabel(category: EventCategory): string {
  return CATEGORY_META[category]?.label ?? category;
}

export function getCategoryImage(category: EventCategory): string {
  return CATEGORY_META[category]?.imageSrc ?? '/images/concert.jpg';
}

export function CategoryVisual({
  category,
  eventName,
  className = '',
}: {
  category: EventCategory;
  eventName: string;
  className?: string;
}) {
  const meta = CATEGORY_META[category] ?? CATEGORY_META.CONCERT;
  const Icon = meta.Icon;

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden border-b border-border ${meta.bgClass} ${className}`}
    >
      <img
        src={meta.imageSrc}
        alt={`${meta.label}: ${eventName}`}
        loading="lazy"
        width={640}
        height={360}
        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-ink/35 via-transparent to-transparent"
      />
      <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-surface/95 px-2.5 py-1 text-xs font-medium text-ink border border-border/70 shadow-xs">
        <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        {meta.label}
      </span>
    </div>
  );
}
