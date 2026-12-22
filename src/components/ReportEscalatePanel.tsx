import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  Lock,
  Send,
  Square,
} from 'lucide-react';
import {
  AuditEvent,
  Incident,
  IncidentReport,
  ReportStatus,
} from '../types';
import {
  assembleReportDraft,
  buildExportPackage,
  detectSensitiveFields,
  ESCALATION_DESTINATIONS,
  generateDemoReferenceNumber,
  recommendDestination,
} from '../lib/reportEngine';
import {
  downloadTextFile,
  formatReportStatusLabel,
  formatShortTimestamp,
  reportStatusTextClass,
} from '../lib/formatters';
import { ConfirmModal } from './ConfirmModal';

interface ReportEscalatePanelProps {
  incident: Incident;
  relatedEvents: AuditEvent[];
  onSaveReport: (incidentId: string, report: IncidentReport, actionLabel: string, summary: string) => void;
}

export const ReportEscalatePanel: React.FC<ReportEscalatePanelProps> = ({
  incident,
  relatedEvents,
  onSaveReport,
}) => {
  const existingReports = incident.reports ?? [];
  const recommended = useMemo(() => recommendDestination(incident), [incident]);

  const [activeReportId, setActiveReportId] = useState<string>(existingReports[0]?.id ?? 'new');

  // Local editable draft state
  const activeExisting = existingReports.find((r) => r.id === activeReportId) ?? null;
  const [draftState, setDraftState] = useState<IncidentReport>(() => {
    if (activeExisting) return activeExisting;
    return assembleReportDraft(incident, recommended.destination, recommended.reason, relatedEvents);
  });

  const [showConfirmSend, setShowConfirmSend] = useState(false);
  const [showConfirmFollowUp, setShowConfirmFollowUp] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [notice, setNotice] = useState('');

  // Follow-up composer
  const [followUpSubject, setFollowUpSubject] = useState('');
  const [followUpBody, setFollowUpBody] = useState('');

  const switchToReport = (id: string) => {
    setActiveReportId(id);
    setNotice('');
    if (id === 'new') {
      setDraftState(
        assembleReportDraft(incident, recommended.destination, recommended.reason, relatedEvents)
      );
    } else {
      const found = existingReports.find((r) => r.id === id);
      if (found) setDraftState(found);
    }
    setFollowUpSubject('');
    setFollowUpBody('');
  };

  const selectedDestination =
    ESCALATION_DESTINATIONS.find((d) => d.id === draftState.destinationId) ??
    recommended.destination;

  const liveSensitiveFields = useMemo(
    () => detectSensitiveFields(`${draftState.subject}\n${draftState.body}`),
    [draftState.subject, draftState.body]
  );

  const isSubmitted = Boolean(draftState.submittedAt);

  const handleChangeDestination = (destId: string) => {
    const dest = ESCALATION_DESTINATIONS.find((d) => d.id === destId);
    if (!dest) return;
    const isRec = dest.id === recommended.destination.id;
    setDraftState((prev) => ({
      ...prev,
      destinationId: dest.id,
      destinationName: dest.name,
      destinationCategory: dest.category,
      recommendationReason: isRec
        ? recommended.reason
        : `Manually selected by user instead of the recommended destination (${recommended.destination.name}).`,
      updatedAt: new Date().toISOString(),
    }));
    setNotice('');
  };

  const handleToggleAttachment = (attId: string) => {
    setDraftState((prev) => ({
      ...prev,
      attachments: prev.attachments.map((a) =>
        a.id === attId ? { ...a, included: !a.included } : a
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSaveDraftStatus = (nextStatus: ReportStatus) => {
    const now = new Date().toISOString();
    const updated: IncidentReport = {
      ...draftState,
      status: nextStatus,
      sensitiveFields: liveSensitiveFields,
      updatedAt: now,
    };
    setDraftState(updated);
    setActiveReportId(updated.id);
    onSaveReport(
      incident.id,
      updated,
      `Report ${formatReportStatusLabel(nextStatus)}`,
      `Report for ${updated.destinationName} marked ${formatReportStatusLabel(nextStatus)} (demo only — not sent externally).`
    );
    setNotice(`Report saved as ${formatReportStatusLabel(nextStatus)}.`);
    window.setTimeout(() => setNotice(''), 3500);
  };

  const handleConfirmSimulatedSend = () => {
    const now = new Date().toISOString();
    const refNo = draftState.referenceNumber ?? generateDemoReferenceNumber('DEMO-RPT');
    const submittedReport: IncidentReport = {
      ...draftState,
      status: 'submitted',
      referenceNumber: refNo,
      submittedAt: now,
      updatedAt: now,
      deliveryMode: 'demo_simulated',
      deliveryLabel: 'Demo only — not sent externally',
      sensitiveFields: liveSensitiveFields,
    };
    setDraftState(submittedReport);
    setActiveReportId(submittedReport.id);
    setShowConfirmSend(false);
    onSaveReport(
      incident.id,
      submittedReport,
      'Simulated Report Submitted',
      `Demo submission logged to ${submittedReport.destinationName} (ref ${refNo}). Demo only — not sent externally.`
    );
    setNotice(`Simulated report sent! Demo reference: ${refNo} (Demo only — not sent externally).`);
  };

  const handleConfirmFollowUp = () => {
    const now = new Date().toISOString();
    const fRef = generateDemoReferenceNumber('DEMO-FU');
    const subj =
      followUpSubject.trim() ||
      `Follow-up on ${draftState.referenceNumber ?? incident.caseCode}`;
    const body =
      followUpBody.trim() ||
      `Requesting a status update on demo report ${draftState.referenceNumber ?? incident.caseCode}.`;
    const nextReport: IncidentReport = {
      ...draftState,
      status: 'follow_up_needed',
      updatedAt: now,
      followUps: [
        ...draftState.followUps,
        {
          id: `fu-${Date.now()}`,
          sentAt: now,
          subject: subj,
          body,
          demoRef: fRef,
          statusLabel: 'Demo only — not sent externally',
        },
      ],
    };
    setDraftState(nextReport);
    setShowConfirmFollowUp(false);
    setFollowUpSubject('');
    setFollowUpBody('');
    onSaveReport(
      incident.id,
      nextReport,
      'Simulated Follow-up Logged',
      `Follow-up draft recorded for ${nextReport.destinationName} (ref ${fRef}). Demo only — not sent externally.`
    );
    setNotice(`Follow-up recorded (${fRef}). Demo only — not sent externally.`);
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildExportPackage(incident, { ...draftState, sensitiveFields: liveSensitiveFields }));
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      setCopiedNotice(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      notice: 'Demo only — not sent externally',
      caseCode: incident.caseCode,
      module: incident.module,
      report: {
        ...draftState,
        sensitiveFields: liveSensitiveFields,
        attachments: draftState.attachments.filter((a) => a.included),
      },
    };
    downloadTextFile(`${incident.caseCode}-report.json`, JSON.stringify(payload, null, 2));
  };

  const includedCount = draftState.attachments.filter((a) => a.included).length;

  return (
    <div className="space-y-6">
      {/* Existing reports switcher */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">Report &amp; Escalate</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Demo only — not sent externally. Verified live integrations are disabled until configured by an administrator.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {existingReports.map((r, idx) => (
            <button
              key={r.id}
              type="button"
              onClick={() => switchToReport(r.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                activeReportId === r.id
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
              }`}
            >
              Report {idx + 1} · {formatReportStatusLabel(r.status)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => switchToReport('new')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              activeReportId === 'new'
                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
            }`}
          >
            + Prepare new report
          </button>
        </div>
      </div>

      {/* Main composer + review sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-6">
          {/* Step 1: Destination Selection */}
          <section className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0F172A]">1. Destination &amp; routing reason</h3>
              <span className="text-xs font-medium text-[#B45309]">Demo only — not sent externally</span>
            </div>

            <div>
              <label htmlFor="report-destination" className="block text-xs font-medium text-[#475569] mb-1.5">
                Escalation destination (mock category — editable)
              </label>
              <select
                id="report-destination"
                value={draftState.destinationId}
                disabled={isSubmitted}
                onChange={(e) => handleChangeDestination(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] disabled:opacity-70"
              >
                {ESCALATION_DESTINATIONS.map((dest) => (
                  <option key={dest.id} value={dest.id}>
                    {dest.name} — {dest.category}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs text-[#475569] leading-relaxed bg-[#F8FAFC] border border-[#E2E6EC] rounded-md p-3.5 space-y-1.5">
              <div>
                <span className="font-semibold text-[#0F172A]">Why chosen: </span>
                {draftState.recommendationReason}
              </div>
              <div>
                <span className="font-semibold text-[#0F172A]">Real integration status: </span>
                Not configured. Real sending is disabled until an administrator configures a verified official integration.
              </div>
              <div>
                <span className="font-semibold text-[#0F172A]">Official-channel instruction: </span>
                {selectedDestination.officialChannelGuidance}
              </div>
            </div>
          </section>

          {/* Step 2: Editable Subject, Body & Evidence Manifest */}
          <section className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0F172A]">2. Report message &amp; evidence manifest</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded hover:bg-[#F8FAFC]"
                >
                  {copiedNotice ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedNotice ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `${incident.caseCode}-report.txt`,
                      buildExportPackage(incident, { ...draftState, sensitiveFields: liveSensitiveFields })
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded hover:bg-[#F8FAFC]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export .txt
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded hover:bg-[#F8FAFC]"
                >
                  <Download className="w-3.5 h-3.5" />
                  .json
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="report-subject" className="block text-xs font-medium text-[#475569] mb-1">
                Subject
              </label>
              <input
                id="report-subject"
                type="text"
                value={draftState.subject}
                disabled={isSubmitted}
                onChange={(e) => setDraftState((p) => ({ ...p, subject: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] disabled:opacity-75"
              />
            </div>

            <div>
              <label htmlFor="report-body" className="block text-xs font-medium text-[#475569] mb-1">
                Report text (review and redact personal details before exporting or submitting)
              </label>
              <textarea
                id="report-body"
                rows={11}
                value={draftState.body}
                disabled={isSubmitted}
                onChange={(e) => setDraftState((p) => ({ ...p, body: e.target.value }))}
                className="w-full p-3 text-xs leading-relaxed font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] disabled:opacity-75"
              />
            </div>

            <div className="pt-3 border-t border-[#E2E6EC]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="text-xs font-semibold text-[#0F172A]">
                  Included evidence manifest ({includedCount}/{draftState.attachments.length})
                </div>
                <span className="text-[11px] text-[#64748B]">Original media files are never attached</span>
              </div>
              <ul className="space-y-1.5">
                {draftState.attachments.map((att) => (
                  <li key={att.id}>
                    <button
                      type="button"
                      disabled={isSubmitted}
                      onClick={() => handleToggleAttachment(att.id)}
                      className="w-full text-left flex items-start gap-2.5 p-2 -mx-2 rounded hover:bg-[#F8FAFC] disabled:opacity-75"
                    >
                      {att.included ? (
                        <CheckSquare className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[#64748B] mt-0.5 shrink-0" />
                      )}
                      <div>
                        <div className="text-xs font-medium text-[#0F172A]">{att.label}</div>
                        <div className="text-[11px] text-[#64748B]">{att.detail}</div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Follow-up messages (available once submitted or saved) */}
          {isSubmitted && (
            <section className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">Follow-up messages</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Prepare a simulated follow-up referencing {draftState.referenceNumber}. Demo only — not sent externally.
                </p>
              </div>

              {draftState.followUps.length > 0 && (
                <ul className="divide-y divide-[#E2E6EC] border-y border-[#E2E6EC]">
                  {draftState.followUps.map((f) => (
                    <li key={f.id} className="py-3 space-y-1 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">{f.subject}</span>
                        <span className="font-mono text-[#64748B]">{f.demoRef}</span>
                      </div>
                      <p className="text-[#475569] whitespace-pre-wrap">{f.body}</p>
                      <div className="text-[11px] text-[#B45309]">
                        {f.statusLabel} · {formatShortTimestamp(f.sentAt)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="space-y-3">
                <input
                  type="text"
                  value={followUpSubject}
                  onChange={(e) => setFollowUpSubject(e.target.value)}
                  placeholder={`Follow-up on ${draftState.referenceNumber ?? incident.caseCode}`}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A]"
                  aria-label="Follow-up subject"
                />
                <textarea
                  rows={3}
                  value={followUpBody}
                  onChange={(e) => setFollowUpBody(e.target.value)}
                  placeholder="Ask for confirmation, reference status, or share an updated detail…"
                  className="w-full p-3 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A]"
                  aria-label="Follow-up message"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmFollowUp(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md"
                >
                  <Send className="w-3.5 h-3.5" />
                  Review &amp; send simulated follow-up
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right: Pre-submission Review & Status Tracker */}
        <div className="space-y-6">
          <section className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">3. Pre-submission review</h3>

            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="text-[#64748B]">Recipient</dt>
                <dd className="font-medium text-[#0F172A] mt-0.5">{draftState.destinationName}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Subject</dt>
                <dd className="font-medium text-[#0F172A] mt-0.5 break-words">{draftState.subject}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Evidence included</dt>
                <dd className="text-[#0F172A] mt-0.5 tabular-nums">{includedCount} manifest item(s)</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Delivery status</dt>
                <dd className={`mt-0.5 ${reportStatusTextClass(draftState.status)}`}>
                  {formatReportStatusLabel(draftState.status)}
                </dd>
              </div>
              {draftState.referenceNumber && (
                <div>
                  <dt className="text-[#64748B]">Demo reference number</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] mt-0.5">
                    {draftState.referenceNumber}
                  </dd>
                </div>
              )}
              {draftState.submittedAt && (
                <div>
                  <dt className="text-[#64748B]">Submitted at</dt>
                  <dd className="text-[#0F172A] mt-0.5 tabular-nums">
                    {formatShortTimestamp(draftState.submittedAt)}
                  </dd>
                </div>
              )}
            </dl>

            {/* Sensitive fields check */}
            <div className="pt-3 border-t border-[#E2E6EC]">
              <div className="text-xs font-semibold text-[#0F172A]">
                Sensitive fields detected ({liveSensitiveFields.length})
              </div>
              {liveSensitiveFields.length === 0 ? (
                <p className="mt-1 text-xs text-[#64748B]">
                  No emails, UPI IDs, phone numbers, or credential terms detected. Still review text manually.
                </p>
              ) : (
                <ul className="mt-1.5 space-y-1 text-xs text-[#B45309]">
                  {liveSensitiveFields.map((field) => (
                    <li key={field}>• {field}</li>
                  ))}
                </ul>
              )}
            </div>

            {notice && (
              <div className="p-2.5 rounded-md bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534] font-medium" role="status">
                {notice}
              </div>
            )}

            {!isSubmitted ? (
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmSend(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors"
                >
                  <Send className="w-4 h-4" />
                  Send report (simulated)
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveDraftStatus('draft')}
                    className="px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md"
                  >
                    Save draft
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveDraftStatus('ready')}
                    className="px-3 py-1.5 text-xs font-medium text-[#B45309] border border-[#FDE68A] bg-[#FFFBEB] hover:bg-[#FEF3C7] rounded-md"
                  >
                    Mark ready
                  </button>
                </div>
                <button
                  type="button"
                  disabled
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#64748B] bg-[#F1F5F9] border border-[#E2E6EC] rounded-md cursor-not-allowed"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Real sending disabled (no verified integration)
                </button>
                <p className="text-[11px] text-[#64748B] leading-snug">
                  Demo only — not sent externally. No email address, endpoint, or real recipient is contacted.
                </p>
              </div>
            ) : (
              <div className="pt-3 border-t border-[#E2E6EC] space-y-2.5">
                <label htmlFor="report-status-select" className="block text-xs font-medium text-[#475569]">
                  Track simulated outcome
                </label>
                <select
                  id="report-status-select"
                  value={draftState.status}
                  onChange={(e) => handleSaveDraftStatus(e.target.value as ReportStatus)}
                  className="w-full px-3 py-2 text-xs font-medium bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A]"
                >
                  <option value="submitted">Submitted (demo)</option>
                  <option value="acknowledged">Acknowledged</option>
                  <option value="action_taken">Action taken</option>
                  <option value="rejected">Rejected</option>
                  <option value="follow_up_needed">Follow-up needed</option>
                </select>
                <div className="text-[11px] font-medium text-[#B45309]">
                  Demo only — not sent externally.
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Explicit submission confirmation modal */}
      <ConfirmModal
        open={showConfirmSend}
        title="Confirm simulated report submission"
        description={`Demo only — not sent externally. This will record a simulated submission to "${draftState.destinationName}" with subject "${draftState.subject}", ${includedCount} evidence manifest item(s), and ${liveSensitiveFields.length} flagged sensitive field(s). A demo reference number will be added to the case timeline and SHA-256 event log.`}
        confirmLabel="Confirm & send simulated report"
        onConfirm={handleConfirmSimulatedSend}
        onCancel={() => setShowConfirmSend(false)}
      />

      {/* Explicit follow-up confirmation modal */}
      <ConfirmModal
        open={showConfirmFollowUp}
        title="Confirm simulated follow-up"
        description={`Demo only — not sent externally. This records a follow-up message for ${draftState.destinationName} referencing ${draftState.referenceNumber ?? incident.caseCode}.`}
        confirmLabel="Confirm & log follow-up"
        onConfirm={handleConfirmFollowUp}
        onCancel={() => setShowConfirmFollowUp(false)}
      />
    </div>
  );
};
