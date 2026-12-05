// Engineered by uncoalesced
import type {
  AnalyzeResponse,
  DetectedSignal,
  HookTacticId,
  OfficialHelpline,
  RiskLevel,
  ScamCategory,
} from './types';

export const OFFICIAL_HELPLINES: OfficialHelpline[] = [
  { label: 'National Cyber Crime Helpline', value: '1930' },
  { label: 'Report Online', value: 'cybercrime.gov.in' },
  { label: 'Chakshu Fraud Portal', value: 'sancharsaathi.gov.in' },
];

export const HOOK_TACTIC_META: Record<
  HookTacticId,
  { label: string; shortLabel: string; description: string }
> = {
  authority_impersonation: {
    label: 'Authority Impersonation',
    shortLabel: 'Fake Authority',
    description: 'Claims to be Police, CBI, ED, TRAI, RBI, Customs, or Bank Fraud staff.',
  },
  urgency_deadline: {
    label: 'Urgency & Deadlines',
    shortLabel: 'False Urgency',
    description: 'Pressures you to act within minutes or hours before a freeze or arrest.',
  },
  secrecy_isolation: {
    label: 'Secrecy & Isolation',
    shortLabel: 'Keep Secret',
    description: 'Tells you not to hang up, stay on video, or hide this from your family.',
  },
  fear_threat: {
    label: 'Fear & Legal Threat',
    shortLabel: 'Fear / Arrest',
    description: 'Uses arrest warrants, illegal parcels, jail threats, or panic to block thinking.',
  },
  payment_otp_remote: {
    label: 'Money, OTP or Remote App',
    shortLabel: 'Money / OTP',
    description: 'Asks for UPI transfer, verification deposit, OTP, APK, or screen-share app.',
  },
  cloned_voice_emergency: {
    label: 'Relative Emergency / Voice Trap',
    shortLabel: 'Family Panic',
    description: 'Sounds like a loved one in sudden trouble asking for fast cash from a new number.',
  },
};

interface RuleSpec {
  tactic: HookTacticId;
  severity: 'medium' | 'high';
  explanation: string;
  patterns: RegExp[];
}

