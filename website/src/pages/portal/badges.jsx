// Status badges (one palette for the whole portal) and the shared "where does a bill open" rule.
export const StatusBadge = ({ s }) => (
  <span className={`badge pb ${s === 'final' ? 'pb-sage' : s === 'cancelled' ? 'pb-rose' : 'pb-grey'}`}>{s === 'final' ? 'Final' : s === 'cancelled' ? 'Cancelled' : 'Draft'}</span>
);
export const PayBadge = ({ s }) => (
  <span className={`badge pb ${s === 'paid' ? 'pb-leaf' : s === 'partial' ? 'pb-sand' : 'pb-rose'}`}>{s === 'paid' ? 'Paid' : s === 'partial' ? 'Partial' : 'Unpaid'}</span>
);
export const EwbBadge = ({ s, no }) => s === 'generated' ? <span className="badge pb pb-leaf" title={no}>EWB ✓</span>
  : s === 'json_exported' ? <span className="badge pb pb-sand">JSON exported</span>
  : s === 'cancelled' ? <span className="badge pb pb-rose">EWB cancelled</span>
  : <span className="badge pb pb-none">None</span>;

export const isLocked = b => b.status === 'cancelled' || b.eway_status === 'generated';
// Clicking a bill opens its form (edit). Locked bills open the bill view instead.
export const openPath = b => (isLocked(b) ? `/portal/bills/${b.id}` : `/portal/bills/${b.id}/edit`);
