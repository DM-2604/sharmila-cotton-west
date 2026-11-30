export const StatusBadge = ({ s }) => <span className={`badge ${s === 'final' ? 'badge-indigo' : s === 'cancelled' ? 'badge-rose' : ''}`}>{s === 'final' ? 'Final' : s === 'cancelled' ? 'Cancelled' : 'Draft'}</span>;
export const PayBadge = ({ s }) => <span className={`badge ${s === 'paid' ? 'badge-leaf' : s === 'partial' ? 'badge-gold' : 'badge-rose'}`}>{s === 'paid' ? 'Paid' : s === 'partial' ? 'Partial' : 'Unpaid'}</span>;
export const EwbBadge = ({ s, no }) => s === 'generated' ? <span className="badge badge-leaf" title={no}>EWB ✓</span>
  : s === 'json_exported' ? <span className="badge badge-gold">JSON exported</span> : s === 'cancelled' ? <span className="badge badge-rose">EWB cancelled</span> : <span className="badge">None</span>;
