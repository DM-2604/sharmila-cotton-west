import { Link } from 'react-router-dom';
import { useApi } from '../../lib/useApi.js';
import { inr, inrShort, int } from '../../lib/format.js';
import Icon from '../../components/Icon.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { biLabel } from '../../lib/text.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function last12(monthly) {
  const map = Object.fromEntries((monthly || []).map(m => [m.month, m]));
  const now = new Date(Date.now() + 330 * 60000);
  const out = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    out.push({ key, label: MONTHS[d.getUTCMonth()], year: d.getUTCFullYear(), total: map[key]?.total || 0, bills: map[key]?.bills || 0 });
  }
  return out;
}

function BarChart({ data }) {
  const W = 640, H = 240, pad = { l: 56, r: 10, t: 14, b: 30 };
  const max = Math.max(1, ...data.map(d => d.total));
  const step = (W - pad.l - pad.r) / data.length;
  const ticks = [0, 0.5, 1].map(f => f * max);
  const y = v => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sales by month for the last 12 months">
        {ticks.map(t => <g key={t}><line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#E3DCCB" /><text x={pad.l - 8} y={y(t) + 4} textAnchor="end">{inrShort(t)}</text></g>)}
        {data.map((d, i) => {
          const h = (H - pad.t - pad.b) * d.total / max;
          return (
            <g key={d.key}>
              <rect className="bar" x={pad.l + i * step + step * 0.18} y={y(d.total)} width={step * 0.64} height={Math.max(h, d.total ? 2 : 0)} rx="4">
                <title>{`${d.label} ${d.year}: ${inr(d.total)} (${d.bills} bills)`}</title>
              </rect>
              <text x={pad.l + i * step + step / 2} y={H - 10} textAnchor="middle">{d.label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Dashboard() {
  usePortalTitle('Dashboard');
  const { data, error, loading } = useApi('/api/dashboard');
  if (loading && !data) return <div className="spinner" role="status" aria-label="Loading" />;
  if (error) return <div className="alert alert-error">{error.message}</div>;
  const d = data;
  return (
    <>
      <div className="page-title"><h1>Dashboard</h1><div className="actions"><Link className="btn btn-primary" to="/portal/bills/new"><Icon name="plus" size={18} /> New bill</Link></div></div>
      {d.pending_eway_over_50k > 0 && (
        <div className="alert alert-warn" style={{ marginBottom: 18, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Icon name="alert" /> <b>{d.pending_eway_over_50k} bill{d.pending_eway_over_50k > 1 ? 's' : ''} of ₹50,000 or more without an e-way bill.</b>
          <Link to="/portal/bills?eway=no&min=50000&status=final">Review them</Link>
        </div>
      )}
      <div className="stats">
        <div className="stat"><div className="lbl">Today</div><div className="val">{inr(d.today.total)}</div><div className="sub">{int(d.today.bills)} bills</div></div>
        <div className="stat gold"><div className="lbl">This month</div><div className="val">{inr(d.month.total)}</div><div className="sub">{int(d.month.bills)} bills</div></div>
        <div className="stat leaf"><div className="lbl">All time</div><div className="val">{inr(d.all_time.total)}</div><div className="sub">{int(d.all_time.bills)} bills</div></div>
        <div className="stat rose"><div className="lbl">Unpaid / partly paid</div><div className="val">{inr(d.all_time.unpaid)}</div><div className="sub"><Link to="/portal/bills?payment_status=unpaid">View unpaid</Link></div></div>
      </div>
      <div className="dash-grid">
        <div className="card"><h2>Last 12 months</h2><BarChart data={last12(d.monthly)} /></div>
        <div className="card">
          <h2>Top parties</h2>
          {d.top_parties.length ? (
            <table className="tbl"><thead><tr><th>Party</th><th className="num">Bills</th><th className="num">Total</th></tr></thead>
              <tbody>{d.top_parties.map(p => <tr key={p.party_name}><td><span className="one-line" title={biLabel(p.party_name_gu, p.party_name)}>{biLabel(p.party_name_gu, p.party_name)}</span></td><td className="num">{p.bills}</td><td className="num">{inr(p.total)}</td></tr>)}</tbody></table>
          ) : <p className="muted">No bills yet.</p>}
        </div>
      </div>
    </>
  );
}
