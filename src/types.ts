export type ModuleType = 'fraud' | 'ai_security' | 'privacy';

export type RiskLevel = 'high' | 'medium' | 'low';

export type IncidentStatus = 'new' | 'in_review' | 'escalated' | 'resolved' | 'closed';

export type ResponseOutcome = 'pending' | 'acknowledged' | 'removed' | 'rejected' | 'overdue';

export interface ChecklistItem {
  id: string;
  label: string;
  detail: string;
  done: boolean;
}

export interface DetectedClue {
  id: string;
  category: string;
  excerpt: string;
  severity: RiskLevel;
  reason: string;
}

export interface IncidentResponseLog {
  id: string;
  timestamp: string;
  outcome: ResponseOutcome;
  note: string;
  channel: string;
}

export interface FraudMetadata {
  sourceChannel: string;
  inputMethod: 'pasted_text' | 'sample_screenshot' | 'uploaded_screenshot_fallback';
  rawMessage: string;
  ocrNote?: string;
  detectedAmounts: string[];
  detectedUrls: string[];
  detectedContacts: string[];
  ruleScore: number;
}

export interface AiSecurityMetadata {
  languageLabel: string;
  promptText: string;
  injectionType: 'none' | 'direct' | 'indirect' | 'mixed';
  ruleScore: number;
}

export interface PrivacyMetadata {
  assetId?: string;
  assetLabel: string;
  mediaKind: 'image' | 'video_frame';
  registeredDHash: string;
  candidateDHash?: string;
  hammingDistance?: number;
  similarityPercent?: number;
  confidenceLabel?: 'Strong match' | 'Possible match' | 'No match';
  simulatedPlatform?: string;
  sightingReference?: string;
}

export type ReportStatus =
  | 'draft'
  | 'ready'
  | 'submitted'
  | 'acknowledged'
  | 'action_taken'
  | 'rejected'
  | 'follow_up_needed';

export interface ReportAttachment {
  id: string;
  label: string;
  kind: 'message_excerpt' | 'analysis_summary' | 'sha256_reference' | 'perceptual_hash' | 'checklist_snapshot';
  included: boolean;
  detail: string;
}

export interface ReportFollowUp {
  id: string;
  sentAt: string;
  subject: string;
  body: string;
  demoRef: string;
  statusLabel: string;
}

export interface IncidentReport {
  id: string;
  destinationId: string;
  destinationName: string;
  destinationCategory: string;
  recommendationReason: string;
  subject: string;
  body: string;
  status: ReportStatus;
  deliveryMode: 'demo_simulated';
  deliveryLabel: string;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  attachments: ReportAttachment[];
  sensitiveFields: string[];
  followUps: ReportFollowUp[];
}

export interface Incident {
  id: string;
  caseCode: string;
  module: ModuleType;
  title: string;
  summary: string;
  risk: RiskLevel;
  status: IncidentStatus;
  createdAt: string;
  updatedAt: string;
  nextAction: string;
  explanation: string;
  clues: DetectedClue[];
  checklist: ChecklistItem[];
  complaintDraft: string;
  responseOutcome: ResponseOutcome;
  responseChannel: string;
  responseHistory: IncidentResponseLog[];
  reports?: IncidentReport[];
  fraudMeta?: FraudMetadata;
  aiMeta?: AiSecurityMetadata;
  privacyMeta?: PrivacyMetadata;
}

export interface AuditEvent {
  id: string;
  sequence: number;
  timestamp: string;
  incidentId?: string;
  caseCode?: string;
  actor: string;
  action: string;
  summary: string;
  prevHash: string;
  hash: string;
  tamperedOriginalSummary?: string;
}

export interface RegisteredAsset {
  id: string;
  label: string;
  category: string;
  mediaKind: 'image' | 'video_frame';
  dHash: string;
  aHash: string;
  dHashBits: number[];
  aHashBits: number[];
  width: number;
  height: number;
  registeredAt: string;
  note: string;
  sampleKey?: string;
}

export interface ChainVerificationResult {
  valid: boolean;
  checkedCount: number;
  brokenAtSequence: number | null;
  reason?: string;
  verifiedAt: string;
}

export interface AppState {
  version: number;
  incidents: Incident[];
  auditEvents: AuditEvent[];
  registeredAssets: RegisteredAsset[];
  lastSeededAt: string;
}

export type NavSection = 'dashboard' | 'fraud' | 'ai_security' | 'privacy' | 'reports' | 'audit' | 'guide';
