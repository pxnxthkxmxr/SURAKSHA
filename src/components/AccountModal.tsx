import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Copy, LogOut, Shield, X } from 'lucide-react';

interface AccountModalProps {
  open: boolean;
  user: User | null;
  authBusy: boolean;
  authError: string;
  hasCloudData: boolean;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSeedCloudDemo: () => void;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  user,
  authBusy,
  authError,
  hasCloudData,
  onSignInGoogle,
  onSignOut,
  onSeedCloudDemo,
  onClose,
}) => {
  const [copiedUid, setCopiedUid] = useState(false);

  if (!open) return null;

  const initials = (user?.displayName || user?.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      setCopiedUid(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#1D4ED8] shrink-0" />
            <h2 id="account-modal-title" className="text-lg font-semibold text-[#0F172A]">
              {user ? 'Your SURAKSHA AI account' : 'Sign in to SURAKSHA AI'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#64748B] hover:text-[#0F172A] rounded transition-colors"
            aria-label="Close account dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user ? (
          <div className="space-y-4">
            <p className="text-sm text-[#475569] leading-relaxed">
              Sign in with Google to save your incidents, edited complaint drafts, perceptual fingerprints, and SHA-256 event history to your private cloud workspace across devices. You can also continue exploring Guest Demo Mode locally.
            </p>

            {authError && (
              <div className="p-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B]" role="alert">
                {authError}
              </div>
            )}

            <button
              type="button"
              disabled={authBusy}
              onClick={onSignInGoogle}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors disabled:opacity-60"
            >
              <svg className="w-4 h-4 bg-white rounded-full p-0.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              {authBusy ? 'Signing in…' : 'Continue with Google'}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full px-4 py-2 text-sm font-medium text-[#334155] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors"
            >
              Continue in Guest Demo Mode
            </button>

            <p className="text-xs text-[#64748B] leading-relaxed">
              Original uploaded test images and videos stay strictly in your browser and are never uploaded to Firebase.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 p-3.5 rounded-md bg-[#F8FAFC] border border-[#E2E6EC]">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User avatar'}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-[#CBD5E1] shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#1D4ED8] text-white text-sm font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0F172A] truncate">
                  {user.displayName || 'Signed-in User'}
                </div>
                <div className="text-xs text-[#475569] truncate">{user.email}</div>
                <div className="mt-0.5 text-[11px] font-medium text-[#15803D]">
                  Cloud workspace · {user.emailVerified ? 'Email verified' : 'Unverified email'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#64748B] font-mono truncate">UID: {user.uid}</span>
              <button
                type="button"
                onClick={handleCopyUid}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded hover:bg-[#F8FAFC] shrink-0"
              >
                {copiedUid ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUid ? 'Copied' : 'Copy'}
              </button>
            </div>

            {authError && (
              <div className="p-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B]" role="alert">
                {authError}
              </div>
            )}

            {!hasCloudData && (
              <button
                type="button"
                disabled={authBusy}
                onClick={onSeedCloudDemo}
                className="w-full px-4 py-2 text-sm font-medium text-[#1D4ED8] border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md transition-colors disabled:opacity-60"
              >
                {authBusy ? 'Loading samples…' : 'Load sample demo incidents into my account'}
              </button>
            )}

            <div className="flex items-center gap-2.5 pt-2 border-t border-[#E2E6EC]">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 text-sm font-medium text-[#334155] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors"
              >
                Done
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignOut}
                className="inline-flex items-center justify-center gap-1.5 flex-1 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors disabled:opacity-60"
              >
                <LogOut className="w-4 h-4" />
                {authBusy ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
