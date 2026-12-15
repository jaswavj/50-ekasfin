import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { loanApi, loanData, loanError, loanIdOf } from '../../../api/loans/loan-api-service';
import { RootState } from '../../../state/store';
import { routerPathNames } from '../../../routes/routerPathNames';
import '../master/Master.css';
import './Dashboard.css';

type DayPoint = { date: string; count: number; amount: number };
type TypeSlice = { type: string; loans: number; amount: number };
type DueRow = {
  id: number;
  borrowerId?: number;
  loanNo?: string;
  borrowerName: string;
  phone: string;
  scheduleLabel: string;
  dueAmount: number;
  remaining: number;
};
type PayRow = {
  id: number;
  loanId: number;
  loanNo?: string;
  borrowerId: number;
  borrowerName: string;
  phone: string;
  amount: number;
  collectedOn: string;
  statusLabel?: string;
};
type Dashboard = {
  fromDate: string;
  toDate: string;
  loansIssued: number;
  loanAmount: number;
  collectable: number;
  collectionCount: number;
  collectionAmount: number;
  openLoans: number;
  closedLoans: number;
  overdueLoans: number;
  todayDueCount: number;
  todayDueAmount: number;
  outstanding: number;
  bookPaid: number;
  byType: TypeSlice[];
  collectionsByDay: DayPoint[];
  issuesByDay: DayPoint[];
  recentPayments: PayRow[];
  todayDues: DueRow[];
};

const PIE = ['#0F4C81', '#0284c7', '#c2410c', '#166534'];

const money = (n: number) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const compact = (n: number) => {
  const v = Number(n || 0);
  if (Math.abs(v) >= 100000) return `₹${(v / 100000).toFixed(v >= 1000000 ? 1 : 2)}L`;
  if (Math.abs(v) >= 1000) return `₹${(v / 1000).toFixed(1)}k`;
  return `₹${money(v)}`;
};

