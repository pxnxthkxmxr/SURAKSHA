import React, { useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import {
  compareFingerprints,
  ComparisonResult,
  computeFingerprintFromDataUrl,
  computeFingerprintFromFile,
  HARMLESS_MEDIA_SAMPLES,
  HarmlessSampleSpec,
  hexToBits,
  PerceptualFingerprint,
  renderHarmlessSampleDataUrl,
} from '../lib/perceptualHash';
import { PrivacyMetadata, RegisteredAsset } from '../types';
import { formatShortTimestamp } from '../lib/formatters';

interface PrivacyModuleProps {
  assets: RegisteredAsset[];
  onRegisterAsset: (asset: RegisteredAsset) => void;
  onRemoveAsset: (assetId: string) => void;
  onCreateSightingIncident: (payload: {
    title: string;
    summary: string;
    risk: 'high' | 'medium' | 'low';
    nextAction: string;
    explanation: string;
    complaintDraft: string;
    privacyMeta: PrivacyMetadata;
  }) => void;
}

const BitGrid: React.FC<{ hex: string; label: string }> = ({ hex, label }) => {
  const bits = hexToBits(hex).slice(0, 64);
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-medium text-[#64748B]">{label}</div>
      <div
        className="grid grid-cols-8 gap-0.5 w-20 h-20 p-1 bg-white border border-[#CBD5E1] rounded"
        aria-label={`${label} 8 by 8 perceptual hash grid`}
      >
        {bits.map((b, i) => (
          <div key={i} className={b === 1 ? 'bg-[#0F172A]' : 'bg-[#E2E8F0]'} />
        ))}
      </div>
    </div>
  );
};

export const PrivacyModule: React.FC<PrivacyModuleProps> = ({
  assets,
  onRegisterAsset,
  onRemoveAsset,
  onCreateSightingIncident,
}) => {
  const registerFileRef = useRef<HTMLInputElement | null>(null);
  const checkFileRef = useRef<HTMLInputElement | null>(null);

  const [selectedAssetId, setSelectedAssetId] = useState<string>(assets[0]?.id ?? '');
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState('');
  const [regNotice, setRegNotice] = useState('');

  const [candidateFp, setCandidateFp] = useState<PerceptualFingerprint | null>(null);
  const [candidateLabel, setCandidateLabel] = useState('');
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [checkBusy, setCheckBusy] = useState(false);
  const [checkError, setCheckError] = useState('');

  const [simulatedPlatform, setSimulatedPlatform] = useState('Demo Community Media Board');
  const [sightingNote, setSightingNote] = useState('');
  const [takedownDraft, setTakedownDraft] = useState('');
  const [savedSightingNotice, setSavedSightingNotice] = useState('');

  const activeAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? assets[0] ?? null,
    [assets, selectedAssetId]
  );

  const buildDraftText = (
    asset: RegisteredAsset,
    candFp: PerceptualFingerprint,
    comp: ComparisonResult,
    platform: string
  ) =>
    [
      'SURAKSHA AI — SIMULATED TAKEDOWN REQUEST DRAFT (DEMO)',
      `Registered asset label: ${asset.label}`,
      `Registered dHash: ${asset.dHash}`,
      `Candidate dHash: ${candFp.dHash}`,
      `Estimated similarity: ${comp.similarityPercent}% (${comp.confidenceLabel}, dHash distance ${comp.hammingDHash}/64)`,
      `Simulated host: ${platform} (sandbox label — no real platform contacted)`,
      '',
      'Request statement:',
      'This simulated notice demonstrates how a user would request review of an unauthorized re-upload using only a perceptual fingerprint and metadata, without re-uploading the original sensitive media.',
    ].join('\n');

  const runComparison = (asset: RegisteredAsset, fp: PerceptualFingerprint, label: string) => {
    const comp = compareFingerprints(asset.dHash, asset.aHash, fp.dHash, fp.aHash);
    setCandidateFp(fp);
    setCandidateLabel(label);
    setComparison(comp);
    setTakedownDraft(buildDraftText(asset, fp, comp, simulatedPlatform));
    setSavedSightingNotice('');
  };

  const handleRegisterSample = async (spec: HarmlessSampleSpec) => {
    setRegError('');
    setRegNotice('');
    setRegBusy(true);
    try {
      const dataUrl = renderHarmlessSampleDataUrl(spec.key);
      const fp = await computeFingerprintFromDataUrl(dataUrl);
      const newAsset: RegisteredAsset = {
        id: `asset-${Date.now()}`,
        label: `${spec.label} (Local)`,
        category: spec.category,
        mediaKind: fp.mediaKind,
        dHash: fp.dHash,
        aHash: fp.aHash,
        dHashBits: fp.dHashBits,
        aHashBits: fp.aHashBits,
        width: fp.width,
        height: fp.height,
        registeredAt: new Date().toISOString(),
        note: 'Generated locally via Canvas. Original image bytes are not persisted.',
        sampleKey: spec.key,
      };
      onRegisterAsset(newAsset);
      setSelectedAssetId(newAsset.id);
      setRegNotice(`Registered fingerprint dHash ${newAsset.dHash}. Original test image was discarded after hashing.`);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Failed to compute fingerprint.');
    } finally {
      setRegBusy(false);
    }
  };

  const handleRegisterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setRegError('');
    setRegNotice('');
    setRegBusy(true);
    try {
      const fp = await computeFingerprintFromFile(file);
      const newAsset: RegisteredAsset = {
        id: `asset-${Date.now()}`,
        label: file.name,
        category: fp.mediaKind === 'video_frame' ? 'Short video keyframe' : 'Local test image',
        mediaKind: fp.mediaKind,
        dHash: fp.dHash,
        aHash: fp.aHash,
        dHashBits: fp.dHashBits,
        aHashBits: fp.aHashBits,
        width: fp.width,
        height: fp.height,
        registeredAt: new Date().toISOString(),
        note:
          fp.mediaKind === 'video_frame'
            ? 'Single decoded frame fingerprinted in browser memory. Original video is never uploaded or stored.'
            : 'Image fingerprinted in browser memory. Original file is never uploaded or stored.',
      };
      onRegisterAsset(newAsset);
      setSelectedAssetId(newAsset.id);
      setRegNotice(`Registered local ${fp.mediaKind === 'video_frame' ? 'video frame' : 'image'} fingerprint (${newAsset.dHash}). Original media not stored.`);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Could not process test file.');
    } finally {
      setRegBusy(false);
    }
  };

  const handleCheckSample = async (spec: HarmlessSampleSpec) => {
    if (!activeAsset) {
      setCheckError('Register an asset fingerprint first.');
      return;
    }
    setCheckError('');
    setCheckBusy(true);
    try {
      const dataUrl = renderHarmlessSampleDataUrl(spec.key);
      const fp = await computeFingerprintFromDataUrl(dataUrl);
      runComparison(activeAsset, fp, spec.label);
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setCheckBusy(false);
    }
  };

  const handleCheckUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!activeAsset) {
      setCheckError('Register an asset fingerprint first.');
      return;
    }
    setCheckError('');
    setCheckBusy(true);
    try {
      const fp = await computeFingerprintFromFile(file);
      runComparison(activeAsset, fp, file.name);
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : 'Could not compare uploaded file.');
    } finally {
      setCheckBusy(false);
    }
  };

  const handleLogSighting = () => {
    if (!activeAsset || !candidateFp || !comparison) return;
    const sightingRef = `DEMO-SIGHT-${Math.floor(100 + Math.random() * 900)}`;
    const risk =
      comparison.confidenceLabel === 'Strong match'
        ? 'medium'
        : comparison.confidenceLabel === 'Possible match'
        ? 'medium'
        : 'low';

    onCreateSightingIncident({
      title: `Simulated re-upload sighting: ${activeAsset.label}`,
      summary: `${candidateLabel} compared at ${comparison.similarityPercent}% similarity (${comparison.confidenceLabel}) on ${simulatedPlatform}.`,
      risk,
      nextAction: 'Track simulated takedown request outcome in case detail',
      explanation: `${comparison.summary}${sightingNote.trim() ? ` Note: ${sightingNote.trim()}` : ''} No real platform was scanned or notified.`,
      complaintDraft: takedownDraft,
      privacyMeta: {
        assetId: activeAsset.id,
        assetLabel: activeAsset.label,
        mediaKind: candidateFp.mediaKind,
        registeredDHash: activeAsset.dHash,
        candidateDHash: candidateFp.dHash,
        hammingDistance: comparison.hammingDHash,
        similarityPercent: comparison.similarityPercent,
        confidenceLabel: comparison.confidenceLabel,
        simulatedPlatform,
        sightingReference: sightingRef,
      },
    });
    setSavedSightingNotice(`Simulated sighting (${sightingRef}) added to the shared incident timeline.`);
  };

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A]">
          Privacy Protection fingerprinting
        </h1>
        <p className="mt-1.5 text-sm md:text-[15px] text-[#475569] leading-relaxed">
          Compute real 64-bit perceptual fingerprints (dHash &amp; aHash) locally in your browser using harmless test images or short video frames. Only numeric hashes and labels are kept—original media is never uploaded or persisted, and takedown tracking is strictly simulated.
        </p>
      </div>

      {/* Step 1: Register Fingerprint */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Step 1. Register a harmless test asset fingerprint
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Use a built-in synthetic graphic or upload a non-sensitive test image / short MP4/WebM clip.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={registerFileRef}
              type="file"
              accept="image/*,video/mp4,video/webm"
              onChange={handleRegisterUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={regBusy}
              onClick={() => registerFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              {regBusy ? 'Hashing…' : 'Upload local image/video'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={regBusy}
            onClick={() => handleRegisterSample(HARMLESS_MEDIA_SAMPLES[0])}
            className="px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md text-[#0F172A] transition-colors"
          >
            Register Civic Safety Poster sample
          </button>
          <button
            type="button"
            disabled={regBusy}
            onClick={() => handleRegisterSample(HARMLESS_MEDIA_SAMPLES[3])}
            className="px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md text-[#0F172A] transition-colors"
          >
            Register Campus Event Card sample
          </button>
        </div>

        {regError && <p className="text-xs font-medium text-[#B91C1C]">{regError}</p>}
        {regNotice && <p className="text-xs font-medium text-[#15803D]">{regNotice}</p>}

        {/* Registered assets table */}
        <div className="overflow-x-auto border-t border-[#E2E6EC] pt-4">
          {assets.length === 0 ? (
            <p className="text-sm text-[#64748B]">No fingerprints registered yet. Register a sample above to start.</p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="text-[#64748B] font-medium border-b border-[#E2E6EC]">
                <tr>
                  <th className="py-2 pr-3">Selected</th>
                  <th className="py-2 px-3">Asset label</th>
                  <th className="py-2 px-3">dHash (64-bit)</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Registered</th>
                  <th className="py-2 pl-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {assets.map((asset) => {
                  const selected = activeAsset?.id === asset.id;
                  return (
                    <tr
                      key={asset.id}
                      onClick={() => {
                        setSelectedAssetId(asset.id);
                        if (candidateFp) {
                          const comp = compareFingerprints(asset.dHash, asset.aHash, candidateFp.dHash, candidateFp.aHash);
                          setComparison(comp);
                          setTakedownDraft(buildDraftText(asset, candidateFp, comp, simulatedPlatform));
                        }
                      }}
                      className={`cursor-pointer transition-colors ${selected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'}`}
                    >
                      <td className="py-2.5 pr-3">
                        <input
                          type="radio"
                          name="active-asset"
                          checked={selected}
                          onChange={() => setSelectedAssetId(asset.id)}
                          aria-label={`Select ${asset.label}`}
                        />
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#0F172A]">{asset.label}</td>
                      <td className="py-2.5 px-3 font-mono text-[#0F172A]">{asset.dHash}</td>
                      <td className="py-2.5 px-3 text-[#475569]">
                        {asset.mediaKind === 'video_frame' ? 'Video keyframe' : 'Image'}
                      </td>
                      <td className="py-2.5 px-3 text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatShortTimestamp(asset.registeredAt)}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveAsset(asset.id);
                          }}
                          className="p-1 text-[#64748B] hover:text-[#B91C1C]"
                          aria-label={`Remove ${asset.label}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Step 2: Compare Candidate File */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Step 2. Check a second test file against “{activeAsset?.label ?? 'None'}”
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Compare resized, watermarked, brightness-shifted, or unrelated harmless samples to see real Hamming distance.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={checkFileRef}
              type="file"
              accept="image/*,video/mp4,video/webm"
              onChange={handleCheckUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={checkBusy || !activeAsset}
              onClick={() => checkFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {checkBusy ? 'Comparing…' : 'Compare local file'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {HARMLESS_MEDIA_SAMPLES.map((spec) => (
            <button
              key={spec.key}
              type="button"
              disabled={checkBusy || !activeAsset}
              onClick={() => handleCheckSample(spec)}
              className="text-left p-3 rounded-md border border-[#E2E6EC] bg-[#F8FAFC] hover:border-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors disabled:opacity-50"
            >
              <div className="text-[11px] font-medium text-[#64748B]">{spec.category}</div>
              <div className="mt-1 text-xs font-semibold text-[#0F172A]">{spec.label}</div>
              <div className="mt-0.5 text-[11px] text-[#64748B] leading-snug">{spec.description}</div>
            </button>
          ))}
        </div>

        {checkError && <p className="text-xs font-medium text-[#B91C1C]">{checkError}</p>}

        {/* Comparison readout */}
        {comparison && candidateFp && activeAsset && (
          <div className="pt-5 border-t border-[#E2E6EC] grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div
                    className={`text-sm font-semibold ${
                      comparison.confidenceLabel === 'Strong match'
                        ? 'text-[#B91C1C]'
                        : comparison.confidenceLabel === 'Possible match'
                        ? 'text-[#B45309]'
                        : 'text-[#15803D]'
                    }`}
                  >
                    {comparison.confidenceLabel}
                  </div>
                  <h3 className="text-lg font-semibold text-[#0F172A] mt-0.5">
                    {comparison.similarityPercent}% estimated similarity
                  </h3>
                </div>
                <div className="text-right text-xs font-mono text-[#475569] tabular-nums">
                  <div>dHash dist: {comparison.hammingDHash}/64</div>
                  <div>aHash dist: {comparison.hammingAHash}/64</div>
                </div>
              </div>

              <p className="text-sm text-[#475569] leading-relaxed">{comparison.summary}</p>

              {/* Temporary preview + visual 8x8 fingerprint grids */}
              <div className="flex flex-wrap items-start gap-5 pt-2">
                <BitGrid hex={activeAsset.dHash} label="Registered dHash" />
                <BitGrid hex={candidateFp.dHash} label="Candidate dHash" />
                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-[#64748B]">Temporary candidate preview</div>
                  <img
                    src={candidateFp.previewDataUrl}
                    alt={`Temporary preview of ${candidateLabel}`}
                    className="h-20 w-auto rounded border border-[#CBD5E1] object-contain bg-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="text-xs font-mono text-[#64748B] space-y-1">
                <div>Registered: {activeAsset.dHash}</div>
                <div>Candidate:  {candidateFp.dHash}</div>
              </div>
            </div>

            {/* Step 3: Simulated re-upload sighting + editable takedown draft */}
            <div className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Step 3. Simulated sighting &amp; takedown draft
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Demo workflow only—does not scan or contact real platforms.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sim-platform" className="block text-xs font-medium text-[#475569] mb-1">
                    Simulated host label
                  </label>
                  <select
                    id="sim-platform"
                    value={simulatedPlatform}
                    onChange={(e) => {
                      setSimulatedPlatform(e.target.value);
                      setTakedownDraft(buildDraftText(activeAsset, candidateFp, comparison, e.target.value));
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                  >
                    <option value="Demo Community Media Board">Demo Community Media Board</option>
                    <option value="Simulated Video Host">Simulated Video Host</option>
                    <option value="Sandbox Social Feed">Sandbox Social Feed</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sighting-note" className="block text-xs font-medium text-[#475569] mb-1">
                    Optional note
                  </label>
                  <input
                    id="sighting-note"
                    type="text"
                    value={sightingNote}
                    onChange={(e) => setSightingNote(e.target.value)}
                    placeholder="e.g., Resized copy test"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#64748B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="takedown-draft" className="block text-xs font-medium text-[#475569] mb-1">
                  Editable takedown request draft
                </label>
                <textarea
                  id="takedown-draft"
                  rows={7}
                  value={takedownDraft}
                  onChange={(e) => setTakedownDraft(e.target.value)}
                  className="w-full p-2.5 text-xs font-mono leading-relaxed bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#15803D]">{savedSightingNotice}</span>
                <button
                  type="button"
                  onClick={handleLogSighting}
                  disabled={Boolean(savedSightingNotice)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md whitespace-nowrap disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {savedSightingNotice ? 'Logged to timeline' : 'Log simulated sighting'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
