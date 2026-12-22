import {
  AuditEvent,
  Incident,
  IncidentReport,
  ReportAttachment,
  ReportStatus,
  ResponseOutcome,
} from '../types';

export interface EscalationDestination {
  id: string;
  name: string;
  category: string;
  integrationStatus: 'not_configured';
  description: string;
  officialChannelGuidance: string;
  mockRecipientNote: string;
}

/**
 * Intentionally contains NO real email addresses, phone numbers, API endpoints,
 * or fabricated official procedures. Every destination represents a generic
 * routing category simulated locally in this prototype.
 */
export const ESCALATION_DESTINATIONS: EscalationDestination[] = [
  {
    id: 'bank-payment-provider',
    name: 'Bank / Payment Provider Fraud Desk (Demo)',
    category: 'Financial institution',
    integrationStatus: 'not_configured',
    description: 'For suspicious UPI/payment requests, unauthorized debits, or advance-fee scams where funds may be at risk.',
    officialChannelGuidance:
      'Use the official customer-care contact printed on your debit/credit card, bank passbook, or inside your verified banking app.',
    mockRecipientNote: 'Simulated recipient only — no real bank or payment provider is contacted.',
  },
  {
    id: 'cybercrime-reporting-channel',
    name: 'Official Cybercrime Reporting Channel (Demo)',
    category: 'Public reporting authority',
    integrationStatus: 'not_configured',
    description: 'For financial fraud, impersonation, extortion, or serious cybercrime complaints requiring an official record.',
    officialChannelGuidance:
      'Export this reviewed report and submit it manually through your country’s verified government cybercrime portal or local cyber police station.',
    mockRecipientNote: 'Simulated recipient only — no government portal or authority receives this submission.',
  },
  {
    id: 'platform-trust-safety',
    name: 'Affected Platform Trust & Safety Team (Demo)',
    category: 'Hosting / social platform',
    integrationStatus: 'not_configured',
    description: 'For unauthorized media re-uploads, non-consensual content takedown requests, impersonation accounts, or scam pages.',
    officialChannelGuidance:
      'Open the affected platform’s built-in reporting or takedown form directly while logged in to your account and attach your exported evidence summary.',
    mockRecipientNote: 'Simulated recipient only — no platform moderation queue is contacted.',
  },
  {
    id: 'org-ai-security',
    name: 'Organization AI / App Security Team (Demo)',
    category: 'Internal security team',
    integrationStatus: 'not_configured',
    description: 'For direct or indirect prompt-injection attempts, secret-exfiltration probes, or unsafe tool-call instructions.',
    officialChannelGuidance:
      'Share the exported security note through your organization’s approved internal ticketing or vulnerability disclosure process.',
    mockRecipientNote: 'Simulated recipient only — no external ticketing system is called.',
  },
];

export function recommendDestination(incident: Incident): {
  destination: EscalationDestination;
  reason: string;
} {
  if (incident.module === 'fraud') {
    const raw = (incident.fraudMeta?.rawMessage ?? incident.summary).toLowerCase();
    const mentionsPayment =
      /\b(upi|debit|debited|rs\.?|₹|inr|transfer|fee|loan|otp|pin|bank|account|payment|qr)\b/.test(raw) ||
      (incident.fraudMeta?.detectedAmounts?.length ?? 0) > 0 ||
      (incident.fraudMeta?.detectedContacts?.length ?? 0) > 0;
    if (mentionsPayment) {
      return {
        destination: ESCALATION_DESTINATIONS[0],
        reason:
          'Recommended because this FraudSOS incident mentions payment requests, banking alerts, UPI identifiers, or financial amounts. Notifying the bank or payment provider first helps protect funds quickly; you may also escalate to an official cybercrime reporting channel.',
      };
    }
    return {
      destination: ESCALATION_DESTINATIONS[1],
      reason:
        'Recommended because this FraudSOS incident contains scam or impersonation indicators without a direct bank reference. An official cybercrime reporting channel is suitable for formal documentation.',
    };
  }

  if (incident.module === 'privacy') {
    return {
      destination: ESCALATION_DESTINATIONS[2],
      reason:
        'Recommended because this Privacy Protection incident involves a simulated unauthorized media sighting or takedown request. The affected platform’s Trust & Safety team handles content review and removal requests.',
    };
  }

  return {
    destination: ESCALATION_DESTINATIONS[3],
    reason:
      'Recommended because this AI Security incident flagged prompt-injection or instruction-override cues. Your internal AI or application security team should review guardrails and tool permissions.',
  };
}

