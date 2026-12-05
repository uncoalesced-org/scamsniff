// Engineered by uncoalesced
export type StatusTone = 'safe' | 'warn' | 'alert' | 'neutral';

interface StatusPillProps {
  tone: StatusTone;
  label: string;
}

const TONE_CLASSES: Record<StatusTone, { dot: string; text: string; border: string }> = {
  safe: {
    dot: 'bg-palm-leaf',
    text: 'text-palm-leaf-tint',
    border: 'border-palm-leaf-shade',
  },
  warn: {
    dot: 'bg-sandy-brown',
    text: 'text-sandy-brown-tint',
    border: 'border-sandy-brown-shade',
  },
  alert: {
    dot: 'bg-watermelon',
    text: 'text-watermelon-tint',
    border: 'border-watermelon-shade',
  },
  neutral: {
    dot: 'bg-moss',
    text: 'text-muted-dark',
    border: 'border-border-dark',
  },
};

export function StatusPill({ tone, label }: StatusPillProps) {
  const cls = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-sm border ${cls.border} bg-ground-dark px-2.5 py-1 font-mono text-xs tracking-wide ${cls.text}`}
    >
      <span className={`h-2 w-2 rounded-sm ${cls.dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
