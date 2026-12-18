import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

import { joinClasses } from './classNames.js';
import { IconButton } from './primitives.jsx';

const toneStyles = {
  info: {
    className: 'border-blue-soft bg-surface text-text',
    Icon: Info,
  },
  success: {
    className: 'border-green-soft bg-surface text-text',
    Icon: CheckCircle2,
  },
  warning: {
    className: 'border-amber-soft bg-surface text-text',
    Icon: AlertTriangle,
  },
  error: {
    className: 'border-red-soft bg-surface text-text',
    Icon: AlertTriangle,
  },
};

export function Notifications({ notices = [], onDismiss }) {
  return (
    <div
      aria-live="polite"
      aria-relevant="additions text"
      className="pointer-events-none fixed bottom-4 right-4 z-50 grid w-[min(24rem,calc(100vw-2rem))] gap-3"
      role="status"
    >
      <AnimatePresence initial={false}>
        {notices.map((notice) => {
          const tone = toneStyles[notice.tone] ?? toneStyles.info;
          const Icon = tone.Icon;

          return (
            <motion.div
              key={notice.id}
              animate={{ opacity: 1, y: 0 }}
              className={joinClasses(
                'pointer-events-auto rounded-md border p-4 shadow-lg',
                tone.className,
              )}
              exit={{ opacity: 0, y: 8 }}
              initial={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.22 }}
            >
              <div className="flex items-start gap-3">
                <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-action" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{notice.title}</p>
                  {notice.message ? (
                    <p className="mt-1 text-sm leading-6 text-muted">{notice.message}</p>
                  ) : null}
                </div>
                {onDismiss ? (
                  <IconButton
                    className="-mr-2 -mt-2"
                    label={`Dismiss ${notice.title}`}
                    onClick={() => onDismiss(notice.id)}
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </IconButton>
                ) : null}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
