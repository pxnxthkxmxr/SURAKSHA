import { AuditEvent, ChainVerificationResult } from '../types';

export const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Pure Web Crypto API SHA-256 hex digest.
 * Falls back to a deterministic labeled note only if SubtleCrypto is unavailable.
 */
export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(buffer);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('Web Crypto SHA-256 is unavailable in this browser context.');
}

export function buildCanonicalEventPayload(event: {
  sequence: number;
  timestamp: string;
  incidentId?: string;
  caseCode?: string;
  actor: string;
  action: string;
  summary: string;
  prevHash: string;
}): string {
  return JSON.stringify({
    sequence: event.sequence,
    timestamp: event.timestamp,
    incidentId: event.incidentId ?? '',
    caseCode: event.caseCode ?? '',
    actor: event.actor,
    action: event.action,
    summary: event.summary,
    prevHash: event.prevHash,
  });
}

export async function createAuditEvent(
  existingEvents: AuditEvent[],
  params: {
    incidentId?: string;
    caseCode?: string;
    actor: string;
    action: string;
    summary: string;
    timestamp?: string;
  }
): Promise<AuditEvent> {
  const sequence = existingEvents.length > 0 ? existingEvents[existingEvents.length - 1].sequence + 1 : 1;
  const prevHash = existingEvents.length > 0 ? existingEvents[existingEvents.length - 1].hash : GENESIS_HASH;
  const timestamp = params.timestamp ?? new Date().toISOString();
  const base = {
    sequence,
    timestamp,
    incidentId: params.incidentId,
    caseCode: params.caseCode,
    actor: params.actor,
    action: params.action,
    summary: params.summary,
    prevHash,
  };
  const hash = await sha256Hex(buildCanonicalEventPayload(base));
  return {
    id: `evt-${sequence}-${hash.slice(0, 8)}`,
    ...base,
    hash,
  };
}

export async function buildAuditChain(
  entries: Array<{
    incidentId?: string;
    caseCode?: string;
    actor: string;
    action: string;
    summary: string;
    timestamp: string;
  }>
): Promise<AuditEvent[]> {
  const chain: AuditEvent[] = [];
  for (const entry of entries) {
    const next = await createAuditEvent(chain, entry);
    chain.push(next);
  }
  return chain;
}

export async function verifyAuditChain(events: AuditEvent[]): Promise<ChainVerificationResult> {
  const verifiedAt = new Date().toISOString();
  if (events.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtSequence: null,
      verifiedAt,
    };
  }

  let expectedPrevHash = GENESIS_HASH;
  for (const event of events) {
    if (event.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        checkedCount: event.sequence,
        brokenAtSequence: event.sequence,
        reason: `Event #${event.sequence} has a broken previous-hash link (expected ${expectedPrevHash.slice(0, 12)}…, found ${event.prevHash.slice(0, 12)}…).`,
        verifiedAt,
      };
    }

    const expectedHash = await sha256Hex(buildCanonicalEventPayload(event));
    if (event.hash !== expectedHash) {
      return {
        valid: false,
        checkedCount: event.sequence,
        brokenAtSequence: event.sequence,
        reason: `Event #${event.sequence} content does not match its recorded SHA-256 hash (record was modified after hashing).`,
        verifiedAt,
      };
    }

    expectedPrevHash = event.hash;
  }

  return {
    valid: true,
    checkedCount: events.length,
    brokenAtSequence: null,
    verifiedAt,
  };
}

export function truncateHash(hash: string, lead = 10, tail = 6): string {
  if (hash.length <= lead + tail + 3) return hash;
  return `${hash.slice(0, lead)}…${hash.slice(-tail)}`;
}
