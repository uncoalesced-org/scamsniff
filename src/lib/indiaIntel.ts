// Engineered by uncoalesced
import type { RiskLevel } from './types';

export type IndiaInputType = 'upi' | 'sms_header' | 'phone' | 'email' | 'unknown';

export interface IndiaIdReport {
  inputType: IndiaInputType;
  riskLevel: RiskLevel;
  title: string;
  plainExplanation: string;
  rulesTriggered: string[];
  nextStep: string;
  cybercrimeUrl: string;
  chakshuUrl: string;
}

const KNOWN_UPI_HANDLES = new Set([
  'okaxis',
  'okhdfcbank',
  'okicici',
  'oksbi',
  'ybl',
  'ibl',
  'axl',
  'paytm',
  'upi',
  'apl',
  'icici',
  'sbi',
  'hdfcbank',
  'axisbank',
  'pingpay',
  'kotak',
  'indus',
  'waaxis',
  'wahdfcbank',
  'waicici',
  'wasbi',
]);

const IMPERSONATION_KEYWORDS =
  /(?:rbi|cbi|police|cyber|customs|kyc|refund|verify|support|helpdesk|sbi|hdfc|icici|axis|trai|ed|court|gov|tax|cashback|lottery|prize|reward|fedex|aadhaar|pan)/i;

const FREE_WEBMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'yahoo.co.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'proton.me',
  'protonmail.com',
  'rediffmail.com',
]);

const OFFICIAL_EMAIL_DOMAINS = [
  'sbi.co.in',
  'onlinesbi.sbi',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'rbi.org.in',
  'incometax.gov.in',
  'uidai.gov.in',
  'cybercrime.gov.in',
  'gov.in',
  'nic.in',
];

const OFFICIAL_SMS_CODES = new Set([
  'HDFCBK',
  'SBIBNK',
  'SBIINB',
  'SBIUPI',
  'ICICIB',
  'AXISBK',
  'KOTAKB',
  'INDUSB',
  'PNBSMS',
  'BOBTXN',
  'RBIIND',
  'GOVIND',
  'NICMSG',
  'UIDAI',
  'TRAIND',
]);

const VERIFIED_OFFICIAL_NUMBERS: Record<string, { title: string; detail: string }> = {
  '14448': {
    title: 'Official RBI Integrated Ombudsman Helpline (14448)',
    detail: '14448 is the Reserve Bank of India toll-free helpline for bank, NBFC, and digital payment complaints.',
  },
  '14440': {
    title: 'Official RBI Kehta Hai Missed-Call Helpline (14440)',
    detail: '14440 is the official Reserve Bank of India missed-call awareness number for safe digital banking.',
  },
  '9999041935': {
    title: 'Official RBI Kehta Hai Verified WhatsApp (+91 99990 41935)',
    detail: '9999041935 is the official Reserve Bank of India WhatsApp public awareness channel. Look for the verified badge.',
  },
  '1930': {
    title: 'Official National Cyber Crime Helpline (1930)',
    detail: '1930 is India Ministry of Home Affairs helpline for reporting cyber fraud and freezing stolen funds.',
  },
  '112': {
    title: 'Official India National Emergency & Police (112)',
    detail: '112 is India official single emergency response number for police, fire, and urgent safety threats.',
  },
  '100': {
    title: 'Official India Police Helpline (100)',
    detail: '100 connects directly to Indian Police emergency dispatch.',
  },
  '1915': {
    title: 'Official National Consumer Helpline (1915)',
    detail: '1915 is the Government of India Consumer Affairs helpline.',
  },
  '1947': {
    title: 'Official UIDAI Aadhaar Helpline (1947)',
    detail: '1947 is the official toll-free Aadhaar support number managed by UIDAI.',
  },
  '1909': {
    title: 'Official TRAI Spam & DND Helpline (1909)',
    detail: '1909 is the Telecom Regulatory Authority of India number to report spam calls and SMS.',
  },
  '18001201740': {
    title: 'Official NPCI UPI Helpline (1800 120 1740)',
    detail: '1800 120 1740 is the official NPCI toll-free support number for UPI transaction guidance.',
  },
  '1800112211': {
    title: 'Official SBI Toll-Free Helpline (1800 11 2211)',
    detail: 'Official State Bank of India customer support number. Still never share any OTP or PIN.',
  },
  '18004253800': {
    title: 'Official SBI Toll-Free Helpline (1800 425 3800)',
    detail: 'Official State Bank of India customer support number. Still never share any OTP or PIN.',
  },
  '18001600': {
    title: 'Official HDFC Bank Helpline (1800 1600)',
    detail: 'Official HDFC Bank customer care helpline. Still never share any OTP or PIN.',
  },
  '18002600': {
    title: 'Official HDFC Bank Helpline (1800 2600)',
    detail: 'Official HDFC Bank customer care helpline. Still never share any OTP or PIN.',
  },
  '18001080': {
    title: 'Official ICICI Bank Helpline (1800 1080)',
    detail: 'Official ICICI Bank customer care helpline. Still never share any OTP or PIN.',
  },
};

