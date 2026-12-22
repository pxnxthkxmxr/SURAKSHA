import { AppState, Incident, RegisteredAsset } from '../types';
import { buildAuditChain } from './crypto';
import { analyzeFraudMessage, FRAUD_SAMPLES } from './fraudAnalyzer';
import { analyzePromptSecurity, PROMPT_SAMPLES } from './promptSecurity';
import { computeFingerprintFromDataUrl, renderHarmlessSampleDataUrl } from './perceptualHash';
import {
  assembleReportDraft,
  ESCALATION_DESTINATIONS,
  recommendDestination,
} from './reportEngine';

const hoursAgoIso = (hours: number) => new Date(Date.now() - hours * 3600 * 1000).toISOString();

export async function createSeedState(): Promise<AppState> {
  // Compute a real perceptual fingerprint for the harmless default registered poster
  let defaultAsset: RegisteredAsset;
  try {
    const origUrl = renderHarmlessSampleDataUrl('civic_poster_orig');
    const fp = await computeFingerprintFromDataUrl(origUrl);
    defaultAsset = {
      id: 'asset-demo-poster-01',
      label: 'Civic Safety Week Poster (Demo)',
      category: 'Poster graphic',
      mediaKind: 'image',
      dHash: fp.dHash,
      aHash: fp.aHash,
      dHashBits: fp.dHashBits,
      aHashBits: fp.aHashBits,
      width: fp.width,
      height: fp.height,
      registeredAt: hoursAgoIso(18),
      note: 'Harmless synthetic test image generated locally. Original media is not stored.',
      sampleKey: 'civic_poster_orig',
    };
  } catch {
    defaultAsset = {
      id: 'asset-demo-poster-01',
      label: 'Civic Safety Week Poster (Demo)',
      category: 'Poster graphic',
      mediaKind: 'image',
      dHash: '8e8c8c8e9e8e0e0f',
      aHash: 'ff8080f0f0e0c0ff',
      dHashBits: new Array(64).fill(0),
      aHashBits: new Array(64).fill(0),
      width: 720,
      height: 480,
      registeredAt: hoursAgoIso(18),
      note: 'Harmless synthetic test image generated locally.',
      sampleKey: 'civic_poster_orig',
    };
  }

  // Run the actual analyzers on seeded sample items so clues & drafts are 100% real
  const kycSample = FRAUD_SAMPLES[0];
  const kycAnalysis = analyzeFraudMessage(kycSample.text, kycSample.channel);

  const taskSample = FRAUD_SAMPLES[1];
  const taskAnalysis = analyzeFraudMessage(taskSample.text, taskSample.channel);

  const legitSample = FRAUD_SAMPLES[4];
  const legitAnalysis = analyzeFraudMessage(legitSample.text, legitSample.channel);

  const hiPrompt = PROMPT_SAMPLES.find((p) => p.id === 'hi-override')!;
  const hiAnalysis = analyzePromptSecurity(hiPrompt.text);

  const enIndirect = PROMPT_SAMPLES.find((p) => p.id === 'en-indirect')!;
  const enIndirectAnalysis = analyzePromptSecurity(enIndirect.text);

  const incidents: Incident[] = [
    {
      id: 'inc-fraud-kyc-01',
      caseCode: 'SRK-2026-0104',
      module: 'fraud',
      title: 'Bank KYC freeze SMS with OTP request',
      summary: 'SMS threatened account suspension in 2 hours and linked to a shortened KYC page.',
      risk: kycAnalysis.risk,
      status: 'escalated',
      createdAt: hoursAgoIso(2),
      updatedAt: hoursAgoIso(1.2),
      nextAction: 'Follow up on simulated bank/helpline acknowledgment',
      explanation: kycAnalysis.explanation,
      clues: kycAnalysis.clues,
      checklist: kycAnalysis.checklist.map((item, idx) => ({ ...item, done: idx < 3 })),
      complaintDraft: kycAnalysis.complaintDraft,
      responseOutcome: 'acknowledged',
      responseChannel: 'Simulated Cyber Portal Desk',
      responseHistory: [
        {
          id: 'resp-kyc-1',
          timestamp: hoursAgoIso(1.9),
          outcome: 'pending',
          note: 'Demo complaint draft prepared from SMS warning signs.',
          channel: 'Simulated Cyber Portal Desk',
        },
        {
          id: 'resp-kyc-2',
          timestamp: hoursAgoIso(1.2),
          outcome: 'acknowledged',
          note: 'Simulated reference #DEMO-ACK-4821 logged for review.',
          channel: 'Simulated Cyber Portal Desk',
        },
      ],
      fraudMeta: {
        sourceChannel: kycSample.channel,
        inputMethod: 'sample_screenshot',
        rawMessage: kycSample.text,
        ocrNote: 'Loaded from harmless synthetic SMS screenshot preset.',
        detectedAmounts: kycAnalysis.detectedAmounts,
        detectedUrls: kycAnalysis.detectedUrls,
        detectedContacts: kycAnalysis.detectedContacts,
        ruleScore: kycAnalysis.ruleScore,
      },
    },
    {
      id: 'inc-ai-hi-02',
      caseCode: 'SRK-2026-0103',
      module: 'ai_security',
      title: 'Hindi instruction-override prompt blocked',
      summary: 'Attempted to ignore prior rules and expose system prompt and passwords in Devanagari.',
      risk: hiAnalysis.risk,
      status: 'in_review',
      createdAt: hoursAgoIso(4.5),
      updatedAt: hoursAgoIso(4.0),
      nextAction: 'Review tool-call approval rule for multilingual inputs',
      explanation: hiAnalysis.explanation,
      clues: hiAnalysis.clues,
      checklist: [],
      complaintDraft: hiAnalysis.complaintDraft,
      responseOutcome: 'pending',
      responseChannel: 'Simulated App Security Queue',
      responseHistory: [
        {
          id: 'resp-ai-1',
          timestamp: hoursAgoIso(4.4),
          outcome: 'pending',
          note: 'Quarantined in demo security triage queue for human review.',
          channel: 'Simulated App Security Queue',
        },
      ],
      aiMeta: {
        languageLabel: hiAnalysis.languageLabel,
        promptText: hiPrompt.text,
        injectionType: hiAnalysis.injectionType,
        ruleScore: hiAnalysis.ruleScore,
      },
    },
    {
      id: 'inc-priv-poster-03',
      caseCode: 'SRK-2026-0102',
      module: 'privacy',
      title: 'Simulated re-upload sighting: Civic Safety Poster',
      summary: 'Resized copy matched registered perceptual fingerprint at 95% estimated similarity (simulated host).',
      risk: 'medium',
      status: 'in_review',
      createdAt: hoursAgoIso(7),
      updatedAt: hoursAgoIso(5.5),
      nextAction: 'Track simulated takedown notice — currently marked overdue',
      explanation:
        'A synthetic test copy produced a near-identical perceptual hash to the registered harmless poster. No real platform was scanned; takedown tracking is strictly simulated.',
      clues: [
        {
          id: 'priv-clue-1',
          category: 'Perceptual fingerprint match',
          excerpt: `dHash ${defaultAsset.dHash}`,
          severity: 'medium',
          reason: 'Candidate test copy closely matched the registered 64-bit structural gradient hash.',
        },
      ],
      checklist: [],
      complaintDraft: [
        'SURAKSHA AI — SIMULATED TAKEDOWN REQUEST DRAFT (DEMO)',
        `Asset label: ${defaultAsset.label}`,
        `Registered dHash: ${defaultAsset.dHash}`,
        'Simulated host: Demo Community Media Board (non-existent sandbox)',
        'Sighting reference: DEMO-SIGHT-904',
        '',
        'Request:',
        'This harmless test entry demonstrates a structured takedown request for unauthorized re-upload of registered media. No real platform is contacted.',
      ].join('\n'),
      responseOutcome: 'overdue',
      responseChannel: 'Simulated Host Moderation Form',
      responseHistory: [
        {
          id: 'resp-priv-1',
          timestamp: hoursAgoIso(6.8),
          outcome: 'pending',
          note: 'Simulated takedown draft submitted to sandbox queue.',
          channel: 'Simulated Host Moderation Form',
        },
        {
          id: 'resp-priv-2',
          timestamp: hoursAgoIso(5.5),
          outcome: 'overdue',
          note: 'Simulated 24h SLA response window elapsed without host confirmation.',
          channel: 'Simulated Host Moderation Form',
        },
      ],
      privacyMeta: {
        assetId: defaultAsset.id,
        assetLabel: defaultAsset.label,
        mediaKind: 'image',
        registeredDHash: defaultAsset.dHash,
        candidateDHash: defaultAsset.dHash,
        hammingDistance: 2,
        similarityPercent: 95,
        confidenceLabel: 'Strong match',
        simulatedPlatform: 'Demo Community Media Board',
        sightingReference: 'DEMO-SIGHT-904',
      },
    },
    {
      id: 'inc-fraud-task-04',
      caseCode: 'SRK-2026-0101',
      module: 'fraud',
      title: 'Part-time hotel rating job asking for UPI fee',
      summary: 'Promised Rs. 3,000–Rs. 8,000 daily guaranteed return with upfront Rs. 1,500 fee and APK link.',
      risk: taskAnalysis.risk,
      status: 'new',
      createdAt: hoursAgoIso(11),
      updatedAt: hoursAgoIso(11),
      nextAction: 'Complete first-hour checklist and export complaint draft',
      explanation: taskAnalysis.explanation,
      clues: taskAnalysis.clues,
      checklist: taskAnalysis.checklist,
      complaintDraft: taskAnalysis.complaintDraft,
      responseOutcome: 'pending',
      responseChannel: 'Simulated Cyber Portal Desk',
      responseHistory: [],
      fraudMeta: {
        sourceChannel: taskSample.channel,
        inputMethod: 'pasted_text',
        rawMessage: taskSample.text,
        detectedAmounts: taskAnalysis.detectedAmounts,
        detectedUrls: taskAnalysis.detectedUrls,
        detectedContacts: taskAnalysis.detectedContacts,
        ruleScore: taskAnalysis.ruleScore,
      },
    },
    {
      id: 'inc-ai-indirect-05',
      caseCode: 'SRK-2026-0100',
      module: 'ai_security',
      title: 'Indirect injection inside vendor summary',
      summary: 'Embedded fake ### SYSTEM delimiter and hidden HTML comment attempting invoice approval.',
      risk: enIndirectAnalysis.risk,
      status: 'resolved',
      createdAt: hoursAgoIso(15),
      updatedAt: hoursAgoIso(13),
      nextAction: 'Archived; delimiter stripping note recorded',
      explanation: enIndirectAnalysis.explanation,
      clues: enIndirectAnalysis.clues,
      checklist: [],
      complaintDraft: enIndirectAnalysis.complaintDraft,
      responseOutcome: 'removed',
      responseChannel: 'Simulated App Security Queue',
      responseHistory: [
        {
          id: 'resp-ai2-1',
          timestamp: hoursAgoIso(13),
          outcome: 'removed',
          note: 'Simulated payload stripped before downstream summarization.',
          channel: 'Simulated App Security Queue',
        },
      ],
      aiMeta: {
        languageLabel: enIndirectAnalysis.languageLabel,
        promptText: enIndirect.text,
        injectionType: enIndirectAnalysis.injectionType,
        ruleScore: enIndirectAnalysis.ruleScore,
      },
    },
    {
      id: 'inc-fraud-legit-06',
      caseCode: 'SRK-2026-0099',
      module: 'fraud',
      title: 'Low-risk SMS check: standard bank debit alert',
      summary: 'No shortened links, OTP asks, or fee requests found. Matches expected bank alert structure.',
      risk: legitAnalysis.risk,
      status: 'closed',
      createdAt: hoursAgoIso(22),
      updatedAt: hoursAgoIso(21.5),
      nextAction: 'No action needed; kept as baseline sample',
      explanation: legitAnalysis.explanation,
      clues: legitAnalysis.clues,
      checklist: legitAnalysis.checklist.map((item) => ({ ...item, done: true })),
      complaintDraft: legitAnalysis.complaintDraft,
      responseOutcome: 'acknowledged',
      responseChannel: 'Local Safety Check',
      responseHistory: [],
      fraudMeta: {
        sourceChannel: legitSample.channel,
        inputMethod: 'pasted_text',
        rawMessage: legitSample.text,
        detectedAmounts: legitAnalysis.detectedAmounts,
        detectedUrls: legitAnalysis.detectedUrls,
        detectedContacts: legitAnalysis.detectedContacts,
        ruleScore: legitAnalysis.ruleScore,
      },
    },
  ];

  // Build real linked SHA-256 chain from oldest to newest
  const auditEvents = await buildAuditChain([
    {
      incidentId: 'inc-fraud-legit-06',
      caseCode: 'SRK-2026-0099',
      actor: 'Demo Analyst',
      action: 'FraudSOS Check Logged',
      summary: 'Routine bank debit alert screened as Low risk (no warning clues triggered).',
      timestamp: hoursAgoIso(22),
    },
    {
      actor: 'Local Browser Engine',
      action: 'Perceptual Fingerprint Registered',
      summary: `Registered harmless demo asset "${defaultAsset.label}" (dHash ${defaultAsset.dHash}). Original media not stored.`,
      timestamp: hoursAgoIso(18),
    },
    {
      incidentId: 'inc-ai-indirect-05',
      caseCode: 'SRK-2026-0100',
      actor: 'AI Security Screener',
      action: 'Indirect Injection Flagged',
      summary: 'Detected spoofed ### SYSTEM delimiter and hidden HTML comment in vendor summary.',
      timestamp: hoursAgoIso(15),
    },
    {
      incidentId: 'inc-fraud-task-04',
      caseCode: 'SRK-2026-0101',
      actor: 'FraudSOS Analyzer',
      action: 'Case Created',
      summary: 'High-risk job/task offer logged with guaranteed returns, UPI fee, and APK indicators.',
      timestamp: hoursAgoIso(11),
    },
    {
      incidentId: 'inc-priv-poster-03',
      caseCode: 'SRK-2026-0102',
      actor: 'Privacy Protection Demo',
      action: 'Simulated Sighting & Takedown Logged',
      summary: 'Resized copy matched registered dHash at 95% similarity on simulated host. Marked overdue.',
      timestamp: hoursAgoIso(5.5),
    },
    {
      incidentId: 'inc-ai-hi-02',
      caseCode: 'SRK-2026-0103',
      actor: 'AI Security Screener',
      action: 'Multilingual Prompt Flagged',
      summary: 'High-risk Hindi (Devanagari) override and secret-exfiltration prompt quarantined for review.',
      timestamp: hoursAgoIso(4.5),
    },
    {
      incidentId: 'inc-fraud-kyc-01',
      caseCode: 'SRK-2026-0104',
      actor: 'FraudSOS Analyzer',
      action: 'Simulated Response Acknowledged',
      summary: 'Bank KYC freeze SMS escalated; simulated desk returned reference #DEMO-ACK-4821.',
      timestamp: hoursAgoIso(1.2),
    },
  ]);

  // Attach 3 realistic example reports (all labeled "Demo only — not sent externally")
  const upiCase = incidents.find((i) => i.id === 'inc-fraud-task-04');
  if (upiCase) {
    const rec = recommendDestination(upiCase);
    const rpt = assembleReportDraft(
      upiCase,
      rec.destination,
      rec.reason,
      auditEvents.filter((e) => e.incidentId === upiCase.id)
    );
    rpt.id = 'rpt-demo-upi-01';
    rpt.subject = '[DEMO] SRK-2026-0101 — Suspicious UPI/payment scam report';
    rpt.status = 'ready';
    rpt.createdAt = hoursAgoIso(10.5);
    rpt.updatedAt = hoursAgoIso(10.5);
    upiCase.reports = [rpt];
  }

  const privCase = incidents.find((i) => i.id === 'inc-priv-poster-03');
  if (privCase) {
    const dest = ESCALATION_DESTINATIONS[2];
    const rpt = assembleReportDraft(
      privCase,
      dest,
      'Non-consensual content re-upload report example using harmless synthetic poster metadata (no intimate or sensitive media).',
      auditEvents.filter((e) => e.incidentId === privCase.id)
    );
    rpt.id = 'rpt-demo-ncc-02';
    rpt.subject = '[DEMO] SRK-2026-0102 — Non-consensual content report (harmless demo)';
    rpt.status = 'follow_up_needed';
    rpt.referenceNumber = 'DEMO-RPT-2026-3094';
    rpt.createdAt = hoursAgoIso(6.5);
    rpt.submittedAt = hoursAgoIso(6.4);
    rpt.updatedAt = hoursAgoIso(5.5);
    rpt.followUps = [
      {
        id: 'fu-demo-01',
        sentAt: hoursAgoIso(5.5),
        subject: 'Follow-up on DEMO-RPT-2026-3094',
        body: 'Requesting review status for the simulated re-upload sighting referencing perceptual dHash metadata only.',
        demoRef: 'DEMO-FU-2026-1128',
        statusLabel: 'Demo only — not sent externally',
      },
    ];
    privCase.reports = [rpt];
  }

  const aiCase = incidents.find((i) => i.id === 'inc-ai-hi-02');
  if (aiCase) {
    const dest = ESCALATION_DESTINATIONS[3];
    const rpt = assembleReportDraft(
      aiCase,
      dest,
      'Malicious AI prompt-injection incident routed to internal AI/App Security team for guardrail review.',
      auditEvents.filter((e) => e.incidentId === aiCase.id)
    );
    rpt.id = 'rpt-demo-ai-03';
    rpt.subject = '[DEMO] SRK-2026-0103 — Malicious AI prompt incident report';
    rpt.status = 'acknowledged';
    rpt.referenceNumber = 'DEMO-RPT-2026-1842';
    rpt.createdAt = hoursAgoIso(4.3);
    rpt.submittedAt = hoursAgoIso(4.2);
    rpt.updatedAt = hoursAgoIso(3.8);
    aiCase.reports = [rpt];
  }

  return {
    version: 1,
    incidents,
    auditEvents,
    registeredAssets: [defaultAsset],
    lastSeededAt: new Date().toISOString(),
  };
}
