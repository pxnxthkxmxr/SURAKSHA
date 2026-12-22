import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  AppState,
  AuditEvent,
  ChecklistItem,
  Incident,
  IncidentReport,
  IncidentResponseLog,
  IncidentStatus,
  RegisteredAsset,
  ResponseOutcome,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { hexToBits } from './perceptualHash';

const clampStr = (val: string, max: number) => val.slice(0, max);

export interface CloudUserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: 'analyst';
}

export async function ensureUserProfile(user: User): Promise<CloudUserProfile> {
  const path = `users/${user.uid}/private/info`;
  const ref = doc(db, 'users', user.uid, 'private', 'info');
  const displayName = clampStr(
    (user.displayName || user.email?.split('@')[0] || 'SURAKSHA User').trim(),
    80
  );
  const email = clampStr((user.email || '').trim(), 160);
  const photoURL = user.photoURL ? clampStr(user.photoURL, 500) : undefined;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        email,
        role: 'analyst',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(ref, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) updatePayload.photoURL = photoURL;
      await updateDoc(ref, updatePayload);
    }
    return { uid: user.uid, displayName, email, photoURL, role: 'analyst' };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function serializeIncident(inc: Incident, ownerId: string): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: inc.id,
    ownerId,
    caseCode: inc.caseCode.slice(0, 32),
    module: inc.module,
    title: clampStr(inc.title || 'Untitled case', 180),
    summary: clampStr(inc.summary || 'No summary', 600),
    risk: inc.risk,
    status: inc.status,
    createdAtIso: inc.createdAt.slice(0, 64),
    updatedAtIso: inc.updatedAt.slice(0, 64),
    nextAction: clampStr(inc.nextAction || '', 300),
    explanation: clampStr(inc.explanation || '', 2000),
    complaintDraft: clampStr(inc.complaintDraft || '', 12000),
    responseOutcome: inc.responseOutcome,
    responseChannel: clampStr(inc.responseChannel || '', 120),
    clues: inc.clues.slice(0, 25),
    checklist: inc.checklist.slice(0, 20),
    responseHistory: inc.responseHistory.slice(0, 40),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (inc.reports && inc.reports.length > 0) payload.reports = inc.reports.slice(0, 15);
  if (inc.fraudMeta) payload.fraudMeta = inc.fraudMeta;
  if (inc.aiMeta) payload.aiMeta = inc.aiMeta;
  if (inc.privacyMeta) payload.privacyMeta = inc.privacyMeta;
  return payload;
}

function serializeAsset(asset: RegisteredAsset, ownerId: string): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: asset.id,
    ownerId,
    label: clampStr(asset.label || 'Test media', 140),
    category: clampStr(asset.category || 'Image', 80),
    mediaKind: asset.mediaKind,
    dHash: asset.dHash.slice(0, 16),
    aHash: asset.aHash.slice(0, 16),
    width: Math.max(1, Math.min(16000, Math.round(asset.width))),
    height: Math.max(1, Math.min(16000, Math.round(asset.height))),
    registeredAt: asset.registeredAt.slice(0, 64),
    note: clampStr(asset.note || '', 400),
    createdAt: serverTimestamp(),
  };
  if (asset.sampleKey) payload.sampleKey = clampStr(asset.sampleKey, 80);
  return payload;
}

function serializeAuditEvent(ev: AuditEvent, ownerId: string): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: ev.id,
    ownerId,
    sequence: Math.max(1, Math.floor(ev.sequence)),
    timestamp: ev.timestamp.slice(0, 64),
    actor: clampStr(ev.actor || 'User', 80),
    action: clampStr(ev.action || 'Action', 120),
    summary: clampStr(ev.summary || 'Logged event', 600),
    prevHash: ev.prevHash.toLowerCase().slice(0, 64),
    hash: ev.hash.toLowerCase().slice(0, 64),
    createdAt: serverTimestamp(),
  };
  if (ev.incidentId) payload.incidentId = clampStr(ev.incidentId, 128);
  if (ev.caseCode) payload.caseCode = clampStr(ev.caseCode, 32);
  return payload;
}