const HIGH_RISK_COUNTRY_PREFIXES: Array<{ code: string; region: string }> = [
  { code: '+92', region: 'Pakistan (+92)' },
  { code: '+855', region: 'Cambodia (+855) - common Digital Arrest scam hub' },
  { code: '+95', region: 'Myanmar (+95)' },
  { code: '+856', region: 'Laos (+856)' },
  { code: '+62', region: 'Indonesia (+62)' },
  { code: '+234', region: 'Nigeria (+234)' },
  { code: '+1', region: 'US/Canada (+1)' },
  { code: '+44', region: 'UK (+44)' },
];

const CYBERCRIME_URL = 'https://cybercrime.gov.in/';
const CHAKSHU_URL = 'https://sancharsaathi.gov.in/sfc/';

export function inspectIndiaIdentifier(rawInput: string): IndiaIdReport {
  const input = rawInput.trim();
  const compact = input.replace(/\s+/g, '');

  // 1. TRAI DLT 6-char SMS Sender Header (e.g., AX-HDFCBK-S, VM-SBIBNK, AD-ICICIB)
  const dltMatch = compact.toUpperCase().match(/^([A-Z]{2})-([A-Z0-9]{6})(?:-([STPG]))?$/);
  if (dltMatch) {
    const [, prefix, entityCode, suffix] = dltMatch;
    const suffixMeaning: Record<string, string> = {
      S: 'Service alert (-S)',
      T: 'Transactional OTP/alert (-T)',
      G: 'Government notice (-G)',
      P: 'Promotional ad (-P)',
    };
    const isKnownEntity = OFFICIAL_SMS_CODES.has(entityCode);
    const rules = [
      `Matches TRAI registered DLT SMS header format (${prefix}-${entityCode}${suffix ? `-${suffix}` : ''}).`,
      suffix ? `Category suffix: ${suffixMeaning[suffix] ?? suffix}.` : 'No TRAI category suffix shown (older format).',
      isKnownEntity
        ? `${entityCode} matches a recognized Indian bank or government sender code.`
        : 'Sender code is registered with TRAI, though scammers can still spoof lookalike links inside messages.',
    ];

    return {
      inputType: 'sms_header',
      riskLevel: isKnownEntity && suffix !== 'P' ? 'safe' : 'caution',
      title: isKnownEntity
        ? `Recognized TRAI Header: ${compact.toUpperCase()}`
        : `Registered TRAI SMS Header: ${compact.toUpperCase()}`,
      plainExplanation: isKnownEntity
        ? 'This follows India TRAI official DLT sender rules. Even on real bank alerts, never tap unknown APK links or share an OTP.'
        : 'This is a registered business header, not a personal mobile number. Still check the message body for urgent payment or APK traps.',
      rulesTriggered: rules,
      nextStep: 'Verify any account alert inside your official bank mobile app directly rather than tapping links.',
      cybercrimeUrl: CYBERCRIME_URL,
      chakshuUrl: CHAKSHU_URL,
    };
  }

  // 2. Email or UPI ID (contains '@')
  if (compact.includes('@') && !compact.startsWith('http')) {
    const parts = compact.toLowerCase().split('@');
    const localPart = parts[0] ?? '';
    const domainOrHandle = parts[1] ?? '';

    const looksLikeEmail = domainOrHandle.includes('.');
    if (looksLikeEmail) {
      const isOfficial = OFFICIAL_EMAIL_DOMAINS.some(
        (d) => domainOrHandle === d || domainOrHandle.endsWith(`.${d}`),
      );
      if (isOfficial) {
        return {
          inputType: 'email',
          riskLevel: 'safe',
          title: `Official Indian Domain: @${domainOrHandle}`,
          plainExplanation:
            'This email domain belongs to an official Indian bank or government portal. Still double-check for urgent links before clicking.',
          rulesTriggered: [`Domain @${domainOrHandle} matches verified Indian bank or .gov.in/.nic.in registry.`],
          nextStep: 'Open your bank app or type the official website directly instead of clicking links in emails.',
          cybercrimeUrl: CYBERCRIME_URL,
          chakshuUrl: CHAKSHU_URL,
        };
      }

      const isFreeWebmail = FREE_WEBMAIL_DOMAINS.has(domainOrHandle);
      const hasImpersonation = IMPERSONATION_KEYWORDS.test(localPart);

      if (isFreeWebmail && hasImpersonation) {
        return {
          inputType: 'email',
          riskLevel: 'danger',
          title: 'SCAM ALERT: Fake Official Email on Free Webmail',
          plainExplanation: `Real Indian banks, RBI, CBI, and Tax offices NEVER send KYC or legal notices from @${domainOrHandle}.`,
          rulesTriggered: [
            `Uses free personal email provider (@${domainOrHandle}).`,
            `Username "${localPart}" pretends to be an official bank, government, or refund desk.`,
          ],
          nextStep: 'Do NOT reply, copy links, or download attachments. Delete the email and report it on cybercrime.gov.in.',
          cybercrimeUrl: CYBERCRIME_URL,
          chakshuUrl: CHAKSHU_URL,
        };
      }

      return {
        inputType: 'email',
        riskLevel: 'caution',
        title: `Unverified Sender Email: @${domainOrHandle}`,
        plainExplanation:
          'This is not an official Indian bank or .gov.in domain. Do not trust urgent money, KYC, or arrest claims from it.',
        rulesTriggered: [`Sender domain @${domainOrHandle} is not in the verified Indian bank/gov list.`],
        nextStep: 'Take a screenshot of the full email and scan it in Screen Shield before acting.',
        cybercrimeUrl: CYBERCRIME_URL,
        chakshuUrl: CHAKSHU_URL,
      };
    }

    // UPI ID (user@handle, no dot in handle)
    const isKnownUpiHandle = KNOWN_UPI_HANDLES.has(domainOrHandle);
    const hasFakeAuthority = IMPERSONATION_KEYWORDS.test(localPart);

    if (hasFakeAuthority) {
      return {
        inputType: 'upi',
        riskLevel: 'danger',
        title: 'SCAM ALERT: Fake Official or Refund UPI ID',
        plainExplanation:
          'RBI, Police, CBI, and Indian banks NEVER ask you to send money to a UPI ID or approve a collect request for verification or refunds.',
        rulesTriggered: [
          `UPI username "${localPart}" impersonates an official agency, bank, or refund desk.`,
          'Remember: You NEVER enter your UPI PIN to RECEIVE money.',
        ],
        nextStep: 'Decline any UPI collect request immediately and report this UPI ID on 1930 or cybercrime.gov.in.',
        cybercrimeUrl: CYBERCRIME_URL,
        chakshuUrl: CHAKSHU_URL,
      };
    }

    return {
      inputType: 'upi',
      riskLevel: 'caution',
      title: isKnownUpiHandle
        ? `Personal UPI ID (Bank Handle @${domainOrHandle})`
        : `Unrecognized UPI Handle (@${domainOrHandle})`,
      plainExplanation:
        'A valid UPI handle only proves a bank app registered the ID, not that the person is honest. Never pay strangers under urgency.',
      rulesTriggered: [
        isKnownUpiHandle
          ? `@${domainOrHandle} is a standard Indian PSP handle.`
          : `@${domainOrHandle} is not a common Indian bank UPI handle.`,
        'Never enter your UPI PIN if someone claims you are receiving a refund or prize.',
      ],
      nextStep: 'Verify the recipient by calling their saved phone number before sending even Rs. 1.',
      cybercrimeUrl: CYBERCRIME_URL,
      chakshuUrl: CHAKSHU_URL,
    };
  }

  // 3. Phone Numbers (TRAI 1600xx, 1930/1800, Foreign Country Codes, or 10-digit Personal Mobile)
  const digitsAndPlus = compact.replace(/[\s()-]/g, '');
  if (/^\+?\d{4,15}$/.test(digitsAndPlus)) {
    const plainDigits = digitsAndPlus.replace(/^\+/, '');
    const normalizedOfficial =
      plainDigits.startsWith('91') && plainDigits.length === 12
        ? plainDigits.slice(2)
        : plainDigits.replace(/^0+/, '');

    const officialHit =
      VERIFIED_OFFICIAL_NUMBERS[plainDigits] ?? VERIFIED_OFFICIAL_NUMBERS[normalizedOfficial];
    if (officialHit) {
      return {
        inputType: 'phone',
        riskLevel: 'safe',
        title: officialHit.title,
        plainExplanation: officialHit.detail,
        rulesTriggered: ['Matched verified official RBI, Government, NPCI, or Bank helpline safe-list.'],
        nextStep:
          'Even on official channels, never share your OTP, CVV, or UPI PIN. Dial the number yourself rather than trusting caller ID alone.',
        cybercrimeUrl: CYBERCRIME_URL,
        chakshuUrl: CHAKSHU_URL,
      };
    }

    if (/^1600\d{6}$/.test(plainDigits)) {
      return {
        inputType: 'phone',
        riskLevel: 'safe',
        title: 'Official TRAI 1600-Series Banking / Service Number',
        plainExplanation:
          'TRAI reserves 1600xx numbers in India for RBI, SEBI, and IRDAI regulated banks and financial institutions. Still never share any OTP or PIN on a call.',
        rulesTriggered: ['Matches TRAI 1600xx regulated transactional call series.'],
        nextStep: 'Even on an official bank call, never share your OTP, CVV, or UPI PIN.',
        cybercrimeUrl: CYBERCRIME_URL,
        chakshuUrl: CHAKSHU_URL,
      };
    }

    if (plainDigits === '1930' || /^1800\d{6,7}$/.test(plainDigits)) {
      return {
        inputType: 'phone',
        riskLevel: 'safe',
        title: plainDigits === '1930' ? 'Official National Cyber Crime Helpline (1930)' : 'Toll-Free 1800 Helpline Format',
        plainExplanation:
          plainDigits === '1930'
            ? '1930 is India\'s official Ministry of Home Affairs helpline for cyber fraud reporting.'
            : 'Matches India 1800 toll-free helpline format. Confirm the exact digits on the back of your bank card.',
        rulesTriggered: ['Matches official helpline pattern.'],
        nextStep: 'Use this only when you dialed the number yourself from an official card or .gov.in site.',
        cybercrimeUrl: CYBERCRIME_URL,
        chakshuUrl: CHAKSHU_URL,
      };
    }

    const foreignHit = HIGH_RISK_COUNTRY_PREFIXES.find((p) => digitsAndPlus.startsWith(p.code));
    if (foreignHit) {
      return {
        inputType: 'phone',
        riskLevel: 'danger',
        title: `SCAM ALERT: Foreign Number (${foreignHit.region})`,
        plainExplanation:
          'Indian Police, CBI, ED, TRAI, and your local bank NEVER call from foreign country codes. Calls from foreign numbers claiming legal trouble or parcels are scams.',
        rulesTriggered: [
          `Detected foreign country prefix ${foreignHit.region}.`,
          'Commonly used by overseas cyber-scam call centers targeting India.',
        ],
        nextStep: 'Block this number and report it on Sanchar Saathi Chakshu or cybercrime.gov.in.',
        cybercrimeUrl: CYBERCRIME_URL,
        chakshuUrl: CHAKSHU_URL,
      };
    }

    const normalizedIndia = plainDigits.startsWith('91') && plainDigits.length === 12
      ? plainDigits.slice(2)
      : plainDigits;

    if (/^[6-9]\d{9}$/.test(normalizedIndia)) {
      return {
        inputType: 'phone',
        riskLevel: 'caution',
        title: `Personal 10-Digit Indian Mobile Number (+91 ${normalizedIndia})`,
        plainExplanation:
          'Real Indian banks use 1600xx numbers or 6-letter SMS headers (like AX-HDFCBK-S). Police and CBI do not arrest or collect money from personal mobile numbers.',
        rulesTriggered: [
          'Matches a personal 10-digit Indian mobile number, not an official bank or government hotline.',
          'Anyone claiming to be Bank KYC, CBI, TRAI, or FedEx from a personal mobile number is likely a scammer.',
        ],
        nextStep: 'Check this number on cybercrime.gov.in suspect search, or hang up and call your saved contact.',
        cybercrimeUrl: CYBERCRIME_URL,
        chakshuUrl: CHAKSHU_URL,
      };
    }
  }

  return {
    inputType: 'unknown',
    riskLevel: 'caution',
    title: 'Could not recognize number, UPI ID, SMS header, or email format',
    plainExplanation:
      'Enter a 10-digit phone number (or +country code), a UPI ID (like name@okaxis), a 6-letter SMS header (like AX-HDFCBK-S), or a sender email.',
    rulesTriggered: ['Input did not match a standard phone, UPI ID, SMS header, or email pattern.'],
    nextStep: 'If you have a full suspicious message, take a screenshot and scan it in Screen Shield.',
    cybercrimeUrl: CYBERCRIME_URL,
    chakshuUrl: CHAKSHU_URL,
  };
}
