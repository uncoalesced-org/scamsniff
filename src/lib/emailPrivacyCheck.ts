// Engineered by uncoalesced
import type { RiskLevel } from './types';

export interface EmailPrivacyReport {
  riskLevel: RiskLevel;
  headline: string;
  summary: string;
  senderFrom: string;
  replyToOrReturn: string;
  authSummary: string;
  trackingPixelsFound: number;
  findings: string[];
}

export const SAMPLE_PHISHING_EML = `From: SBI Security Desk <sbi.kyc.alert.desk@gmail.com>
Reply-To: verify-urgent@sbi-netbank-verify.top
Return-Path: <bounce@mailer-unknown.xyz>
Authentication-Results: mx.google.com; spf=fail (sender IP 185.22.11.4 not permitted); dkim=none; dmarc=fail
Subject: FINAL NOTICE - Savings Account Freeze Tonight
Content-Type: text/html; charset=UTF-8

<html><body>
<p>Dear Customer, your PAN KYC is suspended. Update now at http://sbi-netbank-verify.top/login</p>
<img src="https://track-open-ip.xyz/pixel.png?id=99182" width="1" height="1" style="display:none" />
</body></html>`;

function extractHeader(raw: string, name: string): string {
  const rx = new RegExp(`^${name}:\\s*(.+)$`, 'im');
  const m = raw.match(rx);
  return m ? m[1].trim() : '';
}

function extractEmailDomain(headerVal: string): string {
  const m = headerVal.match(/@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  return m ? m[1].toLowerCase() : '';
}

export function inspectRawEmailHeaders(rawEml: string): EmailPrivacyReport {
  const text = rawEml.trim();
  const findings: string[] = [];
  let dangerPoints = 0;

  const fromHeader = extractHeader(text, 'From');
  const replyToHeader = extractHeader(text, 'Reply-To');
  const returnPathHeader = extractHeader(text, 'Return-Path');
  const authHeader = extractHeader(text, 'Authentication-Results');

  const fromDomain = extractEmailDomain(fromHeader);
  const replyDomain = extractEmailDomain(replyToHeader);
  const returnDomain = extractEmailDomain(returnPathHeader);

  if (!fromHeader && !authHeader && !text.includes('<img')) {
    findings.push('Could not find standard From or Authentication headers. Drop a .eml file or paste raw headers.');
  }

  if (fromDomain && /^(?:gmail\.com|yahoo\.com|outlook\.com|hotmail\.com|rediffmail\.com)$/i.test(fromDomain)) {
    if (/(?:sbi|hdfc|icici|axis|rbi|cbi|kyc|tax|refund|security|bank|gov)/i.test(fromHeader)) {
      dangerPoints += 3;
      findings.push(`Spoofed official sender using free personal webmail (@${fromDomain}).`);
    }
  }

  if (fromDomain && replyDomain && fromDomain !== replyDomain) {
    dangerPoints += 2;
    findings.push(`From domain (@${fromDomain}) does not match Reply-To (@${replyDomain}).`);
  }

  if (fromDomain && returnDomain && fromDomain !== returnDomain && !returnDomain.endsWith(`.${fromDomain}`)) {
    dangerPoints += 1;
    findings.push(`From domain (@${fromDomain}) differs from Return-Path (@${returnDomain}).`);
  }

  if (/(?:spf=fail|spf=softfail|dkim=fail|dmarc=fail)/i.test(authHeader || text)) {
    dangerPoints += 3;
    findings.push('Email security check failed (SPF/DKIM/DMARC fail) - sender may be forged.');
  }

  // Count remote 1x1 tracking pixels or hidden beacon images without loading them.
  const imgTags = text.match(/<img\b[^>]*>/gi) ?? [];
  let trackingPixelsFound = 0;
  for (const tag of imgTags) {
    const isTiny = /width\s*=\s*["']?\s*[01]\s*["']?/i.test(tag) || /height\s*=\s*["']?\s*[01]\s*["']?/i.test(tag);
    const isHidden = /display\s*:\s*none|visibility\s*:\s*hidden/i.test(tag);
    const hasTrackHint = /(?:pixel|track|beacon|open\?|utm_|spy)/i.test(tag);
    if ((isTiny || isHidden || hasTrackHint) && /https?:\/\//i.test(tag)) {
      trackingPixelsFound += 1;
    }
  }
  if (trackingPixelsFound > 0) {
    dangerPoints += 2;
    findings.push(
      `Detected ${trackingPixelsFound} hidden remote tracking pixel(s) that leak your IP address if opened.`,
    );
  }

  const riskyUrlMatch = text.match(/https?:\/\/[^\s"'<>]+\.(?:xyz|top|click|site|apk|tk|ml)\b[^\s"'<>]*/i);
  if (riskyUrlMatch) {
    dangerPoints += 2;
    findings.push(`Suspicious link or APK detected: ${riskyUrlMatch[0].slice(0, 70)}`);
  }

  let riskLevel: RiskLevel = 'safe';
  if (dangerPoints >= 3) {
    riskLevel = 'danger';
  } else if (dangerPoints >= 1 || findings.length > 0) {
    riskLevel = 'caution';
  }

  const headline =
    riskLevel === 'danger'
      ? 'SCAM ALERT: Forged Sender or Hidden IP Tracker Found'
      : riskLevel === 'caution'
        ? 'CAUTION: Verify Sender Before Opening'
        : 'SAFE FORMAT: Authenticated Sender & Zero Tracking Pixels';

  const summary =
    riskLevel === 'danger'
      ? 'Inspected 100% locally in your browser without loading remote images or forwarding confidential data.'
      : riskLevel === 'caution'
        ? 'Some sender checks were unclear. Still avoid tapping links inside unfamiliar emails.'
        : 'Headers pass standard checks and no hidden IP-tracking pixels were detected.';

  return {
    riskLevel,
    headline,
    summary,
    senderFrom: fromHeader || 'Not shown',
    replyToOrReturn: replyToHeader || returnPathHeader || 'Matches sender / not set',
    authSummary: authHeader || 'No Authentication-Results header found',
    trackingPixelsFound,
    findings,
  };
}
