import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  FileImage,
  Plus,
  RotateCcw,
  Square,
  Upload,
} from 'lucide-react';
import {
  analyzeFraudMessage,
  FRAUD_SAMPLES,
  FraudAnalysisResult,
  FraudSample,
  renderSampleScreenshotDataUrl,
} from '../lib/fraudAnalyzer';
import {
  downloadTextFile,
  formatRiskLabel,
  riskTextClass,
} from '../lib/formatters';
import { ChecklistItem, FraudMetadata } from '../types';

interface FraudSOSModuleProps {
  onCreateIncident: (payload: {
    title: string;
    summary: string;
    risk: FraudAnalysisResult['risk'];
    nextAction: string;
    explanation: string;
    clues: FraudAnalysisResult['clues'];
    checklist: ChecklistItem[];
    complaintDraft: string;
    fraudMeta: FraudMetadata;
  }) => void;
}

export const FraudSOSModule: React.FC<FraudSOSModuleProps> = ({ onCreateIncident }) => {
  const [channel, setChannel] = useState('SMS');
  const [messageText, setMessageText] = useState(FRAUD_SAMPLES[0].text);
  const [inputMethod, setInputMethod] = useState<FraudMetadata['inputMethod']>('sample_screenshot');
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [screenshotNotice, setScreenshotNotice] = useState<string>('');
  const [selectedSampleId, setSelectedSampleId] = useState<string>(FRAUD_SAMPLES[0].id);

  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<FraudAnalysisResult | null>(null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedCaseNotice, setSavedCaseNotice] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Pre-render first harmless sample screenshot so the screen feels alive on open
  useEffect(() => {
    const initial = FRAUD_SAMPLES[0];
    setScreenshotPreview(renderSampleScreenshotDataUrl(initial));
    setScreenshotNotice(
      'Synthetic demo screenshot loaded locally. Companion text is shown in the editor for inspection.'
    );
  }, []);

  // Revoke object URLs on unmount if user uploaded a local image
  useEffect(() => {
    return () => {
      if (screenshotPreview.startsWith('blob:')) {
        URL.revokeObjectURL(screenshotPreview);
      }
    };
  }, [screenshotPreview]);

  const loadSample = (sample: FraudSample) => {
    if (screenshotPreview.startsWith('blob:')) {
      URL.revokeObjectURL(screenshotPreview);
    }
    setSelectedSampleId(sample.id);
    setChannel(sample.channel);
    setMessageText(sample.text);
    setInputMethod('sample_screenshot');
    setScreenshotPreview(renderSampleScreenshotDataUrl(sample));
    setScreenshotNotice(
      `Loaded harmless sample screenshot (${sample.label}). Extracted text is pre-filled below via local sample metadata.`
    );
    setErrorMsg('');
    setSavedCaseNotice('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a PNG, JPG, or WebP screenshot image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Please keep demo test screenshots under 10 MB.');
      return;
    }
    if (screenshotPreview.startsWith('blob:')) {
      URL.revokeObjectURL(screenshotPreview);
    }
    const objUrl = URL.createObjectURL(file);
    setSelectedSampleId('');
    setScreenshotPreview(objUrl);
    setInputMethod('uploaded_screenshot_fallback');
    setMessageText('');
    setErrorMsg('');
    setSavedCaseNotice('');
    setScreenshotNotice(
      'Local preview loaded temporarily (never uploaded or saved). In-browser OCR is unavailable in this offline demo build, so please paste or transcribe the visible message text below.'
    );
    e.target.value = '';
  };

  const handleClear = () => {
    if (screenshotPreview.startsWith('blob:')) {
      URL.revokeObjectURL(screenshotPreview);
    }
    setSelectedSampleId('');
    setMessageText('');
    setScreenshotPreview('');
    setScreenshotNotice('');
    setInputMethod('pasted_text');
    setResult(null);
    setChecklist([]);
    setDraft('');
    setErrorMsg('');
    setSavedCaseNotice('');
  };

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    if (messageText.trim().length < 8) {
      setErrorMsg('Please paste a message or select one of the sample messages (at least 8 characters).');
      return;
    }
    setErrorMsg('');
    setSavedCaseNotice('');
    setAnalyzing(true);
    window.setTimeout(() => {
      const analysis = analyzeFraudMessage(messageText, channel);
      setResult(analysis);
      setChecklist(analysis.checklist);
      setDraft(analysis.complaintDraft);
      setAnalyzing(false);
    }, 280);
  };

  const handleToggleChecklist = (id: string) => {
    setChecklist((prev) => prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c)));
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSaveToDashboard = () => {
    if (!result) return;
    onCreateIncident({
      title: result.suggestedTitle,
      summary:
        result.clues.length > 0
          ? `Detected ${result.clues.map((c) => c.category.toLowerCase()).slice(0, 2).join(' and ')}.`
          : 'Routine message check returned low demo risk.',
      risk: result.risk,
      nextAction: result.nextAction,
      explanation: result.explanation,
      clues: result.clues,
      checklist,
      complaintDraft: draft,
      fraudMeta: {
        sourceChannel: channel,
        inputMethod,
        rawMessage: messageText.trim(),
        ocrNote: screenshotNotice || undefined,
        detectedAmounts: result.detectedAmounts,
        detectedUrls: result.detectedUrls,
        detectedContacts: result.detectedContacts,
        ruleScore: result.ruleScore,
      },
    });
    setSavedCaseNotice('Case logged to the shared dashboard timeline and recorded in the SHA-256 event log.');
  };

  const completedCount = checklist.filter((i) => i.done).length;

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A]">
          FraudSOS message analyzer
        </h1>
        <p className="mt-1.5 text-sm md:text-[15px] text-[#475569] leading-relaxed">
          Check suspicious messages or harmless demo screenshots for common scam patterns, review the first-hour victim checklist, and prepare an editable complaint draft. Risk scores are local demo indicators and do not prove fraud.
        </p>
      </div>

      {/* Supplied sample messages bar */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-[#0F172A]">Try a supplied sample message</h2>
          <span className="text-xs text-[#64748B]">4 scam patterns · 2 legitimate baselines</span>
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {FRAUD_SAMPLES.map((sample) => {
            const active = selectedSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => loadSample(sample)}
                className={`text-left p-3 rounded-md border transition-colors ${
                  active
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-[#E2E6EC] bg-[#F8FAFC] hover:border-[#94A3B8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={
                      sample.kind === 'scam'
                        ? 'text-[#B91C1C] font-semibold'
                        : 'text-[#15803D] font-semibold'
                    }
                  >
                    {sample.kind === 'scam' ? 'Sample scam' : 'Legitimate'}
                  </span>
                  <span className="text-[#64748B] truncate">{sample.channel}</span>
                </div>
                <div className="mt-1 text-xs font-semibold text-[#0F172A] leading-snug">
                  {sample.label}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">{sample.shortTag}</div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Left: Input + Screenshot preview */}
        <form onSubmit={handleAnalyze} className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#0F172A]">Message & screenshot input</h2>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload screenshot
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          </div>

          {screenshotPreview && (
            <div className="space-y-2">
              <div className="overflow-hidden rounded-md border border-[#E2E6EC] bg-[#F8FAFC]">
                <img
                  src={screenshotPreview}
                  alt="Temporary screenshot preview for local analysis"
                  className="w-full max-h-60 object-contain"
                />
              </div>
              {screenshotNotice && (
                <div className="flex items-start gap-2 text-xs text-[#475569]">
                  <FileImage className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#64748B]" />
                  <span>{screenshotNotice}</span>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="fraud-channel" className="block text-xs font-medium text-[#475569] mb-1.5">
              Source channel
            </label>
            <select
              id="fraud-channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="w-full sm:w-56 px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A]"
            >
              <option value="SMS">SMS</option>
              <option value="WhatsApp / SMS">WhatsApp / SMS</option>
              <option value="Messaging app">Messaging app</option>
              <option value="Phone call transcript">Phone call transcript</option>
              <option value="Email">Email</option>
            </select>
          </div>

          <div>
            <label htmlFor="fraud-message-text" className="block text-xs font-medium text-[#475569] mb-1.5">
              Message text to analyze
            </label>
            <textarea
              id="fraud-message-text"
              rows={6}
              value={messageText}
              onChange={(e) => {
                setMessageText(e.target.value);
                if (inputMethod === 'sample_screenshot' && e.target.value !== FRAUD_SAMPLES.find((s) => s.id === selectedSampleId)?.text) {
                  setInputMethod('pasted_text');
                }
                setErrorMsg('');
              }}
              placeholder="Paste a suspicious SMS, chat message, loan offer, or screenshot transcript here…"
              className="w-full p-3.5 text-sm leading-relaxed bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:bg-white"
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-[#B91C1C]" role="alert">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#64748B]">
              Processed locally in browser memory. Nothing is uploaded.
            </span>
            <button
              type="submit"
              disabled={analyzing}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {analyzing ? 'Analyzing warning signs…' : 'Analyze message'}
            </button>
          </div>
        </form>

        {/* Right: Results, Checklist, Draft */}
        <div className="space-y-6">
          {!result && !analyzing && (
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-8 text-center">
              <p className="text-sm font-semibold text-[#0F172A]">Ready to inspect</p>
              <p className="mt-1.5 text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
                Select one of the sample messages above or paste your own text, then click <span className="font-medium text-[#334155]">Analyze message</span> to see detected warning signs, a first-hour checklist, and an editable complaint draft.
              </p>
            </div>
          )}

          {analyzing && (
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-3 animate-pulse">
              <div className="h-4 w-32 bg-[#E2E8F0] rounded" />
              <div className="h-6 w-2/3 bg-[#E2E8F0] rounded" />
              <div className="h-16 w-full bg-[#F1F5F9] rounded" />
            </div>
          )}

          {result && !analyzing && (
            <>
              {/* Risk summary */}
              <section className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className={`text-sm ${riskTextClass(result.risk)}`}>
                      {formatRiskLabel(result.risk)}
                    </div>
                    <h2 className="mt-0.5 text-lg font-semibold text-[#0F172A]">
                      {result.suggestedTitle}
                    </h2>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xl font-semibold text-[#0F172A]">{result.ruleScore}/100</div>
                    <div className="text-[11px] font-sans text-[#64748B]">Demo rule indicator</div>
                  </div>
                </div>

                <p className="text-sm text-[#475569] leading-relaxed">{result.explanation}</p>

                <div className="pt-3 border-t border-[#E2E6EC]">
                  <div className="text-xs font-semibold text-[#0F172A] mb-2">
                    Exact clues found ({result.clues.length})
                  </div>
                  {result.clues.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No known scam pattern rules triggered on this text.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {result.clues.map((clue) => (
                        <li key={clue.id} className="text-xs">
                          <div className="flex flex-wrap items-center gap-x-1.5">
                            <span className="font-semibold text-[#0F172A]">{clue.category}</span>
                            <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                            <span className="font-mono text-[#B91C1C]">“{clue.excerpt}”</span>
                          </div>
                          <p className="mt-0.5 text-[#475569]">{clue.reason}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {(result.detectedAmounts.length > 0 ||
                  result.detectedUrls.length > 0 ||
                  result.detectedContacts.length > 0) && (
                  <div className="pt-3 border-t border-[#E2E6EC] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <div className="text-[#64748B] font-medium">Amounts</div>
                      <div className="mt-0.5 text-[#0F172A] tabular-nums">
                        {result.detectedAmounts.join(', ') || 'None'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64748B] font-medium">Links</div>
                      <div className="mt-0.5 text-[#0F172A] break-all font-mono">
                        {result.detectedUrls.join(', ') || 'None'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64748B] font-medium">UPI / phone</div>
                      <div className="mt-0.5 text-[#0F172A] break-all font-mono">
                        {result.detectedContacts.join(', ') || 'None'}
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#15803D]">{savedCaseNotice}</span>
                  <button
                    type="button"
                    onClick={handleSaveToDashboard}
                    disabled={Boolean(savedCaseNotice)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {savedCaseNotice ? 'Saved to dashboard' : 'Save case to dashboard'}
                  </button>
                </div>
              </section>

              {/* First-hour response checklist */}
              <section className="bg-white border border-[#E2E6EC] rounded-lg p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#0F172A]">First-hour response checklist</h2>
                  <span className="text-xs text-[#64748B] tabular-nums">
                    {completedCount}/{checklist.length} completed
                  </span>
                </div>
                <ul className="mt-3 space-y-2">
                  {checklist.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleToggleChecklist(item.id)}
                        className="w-full text-left flex items-start gap-2.5 p-2 -mx-2 hover:bg-[#F8FAFC] rounded transition-colors"
                      >
                        {item.done ? (
                          <CheckSquare className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-[#64748B] mt-0.5 shrink-0" />
                        )}
                        <div>
                          <div
                            className={`text-xs font-medium ${
                              item.done ? 'line-through text-[#64748B]' : 'text-[#0F172A]'
                            }`}
                          >
                            {item.label}
                          </div>
                          <div className="mt-0.5 text-xs text-[#64748B] leading-snug">{item.detail}</div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Editable complaint draft */}
              <section className="bg-white border border-[#E2E6EC] rounded-lg p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#0F172A]">Editable complaint draft</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyDraft}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC]"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTextFile('suraksha-fraudsos-draft.txt', draft)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download .txt
                    </button>
                  </div>
                </div>
                <textarea
                  rows={10}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="mt-3 w-full p-3 text-xs leading-relaxed font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] focus:bg-white"
                  aria-label="Editable FraudSOS complaint draft"
                />
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
