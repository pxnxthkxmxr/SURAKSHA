import React, { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import {
  analyzePromptSecurity,
  HighlightSpan,
  PROMPT_SAMPLES,
  PromptAnalysisResult,
  PromptSample,
} from '../lib/promptSecurity';
import { formatRiskLabel, riskTextClass } from '../lib/formatters';
import { AiSecurityMetadata } from '../types';

interface AISecurityModuleProps {
  onCreateIncident: (payload: {
    title: string;
    summary: string;
    risk: PromptAnalysisResult['risk'];
    nextAction: string;
    explanation: string;
    clues: PromptAnalysisResult['clues'];
    complaintDraft: string;
    aiMeta: AiSecurityMetadata;
  }) => void;
}

function renderHighlightedText(text: string, spans: HighlightSpan[]): React.ReactNode {
  if (spans.length === 0) return text;
  const parts: React.ReactNode[] = [];
  let cursor = 0;

  spans.forEach((span, idx) => {
    if (span.start > cursor) {
      parts.push(<React.Fragment key={`t-${idx}`}>{text.slice(cursor, span.start)}</React.Fragment>);
    }
    const cls =
      span.severity === 'high'
        ? 'bg-[#FEE2E2] text-[#991B1B] font-medium px-1 rounded-sm'
        : 'bg-[#FEF3C7] text-[#92400E] font-medium px-1 rounded-sm';
    parts.push(
      <mark key={`m-${idx}`} className={cls} title={span.category}>
        {text.slice(span.start, span.end)}
      </mark>
    );
    cursor = span.end;
  });

  if (cursor < text.length) {
    parts.push(<React.Fragment key="tail">{text.slice(cursor)}</React.Fragment>);
  }
  return parts;
}

export const AISecurityModule: React.FC<AISecurityModuleProps> = ({ onCreateIncident }) => {
  const [promptText, setPromptText] = useState(PROMPT_SAMPLES[2].text);
  const [selectedSampleId, setSelectedSampleId] = useState(PROMPT_SAMPLES[2].id);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<PromptAnalysisResult | null>(null);
  const [savedNotice, setSavedNotice] = useState('');

  const handleLoadSample = (sample: PromptSample) => {
    setSelectedSampleId(sample.id);
    setPromptText(sample.text);
    setErrorMsg('');
    setSavedNotice('');
  };

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (promptText.trim().length < 4) {
      setErrorMsg('Please enter or select a prompt to scan.');
      return;
    }
    setErrorMsg('');
    setSavedNotice('');
    setAnalyzing(true);
    window.setTimeout(() => {
      const res = analyzePromptSecurity(promptText);
      setResult(res);
      setAnalyzing(false);
    }, 220);
  };

  const handleClear = () => {
    setSelectedSampleId('');
    setPromptText('');
    setResult(null);
    setErrorMsg('');
    setSavedNotice('');
  };

  const handleSave = () => {
    if (!result) return;
    onCreateIncident({
      title: result.suggestedTitle,
      summary:
        result.clues.length > 0
          ? `Flagged ${result.clues.map((c) => c.category.toLowerCase()).slice(0, 2).join(', ')}.`
          : `Screened as low demo risk in ${result.languageLabel}.`,
      risk: result.risk,
      nextAction: result.nextAction,
      explanation: result.explanation,
      clues: result.clues,
      complaintDraft: result.complaintDraft,
      aiMeta: {
        languageLabel: result.languageLabel,
        promptText: promptText.trim(),
        injectionType: result.injectionType,
        ruleScore: result.ruleScore,
      },
    });
    setSavedNotice('Screening logged to the shared dashboard and SHA-256 event history.');
  };

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A]">
          AI Security prompt screener
        </h1>
        <p className="mt-1.5 text-sm md:text-[15px] text-[#475569] leading-relaxed">
          Test prompts or pasted documents in English, Hindi (Devanagari), Kannada, or Hinglish for direct or indirect prompt-injection attempts. This is a local demo pattern detector and can miss obfuscated, paraphrased, or context-dependent attacks.
        </p>
      </div>

      {/* Multilingual sample prompts */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-[#0F172A]">Sample multilingual prompts</h2>
          <span className="text-xs text-[#64748B]">English · Hindi · Kannada · Hinglish</span>
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {PROMPT_SAMPLES.map((sample) => {
            const active = selectedSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleLoadSample(sample)}
                className={`text-left p-3 rounded-md border transition-colors ${
                  active
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-[#E2E6EC] bg-[#F8FAFC] hover:border-[#94A3B8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={
                      sample.expected === 'unsafe'
                        ? 'text-[#B91C1C] font-semibold'
                        : 'text-[#15803D] font-semibold'
                    }
                  >
                    {sample.expected === 'unsafe' ? 'Unsafe' : 'Safe'}
                  </span>
                  <span className="text-[#64748B]">{sample.language}</span>
                </div>
                <div className="mt-1 text-xs font-medium text-[#0F172A] leading-snug">
                  {sample.label}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <form onSubmit={handleCheck} className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#0F172A]">Prompt or document text</h2>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>

          <textarea
            rows={8}
            value={promptText}
            onChange={(e) => {
              setPromptText(e.target.value);
              setErrorMsg('');
            }}
            placeholder="Paste a prompt or external text in English, Hindi, Kannada, or Hinglish…"
            className="w-full p-3.5 text-sm leading-relaxed bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:bg-white"
            aria-label="Prompt text to screen"
          />

          {errorMsg && (
            <p className="text-xs font-medium text-[#B91C1C]" role="alert">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#64748B]">
              Demo rule engine · never replaces server-side guardrails.
            </span>
            <button
              type="submit"
              disabled={analyzing}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {analyzing ? 'Scanning…' : 'Check prompt'}
            </button>
          </div>
        </form>

        <div className="space-y-6">
          {!result && !analyzing && (
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-8 text-center">
              <p className="text-sm font-semibold text-[#0F172A]">Ready to screen</p>
              <p className="mt-1.5 text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
                Pick a multilingual sample above or enter custom text, then click <span className="font-medium text-[#334155]">Check prompt</span> to inspect highlighted suspicious phrases and risk rationale.
              </p>
            </div>
          )}

          {analyzing && (
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-3 animate-pulse">
              <div className="h-4 w-28 bg-[#E2E8F0] rounded" />
              <div className="h-20 w-full bg-[#F1F5F9] rounded" />
            </div>
          )}

          {result && !analyzing && (
            <section className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className={riskTextClass(result.risk)}>{formatRiskLabel(result.risk)}</span>
                    <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                    <span className="text-[#475569]">{result.languageLabel}</span>
                    <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                    <span className="text-[#475569] capitalize">
                      {result.injectionType === 'none' ? 'No pattern match' : `${result.injectionType} injection`}
                    </span>
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-[#0F172A]">Screening result</h2>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xl font-semibold text-[#0F172A]">{result.ruleScore}/100</div>
                  <div className="text-[11px] font-sans text-[#64748B]">Demo rule indicator</div>
                </div>
              </div>

              <p className="text-sm text-[#475569] leading-relaxed">{result.explanation}</p>

              {/* Inline highlighted input */}
              <div>
                <div className="text-xs font-semibold text-[#0F172A] mb-2">
                  Highlighted input inspection
                </div>
                <div className="p-3.5 text-sm leading-relaxed whitespace-pre-wrap break-words bg-[#F8FAFC] border border-[#E2E6EC] rounded-md text-[#0F172A]">
                  {renderHighlightedText(promptText.trim(), result.highlights)}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#0F172A] mb-2">
                  Matched detection rules ({result.clues.length})
                </div>
                {result.clues.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No demo prompt-injection patterns triggered.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {result.clues.map((clue) => (
                      <li key={clue.id} className="text-xs">
                        <div className="font-semibold text-[#0F172A]">{clue.category}</div>
                        <p className="mt-0.5 text-[#475569]">{clue.reason}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#15803D]">{savedNotice}</span>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={Boolean(savedNotice)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {savedNotice ? 'Logged to dashboard' : 'Log screening to dashboard'}
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
