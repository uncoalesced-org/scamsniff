// Engineered by uncoalesced
import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Play, RotateCcw, Send, Volume2, VolumeX } from 'lucide-react';
import { speakPlainText, stopSpeaking, useLiveSpeech } from '../hooks/useLiveSpeech';
import { DEMO_SCENARIOS } from '../lib/scenarios';

interface LiveCallShieldProps {
  largeText: boolean;
  transcript: string;
  onTranscriptChange: (nextText: string) => void;
  onClear: () => void;
}

export function LiveCallShield({
  largeText,
  transcript,
  onTranscriptChange,
  onClear,
}: LiveCallShieldProps) {
  const [manualLine, setManualLine] = useState('');
  const [speakDemoVoice, setSpeakDemoVoice] = useState(false);
  const [demoRunningId, setDemoRunningId] = useState<string | null>(null);

  const demoTimerRef = useRef<number | null>(null);
  const transcriptRef = useRef(transcript);
  transcriptRef.current = transcript;

  const speech = useLiveSpeech((phrase) => {
    const next = transcriptRef.current ? `${transcriptRef.current}\n${phrase}` : phrase;
    onTranscriptChange(next);
  });

  const stopDemo = () => {
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    stopSpeaking();
    setDemoRunningId(null);
  };

  useEffect(() => {
    return () => {
      if (demoTimerRef.current !== null) {
        window.clearInterval(demoTimerRef.current);
      }
      stopSpeaking();
    };
  }, []);

  const startCallDemo = (scenarioId: string) => {
    const scenario = DEMO_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario || !scenario.liveLines || scenario.liveLines.length === 0) return;

    stopDemo();
    speech.stop();
    onClear();
    setDemoRunningId(scenario.id);

    const lines = scenario.liveLines;
    let index = 0;

    const pushNext = () => {
      const line = lines[index];
      if (!line) {
        stopDemo();
        return;
      }
      if (speakDemoVoice) {
        speakPlainText(line);
      }
      const next = index === 0 ? line : `${transcriptRef.current}\n${line}`;
      onTranscriptChange(next);
      index += 1;
      if (index >= lines.length) {
        if (demoTimerRef.current !== null) {
          window.clearInterval(demoTimerRef.current);
          demoTimerRef.current = null;
        }
        setDemoRunningId(null);
      }
    };

    pushNext();
    demoTimerRef.current = window.setInterval(pushNext, 1900);
  };

  const handleAddManualLine = () => {
    const clean = manualLine.trim();
    if (!clean) return;
    const next = transcript ? `${transcript}\n${clean}` : clean;
    onTranscriptChange(next);
    setManualLine('');
  };

  const lines = transcript ? transcript.split('\n').filter(Boolean) : [];

  return (
    <div className="space-y-4">
      <section className="rounded-md border border-border-dark bg-ground-dark p-5">
        <p className="ss-eyebrow">Speakerphone Co-Pilot</p>
        <h2 className={`ss-heading mt-1.5 text-porcelain ${largeText ? 'text-2xl' : 'text-lg'}`}>
          Put the caller on speaker. ScamSniffer listens for pressure traps live.
        </h2>
        <p className={`mt-2 text-muted-dark ${largeText ? 'text-base' : 'text-sm'}`}>
          Every phrase is checked on your device in under 1 ms, then verified by AI so you know if it is a fake arrest or voice-clone trap before acting.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              stopDemo();
              if (speech.listening) {
                speech.stop();
              } else {
                speech.start();
              }
            }}
            className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2.5 rounded-sm border px-4 py-3 font-mono text-sm font-semibold text-porcelain ${
              speech.listening
                ? 'border-watermelon-shade bg-watermelon hover:bg-watermelon-shade'
                : 'border-palm-leaf-shade bg-palm-leaf-shade hover:bg-palm-leaf'
            }`}
          >
            {speech.listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            <span>
              {speech.listening ? 'Stop Listening' : 'Put Caller on Speaker & Start Listening'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopDemo();
              speech.stop();
              onClear();
            }}
            className="inline-flex min-h-12 items-center gap-2 rounded-sm border border-border-dark bg-graphite px-3.5 py-2.5 font-mono text-xs text-porcelain hover:border-porcelain"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>

        {speech.error && (
          <p className="mt-3 rounded-sm border border-sandy-brown-shade bg-graphite px-3 py-2 text-xs text-sandy-brown-tint">
            {speech.error}
          </p>
        )}

        <div className="mt-4 rounded-sm border border-border-dark bg-graphite p-3.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-wider text-muted-dark">
              Live Call Transcript
            </span>
            <span className="font-mono text-xs text-moss">
              {speech.listening ? 'Listening...' : demoRunningId ? 'Streaming demo...' : `${lines.length} line(s)`}
            </span>
          </div>

          <div className={`mt-2.5 max-h-56 space-y-2 overflow-y-auto ${largeText ? 'text-base' : 'text-sm'}`}>
            {lines.length === 0 && !speech.interimText && (
              <p className="text-muted-dark">
                No call speech captured yet. Start listening, type what they said below, or run a live call demo.
              </p>
            )}
            {lines.map((line, i) => (
              <p
                key={`${i}-${line.slice(0, 16)}`}
                className="rounded-sm border border-border-dark bg-ground-dark px-3 py-2 text-porcelain"
              >
                <span className="mr-2 font-mono text-xs text-muted-dark">0{i + 1}</span>
                {line}
              </p>
            ))}
            {speech.interimText && (
              <p className="rounded-sm border border-sandy-brown-shade bg-ground-dark px-3 py-2 text-sandy-brown-tint">
                {speech.interimText}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={manualLine}
            onChange={(e) => setManualLine(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddManualLine();
            }}
            placeholder="Or type what the caller just said (e.g. 'Stay on video call, do not tell family')..."
            className="min-h-11 flex-1 rounded-sm border border-border-dark bg-graphite px-3 py-2 text-sm text-porcelain placeholder:text-muted-dark"
          />
          <button
            type="button"
            onClick={handleAddManualLine}
            disabled={!manualLine.trim()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-border-dark bg-graphite px-3.5 py-2 font-mono text-xs font-semibold text-porcelain hover:border-porcelain disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>Add</span>
          </button>
        </div>

        <div className="mt-5 border-t border-border-dark pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="ss-eyebrow">Live Call Escalation Simulator</p>
            <button
              type="button"
              onClick={() => setSpeakDemoVoice((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-sm border border-border-dark bg-graphite px-2.5 py-1 font-mono text-xs text-muted-dark hover:text-porcelain"
            >
              {speakDemoVoice ? <Volume2 className="h-3.5 w-3.5 text-palm-leaf" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{speakDemoVoice ? 'Demo Voice ON' : 'Demo Voice OFF'}</span>
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => startCallDemo('digital-arrest-call')}
              className="inline-flex items-center gap-1.5 rounded-sm border border-watermelon-shade bg-graphite px-3 py-2 font-mono text-xs text-watermelon-tint hover:border-watermelon"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Play Digital Arrest Call Demo</span>
            </button>
            <button
              type="button"
              onClick={() => startCallDemo('cloned-voice-relative')}
              className="inline-flex items-center gap-1.5 rounded-sm border border-sandy-brown-shade bg-graphite px-3 py-2 font-mono text-xs text-sandy-brown-tint hover:border-sandy-brown"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Play Cloned-Voice Relative Demo</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
