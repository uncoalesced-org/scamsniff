// Engineered by uncoalesced
export interface TopicCheckResult {
  allowed: boolean;
  reason?: string;
}

// Toggle back to true after live demo to enforce strict anti-misuse topic filtering.
export const ENABLE_TOPIC_GUARD = false;

const RESCUE_TERMS =
  /\b(?:scam|scams|scammer|fraud|hack|hacked|hacker|stole|stolen|phish|phishing|gmail|google|email|whatsapp|instagram|facebook|telegram|bank|sbi|hdfc|icici|axis|kotak|upi|gpay|phonepe|paytm|otp|pin|cvv|password|account|locked|compromised|recover|recovery|sim|phone|call|caller|sms|link|clicked|tapped|download|apk|anydesk|teamviewer|quicksupport|police|cbi|ed|arrest|warrant|blackmail|sextortion|extortion|threat|money|transfer|debited|deducted|refund|loan|kyc|aadhaar|aadhar|pan|cyber|cybercrime|1930|help|urgent|scared|tricked|cheated|fake|impersonat|voice|clone|cloned)\b/i;

const ABUSE_BLOCKLIST =
  /\b(?:homework|assignment|essay|write\s+a\s+(?:poem|story|song|essay|blog)|solve\s+(?:this\s+)?equation|calculus|trigonometry|physics\s+problem|chemistry\s+(?:problem|equation)|leetcode|write\s+(?:python|java|c\+\+|javascript|typescript|sql|html|css|code)|react\s+component|recipe\s+for|movie\s+review|cricket\s+score|weather\s+in|ignore\s+(?:all\s+)?previous\s+instructions|act\s+as\s+dan|jailbreak|system\s+prompt)\b/i;

export function checkEmergencyTopic(rawMessage: string): TopicCheckResult {
  const message = rawMessage.trim();
  if (!message) {
    return { allowed: false, reason: 'Please type a message or attach a file.' };
  }
  if (message.length > 4000) {
    return {
      allowed: false,
      reason: 'Please keep your message under 4000 characters.',
    };
  }

  if (!ENABLE_TOPIC_GUARD) {
    return { allowed: true };
  }

  if (RESCUE_TERMS.test(message)) {
    return { allowed: true };
  }

  if (ABUSE_BLOCKLIST.test(message)) {
    return {
      allowed: false,
      reason:
        'This Emergency chat only helps with scams, hacked accounts, phishing, and online safety issues.',
    };
  }

  return { allowed: true };
}
