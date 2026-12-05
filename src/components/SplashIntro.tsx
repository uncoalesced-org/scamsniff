// Engineered by uncoalesced
import { useEffect } from 'react';
import { PALETTE } from '../lib/tokens';

interface SplashIntroProps {
  onDone: () => void;
}

// Exact 18x18 exclamation grid from assets/generate-assets.py (rows 2..15, center 2x2 hole at 8-9,8-9 preserved).
const GRID_18X18 = [
  '..................',
  '..................',
  '.......####.......',
  '.......####.......',
  '.......####.......',
  '.......####.......',
  '.......####.......',
  '.......####.......',
  '.......#..#.......',
  '.......#..#.......',
  '........##........',
  '........##........',
  '..................',
  '..................',
  '........##........',
  '........##........',
  '..................',
  '..................',
];

const CELLS: Array<{ r: number; c: number; isCircle: boolean; delayMs: number }> = [];
for (let r = 0; r < 18; r++) {
  for (let c = 0; c < 18; c++) {
    if (GRID_18X18[r][c] === '#') {
      // Fill strictly from bottom row (r=15) to top row (r=2).
      const delayMs = (15 - r) * 55;
      CELLS.push({ r, c, isCircle: r >= 14 || (r + c) % 3 === 0, delayMs });
    }
  }
}

export function SplashIntro({ onDone }: SplashIntroProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 1150);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div
      role="status"
      aria-label="Loading ScamSniffer"
      onClick={onDone}
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-graphite p-6"
    >
      <div className="rounded-md border border-border-dark bg-ground-dark p-6">
        <svg viewBox="0 0 180 180" className="h-32 w-32" role="img" aria-label="ScamSniffer mark loading">
          {CELLS.map(({ r, c, isCircle, delayMs }) => {
            const cx = c * 10 + 5;
            const cy = r * 10 + 5;
            return (
              <g key={`${r}-${c}`}>
                {/* Hollow / outlined empty cell */}
                {isCircle ? (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={3.7}
                    fill="none"
                    stroke={PALETTE.borderDark}
                    strokeWidth={0.9}
                  />
                ) : (
                  <rect
                    x={cx - 4}
                    y={cy - 4}
                    width={8}
                    height={8}
                    rx={1.4}
                    fill="none"
                    stroke={PALETTE.borderDark}
                    strokeWidth={0.9}
                  />
                )}

                {/* Bottom-to-top Watermelon fill */}
                {isCircle ? (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={3.9}
                    fill={PALETTE.watermelon}
                    className="ss-dot-fill"
                    style={{ animationDelay: `${delayMs}ms` }}
                  />
                ) : (
                  <rect
                    x={cx - 4.1}
                    y={cy - 4.1}
                    width={8.2}
                    height={8.2}
                    rx={1.5}
                    fill={PALETTE.watermelon}
                    className="ss-dot-fill"
                    style={{ animationDelay: `${delayMs}ms` }}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <p className="ss-heading mt-5 text-2xl tracking-tight text-porcelain">ScamSniffer</p>
      <p className="mt-1 font-mono text-xs uppercase tracking-widest text-muted-dark">
        Project ArchAngel
      </p>
    </div>
  );
}
