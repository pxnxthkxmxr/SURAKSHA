import React from 'react';
import { CheckCircle2, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { AuditEvent, ChainVerificationResult } from '../types';
import { formatShortTimestamp } from '../lib/formatters';
import { truncateHash } from '../lib/crypto';

interface AuditChainViewProps {
  events: AuditEvent[];
  chainResult: ChainVerificationResult | null;
  verifying: boolean;
  onVerify: () => void;
  onSimulateTamper: (eventId: string) => void;
  onRestoreTampered: (eventId: string) => void;
}

export const AuditChainView: React.FC<AuditChainViewProps> = ({
  events,
  chainResult,
  verifying,
  onVerify,
  onSimulateTamper,
  onRestoreTampered,
}) => {
  const ordered = [...events].sort((a, b) => a.sequence - b.sequence);
  const hasTamperedRow = events.some((e) => e.tamperedOriginalSummary !== undefined);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A]">
            Tamper-evident event log
          </h1>
          <p className="mt-1.5 text-sm md:text-[15px] text-[#475569] leading-relaxed">
            Every demo action is linked to the previous record with a real browser-computed Web Crypto SHA-256 digest. This demonstrates hash-chain integrity only and does not prove legal evidence authenticity.
          </p>
        </div>

        <button
          type="button"
          onClick={onVerify}
          disabled={verifying}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <ShieldCheck className="w-4 h-4" />
          {verifying ? 'Verifying chain…' : 'Verify SHA-256 chain'}
        </button>
      </div>

      {/* Verification banner */}
      {chainResult && (
        <div
          className={`p-4 rounded-lg border text-sm flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${
            chainResult.valid
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
          }`}
          role="status"
        >
          <div className="flex items-start gap-2.5">
            {chainResult.valid ? (
              <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-semibold">
                {chainResult.valid
                  ? `Chain verified — all ${chainResult.checkedCount} SHA-256 links match`
                  : `Verification failed at event #${chainResult.brokenAtSequence}`}
              </div>
              <div className="text-xs mt-0.5 opacity-90">
                {chainResult.valid
                  ? `Recomputed every digest from genesis to head at ${formatShortTimestamp(chainResult.verifiedAt)}.`
                  : chainResult.reason}
              </div>
            </div>
          </div>
        </div>
      )}

      {hasTamperedRow && (
        <div className="text-xs text-[#475569] bg-white border border-[#E2E6EC] rounded-md px-4 py-3">
          One or more rows were intentionally modified using the tamper test control. Click <span className="font-semibold text-[#0F172A]">Verify SHA-256 chain</span> to confirm detection, then restore the original text.
        </div>
      )}

      {/* Event table */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-xs font-medium text-[#64748B]">
              <tr>
                <th className="py-3 pl-5 pr-3 whitespace-nowrap">#</th>
                <th className="py-3 px-3 whitespace-nowrap">Timestamp</th>
                <th className="py-3 px-3 whitespace-nowrap">Action & summary</th>
                <th className="py-3 px-3 whitespace-nowrap">Previous hash</th>
                <th className="py-3 px-3 whitespace-nowrap">SHA-256 digest</th>
                <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Tamper test</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC] text-xs">
              {ordered.map((ev) => {
                const isBroken =
                  chainResult && !chainResult.valid && chainResult.brokenAtSequence === ev.sequence;
                const isTampered = ev.tamperedOriginalSummary !== undefined;

                return (
                  <tr
                    key={ev.id}
                    className={isBroken ? 'bg-[#FEF2F2]' : 'hover:bg-[#F8FAFC] transition-colors'}
                  >
                    <td className="py-3.5 pl-5 pr-3 align-top font-mono font-semibold text-[#0F172A] tabular-nums">
                      {ev.sequence}
                    </td>
                    <td className="py-3.5 px-3 align-top text-[#475569] whitespace-nowrap tabular-nums">
                      {formatShortTimestamp(ev.timestamp)}
                    </td>
                    <td className="py-3.5 px-3 align-top max-w-[360px]">
                      <div className="font-semibold text-[#0F172A] flex flex-wrap items-center gap-x-1.5">
                        <span>{ev.action}</span>
                        {ev.caseCode && (
                          <>
                            <span aria-hidden="true" className="text-[#94A3B8] font-normal">·</span>
                            <span className="font-mono font-normal text-[#475569]">{ev.caseCode}</span>
                          </>
                        )}
                      </div>
                      <p className="mt-1 text-[#475569] leading-snug">{ev.summary}</p>
                      <div className="mt-1 text-[11px] text-[#64748B]">Actor: {ev.actor}</div>
                      {isTampered && (
                        <div className="mt-1 text-[11px] font-semibold text-[#B91C1C]">
                          Modified locally for tamper test
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 align-top font-mono text-[#64748B] whitespace-nowrap">
                      {ev.sequence === 1 ? 'GENESIS (0000…)' : truncateHash(ev.prevHash, 8, 6)}
                    </td>
                    <td className="py-3.5 px-3 align-top font-mono text-[#0F172A] whitespace-nowrap">
                      {truncateHash(ev.hash, 10, 8)}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
                      {isTampered ? (
                        <button
                          type="button"
                          onClick={() => onRestoreTampered(ev.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D] hover:text-[#166534] underline underline-offset-2"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSimulateTamper(ev.id)}
                          className="text-xs font-medium text-[#B45309] hover:text-[#92400E] underline underline-offset-2"
                        >
                          Alter text
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
