import { Link } from 'react-router-dom';
import { useApi } from '../../lib/useApi.js';
import { inr, inrShort, int, date, todayIso } from '../../lib/format.js';
import Icon from '../../components/Icon.jsx';
import { useAuth } from '../../components/AuthContext.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { biLabel } from '../../lib/text.js';
import { StatusBadge, PayBadge, openPath } from './badges.jsx';
import { Avatar, Empty, Loading } from './ui.jsx';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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

function greeting() {
  const h = new Date(Date.now() + 330 * 60000).getUTCHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function BarChart({ data }) {
  const W = 720, H = 260, pad = { l: 54, r: 6, t: 26, b: 30 };
  const max = Math.max(1, ...data.map(d => d.total));
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  const step = (W - pad.l - pad.r) / data.length;
  const ih = H - pad.t - pad.b;
  const y = v => pad.t + ih * (1 - v / nice);
  const bw = Math.min(38, step * 0.62);
  const last = data.length - 1;
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sales by month for the last 12 months">
        <defs>
          <linearGradient id="barGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#3F7D6B" /><stop offset="1" stopColor="#D9A85B" /></linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map(f => (
          <g key={f}><line className="grid" x1={pad.l} x2={W - pad.r} y1={y(f * nice)} y2={y(f * nice)} />
            <text className="ax" x={pad.l - 10} y={y(f * nice) + 4} textAnchor="end">{f === 0 ? '0' : inrShort(f * nice).replace('₹', '')}</text></g>
        ))}
        {data.map((d, i) => {
          const h = ih * d.total / nice;
          const x = pad.l + i * step + (step - bw) / 2;
          return (
            <g key={d.key}>
              <rect className="bar ghost" x={x} y={pad.t} width={bw} height={ih} rx={Math.min(12, bw / 2.6)} />
              {d.total > 0 && (
                <rect className={`bar ${i === last ? 'cur' : ''}`} style={{ '--i': i }} x={x} y={y(d.total)} width={bw} height={Math.max(h, 6)} rx={Math.min(12, bw / 2.6)}>
                  <title>{`${d.label} ${d.year}: ${inr(d.total)} (${d.bills} bills)`}</title>
                </rect>
              )}
              {i === last && d.total > 0 && <text className="tip" x={x + bw / 2} y={y(d.total) - 9} textAnchor="middle">{inrShort(d.total)}</text>}
              <text className={`ax ${i === last ? 'cur' : ''}`} x={x + bw / 2} y={H - 8} textAnchor="middle">{d.label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Stat({ label, value, sub, icon, tone, hl, to }) {
  const C = to ? Link : 'div';
  return (
    <C className={`stat ${hl ? 'hl' : ''}`} {...(to ? { to } : {})}>
      <div className="top"><span className="lbl">{label}</span><span className={`ic ${tone || ''}`}><Icon name={icon} size={18} /></span></div>
      <div className="val" title={value}>{value}</div>
      <div className="sub">{sub}</div>
    </C>
  );
}

export default function Dashboard() {
  usePortalTitle('Dashboard');
  const { user } = useAuth();
  const { data, error, loading } = useApi('/api/dashboard');
  const recent = useApi('/api/bills', { query: { limit: 6 } });
  const today = todayIso();
  const dow = DAYS[new Date(today + 'T00:00:00Z').getUTCDay()];
  const head = (
    <div className="greet">
      <div>
        <h1>{greeting()}, {(user?.name || 'there').split(' ')[0]}</h1>
        <div className="date"><Icon name="calendar" size={16} />{dow}, {date(today)}</div>
      </div>
      <div className="ph-actions">
        <Link className="btn btn-ghost" to="/portal/bills"><Icon name="bill" size={18} /> All bills</Link>
        <Link className="btn btn-primary" to="/portal/bills/new"><Icon name="plus" size={18} /> New bill</Link>
      </div>
    </div>
  );
  if (loading && !data) return <>{head}<Loading /></>;
  if (error) return <>{head}<div className="alert alert-error">{error.message}</div></>;
  const d = data;
  const months = last12(d.monthly);
  const cur = months[11].total, prev = months[10].total;
  const delta = prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null;
  const yearTotal = months.reduce((s, m) => s + m.total, 0);
  const topMax = Math.max(1, ...d.top_parties.map(p => p.total));
  const bills = recent.data?.items || [];

  return (
    <>
      {head}
      {d.pending_eway_over_50k > 0 && (
        <div className="ewb-alert" role="status">
          <span className="ic"><Icon name="truck" size={20} /></span>
          <div className="tx"><b>{d.pending_eway_over_50k} bill{d.pending_eway_over_50k > 1 ? 's' : ''} of ₹50,000 or more without an e-way bill</b>
            <span>An e-way bill is needed before these goods move.</span></div>
          <Link className="btn btn-ghost btn-sm" to="/portal/bills?eway=no&min=50000&status=final">Review now <Icon name="arrow" size={16} /></Link>
        </div>
      )}

      <div className="stats">
        <Stat hl label="Today's sales" value={inr(d.today.total)} icon="rupee" sub={<>{int(d.today.bills)} bill{d.today.bills === 1 ? '' : 's'} today</>} />
        <Stat label="This month" value={inr(d.month.total)} icon="calendar" sub={<>{int(d.month.bills)} bills{delta !== null && <span className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}% vs last month</span>}</>} />
        <Stat label="All time" value={inr(d.all_time.total)} icon="chart" tone="leaf" sub={<>{int(d.all_time.bills)} bills</>} />
        <Stat label="Unpaid" value={inr(d.all_time.unpaid)} icon="wallet" tone="rose" to="/portal/bills?payment_status=unpaid" sub={<>Unpaid &amp; partly paid · View <Icon name="arrow" size={13} /></>} />
        <Stat label="E-way pending" value={int(d.pending_eway_over_50k)} icon="truck" tone="sand" to="/portal/bills?eway=no&min=50000&status=final" sub={<>Bills ≥ ₹50,000</>} />
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="chart-head">
            <div><h2 style={{ marginBottom: 4 }}>Monthly sales</h2><div className="big">{inr(yearTotal)}</div><div className="muted" style={{ fontSize: '.8rem' }}>Last 12 months, excluding cancelled bills</div></div>
            <div className="chart-legend"><span><i />Previous months</span><span><i className="cur" />{months[11].label} {months[11].year}</span></div>
          </div>
          {yearTotal > 0 ? <BarChart data={months} />
            : <Empty icon="chart" title="No sales yet" compact action={<Link className="btn btn-primary btn-sm" to="/portal/bills/new"><Icon name="plus" size={16} /> Create the first bill</Link>}>The chart fills in as soon as bills are saved.</Empty>}
        </section>
        <section className="card">
          <div className="card-title"><h2>Top customers</h2><Link className="link-more" to="/portal/parties">All <Icon name="arrow" size={14} /></Link></div>
          {d.top_parties.length ? (
            <div className="top-list">
              {d.top_parties.map((p, i) => (
                <Link key={p.party_name} className="top-row" to={`/portal/bills?q=${encodeURIComponent(p.party_name)}`}>
                  <Avatar name={p.party_name} tone={i + 1} />
                  <div style={{ minWidth: 0 }}>
                    <div className="nm" title={biLabel(p.party_name_gu, p.party_name)}>{biLabel(p.party_name_gu, p.party_name)}</div>
                    <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(4, (p.total / topMax) * 100)}%` }} /></div>
                  </div>
                  <div><div className="amt">{inrShort(p.total)}</div><div className="meta" style={{ textAlign: 'right' }}>{p.bills} bill{p.bills === 1 ? '' : 's'}</div></div>
                </Link>
              ))}
            </div>
          ) : <Empty icon="users" title="No customers billed yet" compact>Your best customers will show up here.</Empty>}
        </section>
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="card-title"><h2>Recent bills</h2><Link className="link-more" to="/portal/bills">View all <Icon name="arrow" size={14} /></Link></div>
          {recent.loading && !recent.data ? <Loading />
            : !bills.length ? <Empty icon="bill" title="No bills yet" action={<Link className="btn btn-primary btn-sm" to="/portal/bills/new"><Icon name="plus" size={16} /> New bill</Link>}>Bills you create on the website or the mobile app appear here.</Empty>
            : (
              <div className="recent">
                {bills.map((b, i) => (
                  <Link key={b.id} className="recent-row" to={openPath(b)}>
                    <Avatar name={b.party_name} tone={i + 1} />
                    <div style={{ minWidth: 0 }}>
                      <div className="nm" title={biLabel(b.party_name_gu, b.party_name)}>{biLabel(b.party_name_gu, b.party_name)}</div>
                      <div className="meta"><span>{b.bill_no}</span><span>·</span><span>{date(b.bill_date)}</span>{b.source === 'app' && <span className="tag-mini">App</span>}</div>
                    </div>
                    <div className="right"><span className="amt">{inr(b.total)}</span>
                      <span style={{ display: 'flex', gap: 4 }}>{b.status !== 'final' && <StatusBadge s={b.status} />}<PayBadge s={b.payment_status} /></span></div>
                  </Link>
                ))}
              </div>
            )}
        </section>
        <section className="card">
          <div className="card-title"><h2>Quick actions</h2></div>
          <div className="quick">
            <Link className="primary" to="/portal/bills/new"><span className="qi"><Icon name="plus" size={19} /></span><b>New bill</b><small>GST or plain invoice</small></Link>
            <Link to="/portal/parties?new=1"><span className="qi"><Icon name="users" size={19} /></span><b>Add customer</b><small>Gujarati · English</small></Link>
            <Link to="/portal/products?new=1"><span className="qi"><Icon name="box" size={19} /></span><b>Add product</b><small>Rate, HSN, GST</small></Link>
            <Link to="/portal/bills?payment_status=unpaid"><span className="qi"><Icon name="wallet" size={19} /></span><b>Unpaid bills</b><small>Follow up payments</small></Link>
            <Link to="/portal/bills?status=draft"><span className="qi"><Icon name="edit" size={19} /></span><b>Drafts</b><small>Finish and finalise</small></Link>
            <Link to="/portal/inquiries"><span className="qi"><Icon name="inbox" size={19} /></span><b>Enquiries</b><small>From the website</small></Link>
          </div>
        </section>
      </div>
    </>
  );
}
