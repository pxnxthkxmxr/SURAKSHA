import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  FileSearch,
  Fingerprint,
  LayoutDashboard,
  Link2,
  Menu,
  RotateCcw,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  AppState,
  ChainVerificationResult,
  Incident,
  IncidentStatus,
  NavSection,
  RegisteredAsset,
  ResponseOutcome,
} from './types';
import { createSeedState } from './lib/seedData';
import { clearAppState, loadAppState, saveAppState } from './lib/storage';
import { createAuditEvent, verifyAuditChain } from './lib/crypto';
import { formatOutcomeLabel, formatStatusLabel, nextCaseCode } from './lib/formatters';
import { DashboardView } from './components/DashboardView';
import { FraudSOSModule } from './components/FraudSOSModule';
import { AISecurityModule } from './components/AISecurityModule';
import { PrivacyModule } from './components/PrivacyModule';
import { AuditChainView } from './components/AuditChainView';
import { IncidentDetail } from './components/IncidentDetail';
import { DemoGuideView } from './components/DemoGuideView';
import { ConfirmModal } from './components/ConfirmModal';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'fraud', label: 'FraudSOS', icon: ShieldAlert },
  { id: 'ai_security', label: 'AI Security', icon: FileSearch },
  { id: 'privacy', label: 'Privacy Protection', icon: Fingerprint },
  { id: 'audit', label: 'Event log', icon: Link2 },
  { id: 'guide', label: 'Demo script', icon: BookOpen },
];

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [bootError, setBootError] = useState('');
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [chainResult, setChainResult] = useState<ChainVerificationResult | null>(null);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [toast, setToast] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 3500);
  }, []);

  // Load persisted localStorage state or seed fresh demo data
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const stored = loadAppState();
        if (stored) {
          if (active) setState(stored);
          const check = await verifyAuditChain(stored.auditEvents);
          if (active) setChainResult(check);
        } else {
          const seeded = await createSeedState();
          saveAppState(seeded);
          if (active) setState(seeded);
          const check = await verifyAuditChain(seeded.auditEvents);
          if (active) setChainResult(check);
        }
      } catch (err) {
        if (active) {
          setBootError(err instanceof Error ? err.message : 'Unable to initialize local demo data.');
        }
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  const persistState = useCallback((next: AppState) => {
    setState(next);
    saveAppState(next);
  }, []);

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    setSelectedIncidentId(null);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenIncident = (incidentId: string) => {
    setSelectedIncidentId(incidentId);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleVerifyChain = async () => {
    if (!state) return;
    setVerifyingChain(true);
    try {
      const res = await verifyAuditChain(state.auditEvents);
      setChainResult(res);
      showToast(
        res.valid
          ? `SHA-256 chain verified (${res.checkedCount} events intact).`
          : `Integrity check failed at event #${res.brokenAtSequence}.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Chain verification failed.');
    } finally {
      setVerifyingChain(false);
    }
  };

  const handleResetDemoData = async () => {
    setResetBusy(true);
    try {
      clearAppState();
      const seeded = await createSeedState();
      saveAppState(seeded);
      setState(seeded);
      setSelectedIncidentId(null);
      setActiveNav('dashboard');
      const check = await verifyAuditChain(seeded.auditEvents);
      setChainResult(check);
      setResetModalOpen(false);
      showToast('Demo data restored to its seeded starting state.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setResetBusy(false);
    }
  };

  const appendEventAndSave = useCallback(
    async (
      current: AppState,
      updatedIncidents: Incident[],
      updatedAssets: RegisteredAsset[],
      eventInfo: {
        incidentId?: string;
        caseCode?: string;
        actor: string;
        action: string;
        summary: string;
      }
    ) => {
      const newEvent = await createAuditEvent(current.auditEvents, eventInfo);
      const next: AppState = {
        ...current,
        incidents: updatedIncidents,
        registeredAssets: updatedAssets,
        auditEvents: [...current.auditEvents, newEvent],
      };
      persistState(next);
      const check = await verifyAuditChain(next.auditEvents);
      setChainResult(check);
    },
    [persistState]
  );

  const handleCreateFraudIncident = async (payload: {
    title: string;
    summary: string;
    risk: Incident['risk'];
    nextAction: string;
    explanation: string;
    clues: Incident['clues'];
    checklist: Incident['checklist'];
    complaintDraft: string;
    fraudMeta: NonNullable<Incident['fraudMeta']>;
  }) => {
    if (!state) return;
    const now = new Date().toISOString();
    const caseCode = nextCaseCode(state.incidents.length);
    const inc: Incident = {
      id: `inc-fraud-${Date.now()}`,
      caseCode,
      module: 'fraud',
      title: payload.title,
      summary: payload.summary,
      risk: payload.risk,
      status: 'new',
      createdAt: now,
      updatedAt: now,
      nextAction: payload.nextAction,
      explanation: payload.explanation,
      clues: payload.clues,
      checklist: payload.checklist,
      complaintDraft: payload.complaintDraft,
      responseOutcome: 'pending',
      responseChannel: 'Simulated Cyber Portal Desk',
      responseHistory: [],
      fraudMeta: payload.fraudMeta,
    };

    await appendEventAndSave(state, [inc, ...state.incidents], state.registeredAssets, {
      incidentId: inc.id,
      caseCode: inc.caseCode,
      actor: 'FraudSOS Analyzer',
      action: 'FraudSOS Case Created',
      summary: `${inc.title} (${inc.risk} demo risk, ${inc.clues.length} clue${inc.clues.length === 1 ? '' : 's'}).`,
    });
    showToast(`Created case ${caseCode} and linked it to the SHA-256 event log.`);
  };

  const handleCreateAiIncident = async (payload: {
    title: string;
    summary: string;
    risk: Incident['risk'];
    nextAction: string;
    explanation: string;
    clues: Incident['clues'];
    complaintDraft: string;
    aiMeta: NonNullable<Incident['aiMeta']>;
  }) => {
    if (!state) return;
    const now = new Date().toISOString();
    const caseCode = nextCaseCode(state.incidents.length);
    const inc: Incident = {
      id: `inc-ai-${Date.now()}`,
      caseCode,
      module: 'ai_security',
      title: payload.title,
      summary: payload.summary,
      risk: payload.risk,
      status: payload.risk === 'low' ? 'closed' : 'in_review',
      createdAt: now,
      updatedAt: now,
      nextAction: payload.nextAction,
      explanation: payload.explanation,
      clues: payload.clues,
      checklist: [],
      complaintDraft: payload.complaintDraft,
      responseOutcome: payload.risk === 'low' ? 'acknowledged' : 'pending',
      responseChannel: 'Simulated App Security Queue',
      responseHistory: [],
      aiMeta: payload.aiMeta,
    };

    await appendEventAndSave(state, [inc, ...state.incidents], state.registeredAssets, {
      incidentId: inc.id,
      caseCode: inc.caseCode,
      actor: 'AI Security Screener',
      action: 'Prompt Screening Logged',
      summary: `${payload.aiMeta.languageLabel} prompt screened as ${payload.risk} risk (${payload.aiMeta.injectionType}).`,
    });
    showToast(`Logged AI Security case ${caseCode}.`);
  };

  const handleRegisterAsset = async (asset: RegisteredAsset) => {
    if (!state) return;
    await appendEventAndSave(state, state.incidents, [asset, ...state.registeredAssets], {
      actor: 'Local Browser Engine',
      action: 'Perceptual Fingerprint Registered',
      summary: `Registered "${asset.label}" (dHash ${asset.dHash}). Original media not stored.`,
    });
    showToast(`Registered local fingerprint for ${asset.label}.`);
  };

  const handleRemoveAsset = async (assetId: string) => {
    if (!state) return;
    const removed = state.registeredAssets.find((a) => a.id === assetId);
    const nextAssets = state.registeredAssets.filter((a) => a.id !== assetId);
    await appendEventAndSave(state, state.incidents, nextAssets, {
      actor: 'Demo User',
      action: 'Fingerprint Removed',
      summary: `Removed registered fingerprint "${removed?.label ?? assetId}".`,
    });
    showToast('Fingerprint removed from local demo store.');
  };

  const handleCreateSightingIncident = async (payload: {
    title: string;
    summary: string;
    risk: Incident['risk'];
    nextAction: string;
    explanation: string;
    complaintDraft: string;
    privacyMeta: NonNullable<Incident['privacyMeta']>;
  }) => {
    if (!state) return;
    const now = new Date().toISOString();
    const caseCode = nextCaseCode(state.incidents.length);
    const inc: Incident = {
      id: `inc-priv-${Date.now()}`,
      caseCode,
      module: 'privacy',
      title: payload.title,
      summary: payload.summary,
      risk: payload.risk,
      status: 'in_review',
      createdAt: now,
      updatedAt: now,
      nextAction: payload.nextAction,
      explanation: payload.explanation,
      clues: [
        {
          id: `priv-c-${Date.now()}`,
          category: 'Perceptual fingerprint comparison',
          excerpt: `dHash ${payload.privacyMeta.candidateDHash ?? payload.privacyMeta.registeredDHash}`,
          severity: payload.risk,
          reason: `Estimated similarity ${payload.privacyMeta.similarityPercent ?? 0}% (${payload.privacyMeta.confidenceLabel ?? 'Unknown'}).`,
        },
      ],
      checklist: [],
      complaintDraft: payload.complaintDraft,
      responseOutcome: 'pending',
      responseChannel: `Simulated Host (${payload.privacyMeta.simulatedPlatform ?? 'Demo Board'})`,
      responseHistory: [
        {
          id: `rh-${Date.now()}`,
          timestamp: now,
          outcome: 'pending',
          note: `Simulated sighting ${payload.privacyMeta.sightingReference ?? ''} logged locally.`,
          channel: payload.privacyMeta.simulatedPlatform ?? 'Demo Board',
        },
      ],
      privacyMeta: payload.privacyMeta,
    };

    await appendEventAndSave(state, [inc, ...state.incidents], state.registeredAssets, {
      incidentId: inc.id,
      caseCode: inc.caseCode,
      actor: 'Privacy Protection Demo',
      action: 'Simulated Sighting Logged',
      summary: `${payload.privacyMeta.assetLabel} matched at ${payload.privacyMeta.similarityPercent}% on simulated host.`,
    });
    showToast(`Logged simulated sighting ${caseCode}.`);
  };

  const handleUpdateStatus = async (incidentId: string, status: IncidentStatus) => {
    if (!state) return;
    const target = state.incidents.find((i) => i.id === incidentId);
    if (!target || target.status === status) return;
    const updatedIncidents = state.incidents.map((i) =>
      i.id === incidentId ? { ...i, status, updatedAt: new Date().toISOString() } : i
    );
    await appendEventAndSave(state, updatedIncidents, state.registeredAssets, {
      incidentId,
      caseCode: target.caseCode,
      actor: 'Demo Analyst',
      action: 'Case Status Updated',
      summary: `Status changed from ${formatStatusLabel(target.status)} to ${formatStatusLabel(status)}.`,
    });
    showToast(`${target.caseCode} marked ${formatStatusLabel(status)}.`);
  };

  const handleSaveDraft = async (incidentId: string, draft: string) => {
    if (!state) return;
    const target = state.incidents.find((i) => i.id === incidentId);
    if (!target) return;
    const updatedIncidents = state.incidents.map((i) =>
      i.id === incidentId ? { ...i, complaintDraft: draft, updatedAt: new Date().toISOString() } : i
    );
    await appendEventAndSave(state, updatedIncidents, state.registeredAssets, {
      incidentId,
      caseCode: target.caseCode,
      actor: 'Demo Analyst',
      action: 'Complaint Draft Updated',
      summary: `Saved edited complaint draft (${draft.length} characters).`,
    });
  };

  const handleToggleChecklist = (incidentId: string, itemId: string) => {
    if (!state) return;
    const updatedIncidents = state.incidents.map((i) =>
      i.id === incidentId
        ? {
            ...i,
            updatedAt: new Date().toISOString(),
            checklist: i.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
          }
        : i
    );
    persistState({ ...state, incidents: updatedIncidents });
  };

  const handleLogResponse = async (incidentId: string, outcome: ResponseOutcome, note: string) => {
    if (!state) return;
    const target = state.incidents.find((i) => i.id === incidentId);
    if (!target) return;
    const now = new Date().toISOString();
    const updatedIncidents = state.incidents.map((i) =>
      i.id === incidentId
        ? {
            ...i,
            responseOutcome: outcome,
            updatedAt: now,
            nextAction:
              outcome === 'removed'
                ? 'Simulated removal logged; review and close case'
                : outcome === 'overdue'
                ? 'Follow up on overdue simulated response'
                : outcome === 'rejected'
                ? 'Review rejection reason and refine draft'
                : i.nextAction,
            responseHistory: [
              ...i.responseHistory,
              {
                id: `rh-${Date.now()}`,
                timestamp: now,
                outcome,
                note,
                channel: i.responseChannel,
              },
            ],
          }
        : i
    );
    await appendEventAndSave(state, updatedIncidents, state.registeredAssets, {
      incidentId,
      caseCode: target.caseCode,
      actor: 'Simulated Response Tracker',
      action: `Response Marked ${formatOutcomeLabel(outcome)}`,
      summary: note,
    });
  };

  const handleSimulateTamper = (eventId: string) => {
    if (!state) return;
    const updatedEvents = state.auditEvents.map((ev) =>
      ev.id === eventId
        ? {
            ...ev,
            tamperedOriginalSummary: ev.tamperedOriginalSummary ?? ev.summary,
            summary: `[ALTERED FOR TAMPER TEST] ${ev.summary} (amount changed to Rs. 0)`,
          }
        : ev
    );
    persistState({ ...state, auditEvents: updatedEvents });
    showToast('Event text altered locally. Click “Verify SHA-256 chain” to detect the break.');
  };

  const handleRestoreTampered = async (eventId: string) => {
    if (!state) return;
    const updatedEvents = state.auditEvents.map((ev) =>
      ev.id === eventId && ev.tamperedOriginalSummary !== undefined
        ? {
            ...ev,
            summary: ev.tamperedOriginalSummary,
            tamperedOriginalSummary: undefined,
          }
        : ev
    );
    const nextState = { ...state, auditEvents: updatedEvents };
    persistState(nextState);
    const res = await verifyAuditChain(updatedEvents);
    setChainResult(res);
    showToast('Original event text restored and chain re-verified.');
  };

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] p-6">
        <div className="max-w-md bg-white border border-[#E2E6EC] rounded-lg p-6">
          <h1 className="text-lg font-semibold text-[#B91C1C]">Initialization error</h1>
          <p className="mt-2 text-sm text-[#475569]">{bootError}</p>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] p-6">
        <div className="text-sm font-medium text-[#475569]">
          Loading local demo workspace and verifying SHA-256 event log…
        </div>
      </div>
    );
  }

  const selectedIncident = selectedIncidentId
    ? state.incidents.find((i) => i.id === selectedIncidentId) ?? null
    : null;

  const breadcrumbLabel = selectedIncident
    ? `Dashboard / ${selectedIncident.caseCode}`
    : NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 bg-white border-r border-[#E2E6EC] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-[#E2E6EC]">
          <Shield className="w-5 h-5 text-[#1D4ED8] shrink-0" />
          <span className="font-display text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            SURAKSHA AI
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id && !selectedIncident;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E6EC] text-xs text-[#64748B] leading-relaxed">
          <div className="font-semibold text-[#334155]">Local prototype</div>
          <p className="mt-1">
            Runs offline with browser storage only. Risk scores and takedowns are simulated demo indicators.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[82vw] bg-white h-full border-r border-[#E2E6EC] flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E6EC]">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#1D4ED8]" />
                <span className="font-display text-base font-bold tracking-tight">SURAKSHA AI</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-[#64748B] hover:text-[#0F172A]"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id && !selectedIncident;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md ${
                      active
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#E2E6EC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#475569] hover:text-[#0F172A] rounded"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-[#0F172A] truncate">{breadcrumbLabel}</div>
            <span aria-hidden="true" className="hidden sm:inline text-[#CBD5E1]">|</span>
            <span className="hidden sm:inline text-xs font-medium text-[#B45309] whitespace-nowrap shrink-0">
              Demo data · local storage only
            </span>
          </div>

          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset demo data
          </button>
        </header>

        {/* Visible demo-data banner on tiny mobile screens */}
        <div className="sm:hidden px-4 py-1.5 bg-[#FFFBEB] border-b border-[#FDE68A] text-[11px] font-medium text-[#92400E]">
          Demo data · local browser storage only (no real platforms contacted)
        </div>

        <main className="flex-1 w-full max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {selectedIncident ? (
            <IncidentDetail
              incident={selectedIncident}
              events={state.auditEvents}
              onBack={() => setSelectedIncidentId(null)}
              onUpdateStatus={handleUpdateStatus}
              onSaveDraft={handleSaveDraft}
              onToggleChecklist={handleToggleChecklist}
              onLogResponse={handleLogResponse}
              onOpenAudit={() => handleNavigate('audit')}
            />
          ) : activeNav === 'dashboard' ? (
            <DashboardView
              incidents={state.incidents}
              chainResult={chainResult}
              verifyingChain={verifyingChain}
              onVerifyChain={handleVerifyChain}
              onOpenIncident={handleOpenIncident}
              onNavigate={handleNavigate}
            />
          ) : activeNav === 'fraud' ? (
            <FraudSOSModule onCreateIncident={handleCreateFraudIncident} />
          ) : activeNav === 'ai_security' ? (
            <AISecurityModule onCreateIncident={handleCreateAiIncident} />
          ) : activeNav === 'privacy' ? (
            <PrivacyModule
              assets={state.registeredAssets}
              onRegisterAsset={handleRegisterAsset}
              onRemoveAsset={handleRemoveAsset}
              onCreateSightingIncident={handleCreateSightingIncident}
            />
          ) : activeNav === 'audit' ? (
            <AuditChainView
              events={state.auditEvents}
              chainResult={chainResult}
              verifying={verifyingChain}
              onVerify={handleVerifyChain}
              onSimulateTamper={handleSimulateTamper}
              onRestoreTampered={handleRestoreTampered}
            />
          ) : (
            <DemoGuideView onNavigate={handleNavigate} />
          )}
        </main>

        <footer className="border-t border-[#E2E6EC] bg-white px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-[1260px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#64748B]">
            <span>SURAKSHA AI — Hackathon Prototype (Phase 1 MVP scope)</span>
            <span>Risk indicators, OCR fallbacks, and takedown tracking are simulated locally.</span>
          </div>
        </footer>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0F172A] text-white text-xs font-medium px-4 py-3 rounded-md shadow-lg"
        >
          {toast}
        </div>
      )}

      <ConfirmModal
        open={resetModalOpen}
        title="Reset all demo data?"
        description="This clears your local edits, added cases, registered test fingerprints, and event log entries, then restores the original seeded demo dataset and SHA-256 chain."
        confirmLabel="Reset demo data"
        destructive
        busy={resetBusy}
        onConfirm={handleResetDemoData}
        onCancel={() => setResetModalOpen(false)}
      />
    </div>
  );
}
