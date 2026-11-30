// Dashboard.jsx — SCW Staff Portal
// Modern layout: greeting + date strip → KPI cards → revenue chart → recent bills + quick actions
import { Link } from 'react-router-dom';
import { useApi } from '../../lib/useApi.js';
import { inr, inrShort, int, date, todayIso } from '../../lib/format.js';
import Icon from '../../components/Icon.jsx';
import { useAuth } from '../../components/AuthContext.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { biLabel } from '../../lib/text.js';
import { StatusBadge, PayBadge, openPath } from './badges.jsx';
import { Avatar, Empty, Loading } from './ui.jsx';

// Dashboard tiles: whole rupees (full amount with paise in the tooltip); crores in short form so it always fits.
const kpiMoney = v => (Math.abs(Number(v) || 0) >= 1e7 ? inrShort(v) : '₹' + int(v));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function last12(monthly) {
  const map = Object.fromEntries((monthly || []).map(m => [m.month, m]));
  const now = new Date(Date.now() + 330 * 60000);
  const out = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    out.push({
      key, label: MONTHS[d.getUTCMonth()],
      year: d.getUTCFullYear(),
      total: map[key]?.total || 0,
      bills: map[key]?.bills || 0,
    });
  }
  return out;
}

function greeting() {
  const h = new Date(Date.now() + 330 * 60000).getUTCHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

// ─── Revenue bar chart ─────────────────────────────────────────────────────
function RevenueChart({ data }) {
  const W = 700, H = 220, pad = { l: 56, r: 8, t: 20, b: 28 };
  const max = Math.max(1, ...data.map(d => d.total));
  const nice = (() => {
    const p = 10 ** Math.floor(Math.log10(max));
    const m = max / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
  })();
  const step = (W - pad.l - pad.r) / data.length;
  const ih = H - pad.t - pad.b;
  const y = v => pad.t + ih * (1 - v / nice);
  const bw = Math.min(36, step * 0.60);
  const last = data.length - 1;

  return (
    <div className="dash-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Monthly sales last 12 months">
        <defs>
          <linearGradient id="dg1" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="var(--sage)" />
            <stop offset="1" stopColor="var(--sand)" />
          </linearGradient>
          <linearGradient id="dg2" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="var(--sand)" />
            <stop offset="1" stopColor="#E8C870" />
          </linearGradient>
        </defs>
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map(f => (
          <g key={f}>
            <line
              x1={pad.l} x2={W - pad.r}
              y1={y(f * nice)} y2={y(f * nice)}
              stroke="var(--line)" strokeWidth="1"
            />
            <text
              x={pad.l - 8} y={y(f * nice) + 4}
              textAnchor="end" fontSize="10" fill="var(--muted)"
            >
              {f === 0 ? '0' : inrShort(f * nice).replace('₹', '')}
            </text>
          </g>
        ))}
        {/* Bars */}
        {data.map((d, i) => {
          const h = ih * d.total / nice;
          const x = pad.l + i * step + (step - bw) / 2;
          const isCur = i === last;
          return (
            <g key={d.key}>
              {/* ghost/track */}
              <rect x={x} y={pad.t} width={bw} height={ih} rx={6} fill="var(--line)" opacity={0.5} />
              {d.total > 0 && (
                <rect
                  x={x} y={y(d.total)} width={bw}
                  height={Math.max(h, 5)} rx={6}
                  fill={isCur ? 'url(#dg2)' : 'url(#dg1)'}
                  opacity={isCur ? 1 : 0.65}
                  style={{ '--i': i }}
                  className={`dash-bar${isCur ? ' cur' : ''}`}
                >
                  <title>{`${d.label} ${d.year}: ${inr(d.total)} (${d.bills} bills)`}</title>
                </rect>
              )}
              {/* current month tooltip */}
              {isCur && d.total > 0 && (
                <text x={x + bw / 2} y={y(d.total) - 7} textAnchor="middle" fontSize="10" fill="var(--sand)" fontWeight="700">
                  {inrShort(d.total)}
                </text>
              )}
              {/* x-axis labels — show every other on small screens */}
              <text
                x={x + bw / 2} y={H - 5}
                textAnchor="middle" fontSize="10"
                fill={isCur ? 'var(--forest)' : 'var(--muted)'}
                fontWeight={isCur ? '700' : '400'}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ─── KPI stat card ─────────────────────────────────────────────────────────
function KpiCard({ label, value, title, sub, icon, tone, to, featured }) {
  const C = to ? Link : 'div';
  return (
    <C className={`dash-kpi${featured ? ' featured' : ''}${to ? ' link' : ''}`} {...(to ? { to } : {})}>
      <div className="dash-kpi__icon" data-tone={tone || 'sage'}>
        <Icon name={icon} size={20} />
      </div>
      <div className="dash-kpi__body">
        <div className="dash-kpi__label">{label}</div>
        <div className="dash-kpi__value" title={title}>{value}</div>
        {sub && <div className="dash-kpi__sub">{sub}</div>}
      </div>
    </C>
  );
}

// ─── Main component ────────────────────────────────────────────────────────
export default function Dashboard() {
  usePortalTitle('Dashboard');
  const { user } = useAuth();
  const { data, error, loading } = useApi('/api/dashboard');
  const recent = useApi('/api/bills', { query: { limit: 7 } });
  const today = todayIso();
  const dow = DAYS[new Date(today + 'T00:00:00Z').getUTCDay()];

  // ── greeting + action bar ────
  const header = (
    <div className="dash-header">
      <div className="dash-header__left">
        <h1 className="dash-greeting">
          {greeting()}, <span>{(user?.name || 'there').split(' ')[0]}</span>
        </h1>
        <div className="dash-date">
          <Icon name="calendar" size={15} />
          {dow}, {date(today)}
        </div>
      </div>
      <div className="dash-header__right">
        <Link className="btn btn-ghost btn-sm" to="/portal/bills">
          <Icon name="bill" size={16} /> All Bills
        </Link>
        <Link className="btn btn-primary" to="/portal/bills/new">
          <Icon name="plus" size={18} /> New Bill
        </Link>
      </div>
    </div>
  );

  if (loading && !data) return <>{header}<Loading /></>;
  if (error) return <>{header}<div className="alert alert-error">{error.message}</div></>;

  const d = data;
  const months = last12(d.monthly);
  const cur = months[11].total;
  const prev = months[10].total;
  const delta = prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null;
  const yearTotal = months.reduce((s, m) => s + m.total, 0);
  const bills = recent.data?.items || [];
  const topMax = Math.max(1, ...d.top_parties.map(p => p.total));

  return (
    <div className="dash-root">
      {header}

      {/* ── e-way bill alert ── */}
      {d.pending_eway_over_50k > 0 && (
        <div className="dash-alert" role="status">
          <span className="dash-alert__icon"><Icon name="truck" size={20} /></span>
          <div className="dash-alert__text">
            <b>{d.pending_eway_over_50k} bill{d.pending_eway_over_50k > 1 ? 's' : ''} ≥ ₹50,000 without e-way bill</b>
            <span>Generate e-way bills before these goods leave the premises.</span>
          </div>
          <Link className="btn btn-ghost btn-sm" to="/portal/bills?eway=no&min=50000&status=final">
            Review <Icon name="arrow" size={14} />
          </Link>
        </div>
      )}

      {/* ── KPI cards ── */}
      <div className="dash-kpis">
        <KpiCard
          featured
          label="Today's Revenue"
          value={kpiMoney(d.today.total)} title={inr(d.today.total)}
          sub={`${int(d.today.bills)} bill${d.today.bills === 1 ? '' : 's'} today`}
          icon="rupee"
          tone="gold"
        />
        <KpiCard
          label="This Month"
          value={kpiMoney(d.month.total)} title={inr(d.month.total)}
          sub={
            delta !== null
              ? <span className={delta >= 0 ? 'up' : 'dn'}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}% vs last month</span>
              : `${int(d.month.bills)} bills`
          }
          icon="calendar"
          tone="sage"
        />
        <KpiCard
          label="All-Time Revenue"
          value={kpiMoney(d.all_time.total)} title={inr(d.all_time.total)}
          sub={`${int(d.all_time.bills)} total bills`}
          icon="chart"
          tone="leaf"
        />
        <KpiCard
          label="Unpaid Amount"
          value={kpiMoney(d.all_time.unpaid)} title={inr(d.all_time.unpaid)}
          sub="Unpaid & partly paid"
          icon="wallet"
          tone="rose"
          to="/portal/bills?payment_status=unpaid"
        />
        <KpiCard
          label="E-Way Pending"
          value={int(d.pending_eway_over_50k)}
          sub="Bills ≥ ₹50,000"
          icon="truck"
          tone="sand"
          to="/portal/bills?eway=no&min=50000&status=final"
        />
      </div>

      {/* ── Revenue chart + top customers ── */}
      <div className="dash-row-2">
        <section className="dash-card dash-chart-card">
          <div className="dash-card__head">
            <div>
              <h2>Monthly Revenue</h2>
              <div className="dash-year-total">{inr(yearTotal)} <span>last 12 months</span></div>
            </div>
            <div className="dash-legend">
              <span><i className="dash-legend-dot prev" />Previous</span>
              <span><i className="dash-legend-dot cur" />{months[11].label} {months[11].year}</span>
            </div>
          </div>
          {yearTotal > 0
            ? <RevenueChart data={months} />
            : (
              <Empty icon="chart" title="No sales yet" compact
                action={<Link className="btn btn-primary btn-sm" to="/portal/bills/new"><Icon name="plus" size={15} /> First Bill</Link>}>
                The chart fills in when bills are saved.
              </Empty>
            )}
        </section>

        <section className="dash-card">
          <div className="dash-card__head">
            <h2>Top Customers</h2>
            <Link className="dash-more-link" to="/portal/parties">All <Icon name="arrow" size={13} /></Link>
          </div>
          {d.top_parties.length ? (
            <div className="dash-top-list">
              {d.top_parties.map((p, i) => (
                <Link key={p.party_name} className="dash-top-row"
                  to={`/portal/bills?q=${encodeURIComponent(p.party_name)}`}>
                  <Avatar name={p.party_name} tone={i + 1} />
                  <div className="dash-top-info">
                    <div className="dash-top-name" title={biLabel(p.party_name_gu, p.party_name)}>
                      {biLabel(p.party_name_gu, p.party_name)}
                    </div>
                    <div className="dash-bar-track">
                      <div className="dash-bar-fill" style={{ width: `${Math.max(4, (p.total / topMax) * 100)}%` }} />
                    </div>
                  </div>
                  <div className="dash-top-amt">
                    <div className="amt">{inrShort(p.total)}</div>
                    <div className="meta">{p.bills} bill{p.bills === 1 ? '' : 's'}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <Empty icon="users" title="No customers yet" compact>
              Your top customers appear here once bills are created.
            </Empty>
          )}
        </section>
      </div>

      {/* ── Recent bills + quick actions ── */}
      <div className="dash-row-2">
        <section className="dash-card">
          <div className="dash-card__head">
            <h2>Recent Bills</h2>
            <Link className="dash-more-link" to="/portal/bills">View all <Icon name="arrow" size={13} /></Link>
          </div>
          {recent.loading && !recent.data ? <Loading /> : !bills.length
            ? (
              <Empty icon="bill" title="No bills yet"
                action={<Link className="btn btn-primary btn-sm" to="/portal/bills/new"><Icon name="plus" size={15} /> New Bill</Link>}>
                Bills you create appear here.
              </Empty>
            ) : (
              <div className="dash-bills-list">
                {bills.map((b, i) => (
                  <Link key={b.id} className="dash-bill-row" to={openPath(b)}>
                    <Avatar name={b.party_name} tone={i + 1} />
                    <div className="dash-bill-info">
                      <div className="dash-bill-name" title={biLabel(b.party_name_gu, b.party_name)}>
                        {biLabel(b.party_name_gu, b.party_name)}
                      </div>
                      <div className="dash-bill-meta">
                        <span>{b.bill_no}</span>
                        <span>·</span>
                        <span>{date(b.bill_date)}</span>
                        {b.source === 'app' && <span className="tag-mini">App</span>}
                      </div>
                    </div>
                    <div className="dash-bill-right">
                      <span className="dash-bill-amt">{inr(b.total)}</span>
                      <span className="dash-bill-badges">
                        {b.status !== 'final' && <StatusBadge s={b.status} />}
                        <PayBadge s={b.payment_status} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
        </section>

        <section className="dash-card">
          <div className="dash-card__head"><h2>Quick Actions</h2></div>
          <div className="dash-quick">
            <Link className="dash-qa featured" to="/portal/bills/new">
              <span className="dash-qa__icon"><Icon name="plus" size={22} /></span>
              <div>
                <b>New Bill</b>
                <small>GST or plain invoice</small>
              </div>
            </Link>
            <Link className="dash-qa" to="/portal/parties?new=1">
              <span className="dash-qa__icon"><Icon name="users" size={20} /></span>
              <div>
                <b>Add Customer</b>
                <small>Gujarati · English</small>
              </div>
            </Link>
            <Link className="dash-qa" to="/portal/products?new=1">
              <span className="dash-qa__icon"><Icon name="box" size={20} /></span>
              <div>
                <b>Add Product</b>
                <small>Rate, HSN, GST</small>
              </div>
            </Link>
            <Link className="dash-qa" to="/portal/bills?payment_status=unpaid">
              <span className="dash-qa__icon"><Icon name="wallet" size={20} /></span>
              <div>
                <b>Unpaid Bills</b>
                <small>Follow up</small>
              </div>
            </Link>
            <Link className="dash-qa" to="/portal/bills?status=draft">
              <span className="dash-qa__icon"><Icon name="edit" size={20} /></span>
              <div>
                <b>Drafts</b>
                <small>Finish &amp; finalise</small>
              </div>
            </Link>
            <Link className="dash-qa" to="/portal/bills?eway=no&min=50000&status=final">
              <span className="dash-qa__icon"><Icon name="truck" size={20} /></span>
              <div>
                <b>E-way pending</b>
                <small>Bills ≥ ₹50,000</small>
              </div>
            </Link>
            <Link className="dash-qa" to="/portal/inquiries">
              <span className="dash-qa__icon"><Icon name="inbox" size={20} /></span>
              <div>
                <b>Enquiries</b>
                <small>From the website</small>
              </div>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
