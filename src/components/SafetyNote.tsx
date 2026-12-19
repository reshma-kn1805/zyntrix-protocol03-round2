import React from 'react';
import { Info } from 'lucide-react';
import { COPY } from '../config/copy';

export const SafetyNote: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div className="safety-note" role="note" style={compact ? { padding: '0.65rem 0.85rem' } : undefined}>
      <Info size={17} style={{ color: 'var(--info-blue)', flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
      <span>{COPY.safetyDisclaimer}</span>
    </div>
  );
};

