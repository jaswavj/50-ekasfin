import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { accData, accError, accountApi } from '../../../api/accounts/account-api-service';
import { loanApi, loanData, loanError, loanIdOf } from '../../../api/loans/loan-api-service';
import { routerPathNames } from '../../../routes/routerPathNames';
import '../master/Master.css';
import '../accounts/Account.css';
import './Loan.css';
import LoanCollectionPrint, { CollectionPrintData } from './LoanCollectionPrint';
import LoanOverlay from './LoanOverlay';
import LoanTodayListPrint, { TodayListPrintData } from './LoanTodayListPrint';

type FilterType = 'all' | 'daily' | 'weekly' | 'monthly';
type StatusFilter = 'open' | 'closed' | 'today' | 'week';

type TrackerLoan = {
  id: number;
  loanNo?: string;
  borrowerId: number;
  borrowerName: string;
  phone: string;
  address: string;
  collectionType: FilterType | string;
  collectionDay: number | null;
  scheduleLabel: string;
  loanAmount: number;
  installmentAmount: number;
  installmentCount: number;
  paidCount: number;
  paidAmount: number;
  totalAmount: number;
  remaining: number;
  currentPaid: number;
  currentDue: number;
  currentBalance: number;
  issueDate: string;
  nextDueDate: string;
  overdueDays: number;
  todayDue: boolean;
  closed: boolean;
  status: 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'CLOSED' | string;
};

type CollectionRow = {
  id: number;
  amount: number;
  collectedOn: string;
  notes: string;
  payMode?: string;
  bankName?: string;
  installmentNo?: number;
  statusLabel?: string;
  detail?: string;
};

const FILTERS: { id: FilterType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

const money = (n: number) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const todayIso = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
};

const statusLabel = (row: TrackerLoan) => {
  if (row.closed || row.status === 'CLOSED') return 'Closed';
  if (row.todayDue || row.status === 'TODAY') return 'Today';
  if (row.status === 'OVERDUE') return row.overdueDays > 1 ? `${row.overdueDays} days overdue` : 'Overdue';
  return 'Upcoming';
};

const isTodayRow = (row: TrackerLoan) =>
  !row.closed && (row.todayDue || row.status === 'TODAY');

const addDaysIso = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

