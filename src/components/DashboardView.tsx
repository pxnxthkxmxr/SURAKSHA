import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Search, ShieldAlert, XCircle } from 'lucide-react';
import {
  ChainVerificationResult,
  Incident,
  IncidentStatus,
  ModuleType,
  NavSection,
  RiskLevel,
} from '../types';
import {
  formatModuleLabel,
  formatOutcomeLabel,
  formatRelativeTime,
  formatRiskLabel,
  formatShortTimestamp,
  formatStatusLabel,
  outcomeTextClass,
  riskTextClass,
} from '../lib/formatters';

interface DashboardViewProps {
  incidents: Incident[];
  chainResult: ChainVerificationResult | null;
  verifyingChain: boolean;
  onVerifyChain: () => void;
  onOpenIncident: (incidentId: string) => void;
  onNavigate: (section: NavSection) => void;
  isCloudSignedIn?: boolean;
  onLoadSampleData?: () => void;
  loadingSamples?: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  incidents,
  chainResult,
  verifyingChain,
  onVerifyChain,
  onOpenIncident,
  onNavigate,
  isCloudSignedIn = false,
  onLoadSampleData,
  loadingSamples = false,
}) => {
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<'all' | ModuleType>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | RiskLevel>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | IncidentStatus>('all');

  const stats = useMemo(() => {
    const open = incidents.filter((i) => i.status !== 'resolved' && i.status !== 'closed').length;
    const highRisk = incidents.filter((i) => i.risk === 'high' && i.status !== 'closed').length;
    const pendingResponses = incidents.filter(
      (i) => i.responseOutcome === 'pending' || i.responseOutcome === 'overdue'
    ).length;
    const overdue = incidents.filter((i) => i.responseOutcome === 'overdue').length;
    return { open, highRisk, pendingResponses, overdue };
  }, [incidents]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...incidents]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((item) => {
        if (moduleFilter !== 'all' && item.module !== moduleFilter) return false;
        if (riskFilter !== 'all' && item.risk !== riskFilter) return false;
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;
        if (q) {
          const hay = `${item.caseCode} ${item.title} ${item.summary} ${item.nextAction} ${formatModuleLabel(
            item.module
          )}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      });
  }, [incidents, moduleFilter, riskFilter, statusFilter, query]);

  const clearFilters = () => {
    setQuery('');
    setModuleFilter('all');
    setRiskFilter('all');
    setStatusFilter('all');
  };

  const hasActiveFilters =
    query.trim() !== '' || moduleFilter !== 'all' || riskFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="space-y-8">
      {/* Header & primary action row */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A] [text-wrap:balance]">
            Incident dashboard
          </h1>
          <p className="mt-1.5 text-sm md:text-[15px] text-[#475569] leading-relaxed">
            Unified timeline for FraudSOS message checks, multilingual AI Security screenings, and simulated Privacy Protection sightings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('fraud')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Analyze suspicious message
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('guide')}
            className="px-4 py-2 text-sm font-medium text-[#334155] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            3-minute demo script
          </button>
        </div>
      </div>

      {/* Compact metric strip separated by subtle hairlines (no nested card soup) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6EC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EC]">
        <div className="p-5">
          <div className="text-xs font-medium text-[#64748B]">Open incidents</div>
          <div className="mt-1.5 text-2xl font-semibold text-[#0F172A] tabular-nums">
            {stats.open}
          </div>
          <div className="mt-1 text-xs text-[#64748B] tabular-nums">
            {incidents.length} total demo records
          </div>
        </div>
        <div className="p-5 border-l border-[#E2E6EC] lg:border-l-0">
          <div className="text-xs font-medium text-[#64748B]">High risk active</div>
          <div className="mt-1.5 text-2xl font-semibold text-[#B91C1C] tabular-nums">
            {stats.highRisk}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">Demo rule indicators</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#64748B]">Responses awaiting follow-up</div>
          <div className="mt-1.5 text-2xl font-semibold text-[#0F172A] tabular-nums">
            {stats.pendingResponses}
          </div>
          <div className="mt-1 text-xs text-[#64748B] tabular-nums">
            {stats.overdue > 0 ? `${stats.overdue} marked overdue` : 'None overdue'}
          </div>
        </div>
        <div className="p-5 border-l border-[#E2E6EC] lg:border-l-0 flex flex-col justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[#64748B]">SHA-256 event log</div>
            <div className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold">
              {chainResult === null ? (
                <span className="text-[#475569]">Not checked yet</span>
              ) : chainResult.valid ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
                  <span className="text-[#15803D]">
                    Valid ({chainResult.checkedCount})
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-[#B91C1C] shrink-0" />
                  <span className="text-[#B91C1C]">
                    Broken at #{chainResult.brokenAtSequence}
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onVerifyChain}
            disabled={verifyingChain}
            className="text-left text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-2 whitespace-nowrap disabled:opacity-60"
          >
            {verifyingChain ? 'Verifying SHA-256…' : 'Verify chain now'}
          </button>
        </div>
      </div>

      {/* Quick module launch row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('fraud')}
          className="text-left p-5 bg-white border border-[#E2E6EC] hover:border-[#94A3B8] rounded-lg transition-colors flex flex-col justify-between gap-3"
        >
          <div>
            <div className="text-xs font-medium text-[#64748B]">Primary flow · Module 1</div>
            <h2 className="mt-1 text-base font-semibold text-[#0F172A]">FraudSOS</h2>
            <p className="mt-1 text-sm text-[#475569] leading-snug">
              Analyze pasted messages or sample screenshots, review warning signs, check first-hour steps, and edit complaint drafts.
            </p>
          </div>
          <span className="text-xs font-medium text-[#1D4ED8] inline-flex items-center gap-1">
            Open FraudSOS <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ai_security')}
          className="text-left p-5 bg-white border border-[#E2E6EC] hover:border-[#94A3B8] rounded-lg transition-colors flex flex-col justify-between gap-3"
        >
          <div>
            <div className="text-xs font-medium text-[#64748B]">Multilingual · Module 2</div>
            <h2 className="mt-1 text-base font-semibold text-[#0F172A]">AI Security</h2>
            <p className="mt-1 text-sm text-[#475569] leading-snug">
              Screen prompts in English, Hindi, Kannada, or Hinglish for rule overrides, secret leaks, or indirect instructions.
            </p>
          </div>
          <span className="text-xs font-medium text-[#1D4ED8] inline-flex items-center gap-1">
            Open AI Security <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('privacy')}
          className="text-left p-5 bg-white border border-[#E2E6EC] hover:border-[#94A3B8] rounded-lg transition-colors flex flex-col justify-between gap-3"
        >
          <div>
            <div className="text-xs font-medium text-[#64748B]">Local hashing · Module 3</div>
            <h2 className="mt-1 text-base font-semibold text-[#0F172A]">Privacy Protection</h2>
            <p className="mt-1 text-sm text-[#475569] leading-snug">
              Generate local perceptual fingerprints for harmless test media, compare copies, and track simulated takedowns.
            </p>
          </div>
          <span className="text-xs font-medium text-[#1D4ED8] inline-flex items-center gap-1">
            Open Privacy Protection <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>

      {/* Unified timeline section */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="p-5 border-b border-[#E2E6EC] space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Unified incident timeline</h2>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                Showing {filtered.length} of {incidents.length} demo incidents · newest first
              </p>
            </div>

            {/* Interactive segmented module filter */}
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] rounded-md" role="tablist" aria-label="Filter by module">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'fraud', label: 'FraudSOS' },
                  { id: 'ai_security', label: 'AI Security' },
                  { id: 'privacy', label: 'Privacy' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={moduleFilter === tab.id}
                  onClick={() => setModuleFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    moduleFilter === tab.id
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search case code, title, clue, or next action…"
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:bg-white transition-colors"
                aria-label="Search incidents"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value as 'all' | RiskLevel)}
                className="px-3 py-2 text-xs font-medium bg-white border border-[#CBD5E1] rounded-md text-[#334155]"
                aria-label="Filter by risk"
              >
                <option value="all">All risks</option>
                <option value="high">High risk</option>
                <option value="medium">Medium risk</option>
                <option value="low">Low risk</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | IncidentStatus)}
                className="px-3 py-2 text-xs font-medium bg-white border border-[#CBD5E1] rounded-md text-[#334155]"
                aria-label="Filter by status"
              >
                <option value="all">All statuses</option>
                <option value="new">New</option>
                <option value="in_review">In review</option>
                <option value="escalated">Escalated</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-3 py-2 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Table view for desktop, stacked rows for mobile */}
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <ShieldAlert className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="mt-3 text-sm font-medium text-[#0F172A]">
              {incidents.length === 0 && isCloudSignedIn
                ? 'Your cloud workspace is empty'
                : 'No matching incidents'}
            </p>
            <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto">
              {incidents.length === 0 && isCloudSignedIn
                ? 'Analyze a message in FraudSOS to log your first private incident, or load the optional sample demo incidents.'
                : 'Try clearing your filters or run a new analysis in FraudSOS, AI Security, or Privacy Protection.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
                >
                  Reset filters
                </button>
              )}
              {incidents.length === 0 && isCloudSignedIn && onLoadSampleData && (
                <button
                  type="button"
                  disabled={loadingSamples}
                  onClick={onLoadSampleData}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md disabled:opacity-60"
                >
                  {loadingSamples ? 'Loading samples…' : 'Load sample demo incidents'}
                </button>
              )}
              {incidents.length === 0 && isCloudSignedIn && (
                <button
                  type="button"
                  onClick={() => onNavigate('fraud')}
                  className="px-4 py-2 text-xs font-medium text-[#334155] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md"
                >
                  Open FraudSOS
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-xs font-medium text-[#64748B]">
                <tr>
                  <th className="py-3 pl-5 pr-4 whitespace-nowrap">Incident</th>
                  <th className="py-3 px-4 whitespace-nowrap">Risk</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status & response</th>
                  <th className="py-3 px-4 whitespace-nowrap">Created</th>
                  <th className="py-3 px-4 whitespace-nowrap">Next action</th>
                  <th className="py-3 pl-4 pr-5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] text-sm">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onOpenIncident(item.id)}
                    className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-4 align-top min-w-[260px]">
                      <div className="text-xs text-[#64748B] flex items-center gap-1.5 font-mono tabular-nums">
                        <span>{item.caseCode}</span>
                        <span aria-hidden="true" className="font-sans">·</span>
                        <span className="font-sans text-[#475569] font-medium">
                          {formatModuleLabel(item.module)}
                        </span>
                      </div>
                      <div className="mt-0.5 font-medium text-[#0F172A] leading-snug">
                        {item.title}
                      </div>
                    </td>
                    <td className={`py-3.5 px-4 align-top text-xs whitespace-nowrap ${riskTextClass(item.risk)}`}>
                      {formatRiskLabel(item.risk)}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs whitespace-nowrap">
                      <div className="text-[#0F172A] font-medium">{formatStatusLabel(item.status)}</div>
                      <div className={`mt-0.5 ${outcomeTextClass(item.responseOutcome)}`}>
                        {formatOutcomeLabel(item.responseOutcome)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-[#475569] whitespace-nowrap tabular-nums">
                      <div>{formatRelativeTime(item.createdAt)}</div>
                      <div className="mt-0.5 text-[#64748B]">{formatShortTimestamp(item.createdAt)}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-[#475569] max-w-[240px]">
                      <span className="line-clamp-2">{item.nextAction}</span>
                    </td>
                    <td className="py-3.5 pl-4 pr-5 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenIncident(item.id);
                        }}
                        className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-2"
                      >
                        Open case
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
