import { IncidentStatus, ModuleType, ReportStatus, ResponseOutcome, RiskLevel } from '../types';

export function formatModuleLabel(module: ModuleType): string {
  switch (module) {
    case 'fraud':
      return 'FraudSOS';
    case 'ai_security':
      return 'AI Security';
    case 'privacy':
      return 'Privacy Protection';
  }
}

export function formatRiskLabel(risk: RiskLevel): string {
  switch (risk) {
    case 'high':
      return 'High risk';
    case 'medium':
      return 'Medium risk';
    case 'low':
      return 'Low risk';
  }
}

export function riskTextClass(risk: RiskLevel): string {
  switch (risk) {
    case 'high':
      return 'text-[#B91C1C] font-semibold';
    case 'medium':
      return 'text-[#B45309] font-semibold';
    case 'low':
      return 'text-[#15803D] font-semibold';
  }
}

export function formatStatusLabel(status: IncidentStatus): string {
  switch (status) {
    case 'new':
      return 'New';
    case 'in_review':
      return 'In review';
    case 'escalated':
      return 'Escalated';
    case 'resolved':
      return 'Resolved';
    case 'closed':
      return 'Closed';
  }
}

export function formatOutcomeLabel(outcome: ResponseOutcome): string {
  switch (outcome) {
    case 'pending':
      return 'Pending response';
    case 'acknowledged':
      return 'Acknowledged';
    case 'removed':
      return 'Removed';
    case 'rejected':
      return 'Rejected';
    case 'overdue':
      return 'Overdue';
  }
}

export function outcomeTextClass(outcome: ResponseOutcome): string {
  switch (outcome) {
    case 'removed':
    case 'acknowledged':
      return 'text-[#15803D] font-medium';
    case 'overdue':
    case 'rejected':
      return 'text-[#B91C1C] font-medium';
    default:
      return 'text-[#B45309] font-medium';
  }
}

export function formatReportStatusLabel(status: ReportStatus): string {
  switch (status) {
    case 'draft':
      return 'Draft';
    case 'ready':
      return 'Ready for review';
    case 'submitted':
      return 'Submitted (demo)';
    case 'acknowledged':
      return 'Acknowledged';
    case 'action_taken':
      return 'Action taken';
    case 'rejected':
      return 'Rejected';
    case 'follow_up_needed':
      return 'Follow-up needed';
  }
}

export function reportStatusTextClass(status: ReportStatus): string {
  switch (status) {
    case 'acknowledged':
    case 'action_taken':
      return 'text-[#15803D] font-semibold';
    case 'rejected':
    case 'follow_up_needed':
      return 'text-[#B91C1C] font-semibold';
    case 'submitted':
      return 'text-[#1D4ED8] font-semibold';
    case 'ready':
      return 'text-[#B45309] font-semibold';
    default:
      return 'text-[#475569] font-medium';
  }
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

export function formatShortTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function nextCaseCode(existingCount: number): string {
  const num = 105 + existingCount;
  return `SRK-2026-${String(num).padStart(4, '0')}`;
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