const LoanTrackerPage: React.FC = () => {
  const navigate = useNavigate();
  const [type, setType] = useState<FilterType>('all');
  const [status, setStatus] = useState<StatusFilter>('open');
  const [term, setTerm] = useState('');
  const [rows, setRows] = useState<TrackerLoan[]>([]);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<TrackerLoan | null>(null);
  const [history, setHistory] = useState<CollectionRow[]>([]);
  const [amount, setAmount] = useState('');
  const [collectedOn, setCollectedOn] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [payMode, setPayMode] = useState<'CASH' | 'BANK'>('CASH');
  const [bankId, setBankId] = useState('');
  const [banks, setBanks] = useState<Array<{ id: number; name: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState<CollectionPrintData | null>(null);
  const [todayPrint, setTodayPrint] = useState<TodayListPrintData | null>(null);

  const load = useCallback(async (filter: FilterType, search: string) => {
    setBusy(true);
    try {
      const res = await loanApi.tracker(filter === 'all' ? '' : filter, search.trim());
      const list = loanData<TrackerLoan[]>(res) || [];
      setRows(list);
      return list;
    } catch (err) {
      toast.error(loanError(err, 'Could not load loan tracker'));
      setRows([]);
      return [] as TrackerLoan[];
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      load(type, term);
    }, term ? 250 : 0);
    return () => window.clearTimeout(handle);
  }, [type, term, load]);

  const counts = useMemo(() => {
    const open = rows.filter((row) => !row.closed);
    return {
      today: open.filter(isTodayRow).length,
      overdue: open.filter((row) => row.status === 'OVERDUE').length,
      upcoming: open.filter((row) => row.status === 'UPCOMING').length,
      open: open.length,
      closed: rows.filter((row) => row.closed).length,
    };
  }, [rows]);

  const visible = useMemo(() => {
    if (status === 'today') return rows.filter(isTodayRow);
    if (status === 'closed') return rows.filter((row) => row.closed);
    if (status === 'week') return rows.filter((row) => !row.closed);
    return rows.filter((row) => !row.closed);
  }, [rows, status]);

  const weekLists = useMemo(() => {
    const open = rows.filter((row) => !row.closed);
    const today = todayIso();
    const until = addDaysIso(today, 6);
    const pending = open
      .filter((row) => row.status === 'OVERDUE' || Number(row.overdueDays || 0) > 0)
      .sort((a, b) => Number(b.overdueDays || 0) - Number(a.overdueDays || 0));
    const next7 = open
      .filter((row) => {
        const due = row.nextDueDate || '';
        return due >= today && due <= until;
      })
      .sort((a, b) => (a.nextDueDate || '').localeCompare(b.nextDueDate || ''));
    return { pending, next7, today, until };
  }, [rows]);

  const todayTotals = useMemo(() => {
    return visible.reduce(
      (sum, row) => ({
        due: sum.due + Number(row.currentBalance || 0),
        emi: sum.emi + Number(row.installmentAmount || 0),
        remaining: sum.remaining + Number(row.remaining || 0),
        loan: sum.loan + Number(row.loanAmount || 0),
      }),
      { due: 0, emi: 0, remaining: 0, loan: 0 }
    );
  }, [visible]);

  const printTodayList = () => {
    if (visible.length === 0) {
      toast.warning('No EMI due today to print');
      return;
    }
    setTodayPrint({
      date: fmtDate(todayIso()),
      filter: type,
      customers: visible.length,
      totalLoan: todayTotals.loan,
      totalEmi: todayTotals.emi,
      totalDue: todayTotals.due,
      totalRemaining: todayTotals.remaining,
      rows: visible.map((row) => ({
        id: row.id,
        loanNo: row.loanNo,
        borrowerName: row.borrowerName,
        phone: row.phone,
        address: row.address,
        collectionType: String(row.collectionType || ''),
        scheduleLabel: row.scheduleLabel || '',
        loanAmount: Number(row.loanAmount || 0),
        installmentAmount: Number(row.installmentAmount || 0),
        currentBalance: Number(row.currentBalance || 0),
        remaining: Number(row.remaining || 0),
        paidCount: Number(row.paidCount || 0),
        installmentCount: Number(row.installmentCount || 0),
        issueDate: fmtDate(row.issueDate),
      })),
    });
  };

  const openBorrower = (row: TrackerLoan) => {
    const q = new URLSearchParams();
    if (row.borrowerId) q.set('borrowerId', String(row.borrowerId));
    if (row.phone) q.set('phone', row.phone);
    if (row.borrowerName) q.set('name', row.borrowerName);
    navigate(`${routerPathNames.loans.borrowerReport}?${q.toString()}`);
  };

  const openCollect = async (row: TrackerLoan) => {
    setSelected(row);
    const remaining = Number(row.remaining || 0);
    const due = Number(row.currentBalance || 0);
    const emi = Number(row.installmentAmount || 0);
    const next = due > 0 ? due : remaining > 0 && emi > 0 ? Math.min(emi, remaining) : remaining;
    setAmount(next > 0 ? String(next) : '');
    setCollectedOn(todayIso());
    setNotes('');
    setPayMode('CASH');
    setHistory([]);
    accountApi.banks(true)
      .then((res) => {
        const list = accData<Array<{ id: number; name: string }>>(res) || [];
        setBanks(list);
        setBankId(list[0] ? String(list[0].id) : '');
      })
      .catch((err) => toast.error(accError(err, 'Could not load banks')));
    try {
      const res = await loanApi.collections(row.id);
      setHistory(loanData<CollectionRow[]>(res) || []);
    } catch {
      setHistory([]);
    }
  };

  const closeCollect = () => {
    if (saving) return;
    setSelected(null);
    setHistory([]);
    setNotes('');
  };

  const onCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const value = Number(amount);
    if (!value || value <= 0) {
      toast.warning('Enter collection amount');
      return;
    }
    if (value > Number(selected.remaining || 0) + 0.001) {
      toast.warning('Amount cannot be more than remaining');
      return;
    }
    if (!collectedOn) {
      toast.warning('Collection date is required');
      return;
    }
    if (payMode === 'BANK' && !bankId) {
      toast.warning('Select a bank');
      return;
    }
    setSaving(true);
    try {
      const saved = loanData<{
        remaining: number;
        paidCount: number;
        closed: boolean;
      }>(await loanApi.collect(selected.id, {
        amount: value,
        collectedOn,
        notes: notes.trim(),
        payMode,
        bankId: payMode === 'BANK' ? Number(bankId) : null,
      }));
      toast.success(`Collected ₹${money(value)} from ${selected.borrowerName}`);
      const list = await load(type, term);
      const updated = list.find((row) => row.id === selected.id) || selected;
      let payments = history;
      try {
        const hist = await loanApi.collections(selected.id);
        payments = loanData<CollectionRow[]>(hist) || [];
      } catch {
        payments = [
          ...history,
          { id: Date.now(), amount: value, collectedOn, notes: notes.trim() },
        ];
      }
      setReceipt({
        loanNo: loanIdOf(updated),
        borrowerName: updated.borrowerName,
        phone: updated.phone,
        address: updated.address,
        scheduleLabel: updated.scheduleLabel || updated.collectionType,
        loanAmount: Number(updated.loanAmount || 0),
        installmentAmount: Number(updated.installmentAmount || 0),
        installmentCount: Number(updated.installmentCount || 0),
        paidCount: Number(saved.paidCount ?? updated.paidCount ?? 0),
        paidAmount: Number(updated.paidAmount || 0),
        totalAmount: Number(updated.totalAmount || 0),
        remaining: Number(saved.remaining ?? updated.remaining ?? 0),
        issueDate: updated.issueDate,
        nextDueDate: updated.nextDueDate,
        closed: Boolean(saved.closed ?? updated.closed),
        paidNow: value,
        collectedOn,
        paymentNotes: notes.trim(),
        payments,
      });
      setSelected(null);
      setHistory([]);
      setNotes('');
    } catch (err) {
      toast.error(loanError(err, 'Could not save collection'));
    } finally {
      setSaving(false);
    }
  };

  const rowClass = (row: TrackerLoan) => {
    if (row.closed) return '';
    if (row.todayDue || row.status === 'TODAY') return 'loan-row-today';
    if (row.status === 'OVERDUE') return 'loan-row-overdue';
    return '';
  };

  const emptyLabel = busy
    ? 'Loading…'
    : status === 'today'
      ? 'No EMI due today'
      : status === 'closed'
        ? 'No closed loans'
        : status === 'week'
          ? 'No dues in this week'
          : 'No open loans';

  const weekPendingDue = weekLists.pending.reduce((sum, row) => sum + Number(row.currentBalance || 0), 0);
  const weekNextDue = weekLists.next7.reduce((sum, row) => sum + Number(row.currentBalance || 0), 0);

  const memberTable = (list: TrackerLoan[], empty: string) => (
    <div className="mst-card">
      <div className="mst-table-wrap">
        <table className="mst-table mst-mobile-cards">
          <thead>
            <tr>
              <th className="act">Collect</th>
              <th>Borrower</th>
              <th>Type</th>
              <th>EMI date</th>
              <th className="num">EMI</th>
              <th>Paid</th>
              <th className="num">Due now</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <td className="mst-empty" colSpan={8}>{empty}</td>
              </tr>
            ) : list.map((row) => (
              <tr
                key={row.id}
                className={`mst-click-row ${rowClass(row)}`.trim()}
                onClick={() => openBorrower(row)}
              >
                <td className="act" data-label="Collect">
                  <button
                    type="button"
                    className="mst-btn mst-btn-green"
                    onClick={(e) => {
                      e.stopPropagation();
                      openCollect(row);
                    }}
                  >
                    Collect
                  </button>
                </td>
                <td data-role="title" data-label="Borrower" className="loan-name">
                  <strong>{row.borrowerName}</strong>
                  <div className="loan-sub">{row.phone} · {loanIdOf(row)}</div>
                </td>
                <td data-label="Type">{row.scheduleLabel || row.collectionType}</td>
                <td data-label="EMI date">
                  <strong>{fmtDate(row.nextDueDate)}</strong>
                  {row.todayDue ? <em className="loan-today-tag">Today</em> : null}
                </td>
                <td className="num" data-label="EMI">₹{money(row.installmentAmount)}</td>
                <td data-label="Paid">
                  {row.paidCount}/{row.installmentCount}
                  {Number(row.currentPaid || 0) > 0 ? (
                    <div className="loan-sub">This EMI ₹{money(row.currentPaid)} / ₹{money(row.currentDue)}</div>
                  ) : (
                    <div className="loan-sub">{Math.max(0, (row.installmentCount || 0) - (row.paidCount || 0))} left</div>
                  )}
                </td>
                <td className="num" data-label="Due now">₹{money(row.currentBalance)}</td>
                <td data-label="Status">
                  <span className={`loan-status ${(row.status || '').toLowerCase()}`}>{statusLabel(row)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className={`mst-page loan-tracker${status === 'today' ? ' is-today-list' : ''}`}>
      {receipt ? (
        <LoanCollectionPrint data={receipt} onClose={() => setReceipt(null)} />
      ) : null}
      {todayPrint ? (
        <LoanTodayListPrint data={todayPrint} onClose={() => setTodayPrint(null)} />
      ) : null}
      <div className="loan-toolbar no-print">
        <div className="loan-toolbar-main">
          <h2 className="mst-title"><i className="fas fa-calendar-check" /> Collection Sheet</h2>
          <div className="loan-seg" role="tablist" aria-label="Loan status">
            <button type="button" className={status === 'open' ? 'on' : ''} onClick={() => setStatus('open')}>
              Open
            </button>
            <button
              type="button"
              className={`today-tab${status === 'today' ? ' on' : ''}`}
              onClick={() => setStatus('today')}
            >
              Today{counts.today ? ` (${counts.today})` : ''}
            </button>
            <button
              type="button"
              className={`week-tab${status === 'week' ? ' on' : ''}`}
              onClick={() => setStatus('week')}
            >
              7 days{(weekLists.pending.length || weekLists.next7.length)
                ? ` (${weekLists.pending.length + weekLists.next7.length})`
                : ''}
            </button>
            <button
              type="button"
              className={`closed-tab${status === 'closed' ? ' on' : ''}`}
              onClick={() => setStatus('closed')}
            >
              Closed
            </button>
          </div>
          <div className="loan-seg" role="tablist" aria-label="Collection type">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={type === item.id ? 'on' : ''}
                onClick={() => setType(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="loan-toolbar-side">
          {status === 'today' ? (
            <button
              type="button"
              className="mst-btn mst-btn-outline"
              onClick={printTodayList}
              disabled={busy || visible.length === 0}
            >
              <i className="fas fa-print" /> Print list
            </button>
          ) : null}
          <div className="mst-search loan-toolbar-search">
            <i className="fas fa-search" />
            <input
              className="mst-inp"
              value={term}
              placeholder="Search name, phone or loan ID"
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="loan-stats no-print">
        {status === 'week' ? (
          <>
            <div className="loan-stat overdue">
              <span>Overdue</span>
              <strong>{weekLists.pending.length}</strong>
            </div>
            <div className="loan-stat upcoming">
              <span>Next 7 days</span>
              <strong>{weekLists.next7.length}</strong>
            </div>
            <div className="loan-stat overdue">
              <span>Overdue due</span>
              <strong>₹{money(weekPendingDue)}</strong>
            </div>
            <div className="loan-stat today">
              <span>Next 7 days due</span>
              <strong>₹{money(weekNextDue)}</strong>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`loan-stat today${status === 'today' ? ' is-on' : ''}`}
              onClick={() => setStatus('today')}
            >
              <span>Today EMI</span>
              <strong>{counts.today}</strong>
            </button>
            <div className="loan-stat overdue">
              <span>Overdue</span>
              <strong>{counts.overdue}</strong>
            </div>
            <div className="loan-stat upcoming">
              <span>Upcoming</span>
              <strong>{counts.upcoming}</strong>
            </div>
            <div className="loan-stat">
              <span>{status === 'closed' ? 'Closed loans' : 'Open loans'}</span>
              <strong>{status === 'closed' ? counts.closed : counts.open}</strong>
            </div>
          </>
        )}
      </div>

      {status === 'week' ? (
        <>
          <section className="loan-sheet-block">
            <h3 className="loan-sheet-h">
              Overdue
              {weekLists.pending.length ? <b>{weekLists.pending.length}</b> : null}
            </h3>
            {memberTable(weekLists.pending, busy ? 'Loading…' : 'No overdue members')}
          </section>
          <section className="loan-sheet-block">
            <h3 className="loan-sheet-h">
              Next 7 days
              {weekLists.next7.length ? <b>{weekLists.next7.length}</b> : null}
              <em>{fmtDate(weekLists.today)} – {fmtDate(weekLists.until)}</em>
            </h3>
            {memberTable(weekLists.next7, busy ? 'Loading…' : 'No EMI in the next 7 days')}
          </section>
        </>
      ) : (
      <div className="mst-card">
        <div className="mst-table-wrap">
          <table className={`mst-table mst-mobile-cards${status === 'today' ? ' mst-table-wide loan-today-table' : ''}`}>
            <thead>
              {status === 'today' ? (
                <tr>
                  <th className="num loan-serial">#</th>
                  <th className="act no-print">Collect</th>
                  <th>Borrower</th>
                  <th>Phone</th>
                  <th>Address</th>
                  <th>Type</th>
                  <th>Issue</th>
                  <th className="num">Loan</th>
                  <th className="num">EMI</th>
                  <th className="num">Due today</th>
                  <th className="num">Remaining</th>
                  <th>Paid</th>
                </tr>
              ) : (
                <tr>
                  <th className="act">{status === 'closed' ? 'Paid' : 'Collect'}</th>
                  <th>Borrower</th>
                  <th>Type</th>
                  <th>{status === 'closed' ? 'Last EMI' : 'Next EMI'}</th>
                  <th className="num">EMI</th>
                  <th>Paid</th>
                  <th className="num">Remaining</th>
                  <th>Status</th>
                </tr>
              )}
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td className="mst-empty" colSpan={status === 'today' ? 12 : 8}>
                    {emptyLabel}
                  </td>
                </tr>
              ) : status === 'today' ? visible.map((row, index) => (
                <tr
                  key={row.id}
                  className="mst-click-row"
                  onClick={() => openBorrower(row)}
                >
                  <td className="num loan-serial" data-label="#">{index + 1}</td>
                  <td className="act no-print" data-label="Collect">
                    <button
                      type="button"
                      className="mst-btn mst-btn-green"
                      onClick={(e) => {
                        e.stopPropagation();
                        openCollect(row);
                      }}
                    >
                      Collect
                    </button>
                  </td>
                  <td data-role="title" data-label="Borrower" className="loan-name">
                    <strong>{row.borrowerName}</strong>
                    <div className="loan-sub">{loanIdOf(row)}</div>
                  </td>
                  <td className="loan-phone" data-label="Phone">{row.phone || '—'}</td>
                  <td data-label="Address" className="loan-address">{row.address || '—'}</td>
                  <td className="loan-type" data-label="Type">
                    <strong>{String(row.collectionType || '').replace(/^\w/, (c) => c.toUpperCase())}</strong>
                    {row.scheduleLabel ? <div className="loan-sub">{row.scheduleLabel.replace(/\s·\s(Daily|Weekly|Monthly)$/i, '')}</div> : null}
                  </td>
                  <td className="loan-date" data-label="Issue">{fmtDate(row.issueDate)}</td>
                  <td className="num" data-label="Loan">₹{money(row.loanAmount)}</td>
                  <td className="num" data-label="EMI">₹{money(row.installmentAmount)}</td>
                  <td className="num" data-label="Due today">₹{money(row.currentBalance)}</td>
                  <td className="num" data-label="Remaining">₹{money(row.remaining)}</td>
                  <td className="loan-paid" data-label="Paid">
                    {row.paidCount}/{row.installmentCount}
                  </td>
                </tr>
              )) : visible.map((row) => (
                <tr
                  key={row.id}
                  className={`mst-click-row ${rowClass(row)}`.trim()}
                  onClick={() => openBorrower(row)}
                >
                  <td className="act" data-label="Collect">
                    {row.closed ? (
                      <span className="loan-status closed">Done</span>
                    ) : (
                      <button
                        type="button"
                        className="mst-btn mst-btn-green"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCollect(row);
                        }}
                      >
                        Collect
                      </button>
                    )}
                  </td>
                  <td data-role="title" data-label="Borrower" className="loan-name">
                    <strong>{row.borrowerName}</strong>
                    <div className="loan-sub">{row.phone} · {loanIdOf(row)}</div>
                  </td>
                  <td data-label="Type">{row.scheduleLabel || row.collectionType}</td>
                  <td data-label="Next EMI">
                    <strong>{fmtDate(row.nextDueDate)}</strong>
                    {row.todayDue && !row.closed ? <em className="loan-today-tag">Today</em> : null}
                  </td>
                  <td className="num" data-label="EMI">₹{money(row.installmentAmount)}</td>
                  <td data-label="Paid">
                    {row.paidCount}/{row.installmentCount}
                    {Number(row.currentPaid || 0) > 0 ? (
                      <div className="loan-sub">This EMI ₹{money(row.currentPaid)} / ₹{money(row.currentDue)}</div>
                    ) : (
                      <div className="loan-sub">{Math.max(0, (row.installmentCount || 0) - (row.paidCount || 0))} left</div>
                    )}
                  </td>
                  <td className="num" data-label="Remaining">₹{money(row.remaining)}</td>
                  <td data-label="Status">
                    <span className={`loan-status ${(row.status || '').toLowerCase()}`}>{statusLabel(row)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
            {status === 'today' && visible.length > 0 ? (
              <tfoot>
                <tr className="loan-today-total">
                  <td className="num loan-serial">{visible.length}</td>
                  <td className="no-print" />
                  <td colSpan={5}><strong>Total</strong></td>
                  <td className="num">₹{money(todayTotals.loan)}</td>
                  <td className="num">₹{money(todayTotals.emi)}</td>
                  <td className="num">₹{money(todayTotals.due)}</td>
                  <td className="num">₹{money(todayTotals.remaining)}</td>
                  <td />
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </div>
      )}

      {selected ? (
        <LoanOverlay onClose={closeCollect}>
          <form className="loan-modal" onClick={(e) => e.stopPropagation()} onSubmit={onCollect}>
            <div className="mst-card-h">
              Collect EMI
              <button type="button" className="mst-btn mst-btn-outline" onClick={closeCollect}>Close</button>
            </div>
            <div className="mst-card-b">
              <div className="loan-collect-head">
                <div>
                  <strong>{selected.borrowerName}</strong>
                  <div className="loan-sub">{selected.phone} · {loanIdOf(selected)}</div>
                </div>
                <span className={`loan-status ${(selected.status || '').toLowerCase()}`}>{statusLabel(selected)}</span>
              </div>
              <div className="loan-calc loan-calc-4">
                <div>
                  <span>This EMI date</span>
                  <strong>{fmtDate(selected.nextDueDate)}</strong>
                </div>
                <div>
                  <span>This EMI</span>
                  <strong>₹{money(selected.currentPaid || 0)} / ₹{money(selected.currentDue || selected.installmentAmount)}</strong>
                  <em className="loan-sub">EMI {(selected.paidCount || 0) + 1} of {selected.installmentCount}</em>
                </div>
                <div>
                  <span>This EMI left</span>
                  <strong>₹{money(selected.currentBalance || 0)}</strong>
                  <em className="loan-sub">Collect remaining on this EMI</em>
                </div>
                <div>
                  <span>Loan remaining</span>
                  <strong>₹{money(selected.remaining)}</strong>
                  <em className="loan-sub">{selected.paidCount || 0}/{selected.installmentCount || 0} EMIs complete</em>
                </div>
              </div>
              <div className="mst-form">
                <div className="mst-fg">
                  <label>Collection amount <span className="req">*</span></label>
                  <input
                    className="mst-inp"
                    value={amount}
                    inputMode="decimal"
                    onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                  />
                </div>
                <div className="mst-fg">
                  <label>Collection date <span className="req">*</span></label>
                  <input
                    className="mst-inp"
                    type="date"
                    value={collectedOn}
                    onChange={(e) => setCollectedOn(e.target.value)}
                  />
                </div>
                <div className="mst-fg span-2">
                  <label>Received in</label>
                  <div className="acc-pay">
                    <button type="button" className={payMode === 'CASH' ? 'on' : ''} onClick={() => setPayMode('CASH')}>Cash</button>
                    <button type="button" className={payMode === 'BANK' ? 'on' : ''} onClick={() => setPayMode('BANK')}>Bank</button>
                  </div>
                </div>
                {payMode === 'BANK' ? (
                  <div className="mst-fg span-2">
                    <label>Bank <span className="req">*</span></label>
                    <select className="mst-sel" value={bankId} onChange={(e) => setBankId(e.target.value)}>
                      <option value="">Select bank</option>
                      {banks.map((row) => (
                        <option key={row.id} value={row.id}>{row.name}</option>
                      ))}
                    </select>
                  </div>
                ) : null}
                <div className="mst-fg span-2">
                  <label>Notes</label>
                  <input
                    className="mst-inp"
                    value={notes}
                    placeholder="Optional"
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
              <div className="loan-modal-actions">
                <button type="submit" className="mst-btn mst-btn-green" disabled={saving}>
                  {saving ? 'Saving…' : 'Save collection'}
                </button>
              </div>
              <div className="loan-history">
                <div className="mst-card-h">Previous collections</div>
                {history.length === 0 ? (
                  <div className="prd-empty">No collections yet</div>
                ) : (
                  <table className="mst-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th className="num">Amount</th>
                        <th>Installment</th>
                        <th>Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((item) => (
                        <tr key={item.id}>
                          <td>{fmtDate(item.collectedOn)}</td>
                          <td className="num">₹{money(item.amount)}</td>
                          <td>
                            <span className={`loan-status ${(item.statusLabel || '').toLowerCase()}`}>
                              {item.statusLabel || 'Paid'}
                            </span>
                            <div className="loan-sub">{item.detail || (item.installmentNo ? `EMI ${item.installmentNo}` : '—')}</div>
                          </td>
                          <td>{item.notes || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </form>
        </LoanOverlay>
      ) : null}
    </div>
  );
};

export default LoanTrackerPage;