const iso = (d: Date) => {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

const monthStart = () => {
  const d = new Date();
  return iso(new Date(d.getFullYear(), d.getMonth(), 1));
};

const monthEnd = () => {
  const d = new Date();
  return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
};

const todayIso = () => iso(new Date());

const fmtDate = (value?: string) => {
  if (!value) return '—';
  const [y, m, d] = value.split('-');
  return y && m && d ? `${d}-${m}-${y}` : value;
};

const shortDate = (value?: string) => {
  if (!value) return '';
  const [y, m, d] = value.split('-');
  return y && m && d ? `${d}/${m}` : value;
};

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const Kpi = ({
  label,
  value,
  hint,
  tone,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: string;
  icon: string;
}) => (
  <div className={`dash-kpi ${tone || ''}`}>
    <div className="dash-kpi-ico"><i className={icon} /></div>
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <em>{hint}</em> : null}
    </div>
  </div>
);

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const login = useSelector((s: RootState) => s.loginData);
  const [fromDate, setFromDate] = useState(monthStart());
  const [toDate, setToDate] = useState(monthEnd());
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<Dashboard | null>(null);

  const load = useCallback(async (from: string, to: string) => {
    if (!from || !to) {
      toast.warning('Choose from and to dates');
      return;
    }
    if (from > to) {
      toast.warning('From date cannot be after to date');
      return;
    }
    setBusy(true);
    try {
      setData(loanData<Dashboard>(await loanApi.dashboard(from, to)));
    } catch (err) {
      toast.error(loanError(err, 'Could not load dashboard'));
      setData(null);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    load(fromDate, toDate);
  }, [fromDate, toDate, load]);

  const applyRange = (from: string, to: string) => {
    setFromDate(from);
    setToDate(to);
  };

  const name = login?.fullName?.trim() || login?.name?.trim() || login?.userName?.trim() || 'there';
  const shop = login?.shopName || 'Branch';
  const preset = fromDate === monthStart() && toDate === monthEnd()
    ? 'month'
    : fromDate === todayIso() && toDate === todayIso()
      ? 'today'
      : undefined;

  const collectionChart = useMemo(
    () => (data?.collectionsByDay || []).map((row) => ({ ...row, label: shortDate(row.date) })),
    [data]
  );
  const issueChart = useMemo(
    () => (data?.issuesByDay || []).map((row) => ({ ...row, label: shortDate(row.date) })),
    [data]
  );
  const pieData = (data?.byType || []).filter((row) => Number(row.loans || 0) > 0);
  const tickGap = Math.max(0, Math.ceil((collectionChart.length || 1) / 8) - 1);

  return (
    <div className="mst-page dash-page">
      <header className="dash-hero">
        <div>
          <p className="dash-hello">{greeting()}, {name.split(' ')[0]}</p>
          <h1>Dashboard</h1>
          <p className="dash-sub">
            {shop} · {fmtDate(fromDate)} to {fmtDate(toDate)}
            {busy ? ' · Refreshing…' : ''}
          </p>
        </div>
        <form
          className="dash-filter"
          onSubmit={(e) => {
            e.preventDefault();
            load(fromDate, toDate);
          }}
        >
          <div className="dash-presets">
            <button type="button" className={preset === 'month' ? 'on' : ''} onClick={() => applyRange(monthStart(), monthEnd())}>
              This month
            </button>
            <button type="button" className={preset === 'today' ? 'on' : ''} onClick={() => applyRange(todayIso(), todayIso())}>
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                const end = new Date();
                const start = new Date();
                start.setDate(end.getDate() - 6);
                applyRange(iso(start), iso(end));
              }}
            >
              Last 7 days
            </button>
          </div>
          <label>
            From
            <input className="mst-inp" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </label>
          <label>
            To
            <input className="mst-inp" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </label>
        </form>
      </header>

      <section className="dash-kpis">
        <Kpi icon="fas fa-hand-holding-usd" tone="navy" label="Collected" value={`₹${money(data?.collectionAmount || 0)}`} hint={`${data?.collectionCount || 0} receipts in range`} />
        <Kpi icon="fas fa-file-signature" tone="teal" label="Loans issued" value={data?.loansIssued || 0} hint={`₹${money(data?.loanAmount || 0)} disbursed`} />
        <Kpi icon="fas fa-sun" tone="amber" label="Due today" value={`₹${money(data?.todayDueAmount || 0)}`} hint={`${data?.todayDueCount || 0} customers`} />
        <Kpi icon="fas fa-exclamation-circle" tone="red" label="Overdue" value={data?.overdueLoans || 0} hint="Open loans past due" />
        <Kpi icon="fas fa-wallet" tone="blue" label="Outstanding" value={`₹${money(data?.outstanding || 0)}`} hint={`${data?.openLoans || 0} open · ${data?.closedLoans || 0} closed`} />
        <Kpi icon="fas fa-check-circle" tone="green" label="Book collected" value={`₹${money(data?.bookPaid || 0)}`} hint="All-time collections" />
      </section>

      <section className="dash-grid">
        <article className="dash-card dash-span-2">
          <div className="dash-card-h">
            <div>
              <h3>Collections</h3>
              <p>Amount received each day</p>
            </div>
            <strong>₹{money(data?.collectionAmount || 0)}</strong>
          </div>
          <div className="dash-chart">
            {collectionChart.length === 0 ? (
              <p className="dash-empty">No collection data</p>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={collectionChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashColl" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0F4C81" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#0F4C81" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" stroke="rgba(15,76,129,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={tickGap} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => compact(Number(v)).replace('₹', '')} width={42} />
                  <Tooltip
                    formatter={(value) => [`₹${money(Number(value || 0))}`, 'Collected']}
                    labelFormatter={(_, payload) => fmtDate(payload?.[0]?.payload?.date)}
                  />
                  <Area type="monotone" dataKey="amount" stroke="#0F4C81" strokeWidth={2.2} fill="url(#dashColl)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="dash-card">
          <div className="dash-card-h">
            <div>
              <h3>Loan mix</h3>
              <p>Issued in this period</p>
            </div>
          </div>
          <div className="dash-chart dash-pie">
            {pieData.length === 0 ? (
              <p className="dash-empty">No loans issued</p>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={pieData} dataKey="loans" nameKey="type" innerRadius={48} outerRadius={72} paddingAngle={3}>
                      {pieData.map((row, i) => (
                        <Cell key={row.type} fill={PIE[i % PIE.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value, name) => [`${value} loans`, String(name)]} />
                  </PieChart>
                </ResponsiveContainer>
                <ul className="dash-legend">
                  {pieData.map((row, i) => (
                    <li key={row.type}>
                      <i style={{ background: PIE[i % PIE.length] }} />
                      <span>{row.type}</span>
                      <strong>{row.loans}</strong>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </article>

        <article className="dash-card dash-span-2">
          <div className="dash-card-h">
            <div>
              <h3>New loans</h3>
              <p>Disbursed amount by day</p>
            </div>
            <strong>{data?.loansIssued || 0}</strong>
          </div>
          <div className="dash-chart">
            {issueChart.length === 0 ? (
              <p className="dash-empty">No loans in this range</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={issueChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="rgba(15,76,129,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={tickGap} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => compact(Number(v)).replace('₹', '')} width={42} />
                  <Tooltip
                    formatter={(value) => [`₹${money(Number(value || 0))}`, 'Loan amount']}
                    labelFormatter={(_, payload) => fmtDate(payload?.[0]?.payload?.date)}
                  />
                  <Bar dataKey="amount" fill="#c2410c" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="dash-card">
          <div className="dash-card-h">
            <div>
              <h3>Shortcuts</h3>
              <p>Jump into daily work</p>
            </div>
          </div>
          <div className="dash-actions">
            <button type="button" onClick={() => navigate(routerPathNames.loans.newApplication)}>
              <i className="fas fa-file-signature" /> New loan
            </button>
            <button type="button" onClick={() => navigate(routerPathNames.loans.tracker)}>
              <i className="fas fa-calendar-check" /> Loan tracker
            </button>
            <button type="button" onClick={() => navigate(routerPathNames.loans.paymentHistory)}>
              <i className="fas fa-receipt" /> Payments
            </button>
            <button type="button" onClick={() => navigate(routerPathNames.loans.dateReport)}>
              <i className="fas fa-chart-bar" /> Loan report
            </button>
          </div>
        </article>
      </section>

      <section className="dash-split">
        <article className="dash-card">
          <div className="dash-card-h">
            <div>
              <h3>Today’s EMI</h3>
              <p>{data?.todayDueCount || 0} due · ₹{money(data?.todayDueAmount || 0)}</p>
            </div>
            <button type="button" className="dash-link" onClick={() => navigate(routerPathNames.loans.tracker)}>
              Open tracker
            </button>
          </div>
          <div className="mst-table-wrap dash-table">
            <table className="mst-table">
              <thead>
                <tr>
                  <th>Borrower</th>
                  <th>Type</th>
                  <th className="num">Due</th>
                </tr>
              </thead>
              <tbody>
                {(data?.todayDues || []).length === 0 ? (
                  <tr><td className="mst-empty" colSpan={3}>No EMI due today</td></tr>
                ) : (data?.todayDues || []).map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.borrowerName}</strong>
                      <div className="loan-sub">{loanIdOf(row)} · {row.phone}</div>
                    </td>
                    <td>{row.scheduleLabel || '—'}</td>
                    <td className="num">₹{money(row.dueAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="dash-card">
          <div className="dash-card-h">
            <div>
              <h3>Recent receipts</h3>
              <p>Latest collections in this range</p>
            </div>
            <button type="button" className="dash-link" onClick={() => navigate(routerPathNames.loans.paymentHistory)}>
              All payments
            </button>
          </div>
          <div className="mst-table-wrap dash-table">
            <table className="mst-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Borrower</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {(data?.recentPayments || []).length === 0 ? (
                  <tr><td className="mst-empty" colSpan={3}>No receipts in this range</td></tr>
                ) : (data?.recentPayments || []).map((row) => (
                  <tr key={row.id}>
                    <td>{fmtDate(row.collectedOn)}</td>
                    <td>
                      <strong>{row.borrowerName}</strong>
                      <div className="loan-sub">{loanIdOf(row)}</div>
                    </td>
                    <td className="num">₹{money(row.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </div>
  );
};

export default DashboardPage;
