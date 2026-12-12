import { motion } from 'motion/react';
import { pageVariants, transitionBase } from '../../lib/motion';
import { VenueLogo } from '../../components/ui/VenueLogo';

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-ink lg:grid lg:grid-cols-2">
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-primary p-12 text-white">
        <img
          src="/images/auth-hero.webp"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#122D25]/95 via-[#1B4539]/75 to-[#122D25]/70"
        />

        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={transitionBase}
          className="relative z-10"
        >
          <VenueLogo variant="full" tone="dark" size="lg" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...transitionBase, delay: 0.06 }}
          className="relative z-10 max-w-md space-y-4"
        >
          <h2
            className="text-4xl leading-tight font-medium tracking-tight"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            Find your next experience.
          </h2>
          <p className="text-base text-white/90 leading-relaxed">
            Discover live concerts, practitioner conferences, theatre performances, and workshops —
            and reserve your seats with transparent availability.
          </p>
        </motion.div>

        <p className="relative z-10 text-xs text-white/85">Venue Ticket Reservation Platform</p>
      </div>

      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6">
        <motion.div
          variants={pageVariants}
          initial="initial"
          animate="animate"
          className="w-full max-w-md space-y-6"
        >
          <div className="flex lg:hidden items-center justify-between">
            <VenueLogo variant="full" tone="light" size="md" />
            <p className="text-xs font-medium text-muted">Find your next experience.</p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-[var(--shadow-card)]">
            {children}
          </div>
        </motion.div>
      </main>
    </div>
  );
}
