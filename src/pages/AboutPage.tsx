import React from 'react';
import { Shield, Lock, Cpu, AlertTriangle, FlaskConical, Info } from 'lucide-react';
import { COPY } from '../config/copy';
import { SafetyNote } from '../components/SafetyNote';

export const AboutPage: React.FC = () => {
  return (
    <div className="stack-lg animate-fade-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">About &amp; Safety</h1>
          <p className="page-subtitle">
            How BatchGuard checks medicine batches, protects your privacy, and prevents false certainty.
          </p>
        </div>
        <span className="badge badge-demo-light">
          <FlaskConical size={14} /> {COPY.demoBadge}
        </span>
      </div>

      <section className="card stack-md">
        <div className="row-wrap">
          <Lock size={22} style={{ color: 'var(--teal-text)' }} />
          <h2 style={{ fontSize: 'var(--text-h2)' }}>{COPY.privacyStatement}</h2>
        </div>
        <p style={{ color: 'var(--text-secondary)' }}>
          BatchGuard runs 100% in your browser with no backend server, no account, and no cloud uploads. Photos scanned for OCR are preprocessed on a local canvas and read using a self-hosted Tesseract.js engine stored inside the app. Your saved Medicine Cabinet and alert snapshots stay in your browser&apos;s IndexedDB storage.
        </p>
      </section>

      <section className="card stack-md">
        <div className="row-wrap">
          <Cpu size={22} style={{ color: 'var(--primary)' }} />
          <h2 style={{ fontSize: 'var(--text-h2)' }}>How our matching engine works</h2>
        </div>
        <div className="grid-3">
          <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-subtle)', border: '1px solid var(--border)' }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>1. Exact match + confirmation</div>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
              Batch numbers are uppercased with spaces and hyphens stripped. A confirmed <strong>ALERT FOUND</strong> requires an exact batch match <em>plus</em> product or manufacturer agreement.
            </p>
          </div>
          <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-subtle)', border: '1px solid var(--border)' }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>2. Strict OCR confusion pairs</div>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
              Only explicit look-alike pairs (<span className="font-mono">0/O, 1/I/L, 5/S, 8/B, 2/Z</span>) qualify as OCR-normalised or near-matches. Generic edit distance is never used.
            </p>
          </div>
          <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-subtle)', border: '1px solid var(--border)' }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>3. No false certainty</div>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
              Near-matches never display as confirmed alerts — they show <em>&ldquo;{COPY.possibleMatchBanner}&rdquo;</em>. Unmatched medicines use neutral blue styling and are never labelled &ldquo;safe&rdquo;.
            </p>
          </div>
        </div>
      </section>

      <section className="card stack-md">
        <div className="row-wrap">
          <AlertTriangle size={22} style={{ color: 'var(--caution-amber)' }} />
          <h2 style={{ fontSize: 'var(--text-h2)' }}>Disclaimers &amp; sample data notice</h2>
        </div>
        <ul style={{ margin: 0, paddingLeft: '1.2rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: 'var(--text-sm)' }}>
          <li>
            <strong>{COPY.demoBadge}:</strong> All bundled alert snapshots (25 Nov 2026 &amp; Dec 2026) and demo strips use fictional manufacturer names and records. They are <strong>{COPY.notOfficialNote}</strong>.
          </li>
          <li>
            <strong>Source field:</strong> Every bundled record specifies <span className="font-mono">&ldquo;{COPY.sourceField}&rdquo;</span>.
          </li>
          <li>
            <strong>OCR accuracy:</strong> Lighting, reflections on metallic foil, curved strips, and dot-matrix inkjet printing can introduce OCR errors. Always visually review extracted characters before checking.
          </li>
          <li>
            <strong>Medical advice:</strong> BatchGuard is an informational batch-screening prototype, not a diagnostic or medical device.
          </li>
        </ul>
        <SafetyNote />
      </section>

      <section className="card row-between">
        <div className="row-wrap">
          <Shield size={20} style={{ color: 'var(--primary)' }} />
          <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
            Built for the Zyntrix Protocol-03 Hackathon · Google Antigravity assisted development.
          </span>
        </div>
        <span className="row-wrap" style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
          <Info size={16} /> Built by Zyntrix
        </span>
      </section>
    </div>
  );
};