export async function loadCloudWorkspace(uid: string): Promise<AppState> {
  const incPath = `users/${uid}/incidents`;
  const assetPath = `users/${uid}/assets`;
  const evtPath = `users/${uid}/auditEvents`;

  try {
    const [incSnap, assetSnap, evtSnap] = await Promise.all([
      getDocs(query(collection(db, incPath), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, assetPath), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, evtPath), where('ownerId', '==', uid), limit(150))),
    ]);

    const incidents: Incident[] = incSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id),
          caseCode: String(data.caseCode),
          module: data.module,
          title: String(data.title),
          summary: String(data.summary),
          risk: data.risk,
          status: data.status,
          createdAt: String(data.createdAtIso),
          updatedAt: String(data.updatedAtIso),
          nextAction: String(data.nextAction ?? ''),
          explanation: String(data.explanation ?? ''),
          clues: Array.isArray(data.clues) ? data.clues : [],
          checklist: Array.isArray(data.checklist) ? data.checklist : [],
          complaintDraft: String(data.complaintDraft ?? ''),
          responseOutcome: data.responseOutcome,
          responseChannel: String(data.responseChannel ?? ''),
          responseHistory: Array.isArray(data.responseHistory) ? data.responseHistory : [],
          reports: Array.isArray(data.reports) ? data.reports : [],
          fraudMeta: data.fraudMeta,
          aiMeta: data.aiMeta,
          privacyMeta: data.privacyMeta,
        } as Incident;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const registeredAssets: RegisteredAsset[] = assetSnap.docs.map((d) => {
      const data = d.data();
      const dHash = String(data.dHash);
      const aHash = String(data.aHash);
      return {
        id: String(data.id),
        label: String(data.label),
        category: String(data.category),
        mediaKind: data.mediaKind,
        dHash,
        aHash,
        dHashBits: hexToBits(dHash),
        aHashBits: hexToBits(aHash),
        width: Number(data.width),
        height: Number(data.height),
        registeredAt: String(data.registeredAt),
        note: String(data.note ?? ''),
        sampleKey: data.sampleKey ? String(data.sampleKey) : undefined,
      };
    });

    const auditEvents: AuditEvent[] = evtSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id),
          sequence: Number(data.sequence),
          timestamp: String(data.timestamp),
          incidentId: data.incidentId ? String(data.incidentId) : undefined,
          caseCode: data.caseCode ? String(data.caseCode) : undefined,
          actor: String(data.actor),
          action: String(data.action),
          summary: String(data.summary),
          prevHash: String(data.prevHash),
          hash: String(data.hash),
        };
      })
      .sort((a, b) => a.sequence - b.sequence);

    return {
      version: 1,
      incidents,
      registeredAssets,
      auditEvents,
      lastSeededAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, incPath);
  }
}