export function detectSensitiveFields(text: string): string[] {
  const found: string[] = [];
  if (/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/.test(text)) {
    // Distinguish UPI handles from email addresses carefully
    const emails = text.match(/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g) || [];
    if (emails.length > 0) found.push(`Email address (${emails[0]})`);
  }
  const upiMatches =
    text.match(/\b[a-zA-Z0-9._-]{2,}@(?:oksbi|okaxis|okhdfcbank|okicici|ybl|ibl|axl|paytm|upi)\b/gi) || [];
  if (upiMatches.length > 0) found.push(`UPI handle (${upiMatches.slice(0, 2).join(', ')})`);
  const phoneMatches = text.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g) || [];
  if (phoneMatches.length > 0) found.push(`Phone number (${phoneMatches.slice(0, 2).join(', ')})`);
  const amountMatches = text.match(/(?:Rs\.?|₹|INR|\$)\s?[\d,]+(?:\.\d{1,2})?/gi) || [];
  if (amountMatches.length > 0) found.push(`Financial amount (${amountMatches.slice(0, 2).join(', ')})`);
  if (/\b(?:aadhaar|pan\/?kyc|account\s+no|a\/c\s*xx?\d+)\b/i.test(text)) {
    found.push('Account / ID reference');
  }
  if (/\b(?:api\s*keys?|passwords?|otp|upi\s*pin|system\s*prompt)\b/i.test(text)) {
    found.push('Security / credential term');
  }
  return found;
}

export function buildDefaultAttachments(
  incident: Incident,
  relatedEvents: AuditEvent[]
): ReportAttachment[] {
  const list: ReportAttachment[] = [
    {
      id: 'att-analysis',
      label: 'Analysis summary & warning signs',
      kind: 'analysis_summary',
      included: true,
      detail: `${incident.clues.length} detected clue(s), demo risk indicator: ${incident.risk.toUpperCase()}.`,
    },
  ];

  if (incident.fraudMeta?.rawMessage) {
    list.push({
      id: 'att-message',
      label: 'Suspicious message excerpt',
      kind: 'message_excerpt',
      included: true,
      detail: `${incident.fraudMeta.sourceChannel} transcript (${incident.fraudMeta.rawMessage.length} chars). Original screenshot file is NOT attached.`,
    });
  } else if (incident.aiMeta?.promptText) {
    list.push({
      id: 'att-prompt',
      label: 'Flagged prompt snippet',
      kind: 'message_excerpt',
      included: true,
      detail: `${incident.aiMeta.languageLabel} prompt (${incident.aiMeta.promptText.length} chars). Review before sharing externally.`,
    });
  }

  if (incident.privacyMeta) {
    list.push({
      id: 'att-phash',
      label: 'Perceptual fingerprint metadata (no raw media)',
      kind: 'perceptual_hash',
      included: true,
      detail: `dHash ${incident.privacyMeta.registeredDHash} · ${incident.privacyMeta.similarityPercent ?? 0}% estimated similarity.`,
    });
  }

  if (incident.checklist.length > 0) {
    const done = incident.checklist.filter((c) => c.done).length;
    list.push({
      id: 'att-checklist',
      label: 'First-hour response checklist status',
      kind: 'checklist_snapshot',
      included: true,
      detail: `${done}/${incident.checklist.length} action items completed.`,
    });
  }

  const latestHash = relatedEvents[relatedEvents.length - 1]?.hash;
  list.push({
    id: 'att-sha256',
    label: 'SHA-256 event log reference',
    kind: 'sha256_reference',
    included: true,
    detail: latestHash
      ? `${relatedEvents.length} linked event(s), latest digest ${latestHash.slice(0, 12)}…`
      : 'Case history reference (demo hash chain).',
  });

  return list;
}

