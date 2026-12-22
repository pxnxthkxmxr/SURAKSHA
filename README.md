# SURAKSHA AI — Hackathon Prototype

A clean, local-first prototype of **SURAKSHA AI**, a unified digital safety and cybercrime response platform scoped to the Phase 1 MVP boundaries. Built for reliable live hackathon demos with zero paid APIs, zero external database dependencies, and honest distinction between real local computation and simulated workflows.

## Stack choice (and why)

- **React 19 + TypeScript + Vite + Tailwind CSS v4**: Fast startup, clean modular components, zero backend setup required for a judge demo.
- **Firebase Auth (Google Sign-In) & Firestore**: Optional user login storing each signed-in user's private profile, incidents, perceptual hashes, and append-only SHA-256 event history. Guest Demo Mode remains fully usable locally without signing in.
- **Browser Web Crypto API (`crypto.subtle.digest`)**: Computes genuine SHA-256 hashes for the tamper-evident event chain directly in the browser.
- **HTML5 Canvas API**: Generates synthetic harmless demo screenshots/test media and computes real 64-bit perceptual fingerprints (**dHash** + **aHash**) locally in memory without storing or uploading original media.
- **`localStorage`**: Persists Guest Demo Mode records locally across reloads, paired with a one-click **Reset demo data** button.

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

## Report & Escalate (Simulated flow & production design)

All three modules (**FraudSOS**, **Privacy Protection**, and **AI Security**) share a single **Report & Escalate** workflow available inside every incident's **Report & Escalate** tab and in the dedicated sidebar hub:

- **3 seeded example reports**:
  1. **Suspicious UPI/payment scam** (`SRK-2026-0101`, status: *Ready for review*, destination: *Bank / Payment Provider Fraud Desk (Demo)*).
  2. **Non-consensual content report** (`SRK-2026-0102`, harmless synthetic poster metadata only—no intimate/sensitive media, status: *Follow-up needed*, ref `DEMO-RPT-2026-3094`).
  3. **Malicious AI prompt incident** (`SRK-2026-0103`, status: *Acknowledged*, ref `DEMO-RPT-2026-1842`).
- **Simulated behavior only**: Every destination is a generic mock category with zero invented email addresses, phone numbers, API endpoints, or official reporting procedures. Every submission requires explicit confirmation in a modal, returns a demo reference number (e.g., `DEMO-RPT-2026-XXXX`), logs to the SHA-256 event history, and is labeled **“Demo only — not sent externally.”**
- **What would be required for real integrations**:
  1. Administrator-configured, verified official APIs or authorized email relays (kept disabled until verified).
  2. Server-side least-privilege credentials stored in secrets—never exposed to browser code.
  3. Mandatory human review showing the exact destination, full message text, evidence manifest, and flagged sensitive fields before each individual submission—never sending automatically in the background.
  4. Minimal personal-data retention (recording delivery status and reference IDs without storing unnecessary sensitive content or raw media).
  5. Fallback export (`.txt` / `.json`) and plain official-channel instructions whenever no verified integration is configured.

## What is real, simulated, and limited

| Capability | Status | Details |
| :--- | :--- | :--- |
| SHA-256 hash chain | Real (local) | Genuine Web Crypto SHA-256 digest linking each event to the previous hash. Does **not** prove legal evidence authenticity. |
| Perceptual image / video-frame hashing | Real (local) | Real 64-bit dHash & aHash computed locally via Canvas. Short videos fingerprint one decoded frame. Original files are **never** uploaded or persisted. |
| FraudSOS rule engine & draft builder | Real (local) | Transparent pattern matching, entity extraction, interactive checklist, and editable `.txt` complaint export. Risk score is a demo indicator, **not** proof of fraud. |
| Multilingual prompt-injection detector | Limited | Rule-based detector covering common English, Hindi, Kannada, and Hinglish attack cues. Can miss novel, paraphrased, or encoded attacks and can trigger false positives. |
| Screenshot OCR | Limited | Supplied synthetic screenshots load companion text locally. Arbitrary uploaded screenshots show a temporary local preview with a clear manual text-entry fallback. |
| Report & Escalate submission & follow-ups | Simulated | No emails, APIs, banks, platforms, or government agencies are contacted. Submissions return demo reference numbers and are clearly labeled *“Demo only — not sent externally.”* |
| Takedown tracking & platform scanning | Simulated | Zero real platforms are scanned or notified. Status updates are local simulations and do **not** remove real content. |
| Persistence | Real (local / optional cloud) | Guest Demo Mode uses `localStorage`; optional Google Sign-In stores each user's private records in Firestore under owner-isolated security rules. |
