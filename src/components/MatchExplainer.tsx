import React from 'react';
import { Info, CheckCircle2, AlertTriangle, HelpCircle } from 'lucide-react';
import { MatchResult } from '../types';
import { COPY } from '../config/copy';

interface MatchExplainerProps {
  result: MatchResult;
}

const TIER_LABEL: Record<MatchResult['explanation']['tier'], string> = {
  exact: 'Exact batch match',
  'ocr-normalised': 'OCR-normalised match (confusion map)',
  'near-match': 'Near match (confusion-pair substitutions only)',
  none: 'No batch match in dataset',
};

export const MatchExplainer: React.FC<MatchExplainerProps> = ({ result }) => {
  const { explanation } = result;
  const prodPct = Math.round(explanation.productSimilarity * 100);
  const mfrPct = Math.round(explanation.manufacturerSimilarity * 100);

  return (
    <section className="card stack-md" aria-labelledby="how-we-matched-heading">
      <div className="row-between">
        <div className="row-wrap">
          <HelpCircle size={20} style={{ color: 'var(--primary)' }} aria-hidden="true" />
          <h3 id="how-we-matched-heading" style={{ fontSize: 'var(--text-h3)' }}>
            How we matched this
          </h3>
        </div>
        <span className="badge badge-neutral">{TIER_LABEL[explanation.tier]}</span>
      </div>

      <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>
        {explanation.reason}
      </p>

      {/* Character-by-character comparison tiles */}
      {explanation.tiles.length > 0 && (
        <div className="stack-sm">
          <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Character comparison (normalised with uppercase &amp; spaces/hyphens stripped)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }} role="list" aria-label="Batch character comparison">
            {explanation.tiles.map((tile) => {
              const isSub = tile.kind === 'substituted';
              const isMismatch = tile.kind === 'mismatch';
              const bg = isSub
                ? 'var(--caution-amber-soft)'
                : isMismatch
                  ? 'var(--alert-red-soft)'
                  : tile.targetChar
                    ? 'var(--primary-soft)'
                    : 'var(--surface-subtle)';
              const border = isSub
                ? 'var(--caution-amber)'
                : isMismatch
                  ? 'var(--alert-red)'
                  : tile.targetChar
                    ? '#bcd4f0'
                    : 'var(--border)';
              const color = isSub
                ? 'var(--caution-amber-dark)'
                : isMismatch
                  ? 'var(--alert-red-dark)'
                  : 'var(--navy-900)';

              return (
                <div
                  key={tile.position}
                  role="listitem"
                  style={{
                    minWidth: 42,
                    padding: '0.35rem 0.45rem',
                    borderRadius: 10,
                    background: bg,
                    border: `1.5px solid ${border}`,
                    textAlign: 'center',
                    color,
                  }}
                >
                  <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                    {tile.inputChar}
                  </div>
                  {tile.targetChar && (
                    <div
                      className="font-mono"
                      style={{
                        fontSize: '0.78rem',
                        color: isSub ? 'var(--caution-amber-dark)' : 'var(--muted)',
                      }}
                    >
                      {isSub ? `→ ${tile.targetChar}` : `= ${tile.targetChar}`}
                    </div>
                  )}
                  <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>#{tile.position}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Substitutions list */}
      {explanation.substitutions.length > 0 && (
        <div
          className="status-banner status-banner-caution"
          style={{ padding: '0.85rem 1rem', gap: '0.4rem' }}
        >
          <div className="row-wrap" style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
            <AlertTriangle size={16} aria-hidden="true" />
            <span>Substitutions detected (confusion list: 0/O, 1/I/L, 5/S, 8/B, 2/Z only)</span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: 'var(--text-sm)' }}>
            {explanation.substitutions.map((s) => (
              <li key={`${s.position}-${s.from}`} className="font-mono">
                {s.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Product & manufacturer verification scores */}
      {explanation.targetBatchRaw && (
        <div className="grid-2" style={{ gap: '0.75rem' }}>
          <div
            style={{
              padding: '0.8rem 0.9rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              background: 'var(--surface-subtle)',
            }}
          >
            <div className="row-between" style={{ fontSize: 'var(--text-sm)' }}>
              <strong>Product agreement</strong>
              <span className="font-mono" style={{ fontWeight: 700 }}>
                {prodPct}%
              </span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 99,
                background: 'var(--border)',
                marginTop: '0.45rem',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${prodPct}%`,
                  height: '100%',
                  background: explanation.productAgreed ? 'var(--primary)' : 'var(--muted)',
                  borderRadius: 99,
                }}
              />
            </div>
            <div
              className="row-wrap"
              style={{ marginTop: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}
            >
              {explanation.productAgreed ? (
                <>
                  <CheckCircle2 size={14} style={{ color: 'var(--primary)' }} aria-hidden="true" />
                  <span>Product matches alert record</span>
                </>
              ) : (
                <>
                  <Info size={14} style={{ color: 'var(--muted)' }} aria-hidden="true" />
                  <span>Not confirmed by product name</span>
                </>
              )}
            </div>
          </div>

          <div
            style={{
              padding: '0.8rem 0.9rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              background: 'var(--surface-subtle)',
            }}
          >
            <div className="row-between" style={{ fontSize: 'var(--text-sm)' }}>
              <strong>Manufacturer agreement</strong>
              <span className="font-mono" style={{ fontWeight: 700 }}>
                {mfrPct}%
              </span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 99,
                background: 'var(--border)',
                marginTop: '0.45rem',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${mfrPct}%`,
                  height: '100%',
                  background: explanation.manufacturerAgreed ? 'var(--primary)' : 'var(--muted)',
                  borderRadius: 99,
                }}
              />
            </div>
            <div
              className="row-wrap"
              style={{ marginTop: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}
            >
              {explanation.manufacturerAgreed ? (
                <>
                  <CheckCircle2 size={14} style={{ color: 'var(--primary)' }} aria-hidden="true" />
                  <span>Manufacturer matches alert record</span>
                </>
              ) : (
                <>
                  <Info size={14} style={{ color: 'var(--muted)' }} aria-hidden="true" />
                  <span>Not confirmed by manufacturer</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="row-wrap" style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
        <span className="badge badge-demo-light">{COPY.demoBadge}</span>
        <span>{COPY.notOfficialNote}</span>
        <span>· Source: {COPY.sourceField}</span>
      </div>
    </section>
  );
};

