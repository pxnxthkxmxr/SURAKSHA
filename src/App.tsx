import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  BookOpen,
  FileSearch,
  Fingerprint,
  LayoutDashboard,
  Link2,
  LogIn,
  Menu,
  RotateCcw,
  Send,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  AppState,
  ChainVerificationResult,
  Incident,
  IncidentReport,
  IncidentStatus,
  NavSection,
  RegisteredAsset,
  ResponseOutcome,
} from './types';
import { createSeedState } from './lib/seedData';
import { clearAppState, loadAppState, saveAppState } from './lib/storage';
import { createAuditEvent, verifyAuditChain } from './lib/crypto';
import { formatOutcomeLabel, formatStatusLabel, nextCaseCode } from './lib/formatters';
import {
  auth,
  formatFriendlyAuthError,
  googleProvider,
  isQuotaExceededMessage,
  testConnection,
} from './lib/firebase';
import {
  clearCloudWorkspace,
  deleteCloudAssetAndLogEvent,
  ensureUserProfile,
  loadCloudWorkspace,
  saveCloudAssetAndEvent,
  saveCloudIncidentAndEvent,
  seedCloudWorkspace,
  updateCloudIncidentChecklist,
  updateCloudIncidentDraft,
  updateCloudIncidentReports,
  updateCloudIncidentResponse,
  updateCloudIncidentStatus,
} from './lib/firebaseSync';
import { mapReportStatusToOutcome } from './lib/reportEngine';
import { DashboardView } from './components/DashboardView';
import { FraudSOSModule } from './components/FraudSOSModule';
import { AISecurityModule } from './components/AISecurityModule';
import { PrivacyModule } from './components/PrivacyModule';
import { ReportsHubView } from './components/ReportsHubView';
import { AuditChainView } from './components/AuditChainView';
import { IncidentDetail } from './components/IncidentDetail';
import { DemoGuideView } from './components/DemoGuideView';
import { ConfirmModal } from './components/ConfirmModal';
import { AccountModal } from './components/AccountModal';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'fraud', label: 'FraudSOS', icon: ShieldAlert },
  { id: 'ai_security', label: 'AI Security', icon: FileSearch },
  { id: 'privacy', label: 'Privacy Protection', icon: Fingerprint },
  { id: 'reports', label: 'Report & Escalate', icon: Send },
  { id: 'audit', label: 'Event log', icon: Link2 },
  { id: 'guide', label: 'Demo script', icon: BookOpen },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [state, setState] = useState<AppState | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [bootError, setBootError] = useState('');
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [incidentInitialTab, setIncidentInitialTab] = useState<'overview' | 'report'>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [chainResult, setChainResult] = useState<ChainVerificationResult | null>(null);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [toast, setToast] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 3500);
  }, []);

  const reportError = useCallback(
    (err: unknown, fallback: string) => {
      if (isQuotaExceededMessage(err)) {
        showToast('Daily database quota exceeded. Quota resets at midnight Pacific.');
        return;
      }
      showToast(err instanceof Error ? err.message : fallback);
    },
    [showToast]
  );

  // Startup Firestore connection check & Auth state listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load workspace matching current auth mode (Cloud Firestore vs Guest localStorage)
  useEffect(() => {
    if (!authReady) return;
    let active = true;

    const loadWorkspace = async () => {
      setWorkspaceLoading(true);
      setBootError('');
      try {
        if (user) {
          await ensureUserProfile(user);
          const cloudState = await loadCloudWorkspace(user.uid);
          if (!active) return;
          setState(cloudState);
          const check = await verifyAuditChain(cloudState.auditEvents);
          if (active) setChainResult(check);
        } else {
          const stored = loadAppState();
          const localState = stored ?? (await createSeedState());
          if (!stored) saveAppState(localState);
          if (!active) return;
          setState(localState);
          const check = await verifyAuditChain(localState.auditEvents);
          if (active) setChainResult(check);
        }
      } catch (err) {
        if (!active) return;
        const msg = isQuotaExceededMessage(err)
          ? 'Daily Firestore quota exceeded. Quota resets at midnight Pacific.'
          : err instanceof Error
          ? err.message
          : 'Unable to load workspace.';
        setBootError(msg);
      } finally {
        if (active) setWorkspaceLoading(false);
      }
    };

    loadWorkspace();
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const handleSignInGoogle = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAccountModalOpen(false);
      setSelectedIncidentId(null);
      setActiveNav('dashboard');
      showToast(`Signed in as ${cred.user.displayName || cred.user.email}.`);
    } catch (err) {
      setAuthError(formatFriendlyAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signOut(auth);
      setAccountModalOpen(false);
      setSelectedIncidentId(null);
      setActiveNav('dashboard');
      showToast('Signed out. Returned to local Guest Demo Mode.');
    } catch (err) {
      setAuthError(formatFriendlyAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSeedCloudDemo = async () => {
    if (!user) return;
    setSeedingCloud(true);
    setAuthError('');
    try {
      const seeded = await createSeedState();
      await seedCloudWorkspace(user.uid, seeded);
      setState(seeded);
      const check = await verifyAuditChain(seeded.auditEvents);
      setChainResult(check);
      setAccountModalOpen(false);
      showToast('Loaded sample demo incidents into your private cloud workspace.');
    } catch (err) {
      const msg = isQuotaExceededMessage(err)
        ? 'Daily Firestore quota exceeded. Quota resets at midnight Pacific.'
        : err instanceof Error
        ? err.message
        : 'Unable to load sample incidents.';
      setAuthError(msg);
      showToast(msg);
    } finally {
      setSeedingCloud(false);
    }
  };

  const persistLocal = useCallback((next: AppState) => {
    setState(next);
    saveAppState(next);
  }, []);

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    setSelectedIncidentId(null);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenIncident = (incidentId: string, initialTab: 'overview' | 'report' = 'overview') => {
    setIncidentInitialTab(initialTab);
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

  const handleResetData = async () => {
    setResetBusy(true);
    try {
      if (user) {
        await clearCloudWorkspace(user.uid);
        const seeded = await createSeedState();
        await seedCloudWorkspace(user.uid, seeded);
        setState(seeded);
        const check = await verifyAuditChain(seeded.auditEvents);
        setChainResult(check);
        showToast('Cloud workspace reset to seeded demo data.');
      } else {
        clearAppState();
        const seeded = await createSeedState();
        saveAppState(seeded);
        setState(seeded);
        const check = await verifyAuditChain(seeded.auditEvents);
        setChainResult(check);
        showToast('Local demo data restored to its seeded starting state.');
      }
      setSelectedIncidentId(null);
      setActiveNav('dashboard');
      setResetModalOpen(false);
    } catch (err) {
      reportError(err, 'Reset failed.');
    } finally {
      setResetBusy(false);
    }
  };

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
    const event = await createAuditEvent(state.auditEvents, {
      incidentId: inc.id,
      caseCode: inc.caseCode,
      actor: user ? user.displayName || 'Signed-in Analyst' : 'FraudSOS Analyzer',
      action: 'FraudSOS Case Created',
      summary: `${inc.title} (${inc.risk} demo risk, ${inc.clues.length} clue${inc.clues.length === 1 ? '' : 's'}).`,
    });

    if (user) {
      try {
        await saveCloudIncidentAndEvent(user.uid, inc, event);
      } catch (err) {
        reportError(err, 'Failed to save case to cloud.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      incidents: [inc, ...state.incidents],
      auditEvents: [...state.auditEvents, event],
    };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(next.auditEvents));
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
    const event = await createAuditEvent(state.auditEvents, {
      incidentId: inc.id,
      caseCode: inc.caseCode,
      actor: user ? user.displayName || 'Signed-in Analyst' : 'AI Security Screener',
      action: 'Prompt Screening Logged',
      summary: `${payload.aiMeta.languageLabel} prompt screened as ${payload.risk} risk (${payload.aiMeta.injectionType}).`,
    });

    if (user) {
      try {
        await saveCloudIncidentAndEvent(user.uid, inc, event);
      } catch (err) {
        reportError(err, 'Failed to save screening to cloud.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      incidents: [inc, ...state.incidents],
      auditEvents: [...state.auditEvents, event],
    };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(next.auditEvents));
    showToast(`Logged AI Security case ${caseCode}.`);
  };

  const handleRegisterAsset = async (asset: RegisteredAsset) => {
    if (!state) return;
    const event = await createAuditEvent(state.auditEvents, {
      actor: user ? user.displayName || 'Signed-in Analyst' : 'Local Browser Engine',
      action: 'Perceptual Fingerprint Registered',
      summary: `Registered "${asset.label}" (dHash ${asset.dHash}). Original media not stored.`,
    });

    if (user) {
      try {
        await saveCloudAssetAndEvent(user.uid, asset, event);
      } catch (err) {
        reportError(err, 'Failed to register fingerprint in cloud.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      registeredAssets: [asset, ...state.registeredAssets],
      auditEvents: [...state.auditEvents, event],
    };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(next.auditEvents));
    showToast(`Registered fingerprint for ${asset.label}.`);
  };

  const handleRemoveAsset = async (assetId: string) => {
    if (!state) return;
    const removed = state.registeredAssets.find((a) => a.id === assetId);
    const event = await createAuditEvent(state.auditEvents, {
      actor: user ? user.displayName || 'Signed-in Analyst' : 'Demo User',
      action: 'Fingerprint Removed',
      summary: `Removed registered fingerprint "${removed?.label ?? assetId}".`,
    });

    if (user) {
      try {
        await deleteCloudAssetAndLogEvent(user.uid, assetId, event);
      } catch (err) {
        reportError(err, 'Failed to remove fingerprint from cloud.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      registeredAssets: state.registeredAssets.filter((a) => a.id !== assetId),
      auditEvents: [...state.auditEvents, event],
    };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(next.auditEvents));
    showToast('Fingerprint removed.');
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
          note: `Simulated sighting ${payload.privacyMeta.sightingReference ?? ''} logged.`,
          channel: payload.privacyMeta.simulatedPlatform ?? 'Demo Board',
        },
      ],
      privacyMeta: payload.privacyMeta,
    };
    const event = await createAuditEvent(state.auditEvents, {
      incidentId: inc.id,
      caseCode: inc.caseCode,
      actor: user ? user.displayName || 'Signed-in Analyst' : 'Privacy Protection Demo',
      action: 'Simulated Sighting Logged',
      summary: `${payload.privacyMeta.assetLabel} matched at ${payload.privacyMeta.similarityPercent}% on simulated host.`,
    });

    if (user) {
      try {
        await saveCloudIncidentAndEvent(user.uid, inc, event);
      } catch (err) {
        reportError(err, 'Failed to save sighting to cloud.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      incidents: [inc, ...state.incidents],
      auditEvents: [...state.auditEvents, event],
    };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(next.auditEvents));
    showToast(`Logged simulated sighting ${caseCode}.`);
  };

  const handleUpdateStatus = async (incidentId: string, status: IncidentStatus) => {
    if (!state) return;
    const target = state.incidents.find((i) => i.id === incidentId);
    if (!target || target.status === status) return;
    const now = new Date().toISOString();
    const event = await createAuditEvent(state.auditEvents, {
      incidentId,
      caseCode: target.caseCode,
      actor: user ? user.displayName || 'Signed-in Analyst' : 'Demo Analyst',
      action: 'Case Status Updated',
      summary: `Status changed from ${formatStatusLabel(target.status)} to ${formatStatusLabel(status)}.`,
    });

    if (user) {
      try {
        await updateCloudIncidentStatus(user.uid, incidentId, status, target.nextAction, now, event);
      } catch (err) {
        reportError(err, 'Failed to update status.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      incidents: state.incidents.map((i) =>
        i.id === incidentId ? { ...i, status, updatedAt: now } : i
      ),
      auditEvents: [...state.auditEvents, event],
    };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(next.auditEvents));
    showToast(`${target.caseCode} marked ${formatStatusLabel(status)}.`);
  };

  const handleSaveDraft = async (incidentId: string, draft: string) => {
    if (!state) return;
    const target = state.incidents.find((i) => i.id === incidentId);
    if (!target) return;
    const now = new Date().toISOString();
    const event = await createAuditEvent(state.auditEvents, {
      incidentId,
      caseCode: target.caseCode,
      actor: user ? user.displayName || 'Signed-in Analyst' : 'Demo Analyst',
      action: 'Complaint Draft Updated',
      summary: `Saved edited complaint draft (${draft.length} characters).`,
    });

    if (user) {
      try {
        await updateCloudIncidentDraft(user.uid, incidentId, draft, now, event);
      } catch (err) {
        reportError(err, 'Failed to save draft.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      incidents: state.incidents.map((i) =>
        i.id === incidentId ? { ...i, complaintDraft: draft, updatedAt: now } : i
      ),
      auditEvents: [...state.auditEvents, event],
    };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(next.auditEvents));
  };

  const handleToggleChecklist = async (incidentId: string, itemId: string) => {
    if (!state) return;
    const target = state.incidents.find((i) => i.id === incidentId);
    if (!target) return;
    const now = new Date().toISOString();
    const nextChecklist = target.checklist.map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );

    if (user) {
      try {
        await updateCloudIncidentChecklist(user.uid, incidentId, nextChecklist, now);
      } catch (err) {
        reportError(err, 'Failed to save checklist item.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      incidents: state.incidents.map((i) =>
        i.id === incidentId ? { ...i, updatedAt: now, checklist: nextChecklist } : i
      ),
    };
    if (user) setState(next);
    else persistLocal(next);
  };

  const handleLogResponse = async (incidentId: string, outcome: ResponseOutcome, note: string) => {
    if (!state) return;
    const target = state.incidents.find((i) => i.id === incidentId);
    if (!target) return;
    const now = new Date().toISOString();
    const nextAction =
      outcome === 'removed'
        ? 'Simulated removal logged; review and close case'
        : outcome === 'overdue'
        ? 'Follow up on overdue simulated response'
        : outcome === 'rejected'
        ? 'Review rejection reason and refine draft'
        : target.nextAction;
    const nextHistory = [
      ...target.responseHistory,
      {
        id: `rh-${Date.now()}`,
        timestamp: now,
        outcome,
        note,
        channel: target.responseChannel,
      },
    ];
    const event = await createAuditEvent(state.auditEvents, {
      incidentId,
      caseCode: target.caseCode,
      actor: user ? user.displayName || 'Signed-in Analyst' : 'Simulated Response Tracker',
      action: `Response Marked ${formatOutcomeLabel(outcome)}`,
      summary: note,
    });

    if (user) {
      try {
        await updateCloudIncidentResponse(
          user.uid,
          incidentId,
          outcome,
          nextHistory,
          nextAction,
          now,
          event
        );
      } catch (err) {
        reportError(err, 'Failed to log response.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      incidents: state.incidents.map((i) =>
        i.id === incidentId
          ? { ...i, responseOutcome: outcome, nextAction, responseHistory: nextHistory, updatedAt: now }
          : i
      ),
      auditEvents: [...state.auditEvents, event],
    };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(next.auditEvents));
  };

  const handleSaveReport = async (
    incidentId: string,
    report: IncidentReport,
    actionLabel: string,
    summary: string
  ) => {
    if (!state) return;
    const target = state.incidents.find((i) => i.id === incidentId);
    if (!target) return;
    const now = new Date().toISOString();
    const existingList = target.reports ?? [];
    const idx = existingList.findIndex((r) => r.id === report.id);
    const nextReports =
      idx >= 0
        ? existingList.map((r) => (r.id === report.id ? report : r))
        : [report, ...existingList];

    const mappedOutcome = mapReportStatusToOutcome(report.status);
    const nextHistory = [
      ...target.responseHistory,
      {
        id: `rh-rpt-${Date.now()}`,
        timestamp: now,
        outcome: mappedOutcome,
        note: `${actionLabel}${report.referenceNumber ? ` (${report.referenceNumber})` : ''} — Demo only, not sent externally.`,
        channel: report.destinationName,
      },
    ];
    const nextAction =
      report.status === 'submitted'
        ? `Track simulated report ${report.referenceNumber ?? ''} (${report.destinationName})`
        : report.status === 'follow_up_needed'
        ? `Review follow-up needed on ${report.referenceNumber ?? target.caseCode}`
        : report.status === 'action_taken'
        ? 'Action logged in demo tracker; ready to close case'
        : target.nextAction;

    const event = await createAuditEvent(state.auditEvents, {
      incidentId,
      caseCode: target.caseCode,
      actor: user ? user.displayName || 'Signed-in Analyst' : 'Report & Escalate (Demo)',
      action: actionLabel,
      summary,
    });

    if (user) {
      try {
        await updateCloudIncidentReports(
          user.uid,
          incidentId,
          nextReports,
          mappedOutcome,
          nextHistory,
          nextAction,
          now,
          event
        );
      } catch (err) {
        reportError(err, 'Failed to save report.');
        return;
      }
    }

    const next: AppState = {
      ...state,
      incidents: state.incidents.map((i) =>
        i.id === incidentId
          ? {
              ...i,
              reports: nextReports,
              responseOutcome: mappedOutcome,
              responseHistory: nextHistory,
              nextAction,
              updatedAt: now,
            }
          : i
      ),
      auditEvents: [...state.auditEvents, event],
    };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(next.auditEvents));
    showToast(`${actionLabel} saved to ${target.caseCode} (demo only).`);
  };

  // Tamper test runs strictly in local browser memory so Firestore audit logs remain append-only
  const handleSimulateTamper = (eventId: string) => {
    if (!state) return;
    const updatedEvents = state.auditEvents.map((ev) =>
      ev.id === eventId
        ? {
            ...ev,
            tamperedOriginalSummary: ev.tamperedOriginalSummary ?? ev.summary,
            summary: `[ALTERED LOCALLY FOR TAMPER TEST] ${ev.summary} (amount changed to Rs. 0)`,
          }
        : ev
    );
    const next = { ...state, auditEvents: updatedEvents };
    if (user) setState(next);
    else persistLocal(next);
    showToast('Event text altered in memory. Click “Verify SHA-256 chain” to detect the break.');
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
    const next = { ...state, auditEvents: updatedEvents };
    if (user) setState(next);
    else persistLocal(next);
    setChainResult(await verifyAuditChain(updatedEvents));
    showToast('Original event text restored and chain re-verified.');
  };

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] p-6">
        <div className="max-w-md bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-3">
          <h1 className="text-lg font-semibold text-[#B91C1C]">Workspace loading error</h1>
          <p className="text-sm text-[#475569]">{bootError}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-md"
            >
              Retry
            </button>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-4 py-2 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-md"
              >
                Sign out to Guest Mode
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!authReady || workspaceLoading || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] p-6">
        <div className="text-sm font-medium text-[#475569]">
          {user
            ? 'Loading your private cloud workspace…'
            : 'Loading local demo workspace and verifying SHA-256 event log…'}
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

  const userInitials = user
    ? (user.displayName || user.email || 'U')
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('')
    : '';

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

        <div className="p-3 border-t border-[#E2E6EC]">
          <button
            type="button"
            onClick={() => {
              setAuthError('');
              setAccountModalOpen(true);
            }}
            className="w-full text-left p-2.5 rounded-md hover:bg-[#F8FAFC] transition-colors flex items-center gap-2.5"
          >
            {user ? (
              <>
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User avatar'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-[#CBD5E1] shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {userInitials}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0F172A] truncate">
                    {user.displayName || 'Signed in'}
                  </div>
                  <div className="text-[11px] text-[#15803D] truncate">Cloud workspace</div>
                </div>
              </>
            ) : (
              <>
                <div className="w-8 h-8 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#475569] flex items-center justify-center shrink-0">
                  <LogIn className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0F172A]">Sign in</div>
                  <div className="text-[11px] text-[#64748B] truncate">Sync across devices</div>
                </div>
              </>
            )}
          </button>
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
            <span
              className={`hidden sm:inline text-xs font-medium whitespace-nowrap shrink-0 ${
                user ? 'text-[#15803D]' : 'text-[#B45309]'
              }`}
            >
              {user ? 'Signed in · cloud synced' : 'Demo data · guest mode'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset demo data</span>
              <span className="sm:hidden">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthError('');
                setAccountModalOpen(true);
              }}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                user
                  ? 'border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F8FAFC]'
                  : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
              }`}
            >
              {user ? (
                <>
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover"
                    />
                  ) : (
                    <span className="w-4 h-4 rounded-full bg-[#1D4ED8] text-white text-[9px] font-semibold inline-flex items-center justify-center">
                      {userInitials}
                    </span>
                  )}
                  <span className="max-w-[120px] truncate">{user.displayName?.split(' ')[0] || 'Account'}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Visible demo-data banner on tiny mobile screens */}
        <div
          className={`sm:hidden px-4 py-1.5 border-b text-[11px] font-medium ${
            user
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
          }`}
        >
          {user
            ? `Cloud synced as ${user.email}`
            : 'Demo data · guest local mode (sign in to save across devices)'}
        </div>

        <main className="flex-1 w-full max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {selectedIncident ? (
            <IncidentDetail
              incident={selectedIncident}
              events={state.auditEvents}
              initialTab={incidentInitialTab}
              onBack={() => setSelectedIncidentId(null)}
              onUpdateStatus={handleUpdateStatus}
              onSaveDraft={handleSaveDraft}
              onToggleChecklist={handleToggleChecklist}
              onLogResponse={handleLogResponse}
              onSaveReport={handleSaveReport}
              onOpenAudit={() => handleNavigate('audit')}
            />
          ) : activeNav === 'dashboard' ? (
            <DashboardView
              incidents={state.incidents}
              chainResult={chainResult}
              verifyingChain={verifyingChain}
              onVerifyChain={handleVerifyChain}
              onOpenIncident={(id) => handleOpenIncident(id, 'overview')}
              onNavigate={handleNavigate}
              isCloudSignedIn={Boolean(user)}
              onLoadSampleData={handleSeedCloudDemo}
              loadingSamples={seedingCloud}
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
          ) : activeNav === 'reports' ? (
            <ReportsHubView
              incidents={state.incidents}
              onOpenReportForIncident={(id) => handleOpenIncident(id, 'report')}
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
            <span>Risk indicators, OCR fallbacks, and takedown tracking are simulated.</span>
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

      <AccountModal
        open={accountModalOpen}
        user={user}
        authBusy={authBusy || seedingCloud}
        authError={authError}
        hasCloudData={state.incidents.length > 0 || state.registeredAssets.length > 0}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSeedCloudDemo={handleSeedCloudDemo}
        onClose={() => setAccountModalOpen(false)}
      />

      <ConfirmModal
        open={resetModalOpen}
        title={user ? 'Reset your cloud workspace?' : 'Reset all demo data?'}
        description={
          user
            ? 'This deletes your saved cloud incidents, perceptual fingerprints, and event log entries, then restores the original seeded demo dataset.'
            : 'This clears your local edits, added cases, registered test fingerprints, and event log entries, then restores the original seeded demo dataset and SHA-256 chain.'
        }
        confirmLabel="Reset data"
        destructive
        busy={resetBusy}
        onConfirm={handleResetData}
        onCancel={() => setResetModalOpen(false)}
      />
    </div>
  );
}
