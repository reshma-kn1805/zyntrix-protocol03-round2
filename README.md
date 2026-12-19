<div align="center">

# BatchGuard

**Scan. Verify. Stay Informed.**

Check medicine batches against dated CDSCO quality alert datasets, privately and offline.

[**Live demo**](https://batchguard-ruddy.vercel.app) · [**Source code**](https://github.com/reshma-kn1805/zyntrix-protocol03-round2)

Protocol 03 · Round 2 · Challenge CV-P03-007 · Team Zyntrix

</div>

---

## Overview

Official CDSCO quality alerts (NSQ and spurious drugs) can be published after a medicine has already been sold. Families and neighbourhood pharmacists find it hard to check individual batches against these lists.

BatchGuard lets you photograph a medicine strip, reads the batch number and dates on your device, checks them against a dated alert dataset, and keeps a personal Medicine Cabinet that is rechecked automatically whenever the alert data is updated. Pharmacists can screen a whole stock invoice in one step.

## Live demo

**https://batchguard-ruddy.vercel.app**

Tap the floating **Judge Tour** button to run the four demo scenarios in one click each.

## Features

| Area | What it does |
| --- | --- |
| **Scan** | Live camera with a guide frame, image upload with drag and drop, manual entry, or three bundled demo strips |
| **Offline OCR** | Tesseract.js with a self-hosted worker, engine and language data, so no photo leaves the device and it works without internet |
| **Review** | Edit every extracted field, with confidence chips and one-tap fixes for look-alike characters (0/O, 1/I/L, 5/S, 8/B, 2/Z) |
| **Matching engine** | Pure TypeScript, unit-tested. Exact, OCR-normalised and near matches, with a "How we matched this" explanation |
| **Medicine Cabinet** | Saved scans in IndexedDB with expiry chips, search, filters and a timeline: saved, alert published, flagged on recheck |
| **Alerts centre** | Dataset snapshot, NSQ and spurious filters, searchable records, version history, validated JSON or CSV import, one-click Dec 2026 sample update |
| **Chemist mode** | Import a CSV invoice, map columns, see flagged batches first, quantity at risk, export flagged CSV, print a stock review report |
| **PWA** | Installable and usable offline after the first load |

## How it works

```mermaid
flowchart LR
  A[Scan, upload or enter manually] --> B[On-device OCR]
  B --> C[Review and edit fields]
  C --> D[Matching engine]
  H[Chemist CSV invoice] --> D
  D --> E[Alert found / Possible match / No matching alert]
  E --> F[Save to Medicine Cabinet]
  F --> G[Auto-recheck when the alert dataset updates]
  D --> I[Flagged stock list]
```

**Result states**

| State | Meaning |
| --- | --- |
| Alert found | Exact batch match, confirmed by product or manufacturer |
| Possible match | Near match from a look-alike character swap. Verify with your pharmacist |
| No matching alert | Nothing in the loaded dataset. This does not mean the medicine is safe |

## Demo walkthrough

All scenarios run through the real matching engine. Nothing is hardcoded.

| # | Scenario | Steps | Expected result |
| --- | --- | --- | --- |
| 1 | Alert found | Scan, Demo strips, **PCM24117** | Found in CDSCO NSQ list (Sep 2026) |
| 2 | No match | Scan, Demo strips, **AMX25009** | No matching alert in loaded dataset (as of 25 Nov 2026). |
| 3 | Cabinet recheck | Scan **MET24088**, Save to Cabinet, then CDSCO Alerts, Load Dec 2026 sample update | Now flagged in CDSCO NSQ list |
| 4 | Chemist mode | With the Dec 2026 update loaded, Chemist Mode, Load sample invoice | 2 flagged batches found |

## Tech stack

| Layer | Tools |
| --- | --- |
| App | React 18, TypeScript (strict), Vite, React Router (HashRouter) |
| OCR | Tesseract.js, self-hosted assets |
| Storage | IndexedDB via `idb` |
| Data import | PapaParse for CSV |
| PWA | vite-plugin-pwa |
| Styling | Plain CSS with design tokens, lucide-react icons, self-hosted Plus Jakarta Sans, Inter and JetBrains Mono |
| Testing | Vitest |
| Hosting | Vercel |

## Project structure

```
src/
  components/   reusable UI
  pages/        Dashboard, Scan, Cabinet, Alerts, Chemist, About
  lib/          matching engine, label parser, dataset loader, OCR
  data/         demo alert datasets (v1 and v2)
  context/      app state
  config/       copy and settings
  styles/       design tokens and global styles
  types/        shared TypeScript types
public/         datasets, demo strips, sample invoice, self-hosted OCR assets
scripts/        asset helpers
```

## Getting started

Requires Node.js 18 or newer.

```bash
npm install
npm run dev        # start the dev server
npm run build      # type-check and build to dist/
npm test           # run the unit tests
```

## Testing

- 32 unit tests cover dataset integrity, import validation, batch normalisation, look-alike character matching, all four demo scenarios, the label parser and date checks.
- Offline OCR was verified on the three demo strips with the network disabled.

## Deployment

The app is deployed on Vercel and updates on every push to `main`. Build command `npm run build`, output directory `dist` (configured in `vercel.json`). Live camera capture needs HTTPS, which Vercel provides.

## Safety and data notice

> All alert records and demo strips are **fictional Demo / Sample Data**, not official CDSCO notifications.
> **No match does not mean a medicine is safe.** This is not medical advice. Consult a doctor or pharmacist before stopping any prescribed medicine.

## Built with AI assistance

This project was built with **Google Antigravity** assistance (architecture planning, TypeScript/React implementation, self-hosted OCR integration, CSS design system, and automated Vitest unit tests), under the direction and review of Team Zyntrix.
