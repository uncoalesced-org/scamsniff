// Engineered by uncoalesced
import { ArrowLeft } from 'lucide-react';
import { ScamSniffMark } from './ScamSniffMark';

interface NotFoundPageProps {
  onGoHome: () => void;
}

export function NotFoundPage({ onGoHome }: NotFoundPageProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-graphite px-4 text-porcelain">
      <div className="w-full max-w-md rounded-md border border-border-dark bg-ground-dark p-6 text-center">
        <div className="mx-auto flex justify-center">
          <ScamSniffMark size={56} framed />
        </div>
        <p className="mt-4 font-mono text-xs uppercase tracking-widest text-watermelon-tint">
          Error 404
        </p>
        <h1 className="ss-heading mt-2 text-2xl text-porcelain">Page not found</h1>
        <p className="mt-2 text-sm text-muted-dark">
          This path does not exist on ScamSniffer. Return to the main shield to check screens, deepfakes, numbers, or talk to ArchAngel.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-sm border border-watermelon-shade bg-watermelon px-5 py-2.5 font-mono text-xs font-semibold text-porcelain transition-colors hover:bg-watermelon-shade"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to ScamSniffer</span>
        </button>
      </div>
    </div>
  );
}