export async function saveCloudIncidentAndEvent(
  uid: string,
  incident: Incident,
  event: AuditEvent
): Promise<void> {
  const path = `users/${uid}/incidents/${incident.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'incidents', incident.id), serializeIncident(incident, uid));
    batch.set(doc(db, 'users', uid, 'auditEvents', event.id), serializeAuditEvent(event, uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudIncidentStatus(
  uid: string,
  incidentId: string,
  status: IncidentStatus,
  nextAction: string,
  updatedAtIso: string,
  event: AuditEvent
): Promise<void> {
  const path = `users/${uid}/incidents/${incidentId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'incidents', incidentId), {
      status,
      nextAction: clampStr(nextAction, 300),
      updatedAtIso: updatedAtIso.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'auditEvents', event.id), serializeAuditEvent(event, uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudIncidentDraft(
  uid: string,
  incidentId: string,
  complaintDraft: string,
  updatedAtIso: string,
  event: AuditEvent
): Promise<void> {
  const path = `users/${uid}/incidents/${incidentId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'incidents', incidentId), {
      complaintDraft: clampStr(complaintDraft, 12000),
      updatedAtIso: updatedAtIso.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'auditEvents', event.id), serializeAuditEvent(event, uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudIncidentChecklist(
  uid: string,
  incidentId: string,
  checklist: ChecklistItem[],
  updatedAtIso: string
): Promise<void> {
  const path = `users/${uid}/incidents/${incidentId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'incidents', incidentId), {
      checklist: checklist.slice(0, 20),
      updatedAtIso: updatedAtIso.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudIncidentResponse(
  uid: string,
  incidentId: string,
  responseOutcome: ResponseOutcome,
  responseHistory: IncidentResponseLog[],
  nextAction: string,
  updatedAtIso: string,
  event: AuditEvent
): Promise<void> {
  const path = `users/${uid}/incidents/${incidentId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'incidents', incidentId), {
      responseOutcome,
      responseHistory: responseHistory.slice(0, 40),
      nextAction: clampStr(nextAction, 300),
      updatedAtIso: updatedAtIso.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'auditEvents', event.id), serializeAuditEvent(event, uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudIncidentReports(
  uid: string,
  incidentId: string,
  reports: IncidentReport[],
  responseOutcome: ResponseOutcome,
  responseHistory: IncidentResponseLog[],
  nextAction: string,
  updatedAtIso: string,
  event: AuditEvent
): Promise<void> {
  const path = `users/${uid}/incidents/${incidentId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'incidents', incidentId), {
      reports: reports.slice(0, 15),
      responseOutcome,
      responseHistory: responseHistory.slice(0, 40),
      nextAction: clampStr(nextAction, 300),
      updatedAtIso: updatedAtIso.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'auditEvents', event.id), serializeAuditEvent(event, uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudAssetAndEvent(
  uid: string,
  asset: RegisteredAsset,
  event: AuditEvent
): Promise<void> {
  const path = `users/${uid}/assets/${asset.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'assets', asset.id), serializeAsset(asset, uid));
    batch.set(doc(db, 'users', uid, 'auditEvents', event.id), serializeAuditEvent(event, uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudAssetAndLogEvent(
  uid: string,
  assetId: string,
  event: AuditEvent
): Promise<void> {
  const path = `users/${uid}/assets/${assetId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'assets', assetId));
    batch.set(doc(db, 'users', uid, 'auditEvents', event.id), serializeAuditEvent(event, uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedCloudWorkspace(uid: string, seedState: AppState): Promise<void> {
  const path = `users/${uid}/incidents`;
  try {
    const batch = writeBatch(db);
    for (const inc of seedState.incidents) {
      batch.set(doc(db, 'users', uid, 'incidents', inc.id), serializeIncident(inc, uid));
    }
    for (const asset of seedState.registeredAssets) {
      batch.set(doc(db, 'users', uid, 'assets', asset.id), serializeAsset(asset, uid));
    }
    for (const ev of seedState.auditEvents) {
      batch.set(doc(db, 'users', uid, 'auditEvents', ev.id), serializeAuditEvent(ev, uid));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearCloudWorkspace(uid: string): Promise<void> {
  const path = `users/${uid}/incidents`;
  try {
    const [incSnap, assetSnap, evtSnap] = await Promise.all([
      getDocs(query(collection(db, `users/${uid}/incidents`), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, `users/${uid}/assets`), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, `users/${uid}/auditEvents`), where('ownerId', '==', uid), limit(150))),
    ]);
    await Promise.all([
      ...incSnap.docs.map((d) => deleteDoc(d.ref)),
      ...assetSnap.docs.map((d) => deleteDoc(d.ref)),
      ...evtSnap.docs.map((d) => deleteDoc(d.ref)),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
