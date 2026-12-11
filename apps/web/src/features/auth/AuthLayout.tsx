import { Ticket } from 'lucide-react';

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink lg:grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-primary p-12 text-white">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-xl font-semibold tracking-tight">Venue</span>
        </div>

        <div className="max-w-md space-y-4">
          <h2
            className="text-4xl leading-tight font-medium tracking-tight"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            Find your next experience.
          </h2>
          <p className="text-base text-white/80 leading-relaxed">
            Discover live concerts, practitioner conferences, theatre performances, and workshops —
            and reserve your seats with transparent availability.
          </p>
        </div>

        <p className="text-xs text-white/80">Venue Ticket Reservation Platform</p>
      </div>

      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md space-y-6">
          <div className="flex lg:hidden items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white">
              <Ticket className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-lg font-semibold leading-tight text-ink">Venue</p>
              <p className="text-xs text-muted">Find your next experience.</p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-6 sm:p-8 shadow-xs">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
