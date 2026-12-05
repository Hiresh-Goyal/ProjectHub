import { Link } from 'react-router';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EASE_OUT, EASE_OUT_QUINT } from '@/lib/motion';
import { AssistStage } from './assist-stage';

/** One line of the headline. It rises out of a clip, which is the page's single load-in moment. */
function Line({ children, delay }: { children: string; delay: number }) {
  return (
    <span className="-mb-[0.14em] block overflow-hidden pb-[0.14em]">
      <motion.span
        className="block"
        initial={{ y: '108%' }}
        animate={{ y: 0 }}
        transition={{ duration: 0.85, ease: EASE_OUT_QUINT, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}

export function Hero({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="hero-title">
      <div className="mx-auto w-full max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12 lg:pb-24">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-end lg:gap-12">
          <h1 id="hero-title" className="font-display text-[2.9rem] font-bold leading-[0.96] tracking-[-0.035em] sm:text-7xl lg:text-[4.9rem]">
            <Line delay={0.05}>Ask your board</Line> <Line delay={0.15}>what to do next.</Line>
          </h1>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.4 }}
            className="grid gap-6"
          >
            <p className="max-w-lg text-lg leading-relaxed text-muted-foreground">
              ProjectHub keeps your company’s projects, tasks and teammates in one place. The assistant reads the live board, points to what to
              look at first and suggests what is missing. Nothing is added until you say so.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to={signedIn ? '/app' : '/register'}>
                  {signedIn ? 'Open your workspace' : 'Create your workspace'} <ArrowRight aria-hidden />
                </Link>
              </Button>
              {!signedIn && (
                <Button asChild size="lg" variant="outline">
                  <Link to="/login">Sign in</Link>
                </Button>
              )}
            </div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE_OUT_QUINT, delay: 0.5 }}
          className="mt-8 sm:mt-10"
        >
          <AssistStage />
        </motion.div>
      </div>
    </section>
  );
}
