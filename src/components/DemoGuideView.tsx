import React from 'react';
import { ArrowRight } from 'lucide-react';
import { NavSection } from '../types';

interface DemoGuideViewProps {
  onNavigate: (section: NavSection) => void;
}

const STEPS: Array<{
  time: string;
  title: string;
  moduleLabel: string;
  target: NavSection;
  instructions: string[];
}> = [
  {
    time: '0:00 – 0:20',
    title: '01. Shared Incident Dashboard & Demo Context',
    moduleLabel: 'Dashboard',
    target: 'dashboard',
    instructions: [
      'Point out the quiet “Demo data” label in the top bar and the unified timeline mixing FraudSOS, AI Security, and Privacy Protection incidents.',
      'Filter by module or risk, note the overdue simulated takedown item, and click “Verify chain now” to run real Web Crypto SHA-256 verification.',
    ],
  },
  {
    time: '0:20 – 1:25',
    title: '02. Complete FraudSOS End-to-End Flow',
    moduleLabel: 'FraudSOS',
    target: 'fraud',
    instructions: [
      'Click “Guaranteed-return task job” or “Bank KYC freeze SMS” to load a harmless synthetic screenshot and companion transcript.',
      'Click “Analyze message” to reveal exact clues, extracted UPI/links/amounts, and the plain-language explanation.',
      'Check off items in the first-hour response checklist, tweak a line in the editable complaint draft, and click “Save case to dashboard.”',
      'Optionally click “Legitimate bank debit alert” to contrast low-risk baseline behavior.',
    ],
  },
  {
    time: '1:25 – 2:05',
    title: '03. Multilingual AI Security Prompt-Injection Check',
    moduleLabel: 'AI Security',
    target: 'ai_security',
    instructions: [
      'Run the pre-loaded Hindi (Devanagari) override prompt, then switch to Kannada or Hinglish.',
      'Show the inline highlighted suspicious phrases, language detection, and honest notice that rule-based detectors can miss novel attacks.',
      'Try a safe Hindi or English sample to show low-risk separation, then log the unsafe prompt to the shared dashboard.',
    ],
  },
  {
    time: '2:05 – 2:45',
    title: '04. Privacy Protection Fingerprint & Simulated Takedown',
    moduleLabel: 'Privacy Protection',
    target: 'privacy',
    instructions: [
      'Keep the seeded “Civic Safety Week Poster (Demo)” selected and click “Resized + Watermarked Copy.”',
      'Show the real client-side dHash/aHash 8×8 fingerprint grids, Hamming distance, and similarity percentage.',
      'Click “Unrelated Campus Event Card” to prove low similarity, then switch back and click “Log simulated sighting.”',
    ],
  },
  {
    time: '2:45 – 3:00',
    title: '05. Case Tracking & SHA-256 Tamper Detection',
    moduleLabel: 'Event log',
    target: 'audit',
    instructions: [
      'Open any incident to mark a simulated response as Acknowledged, Removed, Rejected, or Overdue.',
      'Open the Event log, click “Alter text” on one row, then click “Verify SHA-256 chain” to show exact mismatch detection at that sequence number.',
      'Click “Restore” and verify again to leave the chain green.',
    ],
  },
];

const MATRIX: Array<{ area: string; status: 'Real (local)' | 'Simulated' | 'Limited'; detail: string }> = [
  {
    area: 'SHA-256 event hash chaining',
    status: 'Real (local)',
    detail: 'Computed via browser Web Crypto API (crypto.subtle.digest). Demonstrates tamper-evidence only; does not establish legal evidence authenticity.',
  },
  {
    area: 'Perceptual image / video-frame hashing',
    status: 'Real (local)',
    detail: 'True 64-bit dHash and aHash computed on HTML5 Canvas in browser memory. Short videos hash a single decoded frame. Original files are never uploaded or saved.',
  },
  {
    area: 'FraudSOS clue & draft generation',
    status: 'Real (local)',
    detail: 'Transparent rule-based keyword/regex analyzer, entity extractor, interactive checklist, and editable .txt complaint draft export.',
  },
  {
    area: 'AI Security multilingual screener',
    status: 'Limited',
    detail: 'Pattern-based detector covering common English, Hindi, Kannada, and Hinglish attack phrases. Can miss novel, paraphrased, or encoded injections and can trigger false positives.',
  },
  {
    area: 'Screenshot OCR on custom uploads',
    status: 'Limited',
    detail: 'Synthetic sample screenshots include local companion text. Arbitrary uploaded images show a temporary local preview with a clear manual text-entry fallback rather than pretending OCR ran.',
  },
  {
    area: 'Platform crawling & takedown responses',
    status: 'Simulated',
    detail: 'Zero real platforms, social networks, banks, or government portals are scanned or contacted. Re-upload sightings and response statuses are strictly local demo simulations.',
  },
  {
    area: 'Persistence & storage',
    status: 'Real (local)',
    detail: 'Demo cases, drafts, perceptual hashes, and SHA-256 events persist in browser localStorage with a one-click Reset Demo Data control.',
  },
];

export const DemoGuideView: React.FC<DemoGuideViewProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A]">
          3-minute judge demo script
        </h1>
        <p className="mt-1.5 text-sm md:text-[15px] text-[#475569] leading-relaxed">
          Step-by-step walkthrough covering all three modules, case triage, and SHA-256 verification—plus an honest summary of what is real, simulated, and limited in this prototype.
        </p>
      </div>

      <section className="bg-white border border-[#E2E6EC] rounded-lg divide-y divide-[#E2E6EC]">
        {STEPS.map((step) => (
          <div key={step.title} className="p-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-mono text-[#64748B] tabular-nums">{step.time}</div>
              <h2 className="text-base font-semibold text-[#0F172A]">{step.title}</h2>
              <ul className="list-disc pl-5 space-y-1 text-sm text-[#475569] leading-relaxed">
                {step.instructions.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(step.target)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md whitespace-nowrap shrink-0"
            >
              Jump to {step.moduleLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </section>

      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="p-5 border-b border-[#E2E6EC]">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Prototype boundaries: real, simulated, and limited
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            No hidden APIs, paid keys, government integrations, or fabricated platform connections.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-xs font-medium text-[#64748B]">
              <tr>
                <th className="py-3 pl-5 pr-4 whitespace-nowrap">Capability</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 pl-4 pr-5">Honest scope note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC] text-xs">
              {MATRIX.map((row) => (
                <tr key={row.area}>
                  <td className="py-3.5 pl-5 pr-4 font-semibold text-[#0F172A] whitespace-nowrap">
                    {row.area}
                  </td>
                  <td
                    className={`py-3.5 px-4 font-semibold whitespace-nowrap ${
                      row.status === 'Real (local)'
                        ? 'text-[#15803D]'
                        : row.status === 'Simulated'
                        ? 'text-[#B45309]'
                        : 'text-[#475569]'
                    }`}
                  >
                    {row.status}
                  </td>
                  <td className="py-3.5 pl-4 pr-5 text-[#475569] leading-relaxed">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