export function assembleReportDraft(
  incident: Incident,
  destination: EscalationDestination,
  reason: string,
  relatedEvents: AuditEvent[]
): IncidentReport {
  const now = new Date().toISOString();
  const attachments = buildDefaultAttachments(incident, relatedEvents);
  const subject = `[DEMO] ${incident.caseCode} — ${incident.title}`;

  const lines: string[] = [
    `DEMO ONLY — NOT SENT EXTERNALLY`,
    `Case reference: ${incident.caseCode}`,
    `Incident module: ${incident.module.replace('_', ' ').toUpperCase()}`,
    `Prepared at: ${new Date(now).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
    `Incident created: ${new Date(incident.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
    `Proposed recipient: ${destination.name}`,
    `Risk indicator (demo only): ${incident.risk.toUpperCase()}`,
    ``,
    `Summary:`,
    incident.summary,
    ``,
    `Plain-language assessment:`,
    incident.explanation,
  ];

  if (incident.clues.length > 0) {
    lines.push('', 'Detected indicators:');
    for (const c of incident.clues) {
      lines.push(`- ${c.category}: "${c.excerpt}"`);
    }
  }

  if (incident.fraudMeta) {
    lines.push(
      '',
      `Source channel: ${incident.fraudMeta.sourceChannel}`,
      `Identifiers extracted: ${
        [
          ...incident.fraudMeta.detectedAmounts,
          ...incident.fraudMeta.detectedContacts,
          ...incident.fraudMeta.detectedUrls,
        ].join(', ') || 'None detected'
      }`
    );
  }

  if (incident.privacyMeta) {
    lines.push(
      '',
      `Asset label: ${incident.privacyMeta.assetLabel}`,
      `Perceptual dHash: ${incident.privacyMeta.registeredDHash} (original media NOT included)`,
      `Similarity estimate: ${incident.privacyMeta.similarityPercent ?? '—'}% (${incident.privacyMeta.confidenceLabel ?? 'N/A'})`,
      `Simulated sighting host: ${incident.privacyMeta.simulatedPlatform ?? 'Demo sandbox host'}`
    );
  }

  if (incident.aiMeta) {
    lines.push(
      '',
      `Language detected: ${incident.aiMeta.languageLabel}`,
      `Classification: ${incident.aiMeta.injectionType} injection cue`
    );
  }

  lines.push(
    '',
    'Requested review / next step:',
    incident.nextAction || 'Please review this report and confirm receipt.',
    '',
    'Notice: Review and redact any personal information you do not wish to share before submitting through a verified official channel.'
  );

  const body = lines.join('\n');
  const sensitiveFields = detectSensitiveFields(`${subject}\n${body}\n${incident.fraudMeta?.rawMessage ?? ''}`);

  return {
    id: `rpt-${Date.now()}`,
    destinationId: destination.id,
    destinationName: destination.name,
    destinationCategory: destination.category,
    recommendationReason: reason,
    subject,
    body,
    status: 'draft',
    deliveryMode: 'demo_simulated',
    deliveryLabel: 'Demo only — not sent externally',
    createdAt: now,
    updatedAt: now,
    attachments,
    sensitiveFields,
    followUps: [],
  };
}

export function generateDemoReferenceNumber(prefix = 'DEMO-RPT'): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-2026-${rand}`;
}

export function mapReportStatusToOutcome(status: ReportStatus): ResponseOutcome {
  switch (status) {
    case 'acknowledged':
      return 'acknowledged';
    case 'action_taken':
      return 'removed';
    case 'rejected':
      return 'rejected';
    case 'follow_up_needed':
      return 'overdue';
    default:
      return 'pending';
  }
}

export function buildExportPackage(incident: Incident, report: IncidentReport): string {
  const included = report.attachments.filter((a) => a.included);
  return [
    `=== SURAKSHA AI EXPORTABLE INCIDENT REPORT ===`,
    `Notice: ${report.deliveryLabel}`,
    `Case code: ${incident.caseCode}`,
    `Report status: ${report.status}`,
    `Demo reference: ${report.referenceNumber ?? 'Not submitted yet'}`,
    `Destination category: ${report.destinationName} (${report.destinationCategory})`,
    `Subject: ${report.subject}`,
    `Submitted at: ${report.submittedAt ?? 'Not submitted'}`,
    ``,
    `--- REPORT CONTENT ---`,
    report.body,
    ``,
    `--- EVIDENCE MANIFEST (${included.length} included) ---`,
    ...included.map((a) => `- [${a.kind}] ${a.label}: ${a.detail}`),
    ``,
    `--- SENSITIVE FIELD WARNINGS ---`,
    ...(report.sensitiveFields.length > 0
      ? report.sensitiveFields.map((s) => `- ${s}`)
      : ['- None flagged automatically. Still review manually before external submission.']),
    ...(report.followUps.length > 0
      ? [
          '',
          `--- FOLLOW-UP MESSAGES (${report.followUps.length}) ---`,
          ...report.followUps.map(
            (f) => `[${f.sentAt}] ${f.demoRef} — ${f.subject}\n${f.body}`
          ),
        ]
      : []),
  ].join('\n');
}
