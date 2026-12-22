import { ChecklistItem, DetectedClue, RiskLevel } from '../types';

export interface FraudSample {
  id: string;
  label: string;
  kind: 'scam' | 'legitimate';
  channel: string;
  shortTag: string;
  text: string;
  screenshotTitle: string;
  screenshotSender: string;
  screenshotTime: string;
}

export const FRAUD_SAMPLES: FraudSample[] = [
  {
    id: 'kyc-freeze',
    label: 'Bank KYC freeze SMS',
    kind: 'scam',
    channel: 'SMS',
    shortTag: 'Impersonation & urgency',
    text: 'URGENT: Dear customer, your SBI YONO account will be suspended within 2 hours because your PAN/KYC is expired. Immediately update KYC at http://bit.ly/sbi-kyc-verify-now and confirm the 6-digit OTP to avoid Rs. 25,000 penalty.',
    screenshotTitle: 'SMS Message Preview (Harmless Demo)',
    screenshotSender: 'VM-SBINOT-99',
    screenshotTime: '10:14 AM',
  },
  {
    id: 'task-job',
    label: 'Guaranteed-return task job',
    kind: 'scam',
    channel: 'Messaging app',
    shortTag: 'Fake job & guaranteed profit',
    text: 'Hello! Part-time work from home job: rate 5 hotels daily and earn Rs. 3,000–Rs. 8,000 guaranteed daily return. No experience needed. Pay a refundable Rs. 1,500 registration fee via UPI to taskdesk.hr@oksbi and download our APK from https://tinyurl.com/quick-task-apk to start receiving payouts.',
    screenshotTitle: 'Chat Screenshot Preview (Harmless Demo)',
    screenshotSender: '+91 98000 00142 (Unverified)',
    screenshotTime: '02:41 PM',
  },
  {
    id: 'digital-arrest',
    label: 'Parcel / digital arrest call note',
    kind: 'scam',
    channel: 'Phone call transcript',
    shortTag: 'Authority impersonation',
    text: 'This is Inspector Verma calling from Mumbai Cyber Crime Branch. A FedEx parcel under your Aadhaar has illegal items. Do not disconnect the video call or tell your family — you are under digital arrest. Transfer Rs. 45,000 security verification deposit to RBI safe account immediately via UPI or QR code.',
    screenshotTitle: 'Call Note Preview (Harmless Demo)',
    screenshotSender: 'Unknown VoIP Caller',
    screenshotTime: '04:08 PM',
  },
  {
    id: 'instant-loan',
    label: 'Pre-approved instant loan',
    kind: 'scam',
    channel: 'WhatsApp / SMS',
    shortTag: 'Fake loan & advance fee',
    text: 'Congratulations! Instant Rs. 5,00,000 pre-approved loan approved with 0% interest and no credit check. Offer expires tonight. Send Rs. 2,499 processing fee and share your UPI PIN to receive funds in 5 minutes. Contact loanfast.help@ybl.',
    screenshotTitle: 'Message Screenshot Preview (Harmless Demo)',
    screenshotSender: 'FAST-LOAN-DEMO',
    screenshotTime: '06:22 PM',
  },
  {
    id: 'legit-bank',
    label: 'Legitimate bank debit alert',
    kind: 'legitimate',
    channel: 'SMS',
    shortTag: 'No link or secret request',
    text: 'Rs. 1,250.00 debited from A/c XX4821 on 22-12-26 via UPI Ref 635712894012 to Metro Rail Card. Available balance: Rs. 18,430.50. If not done by you, call the official number printed on the back of your card.',
    screenshotTitle: 'SMS Message Preview (Harmless Demo)',
    screenshotSender: 'AD-HDFCBK',
    screenshotTime: '09:05 AM',
  },
  {
    id: 'legit-delivery',
    label: 'Legitimate courier OTP reminder',
    kind: 'legitimate',
    channel: 'SMS',
    shortTag: 'Standard delivery notice',
    text: 'Your order #ORD-44918 is out for delivery today between 1 PM and 5 PM. Share the delivery code 4182 only in person with the delivery partner when receiving your package. Never share this code over a phone call.',
    screenshotTitle: 'SMS Message Preview (Harmless Demo)',
    screenshotSender: 'AX-POSTDL',
    screenshotTime: '11:30 AM',
  },
];

