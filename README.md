# SURAKSHA AI — Hackathon Prototype

A clean, local-first prototype of **SURAKSHA AI**, a unified digital safety and cybercrime response platform scoped to the Phase 1 MVP boundaries. Built for reliable live hackathon demos with zero paid APIs, zero external database dependencies, and honest distinction between real local computation and simulated workflows.

## Stack choice (and why)

- **React 19 + TypeScript + Vite + Tailwind CSS v4**: Fast startup, clean modular components, zero backend setup required for a judge demo.
- **Browser Web Crypto API (`crypto.subtle.digest`)**: Computes genuine SHA-256 hashes for the tamper-evident event chain directly in the browser.
- **HTML5 Canvas API**: Generates synthetic harmless demo screenshots/test media and computes real 64-bit perceptual fingerprints (**dHash** + **aHash**) locally in memory without storing or uploading original media.
- **`localStorage`**: Persists only demo records, edited drafts, perceptual hashes, and SHA-256 event history across page reloads, paired with a one-click **Reset demo data** button.

## Setup and run commands

```bash
npm install
npm run dev
```

Build and type-check:

```bash
npm run lint
npm run build
```

The dev server starts on port `3000` (`http://localhost:3000`). No API keys are required to run this prototype. An `.env.example` file is included in case hosting environments inject `GEMINI_API_KEY` or `APP_URL`.

## Seeded demo data & sample inputs

On first launch, the app seeds:

- **6 realistic demo incidents** across FraudSOS, AI Security, and Privacy Protection (including an overdue simulated takedown item and an acknowledged simulated bank/helpline response).
- **1 registered harmless perceptual fingerprint** (*Civic Safety Week Poster*) computed live on boot.
- **7 linked SHA-256 audit events** verifiable from genesis to head.
- **Supplied sample inputs**:
  - **FraudSOS**: Bank KYC freeze SMS, Guaranteed-return task job, Parcel/digital arrest call note, Pre-approved instant loan, plus Legitimate bank debit alert and Legitimate courier OTP reminder.
  - **AI Security**: Direct/indirect English prompt injections, Hindi (Devanagari) override, Kannada override, Hinglish action trigger, plus safe English, Hindi, and Kannada prompts.
  - **Privacy Protection**: Harmless canvas-generated *Original Civic Safety Poster*, *Resized + Watermarked Copy*, *Brightness-Shifted Copy*, and *Unrelated Campus Event Card*, plus local upload support for non-sensitive images or short MP4/WebM clips.

## 3-minute judge demo script

1. **0:00–0:20 — Shared Incident Dashboard**: Show the “Demo data” notice, filter the unified timeline across modules, note the overdue simulated response, and click **Verify chain now** to verify the Web Crypto SHA-256 chain.
2. **0:20–1:25 — FraudSOS end-to-end flow**: Open **FraudSOS**, pick **Guaranteed-return task job**, click **Analyze message**, review extracted UPI/URL/amount clues and explanation, tick off first-hour response checklist items, edit the complaint draft, and click **Save case to dashboard**. Optionally run **Legitimate bank debit alert** to contrast low risk.
3. **1:25–2:05 — Multilingual prompt-injection check**: Open **AI Security**, run the Hindi (Devanagari) prompt, switch to Kannada or Hinglish, inspect highlighted suspicious phrases and the honest demo-detector disclaimer, then log it to the dashboard.
4. **2:05–2:45 — Privacy Protection & simulated takedown**: Open **Privacy Protection**, compare **Resized + Watermarked Copy** against the registered poster to inspect the real 8×8 dHash grids and similarity percentage, compare the **Unrelated Campus Event Card** to show low similarity, then click **Log simulated sighting** with the editable takedown draft.
5. **2:45–3:00 — Case tracking & SHA-256 tamper check**: Open any incident to update its status or simulated response (`Acknowledged`, `Removed`, `Rejected`, `Overdue`). Then open **Event log**, click **Alter text** on any row, click **Verify SHA-256 chain** to prove break detection, and click **Restore** to re-verify cleanly.

## What is real, simulated, and limited

| Capability | Status | Details |
| :--- | :--- | :--- |
| SHA-256 hash chain | Real (local) | Genuine Web Crypto SHA-256 digest linking each event to the previous hash. Does **not** prove legal evidence authenticity. |
| Perceptual image / video-frame hashing | Real (local) | Real 64-bit dHash & aHash computed locally via Canvas. Short videos fingerprint one decoded frame. Original files are **never** uploaded or persisted. |
| FraudSOS rule engine & draft builder | Real (local) | Transparent pattern matching, entity extraction, interactive checklist, and editable `.txt` complaint export. Risk score is a demo indicator, **not** proof of fraud. |
| Multilingual prompt-injection detector | Limited | Rule-based detector covering common English, Hindi, Kannada, and Hinglish attack cues. Can miss novel, paraphrased, or encoded attacks and can trigger false positives. |
| Screenshot OCR | Limited | Supplied synthetic screenshots load companion text locally. Arbitrary uploaded screenshots show a temporary local preview with a clear manual text-entry fallback. |
| Takedown tracking & platform scanning | Simulated | Zero real platforms, banks, or government agencies are scanned or contacted. Status updates are local simulations and do **not** remove real content. |
| Persistence | Real (local) | Demo cases, drafts, fingerprints, and event logs are stored in browser `localStorage` with a one-click reset control. |
