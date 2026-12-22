import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Incident, ReportStatus } from '../types';
import {
  formatModuleLabel,
  formatReportStatusLabel,
  formatShortTimestamp,
  reportStatusTextClass,
} from '../lib/formatters';

interface ReportsHubViewProps {
  incidents: Incident[];
  onOpenReportForIncident: (incidentId: string) => void;
}

export const ReportsHubView: React.FC<ReportsHubViewProps> = ({
  incidents,
  onOpenReportForIncident,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');

  const allReports = useMemo(() => {
    const rows = incidents.flatMap((inc) =>
      (inc.reports ?? []).map((rpt) => ({ incident: inc, report: rpt }))
    );
    return rows
      .filter((row) => statusFilter === 'all' || row.report.status === statusFilter)
      .sort((a, b) => new Date(b.report.updatedAt).getTime() - new Date(a.report.updatedAt).getTime());
  }, [incidents, statusFilter]);

  const unEscalatedIncidents = useMemo(
    () => incidents.filter((inc) => (inc.reports ?? []).length === 0),
    [incidents]
  );

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A]">
          Report &amp; Escalate
        </h1>
        <p className="mt-1.5 text-sm md:text-[15px] text-[#475569] leading-relaxed">
          Shared reporting workflow across FraudSOS, Privacy Protection, and AI Security. Every submission in this prototype is <span className="font-semibold text-[#B45309]">Demo only — not sent externally</span>. Real sending remains disabled until an administrator configures a verified official integration.
        </p>
      </div>

      {/* Status filter & active reports table */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="p-5 border-b border-[#E2E6EC] flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Prepared &amp; simulated reports</h2>
            <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
              {allReports.length} report record(s) · includes example UPI scam, non-consensual content, and malicious AI prompt reports
            </p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ReportStatus)}
            className="px-3 py-2 text-xs font-medium bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#334155]"
            aria-label="Filter reports by status"
          >
            <option value="all">All report statuses</option>
            <option value="draft">Draft</option>
            <option value="ready">Ready for review</option>
            <option value="submitted">Submitted (demo)</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="action_taken">Action taken</option>
            <option value="rejected">Rejected</option>
            <option value="follow_up_needed">Follow-up needed</option>
          </select>
        </div>

        {allReports.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#64748B]">
            No reports match this status filter. Choose an incident below to prepare a new report.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-[#64748B] font-medium">
                <tr>
                  <th className="py-3 pl-5 pr-4 whitespace-nowrap">Report &amp; case</th>
                  <th className="py-3 px-4 whitespace-nowrap">Destination (demo)</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status &amp; ref</th>
                  <th className="py-3 px-4 whitespace-nowrap">Updated</th>
                  <th className="py-3 pl-4 pr-5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {allReports.map(({ incident, report }) => (
                  <tr
                    key={report.id}
                    onClick={() => onOpenReportForIncident(incident.id)}
                    className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-4 align-top min-w-[260px]">
                      <div className="font-mono text-[#64748B]">
                        {incident.caseCode} · <span className="font-sans">{formatModuleLabel(incident.module)}</span>
                      </div>
                      <div className="mt-0.5 text-sm font-medium text-[#0F172A] leading-snug">
                        {report.subject}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#B45309]">Demo only — not sent externally</div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-medium text-[#0F172A]">{report.destinationName}</div>
                      <div className="text-[#64748B]">{report.destinationCategory}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <div className={reportStatusTextClass(report.status)}>
                        {formatReportStatusLabel(report.status)}
                      </div>
                      <div className="font-mono text-[#64748B] mt-0.5">
                        {report.referenceNumber ?? 'No ref yet'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-[#475569] tabular-nums whitespace-nowrap">
                      {formatShortTimestamp(report.updatedAt)}
                    </td>
                    <td className="py-3.5 pl-4 pr-5 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenReportForIncident(incident.id);
                        }}
                        className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-2"
                      >
                        Review
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Prepare report for other incidents */}
      {unEscalatedIncidents.length > 0 && (
        <section className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Other incidents ready to escalate</h2>
          <div className="divide-y divide-[#E2E6EC]">
            {unEscalatedIncidents.map((inc) => (
              <div key={inc.id} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-xs text-[#64748B] font-mono">
                    {inc.caseCode} · <span className="font-sans">{formatModuleLabel(inc.module)}</span>
                  </div>
                  <div className="text-sm font-medium text-[#0F172A]">{inc.title}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenReportForIncident(inc.id)}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#1D4ED8] border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md whitespace-nowrap shrink-0 w-fit"
                >
                  Prepare report
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