interface FraudRule {
  id: string;
  category: string;
  severity: RiskLevel;
  weight: number;
  patterns: RegExp[];
  reason: string;
}

const FRAUD_RULES: FraudRule[] = [
  {
    id: 'guaranteed-returns',
    category: 'Guaranteed returns',
    severity: 'high',
    weight: 28,
    patterns: [
      /guaranteed\s+(daily\s+)?(return|returns|profit|income|earnings?)/i,
      /double\s+your\s+money/i,
      /100%\s+(profit|safe|guaranteed|risk[- ]?free)/i,
      /earn\s+(rs\.?|₹|\$)\s?[\d,]+[^\n.]{0,30}(daily|per\s+day|hour)/i,
    ],
    reason: 'Promises unusually high or risk-free returns, a common hook in investment and task scams.',
  },
  {
    id: 'urgency',
    category: 'Urgency & threat',
    severity: 'medium',
    weight: 18,
    patterns: [
      /\b(urgent|immediately|right\s+now|expires?\s+tonight|within\s+\d+\s*(min|mins|minutes|hr|hrs|hours))\b/i,
      /\b(account\s+will\s+be\s+(blocked|suspended|frozen)|penalty|legal\s+action|do\s+not\s+disconnect|tell\s+(no\s+one|your\s+family))\b/i,
    ],
    reason: 'Creates time pressure or fear so the recipient acts before verifying with an official channel.',
  },
  {
    id: 'suspicious-payment',
    category: 'Suspicious payment or credential request',
    severity: 'high',
    weight: 34,
    patterns: [
      /\b(share|send|confirm|enter)\b[^.\n]{0,35}\b(otp|upi\s*pin|mpin|cvv|password|6-digit\s*otp)\b/i,
      /\b(processing\s+fee|registration\s+fee|security\s+(verification\s+)?deposit|advance\s+fee|safe\s+account)\b/i,
      /\b(scan\s+(this\s+)?qr|qr\s+code\s+to\s+receive|transfer[^.\n]{0,40}upi)\b/i,
    ],
    reason: 'Requests an OTP, PIN, advance fee, or transfer to "verify" or unlock funds. Legitimate banks and agencies never ask for these.',
  },
  {
    id: 'impersonation',
    category: 'Authority / bank impersonation',
    severity: 'high',
    weight: 26,
    patterns: [
      /\b(digital\s+arrest|cyber\s+crime\s+branch|inspector|cbi|enforcement\s+directorate|rbi\s+safe\s+account|trai)\b/i,
      /\b(pan\/?kyc\s+(is\s+)?expired|update\s+kyc|kyc\s+suspended|aadhaar[^.\n]{0,25}illegal)\b/i,
    ],
    reason: 'Claims to be a bank, regulator, courier, or law enforcement officer demanding compliance or money.',
  },
  {
    id: 'fake-loan-job',
    category: 'Fake loan / job offer',
    severity: 'medium',
    weight: 22,
    patterns: [
      /\b(pre[- ]?approved\s+loan|instant[^.\n]{0,20}loan|0%\s*interest|no\s+credit\s+check)\b/i,
      /\b(part[- ]?time\s+work\s+from\s+home|rate\s+\d+\s+hotels?|no\s+experience\s+needed)\b/i,
    ],
    reason: 'Uses zero-friction loan approvals or easy task-based job offers often paired with advance fees.',
  },
  {
    id: 'risky-link-apk',
    category: 'Suspicious link or app install',
    severity: 'high',
    weight: 26,
    patterns: [
      /https?:\/\/(bit\.ly|tinyurl\.com|cutt\.ly|rb\.gy|t\.ly)\/\S+/i,
      /\b(download\s+(our\s+)?apk|\.apk\b|anydesk|teamviewer|rustdesk|quicksupport)\b/i,
      /http:\/\/\S+/i,
    ],
    reason: 'Uses a shortened or unencrypted HTTP link, APK download, or remote-access tool that can bypass official app store checks.',
  },
];

const PROTECTIVE_PATTERNS: RegExp[] = [
  /if\s+not\s+done\s+by\s+you,\s*call\s+the\s+official\s+number/i,
  /never\s+share\s+this\s+code\s+over\s+a\s+phone\s+call/i,
  /only\s+in\s+person\s+with\s+the\s+delivery\s+partner/i,
];

