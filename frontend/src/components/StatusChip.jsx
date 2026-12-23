const TONE = {
  DRAFT: 'neutral', ON_HOLD: 'wait', PAID: 'wait', TICKETED: 'good', NEEDS_ACTION: 'bad',
  CANCEL_REQUESTED: 'wait', CANCELLED: 'neutral', EXPIRED: 'neutral',
};

export default function StatusChip({ status, label }) {
  return <span className={`chip chip-${TONE[status]}`}>{label}</span>;
}