const HOOK_RULES: RuleSpec[] = [
  {
    tactic: 'authority_impersonation',
    severity: 'high',
    explanation: 'Real Indian police, CBI, RBI, and courts never conduct investigations or arrests over phone or video calls.',
    patterns: [
      /\b(?:cbi|enforcement directorate|narcotics|ncb|trai|rbi|reserve bank|cyber\s*crime\s*police|mumbai\s*police|delhi\s*police|crime\s*branch|supreme\s*court|customs\s*(?:officer|department)|income\s*tax\s*department)\b/i,
      /\b(?:arrest\s*warrant|non-bailable\s*warrant|fir\s*(?:number|no|registered|filed)|warrant\s*issued|case\s*id|cbi\s*officer)\b/i,
      /\b(?:fedex|dhl|bluedart|india\s*post)\b[^.!?\n]{0,60}\b(?:parcel|aadhaar|aadhar|drugs|passport|customs|seized)\b/i,
      /\b(?:kyc\s*(?:department|team|officer|update)|bank\s*fraud\s*department)\b/i,
    ],
  },
  {
    tactic: 'secrecy_isolation',
    severity: 'high',
    explanation: 'Scammers force secrecy and keep you on the line so nobody nearby can warn you.',
    patterns: [
      /\b(?:do\s*not|don'?t|never)\s+(?:tell|inform|call|share\s+with)\s+(?:anyone|anybody|your\s+family|mom|dad|mother|father|husband|wife|son|daughter|friends)\b/i,
      /\b(?:stay\s+on\s+(?:the\s+)?(?:line|call|video|skype|whatsapp)|do\s*not\s*(?:disconnect|hang\s*up|cut\s+the\s+call)|keep\s+(?:this\s+)?(?:confidential|secret|private)|lock\s+(?:your|the)\s+door)\b/i,
      /\b(?:confidential\s+investigation|national\s+security\s+matter|digital\s+arrest)\b/i,
    ],
  },
  {
    tactic: 'fear_threat',
    severity: 'high',
    explanation: 'Threatening jail, seizures, or frozen accounts is designed to create panic.',
    patterns: [
      /\b(?:digital\s+arrest|under\s+digital\s+arrest|money\s+laundering|hawala|illegal\s+parcel|mdma|drugs\s+found|aadhaar\s+(?:is\s+)?(?:linked|used|flagged))\b/i,
      /\b(?:police\s+will\s+(?:come|arrive|arrest)|you\s+will\s+be\s+arrested|send\s+(?:a\s+)?(?:team|officers)\s+to\s+your\s+(?:house|home)|straight\s+to\s+jail)\b/i,
      /\b(?:account\s+will\s+be\s+(?:frozen|blocked|suspended|closed)|sim\s+(?:card\s+)?will\s+be\s+(?:blocked|disconnected))\b/i,
    ],
  },
  {
    tactic: 'urgency_deadline',
    severity: 'medium',
    explanation: 'Artificial countdowns push you to obey before checking with your bank or family.',
    patterns: [
      /\b(?:within\s+(?:\d+\s+)?(?:minutes?|hours?)|in\s+(?:10|15|30|60)\s+minutes|today\s+itself|right\s+now|immediately|final\s+(?:warning|notice)|last\s+chance|urgent\s+action\s+required)\b/i,
      /\b(?:avoid\s+(?:arrest|blocking|suspension|legal\s+action)|before\s+(?:midnight|5\s*pm|tonight))\b/i,
    ],
  },
  {
    tactic: 'payment_otp_remote',
    severity: 'high',
    explanation: 'In India, you NEVER enter your UPI PIN or scan a QR code to receive money, and banks never ask for OTPs or screen-share apps.',
    patterns: [
      /\b(?:enter|type|put|approve)\s+(?:your\s+)?(?:upi\s*)?pin\s+(?:to\s+)?(?:receive|claim|get|accept|credit)\b/i,
      /\b(?:scan\s+(?:this\s+)?qr\s*(?:code)?\s+(?:to\s+)?(?:receive|claim|get)|accept\s+(?:the\s+)?collect\s+request|approve\s+(?:autopay|mandate)|wrongly\s+(?:transferred|credited|sent)\s+(?:money|rs\.?|inr))\b/i,
      /\b(?:safe\s+account|rbi\s+(?:verification\s+)?account|escrow\s+account|security\s+deposit|refundable\s+deposit|clearance\s+fee|processing\s+fee|verification\s+transfer)\b/i,
      /\b(?:anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|share\s+your\s+screen|remote\s+access)\b/i,
      /\b(?:share|tell\s+me|send|read\s+out|enter)\s+(?:your\s+|the\s+)?(?:otp|pin|cvv|mpin|upi\s*pin|password)\b/i,
      /\b(?:send|transfer|pay)\s+(?:rs\.?|inr|rupees)?\s*\d[\d,]*(?:\s*(?:via|by|on))?\s*(?:upi|gpay|google\s*pay|phonepe|paytm|imps|neft)?\b/i,
      /\b(?:download|install)\s+(?:this\s+)?(?:apk|app|link)\b/i,
    ],
  },
  {
    tactic: 'authority_impersonation',
    severity: 'high',
    explanation: 'Real Indian banks and government offices never use free Gmail, Yahoo, or Hotmail addresses for official notices.',
    patterns: [
      /\b(?:sbi|hdfc|icici|axis|rbi|cbi|kyc|refund|tax|customs)[a-z0-9._-]*@(?:gmail|yahoo|hotmail|outlook|rediffmail)\.(?:com|co\.in)\b/i,
    ],
  },
  {
    tactic: 'cloned_voice_emergency',
    severity: 'high',
    explanation: 'AI voice cloning can imitate a relative from a short social-media clip, paired with a new-number emergency story.',
    patterns: [
      /\b(?:mom|dad|mama|papa|mummy|daddy|bhai|bro|beta|uncle|aunty|son|daughter)\b[^.!?\n]{0,80}\b(?:accident|hospital|police\s+station|arrested|crashed|emergency|phone\s+(?:broke|stolen|lost)|new\s+number|friend'?s\s+(?:phone|number|upi))\b/i,
      /\b(?:friend'?s\s+(?:phone|number|upi)|my\s+phone\s+(?:broke|died|is\s+damaged)|calling\s+from\s+(?:a\s+)?(?:new|different|friend'?s)\s+number)\b[^.!?\n]{0,80}\b(?:money|upi|transfer|send|rs\.?|rupees|hospital|bail)\b/i,
    ],
  },
];

const SUSPICIOUS_URL_REGEX =
  /https?:\/\/[^\s"'<>]+/gi;

const OFFICIAL_SAFE_DOMAINS = new Set([
  'sbi.co.in',
  'onlinesbi.sbi',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'rbi.org.in',
  'cybercrime.gov.in',
  'sancharsaathi.gov.in',
  'incometax.gov.in',
  'uidai.gov.in',
]);

function checkSuspiciousUrls(text: string): DetectedSignal | null {
  const urls = text.match(SUSPICIOUS_URL_REGEX);
  if (!urls || urls.length === 0) return null;

  for (const rawUrl of urls) {
    let host = '';
    try {
      host = new URL(rawUrl).hostname.toLowerCase();
    } catch {
      continue;
    }

    const isOfficial = Array.from(OFFICIAL_SAFE_DOMAINS).some(
      (d) => host === d || host.endsWith(`.${d}`),
    );
    if (isOfficial && !/\.apk(?:$|\?)/i.test(rawUrl)) continue;

    const looksLikeShortener = /^(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy|is\.gd)$/i.test(host);
    const looksLikeRawIp = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
    const hasApk = /\.apk(?:$|\?)/i.test(rawUrl);
    const hasBrandKeyword = /(?:sbi|hdfc|icici|axis|rbi|cbi|kyc|trai|fedex|indpost|aadhaar|verify|update)/i.test(rawUrl);
    const riskyTld = /\.(?:xyz|top|click|site|online|info|shop|live|tk|ml|ga)$/i.test(host);

    if (looksLikeShortener || looksLikeRawIp || hasApk || (hasBrandKeyword && !isOfficial) || riskyTld) {
      return {
        tactic: 'payment_otp_remote',
        label: 'Suspicious Link or APK',
        quote: rawUrl.slice(0, 80),
        explanation: 'This link does not match an official bank or government website, or points to an APK installer.',
        severity: 'high',
      };
    }
  }
  return null;
}

function findFirstMatch(text: string, patterns: RegExp[]): string | null {
  for (const rx of patterns) {
    const m = text.match(rx);
    if (m && m[0]) {
      return m[0].trim().slice(0, 90);
    }
  }
  return null;
}

function inferCategory(text: string, signals: DetectedSignal[]): ScamCategory {
  const lower = text.toLowerCase();
  const tactics = new Set(signals.map((s) => s.tactic));

  if (
    tactics.has('cloned_voice_emergency') ||
    (/\b(mom|dad|mama|papa|mummy|daddy|son|daughter)\b/i.test(lower) &&
      /\b(accident|hospital|friend'?s\s+upi|new\s+number)\b/i.test(lower))
  ) {
    return 'cloned_voice_relative';
  }
  if (
    /\b(digital\s+arrest|cbi|enforcement\s+directorate|mumbai\s+police|delhi\s+police|cyber\s*crime\s*police|warrant|money\s+laundering)\b/i.test(
      lower,
    )
  ) {
    return 'digital_arrest';
  }
  if (/\b(fedex|dhl|customs|parcel|seized)\b/i.test(lower)) {
    return 'courier_customs';
  }
  if (
    /\b(?:upi\s*pin\s+to\s+receive|scan\s+(?:this\s+)?qr\s*(?:code)?\s+to\s+receive|collect\s+request|autopay\s+mandate|cashback\s+refund|wrongly\s+(?:transferred|credited))\b/i.test(
      lower,
    )
  ) {
    return 'upi_refund';
  }
  if (/\b(kyc|pan\s+card|account\s+will\s+be\s+(?:blocked|frozen|suspended)|otp|cvv|anydesk|teamviewer)\b/i.test(lower)) {
    return 'bank_kyc';
  }
  if (/\b(part-time\s+job|telegram\s+task|daily\s+income|guaranteed\s+return|crypto\s+profit)\b/i.test(lower)) {
    return 'job_investment';
  }
  if (signals.some((s) => s.label === 'Suspicious Link or APK')) {
    return 'phishing_link';
  }
  return 'none';
}

function buildGuidance(
  riskLevel: RiskLevel,
  category: ScamCategory,
): {
  headline: string;
  plainSummary: string;
  whatToSayNow: string;
  safeQuestionCheck?: string;
  actionChecklist: string[];
} {
  if (riskLevel === 'safe') {
    return {
      headline: 'No clear scam pressure detected',
      plainSummary:
        'This does not show common threat, secrecy, OTP, or fake authority tricks. Still, never share an OTP or PIN with anyone.',
      whatToSayNow:
        'Thank you. I will verify this directly through my official app or saved number before taking any action.',
      actionChecklist: [
        'Double-check any sender number or website directly inside your official bank or service app.',
        'Never share OTPs, UPI PINs, or remote-access codes, even with people you know.',
        'If anything feels rushed or secretive later, hang up and call a trusted family member.',
      ],
    };
  }

  if (riskLevel === 'caution') {
    return {
      headline: 'Pause before replying or clicking',
      plainSummary:
        'There is at least one pressure or verification red flag. Slow down and check through an official number you already trust.',
      whatToSayNow:
        'I do not handle urgent account or official requests on this call. I will call back using the official number on my card or website.',
      actionChecklist: [
        'Do not click links, install apps, or send money while someone is rushing you.',
        'Hang up and dial your bank or family member directly using a saved number.',
        'Show this message or call to someone sitting near you before acting.',
      ],
    };
  }

  if (category === 'cloned_voice_relative') {
    return {
      headline: 'Likely AI Voice-Clone Family Scam - Do Not Send Money',
      plainSummary:
        'Scammers clone a loved one\'s voice from social videos and claim an emergency from a new number while telling you to keep it secret.',
      whatToSayNow:
        'I am going to hang up right now and call you back on your regular saved phone number.',
      safeQuestionCheck:
        'Before sending a single rupee, ask a private memory question an AI clone cannot answer (for example: "What was our old dog\'s name?" or "Which school did we visit last month?"). Then hang up and call their real saved number.',
      actionChecklist: [
        'Hang up immediately and call your relative directly on their saved phone number.',
        'Call another family member right now to confirm where they actually are.',
        'Never transfer money to a stranger\'s or "friend\'s" UPI ID under panic.',
      ],
    };
  }

  if (category === 'digital_arrest' || category === 'courier_customs') {
    return {
      headline: 'SCAM ALERT: Fake Police / Digital Arrest Trap',
      plainSummary:
        'Indian Police, CBI, ED, and Courts NEVER conduct "digital arrests" or ask for money on video calls. Hang up right now.',
      whatToSayNow:
        'Real police do not investigate on video calls or ask for money. I am ending this call now and reporting this number to 1930.',
      actionChecklist: [
        'End the call or video call immediately. Do not stay on the line out of fear.',
        'Tell a family member or neighbor right now so you are not isolated.',
        'Report the caller number on 1930 or cybercrime.gov.in (no money is lost once you hang up).',
      ],
    };
  }

  if (category === 'upi_refund') {
    return {
      headline: 'SCAM ALERT: Fake UPI Refund / PIN-to-Receive Trap',
      plainSummary:
        'In India, you NEVER enter your UPI PIN or scan a QR code to RECEIVE money. Entering your PIN ALWAYS sends money OUT of your bank account.',
      whatToSayNow:
        'I will never enter my UPI PIN or approve a collect request to receive money. I am declining this right now.',
      actionChecklist: [
        'Tap DECLINE on any UPI collect or AutoPay request immediately.',
        'Never enter your 4 or 6 digit UPI PIN unless you are paying someone you trust.',
        'Report the sender UPI ID and number on 1930 or cybercrime.gov.in.',
      ],
    };
  }

  return {
    headline: 'SCAM ALERT: Do Not Click, Share OTP, or Pay',
    plainSummary:
      'This uses fake urgency or account-freeze threats to steal your OTP, money, or phone control via a screen-share app or link.',
    whatToSayNow:
      'I never share OTPs, install apps, or update KYC on calls or links. I am hanging up and checking at my bank branch.',
    actionChecklist: [
      'Hang up and do not tap any link or install AnyDesk, TeamViewer, or any APK file.',
      'Call your bank using the helpline printed on the back of your debit or credit card.',
      'If you already shared a code or paid, call 1930 immediately to freeze the transaction.',
    ],
  };
}

export function analyzeLocally(
  rawText: string,
  mode: 'live_call' | 'message',
): AnalyzeResponse {
  const start = Date.now();
  const text = rawText.trim();
  const signals: DetectedSignal[] = [];

  for (const rule of HOOK_RULES) {
    const quote = findFirstMatch(text, rule.patterns);
    if (quote) {
      signals.push({
        tactic: rule.tactic,
        label: HOOK_TACTIC_META[rule.tactic].label,
        quote,
        explanation: rule.explanation,
        severity: rule.severity,
      });
    }
  }

  const urlSignal = checkSuspiciousUrls(text);
  if (urlSignal) {
    const existingPaymentIdx = signals.findIndex((s) => s.tactic === 'payment_otp_remote');
    if (existingPaymentIdx === -1) {
      signals.push(urlSignal);
    } else {
      signals[existingPaymentIdx] = {
        ...signals[existingPaymentIdx],
        quote: `${signals[existingPaymentIdx].quote} | ${urlSignal.quote}`,
      };
    }
  }

  const highCount = signals.filter((s) => s.severity === 'high').length;
  let riskScore = 8;
  if (signals.length > 0) {
    riskScore = Math.min(98, 22 + signals.length * 18 + highCount * 14);
  }

  let riskLevel: RiskLevel = 'safe';
  if (signals.length >= 2 || highCount >= 2 || riskScore >= 65) {
    riskLevel = 'danger';
  } else if (signals.length === 1) {
    riskLevel = 'caution';
  }

  const category = inferCategory(text, signals);
  const guidance = buildGuidance(riskLevel, category);

  return {
    ok: true,
    riskLevel,
    riskScore,
    scamCategory: category,
    headline: guidance.headline,
    plainSummary: guidance.plainSummary,
    signals,
    whatToSayNow: guidance.whatToSayNow,
    safeQuestionCheck: guidance.safeQuestionCheck,
    actionChecklist: guidance.actionChecklist,
    officialHelplines: OFFICIAL_HELPLINES,
    providerUsed: 'local-engine',
    modelUsed: mode === 'live_call' ? 'hook-detector-v1 (live)' : 'hook-detector-v1',
    latencyMs: Math.max(1, Date.now() - start),
    fallbackUsed: false,
  };
}
