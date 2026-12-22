import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Copy,
  Download,
  Square,
} from 'lucide-react';
import {
  AuditEvent,
  Incident,
  IncidentStatus,
  ResponseOutcome,
} from '../types';
import {
  downloadTextFile,
  formatModuleLabel,
  formatOutcomeLabel,
  formatRiskLabel,
  formatShortTimestamp,
  formatStatusLabel,
  outcomeTextClass,
  riskTextClass,
} from '../lib/formatters';
import { truncateHash } from '../lib/crypto';

interface IncidentDetailProps {
  incident: Incident;
  events: AuditEvent[];
  onBack: () => void;
  onUpdateStatus: (incidentId: string, status: IncidentStatus) => void;
  onSaveDraft: (incidentId: string, draft: string) => void;
  onToggleChecklist: (incidentId: string, itemId: string) => void;
  onLogResponse: (incidentId: string, outcome: ResponseOutcome, note: string) => void;
  onOpenAudit: () => void;
}

export const IncidentDetail: React.FC<IncidentDetailProps> = ({
  incident,
  events,
  onBack,
  onUpdateStatus,
  onSaveDraft,
  onToggleChecklist,
  onLogResponse,
  onOpenAudit,
}) => {
  const [draft, setDraft] = useState(incident.complaintDraft);
  const [draftSavedNotice, setDraftSavedNotice] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [responseOutcome, setResponseOutcome] = useState<ResponseOutcome>(incident.responseOutcome);
  const [responseNote, setResponseNote] = useState('');
  const [responseSavedNotice, setResponseSavedNotice] = useState('');

  useEffect(() => {
    setDraft(incident.complaintDraft);
    setResponseOutcome(incident.responseOutcome);
    setResponseNote('');
    setDraftSavedNotice('');
    setResponseSavedNotice('');
  }, [incident.id, incident.complaintDraft, incident.responseOutcome]);

  const caseEvents = events
    .filter((e) => e.incidentId === incident.id || e.caseCode === incident.caseCode)
    .sort((a, b) => b.sequence - a.sequence);

  const handleSaveDraft = () => {
    onSaveDraft(incident.id, draft);
    setDraftSavedNotice('Draft saved locally and hashed to event history.');
    window.setTimeout(() => setDraftSavedNotice(''), 3500);
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      setCopiedNotice(false);
    }
  };

  const handleRecordResponse = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNote =
      responseNote.trim() || `Marked as ${formatOutcomeLabel(responseOutcome)} in simulated tracker.`;
    onLogResponse(incident.id, responseOutcome, trimmedNote);
    setResponseNote('');
    setResponseSavedNotice(`Simulated outcome updated to ${formatOutcomeLabel(responseOutcome)}.`);
    window.setTimeout(() => setResponseSavedNotice(''), 3500);
  };

  const completedChecks = incident.checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#334155] hover:text-[#0F172A] w-fit whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to incident dashboard
        </button>

        <div className="flex items-center gap-2 text-xs text-[#64748B] font-mono tabular-nums">
          <span>{incident.caseCode}</span>
          <span aria-hidden="true" className="font-sans">·</span>
          <span className="font-sans">{formatModuleLabel(incident.module)}</span>
          <span aria-hidden="true" className="font-sans">·</span>
          <span className="font-sans">Updated {formatShortTimestamp(incident.updatedAt)}</span>
        </div>
      </div>

      {/* Main case header */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className={riskTextClass(incident.risk)}>{formatRiskLabel(incident.risk)}</span>
              <span aria-hidden="true" className="text-[#94A3B8]">·</span>
              <span className="text-[#334155] font-medium">
                Status: {formatStatusLabel(incident.status)}
              </span>
              <span aria-hidden="true" className="text-[#94A3B8]">·</span>
              <span className={outcomeTextClass(incident.responseOutcome)}>
                {formatOutcomeLabel(incident.responseOutcome)}
              </span>
            </div>
            <h1 className="mt-2 text-xl md:text-2xl font-semibold text-[#0F172A] tracking-tight">
              {incident.title}
            </h1>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">{incident.explanation}</p>
          </div>

          <div className="shrink-0 w-full lg:w-56">
            <label htmlFor="case-status-select" className="block text-xs font-medium text-[#64748B] mb-1.5">
              Update case status
            </label>
            <select
              id="case-status-select"
              value={incident.status}
              onChange={(e) => onUpdateStatus(incident.id, e.target.value as IncidentStatus)}
              className="w-full px-3 py-2 text-sm font-medium bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A]"
            >
              <option value="new">New</option>
              <option value="in_review">In review</option>
              <option value="escalated">Escalated</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>

        {/* Module-specific context readout */}
        {incident.fraudMeta && (
          <div className="mt-5 pt-5 border-t border-[#E2E6EC] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[#64748B] font-medium">Input source</div>
              <div className="mt-1 text-[#0F172A]">
                {incident.fraudMeta.sourceChannel} ·{' '}
                {incident.fraudMeta.inputMethod === 'sample_screenshot'
                  ? 'Sample screenshot preset'
                  : incident.fraudMeta.inputMethod === 'uploaded_screenshot_fallback'
                  ? 'Uploaded image (text fallback)'
                  : 'Pasted text'}
              </div>
            </div>
            <div>
              <div className="text-[#64748B] font-medium">Extracted identifiers</div>
              <div className="mt-1 text-[#0F172A]">
                {[
                  ...incident.fraudMeta.detectedAmounts,
                  ...incident.fraudMeta.detectedContacts,
                ].slice(0, 3).join(', ') || 'None detected automatically'}
              </div>
            </div>
            <div>
              <div className="text-[#64748B] font-medium">Demo rule indicator</div>
              <div className="mt-1 text-[#0F172A] tabular-nums">
                {incident.fraudMeta.ruleScore}/100 (indicator only, not proof of fraud)
              </div>
            </div>
          </div>
        )}

        {incident.aiMeta && (
          <div className="mt-5 pt-5 border-t border-[#E2E6EC] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[#64748B] font-medium">Language detected</div>
              <div className="mt-1 text-[#0F172A]">{incident.aiMeta.languageLabel}</div>
            </div>
            <div>
              <div className="text-[#64748B] font-medium">Injection type</div>
              <div className="mt-1 text-[#0F172A] capitalize">{incident.aiMeta.injectionType}</div>
            </div>
            <div>
              <div className="text-[#64748B] font-medium">Demo rule indicator</div>
              <div className="mt-1 text-[#0F172A] tabular-nums">
                {incident.aiMeta.ruleScore}/100 (demo detector can miss attacks)
              </div>
            </div>
          </div>
        )}

        {incident.privacyMeta && (
          <div className="mt-5 pt-5 border-t border-[#E2E6EC] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[#64748B] font-medium">Registered fingerprint</div>
              <div className="mt-1 font-mono text-[#0F172A]">{incident.privacyMeta.registeredDHash}</div>
            </div>
            <div>
              <div className="text-[#64748B] font-medium">Similarity estimate</div>
              <div className="mt-1 text-[#0F172A] tabular-nums">
                {incident.privacyMeta.similarityPercent ?? '—'}% ·{' '}
                {incident.privacyMeta.confidenceLabel ?? 'Recorded'}
              </div>
            </div>
            <div>
              <div className="text-[#64748B] font-medium">Simulated host</div>
              <div className="mt-1 text-[#0F172A]">
                {incident.privacyMeta.simulatedPlatform ?? 'Demo sandbox host'} (no real site contacted)
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main two-column case workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-6">
          {/* Detected clues */}
          <section className="bg-white border border-[#E2E6EC] rounded-lg p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">Detected warning signs & clues</h2>
            {incident.clues.length === 0 ? (
              <p className="mt-2 text-sm text-[#64748B]">
                No warning rules triggered for this demo item. Standard caution still applies.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[#E2E6EC]">
                {incident.clues.map((clue) => (
                  <li key={clue.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs">
                      <span className="font-semibold text-[#0F172A]">{clue.category}</span>
                      <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                      <span className={riskTextClass(clue.severity)}>{formatRiskLabel(clue.severity)}</span>
                    </div>
                    <div className="mt-1 text-sm font-mono bg-[#F8FAFC] px-2.5 py-1.5 rounded border border-[#E2E6EC] text-[#0F172A] break-words">
                      “{clue.excerpt}”
                    </div>
                    <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">{clue.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Editable complaint / remediation draft */}
          <section className="bg-white border border-[#E2E6EC] rounded-lg p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  {incident.module === 'privacy'
                    ? 'Editable takedown complaint draft'
                    : incident.module === 'ai_security'
                    ? 'Editable security review note'
                    : 'Editable complaint draft'}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Demo text only. Review carefully before using outside this prototype.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyDraft}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] whitespace-nowrap"
                >
                  {copiedNotice ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedNotice ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(`${incident.caseCode}-draft.txt`, draft)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .txt
                </button>
              </div>
            </div>

            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={12}
              className="mt-4 w-full p-3.5 text-xs leading-relaxed font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] focus:bg-white"
              aria-label="Editable complaint draft"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#15803D] font-medium">{draftSavedNotice}</span>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
              >
                Save draft changes
              </button>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          {/* First-hour checklist (shown for FraudSOS cases or whenever present) */}
          {incident.checklist.length > 0 && (
            <section className="bg-white border border-[#E2E6EC] rounded-lg p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#0F172A]">First-hour checklist</h2>
                <span className="text-xs text-[#64748B] tabular-nums">
                  {completedChecks}/{incident.checklist.length} done
                </span>
              </div>
              <ul className="mt-3 space-y-2.5">
                {incident.checklist.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onToggleChecklist(incident.id, item.id)}
                      className="w-full text-left flex items-start gap-2.5 py-1 hover:bg-[#F8FAFC] rounded px-1 -mx-1 transition-colors"
                    >
                      {item.done ? (
                        <CheckSquare className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[#64748B] mt-0.5 shrink-0" />
                      )}
                      <div>
                        <div
                          className={`text-xs font-medium ${
                            item.done ? 'text-[#64748B] line-through' : 'text-[#0F172A]'
                          }`}
                        >
                          {item.label}
                        </div>
                        <div className="mt-0.5 text-xs text-[#64748B] leading-snug">{item.detail}</div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Simulated external response tracker */}
          <section className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <h2 className="text-sm font-semibold text-[#0F172A]">Simulated response tracking</h2>
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
              Channel: {incident.responseChannel}. Status updates here are local simulations and do not contact or remove content from real platforms.
            </p>

            <form onSubmit={handleRecordResponse} className="mt-4 space-y-3">
              <div>
                <label htmlFor="resp-outcome" className="block text-xs font-medium text-[#475569] mb-1">
                  Simulated outcome
                </label>
                <select
                  id="resp-outcome"
                  value={responseOutcome}
                  onChange={(e) => setResponseOutcome(e.target.value as ResponseOutcome)}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A]"
                >
                  <option value="pending">Pending response</option>
                  <option value="acknowledged">Acknowledged</option>
                  <option value="removed">Removed</option>
                  <option value="rejected">Rejected</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>
              <div>
                <label htmlFor="resp-note" className="block text-xs font-medium text-[#475569] mb-1">
                  Log note
                </label>
                <input
                  id="resp-note"
                  type="text"
                  value={responseNote}
                  onChange={(e) => setResponseNote(e.target.value)}
                  placeholder="e.g., Simulated reference #DEMO-7712"
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#64748B]"
                />
              </div>
              <button
                type="submit"
                className="w-full px-4 py-2 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors"
              >
                Update simulated response
              </button>
              {responseSavedNotice && (
                <p className="text-xs text-[#15803D] font-medium">{responseSavedNotice}</p>
              )}
            </form>

            {incident.responseHistory.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[#E2E6EC]">
                <div className="text-xs font-medium text-[#64748B] mb-2">Response log</div>
                <ul className="space-y-2.5 text-xs">
                  {[...incident.responseHistory].reverse().map((log) => (
                    <li key={log.id} className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={outcomeTextClass(log.outcome)}>
                          {formatOutcomeLabel(log.outcome)}
                        </span>
                        <span className="text-[#64748B] tabular-nums">
                          {formatShortTimestamp(log.timestamp)}
                        </span>
                      </div>
                      <p className="text-[#475569]">{log.note}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Scoped SHA-256 event history */}
          <section className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0F172A]">Case SHA-256 events</h2>
              <button
                type="button"
                onClick={onOpenAudit}
                className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-2 whitespace-nowrap"
              >
                Full audit log
              </button>
            </div>
            {caseEvents.length === 0 ? (
              <p className="mt-2 text-xs text-[#64748B]">No events recorded yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#E2E6EC] text-xs">
                {caseEvents.map((ev) => (
                  <li key={ev.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#0F172A]">{ev.action}</span>
                      <span className="text-[#64748B] font-mono tabular-nums">#{ev.sequence}</span>
                    </div>
                    <p className="text-[#475569] leading-snug">{ev.summary}</p>
                    <div className="font-mono text-[11px] text-[#64748B]">
                      sha256: {truncateHash(ev.hash, 12, 8)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