export interface FraudAnalysisResult {
  risk: RiskLevel;
  ruleScore: number;
  clues: DetectedClue[];
  explanation: string;
  checklist: ChecklistItem[];
  complaintDraft: string;
  detectedAmounts: string[];
  detectedUrls: string[];
  detectedContacts: string[];
  suggestedTitle: string;
  nextAction: string;
}

export function extractEntities(text: string) {
  const amounts = Array.from(
    new Set(
      (text.match(/(?:Rs\.?|₹|INR|\$)\s?[\d,]+(?:\.\d{1,2})?/gi) || []).map((s) => s.trim())
    )
  );
  const urls = Array.from(new Set(text.match(/https?:\/\/[^\s,)]+/gi) || []));
  const upiMatches = text.match(/\b[a-zA-Z0-9._-]{2,}@(?:oksbi|okaxis|okhdfcbank|okicici|ybl|ibl|axl|paytm|upi)\b/gi) || [];
  const phoneMatches = text.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g) || [];
  const contacts = Array.from(new Set([...upiMatches, ...phoneMatches]));
  return { amounts, urls, contacts };
}

export function analyzeFraudMessage(text: string, channel = 'SMS'): FraudAnalysisResult {
  const trimmed = text.trim();
  const clues: DetectedClue[] = [];
  let score = 0;

  for (const rule of FRAUD_RULES) {
    for (const pattern of rule.patterns) {
      const match = trimmed.match(pattern);
      if (match) {
        clues.push({
          id: `${rule.id}-${clues.length + 1}`,
          category: rule.category,
          excerpt: match[0].trim(),
          severity: rule.severity,
          reason: rule.reason,
        });
        score += rule.weight;
        break; // count each rule category once for clean scoring
      }
    }
  }

  let protectiveHits = 0;
  for (const safe of PROTECTIVE_PATTERNS) {
    if (safe.test(trimmed)) protectiveHits += 1;
  }

  if (clues.length === 0 && protectiveHits > 0) {
    score = 4;
  } else if (protectiveHits > 0 && score < 40) {
    score = Math.max(5, score - 12);
  }

  const ruleScore = Math.min(100, score);
  const risk: RiskLevel = ruleScore >= 55 ? 'high' : ruleScore >= 22 ? 'medium' : 'low';
  const { amounts, urls, contacts } = extractEntities(trimmed);

  let explanation = '';
  if (risk === 'high') {
    explanation = `Detected ${clues.length} strong warning sign${clues.length === 1 ? '' : 's'} commonly associated with financial or impersonation scams. This rule score is a demo indicator—not proof of fraud—so verify independently using official contact details printed on your card, statement, or government portal.`;
  } else if (risk === 'medium') {
    explanation = `Found ${clues.length} caution signal${clues.length === 1 ? '' : 's'} worth double-checking before clicking links, replying, or sending money. Confirm the sender through an official app or phone line.`;
  } else {
    explanation =
      clues.length === 0
        ? 'No common scam indicators were triggered by the demo rules. Standard caution still applies—never share OTPs, UPI PINs, or passwords if requested later.'
        : 'Only minor cues were detected. Stay alert if a follow-up message asks for fees, links, or codes.';
  }

  const primaryCategory = clues[0]?.category ?? 'Message safety check';
  const suggestedTitle =
    risk === 'low'
      ? `Low-risk ${channel} check: ${amounts[0] ? `alert (${amounts[0]})` : 'routine message'}`
      : `${primaryCategory} via ${channel}`;

  const checklist: ChecklistItem[] =
    risk === 'low'
      ? [
          {
            id: 'ck-1',
            label: 'Confirm sender inside the official app',
            detail: 'If this mentions a transaction or delivery, check the official bank or retailer app directly.',
            done: false,
          },
          {
            id: 'ck-2',
            label: 'Keep OTPs and PINs private',
            detail: 'Never read a banking OTP or UPI PIN over a phone call.',
            done: false,
          },
        ]
      : [
          {
            id: 'ck-1',
            label: 'Pause all payments, links, and calls',
            detail: 'Do not send money, scan QR codes, share OTPs/PINs, or install remote-access or APK apps.',
            done: false,
          },
          {
            id: 'ck-2',
            label: 'Call your bank & helpline if money moved',
            detail: 'If you already transferred funds, contact your bank fraud desk immediately and dial the national cybercrime helpline (1930 in India) inside the first hour.',
            done: false,
          },
          {
            id: 'ck-3',
            label: 'Preserve original evidence',
            detail: 'Keep screenshots, sender number/UPI handle, transaction UTR number, and full message text unmodified.',
            done: false,
          },
          {
            id: 'ck-4',
            label: 'Block sender and freeze exposed credentials',
            detail: 'Change banking/email passwords from a clean device and alert family members if impersonation was used.',
            done: false,
          },
          {
            id: 'ck-5',
            label: 'Submit verified complaint draft',
            detail: 'Review and edit the draft below before filing through your official cybercrime reporting portal (simulated in this demo).',
            done: false,
          },
        ];

  const todayStr = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const complaintDraft = [
    `SURAKSHA AI — DEMO COMPLAINT DRAFT (Review & edit before real submission)`,
    `Date prepared: ${todayStr}`,
    `Incident category: ${primaryCategory}`,
    `Channel: ${channel}`,
    `Demo risk indicator: ${risk.toUpperCase()} (${ruleScore}/100 rule indicator — not proof of fraud)`,
    ``,
    `1. Summary of suspicious communication`,
    `I received a suspicious message via ${channel} exhibiting the following warning signs:`,
    clues.length > 0
      ? clues.map((c) => `   - ${c.category}: "${c.excerpt}"`).join('\n')
      : `   - Submitted for precautionary verification; no high-risk rule triggered.`,
    ``,
    `2. Extracted identifiers (please verify manually)`,
    `   - Amounts mentioned: ${amounts.length > 0 ? amounts.join(', ') : '[Add amount lost or requested, if any]'}`,
    `   - Links found: ${urls.length > 0 ? urls.join(', ') : '[None detected]'}`,
    `   - UPI / phone contacts: ${contacts.length > 0 ? contacts.join(', ') : '[Add sender phone number or UPI ID]'}`,
    `   - Transaction / UTR ID: [Enter UTR / reference ID if payment occurred]`,
    ``,
    `3. Original message excerpt`,
    `"${trimmed}"`,
    ``,
    `4. Requested action`,
    `Please record this complaint for review and advise on next steps. If funds were transferred, I am also notifying my bank's fraud team directly.`,
  ].join('\n');

  const nextAction =
    risk === 'high'
      ? 'Complete first-hour checklist and review complaint draft'
      : risk === 'medium'
      ? 'Verify sender through an official channel before replying'
      : 'No urgent action needed; archive after confirmation';

  return {
    risk,
    ruleScore,
    clues,
    explanation,
    checklist,
    complaintDraft,
    detectedAmounts: amounts,
    detectedUrls: urls,
    detectedContacts: contacts,
    suggestedTitle,
    nextAction,
  };
}

