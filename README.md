# BatchGuard — Medicine Batch Quality Alert Monitor

> **Status:** Demo / Sample Data Prototype — **Not an official CDSCO notification.**
> **Live URL:** Pending deployment (configure Vercel or enable GitHub Pages in repo settings)
> **Repository:** https://github.com/reshma-kn1805/zyntrix-protocol03-round2

## What It Does

Official CDSCO quality alerts (NSQ and spurious drugs) can appear after medicines have already been sold. **BatchGuard** helps households and neighbourhood chemists check individual medicine strips and stock invoices against dated alert datasets — completely privately, offline-capable, and without sending photos to any server.

Core workflow: **Scan → Review (edit OCR) → Match → Result → Save to Cabinet → Recheck on Dataset Update**.

## Features

- **Self-Hosted Offline OCR (Tesseract.js):** Worker, WASM core, and English language data are self-hosted under `/public/tesseract` so OCR works with no CDN or network.
- **Multiple Capture Modes:** Live camera with cyan scanning guide frame (HTTPS), file upload with drag & drop, manual entry, and 3 bundled demo strips (`PCM24117`, `AMX25009`, `MET24088`).
- **Safe Matching Engine (Pure TypeScript, Vitest-tested):**
  - Normalises batch numbers (uppercase, strips spaces and hyphens).
  - Enforces explicit OCR confusion-pair substitutions only (`0/O`, `1/I/L`, `5/S`, `8/B`, `2/Z`) — never generic edit distance.
  - A confirmed `ALERT_FOUND` requires an exact batch match **plus** product or manufacturer agreement.
  - Near-matches **never** display as confirmed alerts — they show `"Possible match — verify with your pharmacist"`.
  - Unmatched medicines use neutral blue information styling and are **never** described as "safe".
- **Personal Medicine Cabinet (IndexedDB):** Saves thumbnails, batch numbers, expiry chips (`Expired` / `Expiring within 90 days`), retroactive monitoring timeline (`Saved → Alert published → Flagged on recheck`), and automatic rechecking on dataset updates.
- **Alerts Centre:** Snapshot bar, NSQ/Spurious filters, searchable records, version history, JSON/CSV schema-validated import, one-click Dec 2026 sample update with diff summary, and optional configurable URL update check.
- **Chemist Mode:** CSV invoice drop zone, template download, column mapping, flagged-first table (responsive stacked cards on mobile) with severity bars, KPI tiles, flagged CSV export, and print-friendly Stock Review Report.
- **Judge Tour:** Floating button with one-click guided steps for all four demo scenarios using the real matching engine.
- **PWA & Responsive Design:** Mobile-first across `360`, `390`, `480`, `768`, `1024`, `1280`, `1440`, and `1920` px widths.

## How to Run Locally

```bash
npm install
npm run test       # Run Vitest unit tests (matching engine, parser, dates)
npm run build      # TypeScript check + production build to dist/
npm run dev        # Start local dev server
```

To regenerate self-hosted Tesseract assets or demo strips:

```bash
npm run copy:tesseract
powershell -ExecutionPolicy Bypass -File scripts/generate-demo-strips.ps1
```

## Demo Script (4 Exact Scenarios)

All four scenarios run through the real matching engine — nothing is hardcoded. You can also launch them from the floating **Judge Tour** button.

1. **Scenario 1 (`PCM24117`):**
   - Go to **Scan** → **Demo strips** → Run OCR on `PCM24117` (or enter manually with product *Paracetamol Tablets IP 500 mg*).
   - Result: **"Found in CDSCO NSQ list (Sep 2026)"** (red alert banner + Match Explainer + Demo badge).
2. **Scenario 2 (`AMX25009`):**
   - Scan `AMX25009` (*Amoxicillin Capsules IP 500 mg*).
   - Result: **"No matching alert in loaded dataset (as of 25 Nov 2026)."** (neutral blue info banner, never green).
3. **Scenario 3 (`MET24088` Retroactive Recheck):**
   - Scan `MET24088` (*Metformin Hydrochloride Tablets IP 500 mg*) under the **25 Nov 2026** snapshot → no match. Click **Save to Cabinet**.
   - Go to **CDSCO Alerts** → click **Load Dec 2026 sample update**.
   - Recheck automatically flags `MET24088` as **"Now flagged in CDSCO NSQ list"**, with a retroactive timeline in the cabinet detail drawer.
4. **Scenario 4 (Chemist Mode CSV):**
   - With the **Dec 2026** update loaded, open **Chemist Mode** → click **Load sample invoice (3 batches)** (or download & upload `public/sample-invoice.csv` containing `PCM24117`, `MET24088`, `VIT25001`).
   - Result KPI: **"2 flagged batches found"** (`PCM24117` and `MET24088` flagged first; `VIT25001` no match).

## Testing Steps

- Unit tests: `npm test` (32 tests covering dataset integrity, JSON/CSV loader validation, normalisation, confusion-pair-only near-matches, all 4 scenarios, label parser with real OCR output, and date validation).
- Type check & build: `npm run build` (strict TypeScript, zero errors).
- Manual checks: verify offline OCR (DevTools Network → Offline), invalid image upload, malformed CSV upload, camera permission denied fallback, and responsive layout from `360px` to `1920px`.

## Deployment

### Option A: Vercel (Recommended)
1. Import `https://github.com/reshma-kn1805/zyntrix-protocol03-round2` into Vercel.
2. Build command: `npm run build` · Output directory: `dist` (`vercel.json` is preconfigured).
3. Deploy and verify camera prompt over HTTPS.

### Option B: GitHub Pages
A preconfigured workflow exists at `.github/workflows/deploy.yml`. Enable **Settings → Pages → Source: GitHub Actions** on the repository.

## Tech Stack

React 18, TypeScript (strict), Vite, `vite-plugin-pwa`, Tesseract.js (self-hosted), IndexedDB (`idb`), PapaParse, React Router (`HashRouter`), Vitest, plain CSS with design tokens, `lucide-react`, self-hosted `@fontsource` fonts (Plus Jakarta Sans, Inter, JetBrains Mono).

## Limitations

- **Sample Data Only:** All alert datasets and demo strips are fictional entries labelled **Demo / Sample Data** — *not official CDSCO notifications*.
- **OCR Accuracy:** Shiny metallic foil, curved strips, glare, and dot-matrix print can cause misreads. Always verify extracted fields visually during Review.
- **Not Medical Advice:** No match does not mean a medicine is safe. Always consult a doctor or pharmacist before stopping any prescribed medicine.
- **Camera Requires HTTPS:** Live camera capture requires HTTPS in browsers; Upload, Manual entry, and Demo strips always work as fallbacks.

## AI Usage Disclosure

This project was built with **Google Antigravity** assistance (architecture planning, TypeScript/React implementation, self-hosted OCR integration, CSS design system, and automated Vitest unit tests), under the direction and review of the Zyntrix hackathon team.

