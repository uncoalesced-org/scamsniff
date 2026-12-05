// Engineered by uncoalesced
import { useCallback, useEffect, useRef, useState } from 'react';
import { PALETTE } from '../lib/tokens';
import type { RiskLevel } from '../lib/types';

interface DocumentPiP {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPiP;
  }
}

export interface ScreenShieldState {
  displaySupported: boolean;
  pipSupported: boolean;
  sharing: boolean;
  pipOpen: boolean;
  error: string | null;
  startSharing: () => Promise<boolean>;
  stopSharing: () => void;
  captureFrame: () => string | null;
  openFloatingButton: (onCapture: () => void, riskLevel: RiskLevel | null, headline: string) => Promise<void>;
  updateFloatingStatus: (riskLevel: RiskLevel | null, headline: string, busy: boolean) => void;
  closeFloatingButton: () => void;
}

const RISK_LABEL: Record<RiskLevel, string> = {
  safe: 'SAFE',
  caution: 'CAUTION',
  danger: 'SCAM ALERT',
};

const RISK_COLOR: Record<RiskLevel, string> = {
  safe: PALETTE.palmLeaf,
  caution: PALETTE.sandyBrown,
  danger: PALETTE.watermelon,
};

export function useScreenShield(): ScreenShieldState {
  const displaySupported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function');

  const pipSupported =
    typeof window !== 'undefined' && Boolean(window.documentPictureInPicture?.requestWindow);

  const [sharing, setSharing] = useState(false);
  const [pipOpen, setPipOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);

  const closeFloatingButton = useCallback(() => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
    }
    pipWindowRef.current = null;
    setPipOpen(false);
  }, []);

  const stopSharing = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current = null;
    }
    closeFloatingButton();
    setSharing(false);
  }, [closeFloatingButton]);

  const startSharing = useCallback(async (): Promise<boolean> => {
    if (!displaySupported) {
      setError('Screen sharing is not available in this mobile browser. Use Screenshot Scan or Camera Scan below.');
      return false;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 5 },
        audio: false,
      });

      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();

      const [track] = stream.getVideoTracks();
      if (track) {
        track.addEventListener('ended', () => {
          stopSharing();
        });
      }

      streamRef.current = stream;
      videoRef.current = video;
      setSharing(true);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Screen share was cancelled.';
      setError(msg.includes('Permission') || msg.includes('NotAllowed')
        ? 'Screen share permission was declined. You can upload a screenshot or point your camera below instead.'
        : msg);
      return false;
    }
  }, [displaySupported, stopSharing]);

  const captureFrame = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return null;

    const maxWidth = 1024;
    const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.82);
  }, []);

  const updateFloatingStatus = useCallback(
    (riskLevel: RiskLevel | null, headline: string, busy: boolean) => {
      const pipWin = pipWindowRef.current;
      if (!pipWin || pipWin.closed) return;

      const statusEl = pipWin.document.getElementById('ss-pip-status');
      const headlineEl = pipWin.document.getElementById('ss-pip-headline');
      const btnEl = pipWin.document.getElementById('ss-pip-btn') as HTMLButtonElement | null;

      if (statusEl) {
        statusEl.textContent = busy
          ? 'CHECKING...'
          : riskLevel
            ? RISK_LABEL[riskLevel]
            : 'READY';
        statusEl.style.borderColor = riskLevel ? RISK_COLOR[riskLevel] : PALETTE.borderDark;
        statusEl.style.color = PALETTE.porcelain;
      }
      if (headlineEl) {
        headlineEl.textContent = busy ? 'Checking...' : headline || 'Ready';
      }
      if (btnEl) {
        btnEl.disabled = busy;
        btnEl.textContent = busy ? 'Checking...' : 'Sniff Screen';
      }
    },
    [],
  );

  const openFloatingButton = useCallback(
    async (onCapture: () => void, riskLevel: RiskLevel | null, headline: string) => {
      if (!pipSupported || !window.documentPictureInPicture) return;
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.focus();
        return;
      }

      try {
        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: 240,
          height: 92,
        });
        pipWindowRef.current = pipWin;
        setPipOpen(true);

        const doc = pipWin.document;
        doc.body.style.margin = '0';
        doc.body.style.padding = '8px';
        doc.body.style.backgroundColor = PALETTE.groundDark;
        doc.body.style.color = PALETTE.porcelain;
        doc.body.style.fontFamily = 'system-ui, -apple-system, sans-serif';

        const wrapper = doc.createElement('div');
        wrapper.style.display = 'flex';
        wrapper.style.flexDirection = 'column';
        wrapper.style.gap = '6px';

        const topRow = doc.createElement('div');
        topRow.style.display = 'flex';
        topRow.style.alignItems = 'center';
        topRow.style.justifyContent = 'space-between';

        const brand = doc.createElement('strong');
        brand.textContent = 'ScamSniffer';
        brand.style.fontFamily = 'monospace';
        brand.style.fontSize = '11px';

        const statusBadge = doc.createElement('span');
        statusBadge.id = 'ss-pip-status';
        statusBadge.style.fontFamily = 'monospace';
        statusBadge.style.fontSize = '10px';
        statusBadge.style.padding = '1px 6px';
        statusBadge.style.borderRadius = '4px';
        statusBadge.style.border = `1px solid ${riskLevel ? RISK_COLOR[riskLevel] : PALETTE.borderDark}`;
        statusBadge.textContent = riskLevel ? RISK_LABEL[riskLevel] : 'READY';

        topRow.appendChild(brand);
        topRow.appendChild(statusBadge);

        const headlineEl = doc.createElement('div');
        headlineEl.id = 'ss-pip-headline';
        headlineEl.style.fontSize = '11px';
        headlineEl.style.whiteSpace = 'nowrap';
        headlineEl.style.overflow = 'hidden';
        headlineEl.style.textOverflow = 'ellipsis';
        headlineEl.style.color = PALETTE.mutedDark;
        headlineEl.textContent = headline || 'Ready';

        const btn = doc.createElement('button');
        btn.id = 'ss-pip-btn';
        btn.type = 'button';
        btn.textContent = 'Sniff Screen';
        btn.style.width = '100%';
        btn.style.padding = '6px 8px';
        btn.style.borderRadius = '4px';
        btn.style.border = `1px solid ${PALETTE.watermelonShade}`;
        btn.style.backgroundColor = PALETTE.watermelon;
        btn.style.color = PALETTE.porcelain;
        btn.style.fontFamily = 'monospace';
        btn.style.fontWeight = '600';
        btn.style.fontSize = '11px';
        btn.style.cursor = 'pointer';
        btn.addEventListener('click', () => {
          onCapture();
        });

        wrapper.appendChild(topRow);
        wrapper.appendChild(headlineEl);
        wrapper.appendChild(btn);
        doc.body.appendChild(wrapper);

        pipWin.addEventListener('pagehide', () => {
          pipWindowRef.current = null;
          setPipOpen(false);
        });
      } catch {
        setError('Floating button could not open. Use the "Sniff Screen Now" button at the top of this tab.');
      }
    },
    [pipSupported],
  );

  useEffect(() => {
    return () => {
      stopSharing();
    };
  }, [stopSharing]);

  return {
    displaySupported,
    pipSupported,
    sharing,
    pipOpen,
    error,
    startSharing,
    stopSharing,
    captureFrame,
    openFloatingButton,
    updateFloatingStatus,
    closeFloatingButton,
  };
}