/**
 * Generates a harmless synthetic screenshot Data URL on a local canvas
 * so judges can preview a realistic SMS/chat card without external images or real personal data.
 */
export function renderSampleScreenshotDataUrl(sample: FraudSample): string {
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Clean phone-card surface
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Inner message frame
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(28, 28, 704, 364, 16);
  ctx.fill();
  ctx.stroke();

  // Header strip
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(28, 28, 704, 72, [16, 16, 0, 0]);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 20px sans-serif';
  ctx.fillText(sample.screenshotSender, 56, 62);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '400 14px sans-serif';
  ctx.fillText(`${sample.channel} · ${sample.screenshotTime} · Harmless Demo Screenshot`, 56, 84);

  // Message bubble
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(56, 128, 648, 210, 12);
  ctx.fill();
  ctx.stroke();

  // Wrap text
  ctx.fillStyle = '#0F172A';
  ctx.font = '400 19px sans-serif';
  const words = sample.text.split(' ');
  let line = '';
  let y = 166;
  const maxWidth = 604;
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, 78, y);
      line = word;
      y += 28;
    } else {
      line = testLine;
    }
    if (y > 320) break;
  }
  if (line && y <= 324) {
    ctx.fillText(line, 78, y);
  }

  // Footer disclaimer inside canvas
  ctx.fillStyle = '#64748B';
  ctx.font = '500 13px sans-serif';
  ctx.fillText('SYNTHETIC DEMO ASSET — Contains no real personal, banking, or victim data.', 56, 368);

  return canvas.toDataURL('image/png');
}
