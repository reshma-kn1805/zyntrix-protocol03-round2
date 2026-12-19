export const COPY = {
  demoBadge: 'Demo / Sample Data',
  notOfficialNote: 'Not an official CDSCO notification',
  sourceField: 'Demo dataset (modelled on CDSCO alerts)',
  safetyDisclaimer:
    'No match does not mean the medicine is safe. This is not medical advice. Consult a doctor or pharmacist before stopping any prescribed medicine.',
  privacyStatement: 'Private by design — your data stays on this device',
  noMatchExact: (snapshotLabel: string) =>
    `No matching alert in loaded dataset (as of ${snapshotLabel}).`,
  possibleMatchBanner: 'Possible match — verify with your pharmacist',
  lowConfidencePrompt: 'Please check these fields',
  recheckFlaggedTitle: 'Now flagged in CDSCO NSQ list',
  heroHeading: 'Scan. Check. Stay Informed.',
  heroSubheading:
    'Verify medicine strip batch numbers against CDSCO NSQ and spurious drug alert snapshots, keep a personal cabinet that rechecks automatically, and screen pharmacy stock invoices offline.',
  whatToDoNextHousehold: [
    'Do not stop a prescribed medicine without consulting a doctor or pharmacist.',
    'Keep the medicine strip and packaging safe for batch verification.',
    'Contact your pharmacist or prescribing doctor with the batch number shown above.',
    'If concerned about an adverse reaction, consult a qualified healthcare professional.',
  ],
  whatToDoNextChemist: [
    'Set the flagged batch aside for review immediately — separate it from dispensing shelves.',
    'Cross-check the batch number, product name, and manufacturer against the printed strip.',
    'Contact your distributor or supplier with the invoice reference for verification.',
    'Keep this Stock Review Report on file while awaiting official confirmation.',
  ],
} as const;

