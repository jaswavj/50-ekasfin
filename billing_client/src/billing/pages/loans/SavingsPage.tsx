import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { accData, accError, accountApi } from '../../../api/accounts/account-api-service';
import { loanApi, loanData, loanError, loanIdOf } from '../../../api/loans/loan-api-service';
import { routerPathNames } from '../../../routes/routerPathNames';
import '../master/Master.css';
import '../accounts/Account.css';
import './Loan.css';
import LoanOverlay from './LoanOverlay';

type SavingRow = {
  borrowerId: number;
  name: string;
  phone: string;
  total: number;
  entries: number;
};

type SavingEntry = {
  id: number;
  loanId?: number;
  loanNo?: string;
  collectionId?: number;
  amount: number;
  collectedOn: string;
  kind: 'COLLECT' | 'RETURN' | 'USE' | string;
};

type SavingLedger = {
  borrowerId: number;
  name: string;
  phone: string;
  total: number;
  entries: number;
  items: SavingEntry[];
};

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

const initials = (name: string) => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const SavingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [rows, setRows] = useState<SavingRow[]>([]);
  const [term, setTerm] = useState('');
  const [tab, setTab] = useState<'balance' | 'settled'>('balance');
  const [busy, setBusy] = useState(false);
  const [ledger, setLedger] = useState<SavingLedger | null>(null);
  const [returnAmt, setReturnAmt] = useState('');
  const [returnOn, setReturnOn] = useState(todayIso());
  const [payMode, setPayMode] = useState<'CASH' | 'BANK'>('CASH');
  const [bankId, setBankId] = useState('');
  const [banks, setBanks] = useState<Array<{ id: number; name: string }>>([]);
  const [notes, setNotes] = useState('');
  const [settling, setSettling] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setRows(loanData<SavingRow[]>(await loanApi.savings()) || []);
    } catch (err) {
      toast.error(loanError(err, 'Could not load savings'));
      setRows([]);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const q = term.trim().toLowerCase();
  const matched = useMemo(() => {
    const list = q
      ? rows.filter((row) => `${row.name} ${row.phone}`.toLowerCase().includes(q))
      : rows;
    return [...list].sort((a, b) => Number(b.total || 0) - Number(a.total || 0));
  }, [rows, q]);
  const withBalance = matched.filter((row) => Number(row.total || 0) > 0.001);
  const settled = matched.filter((row) => Number(row.total || 0) <= 0.001);
  const visible = tab === 'settled' ? settled : withBalance;
  const total = withBalance.reduce((sum, row) => sum + Number(row.total || 0), 0);
  const entryCount = matched.reduce((sum, row) => sum + Number(row.entries || 0), 0);
  const average = withBalance.length ? total / withBalance.length : 0;
  const top = withBalance[0];

  const openCustomer = async (row: SavingRow) => {
    try {
      const detail = loanData<SavingLedger>(await loanApi.savingLedger(row.borrowerId));
      setLedger(detail);
      const bal = Number(detail.total || 0);
      setReturnAmt(bal > 0 ? String(bal) : '');
      setReturnOn(todayIso());
      setPayMode('CASH');
      setNotes('');
      accountApi.banks(true)
        .then((res) => {
          const list = accData<Array<{ id: number; name: string }>>(res) || [];
          setBanks(list);
          setBankId(list[0] ? String(list[0].id) : '');
        })
        .catch((err) => toast.error(accError(err, 'Could not load banks')));
    } catch (err) {
      toast.error(loanError(err, 'Could not load saving details'));
    }
  };

  const closeCustomer = () => {
    if (settling) return;
    setLedger(null);
  };

  const onSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ledger) return;
    const value = Number(returnAmt);
    const balance = Number(ledger.total || 0);
    if (!value || value <= 0) {
      toast.warning('Enter how much to return');
      return;
    }
    if (value > balance + 0.001) {
      toast.warning('Return cannot be more than saving balance');
      return;
    }
    if (!returnOn) {
      toast.warning('Return date is required');
      return;
    }
    if (payMode === 'BANK' && !bankId) {
      toast.warning('Select a bank');
      return;
    }
    setSettling(true);
    try {
      const next = loanData<SavingLedger>(await loanApi.settleSaving(ledger.borrowerId, {
        amount: value,
        collectedOn: returnOn,
        notes: notes.trim(),
        payMode,
        bankId: payMode === 'BANK' ? Number(bankId) : null,
      }));
      toast.success(`Returned ₹${money(value)} to ${ledger.name} by ${payMode === 'BANK' ? 'bank' : 'cash'}`);
      setLedger(next);
      setReturnAmt(Number(next.total || 0) > 0 ? String(next.total) : '');
      setNotes('');
      await load();
      if (Number(next.total || 0) <= 0) {
        setTab('settled');
      }
    } catch (err) {
      toast.error(loanError(err, 'Could not return saving'));
    } finally {
      setSettling(false);
    }
  };

  const openProfile = (row: { borrowerId: number; name: string; phone: string }) => {
    const params = new URLSearchParams();
    if (row.borrowerId) params.set('borrowerId', String(row.borrowerId));
    if (row.phone) params.set('phone', row.phone);
    if (row.name) params.set('name', row.name);
    navigate(`${routerPathNames.loans.borrowerReport}?${params.toString()}`);
  };

  return (
    <div className="mst-page sav-page">
      <header className="sav-hero">
        <div>
          <p className="sav-kicker"><i className="fas fa-piggy-bank" /> Member savings</p>
          <h2>Customer saving total</h2>
          <p>Click a customer for transactions and return. Settled customers stay under Settled.</p>
        </div>
        <div className="mst-search prd-search sav-search">
          <i className="fas fa-search" />
          <input
            className="mst-inp"
            value={term}
            placeholder="Search name or phone"
            onChange={(e) => setTerm(e.target.value)}
          />
        </div>
      </header>

      <section className="sav-kpis">
        <article className="sav-kpi teal">
          <i className="fas fa-users" />
          <div>
            <span>Customers</span>
            <strong>{visible.length}</strong>
            <em>{withBalance.length} with balance · {settled.length} settled</em>
          </div>
        </article>
        <article className="sav-kpi green">
          <i className="fas fa-piggy-bank" />
          <div>
            <span>Total savings</span>
            <strong>₹{money(total)}</strong>
            <em>{entryCount} collection{entryCount === 1 ? '' : 's'}</em>
          </div>
        </article>
        <article className="sav-kpi navy">
          <i className="fas fa-chart-line" />
          <div>
            <span>Average balance</span>
            <strong>₹{money(average)}</strong>
            <em>{top ? `Highest ${top.name}` : 'No savings yet'}</em>
          </div>
        </article>
      </section>

      <div className="loan-seg sav-tabs" role="tablist" aria-label="Saving status">
        <button type="button" className={tab === 'balance' ? 'on' : ''} onClick={() => setTab('balance')}>
          Balance{withBalance.length ? ` (${withBalance.length})` : ''}
        </button>
        <button type="button" className={tab === 'settled' ? 'on' : ''} onClick={() => setTab('settled')}>
          Settled{settled.length ? ` (${settled.length})` : ''}
        </button>
      </div>

      <section className="sav-list">
        <div className="sav-list-h">
          <h3>{tab === 'settled' ? 'Settled customers' : 'Customers with balance'}</h3>
          <span>{visible.length} {visible.length === 1 ? 'member' : 'members'}</span>
        </div>
        {visible.length === 0 ? (
          <div className="sav-empty">
            <i className="fas fa-piggy-bank" />
            <strong>
              {busy
                ? 'Loading savings…'
                : tab === 'settled'
                  ? 'No settled customers'
                  : 'No saving balance'}
            </strong>
            <p>
              {busy
                ? 'Please wait.'
                : tab === 'settled'
                  ? 'After you return the full saving, the customer moves here. Click to see transactions.'
                  : 'Saving collected with EMI will show here.'}
            </p>
          </div>
        ) : visible.map((row, index) => {
          const share = total > 0 ? Math.max(4, Math.round((Number(row.total || 0) / total) * 100)) : 0;
          const closed = Number(row.total || 0) <= 0.001;
          return (
            <button
              key={row.borrowerId}
              type="button"
              className={`sav-row${closed ? ' is-settled' : index === 0 ? ' is-top' : ''}`}
              onClick={() => openCustomer(row)}
            >
              <span className="sav-avatar">{initials(row.name)}</span>
              <span className="sav-who">
                <strong>{row.name}</strong>
                <em><i className="fas fa-phone" /> {row.phone}</em>
              </span>
              <span className="sav-entries">{closed ? 'Settled' : `${row.entries} ${row.entries === 1 ? 'entry' : 'entries'}`}</span>
              <span className="sav-amt">
                <b>₹{money(row.total)}</b>
                {!closed ? <span className="sav-bar" style={{ width: `${share}%` }} /> : null}
              </span>
              <i className="fas fa-chevron-right sav-go" />
            </button>
          );
        })}
      </section>

      {ledger ? (
        <LoanOverlay onClose={closeCustomer}>
          <div className="loan-modal loan-modal-wide loan-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ld-head">
              <div>
                <em>Saving account</em>
                <h3>{ledger.name}</h3>
                <p><i className="fas fa-phone" /> {ledger.phone}</p>
              </div>
              <div className="ld-head-actions">
                <button
                  type="button"
                  className="mst-btn mst-btn-outline"
                  onClick={() => openProfile(ledger)}
                >
                  Profile
                </button>
                <button type="button" className="ld-close" onClick={closeCustomer} aria-label="Close">
                  <i className="fas fa-times" />
                </button>
              </div>
            </div>
            <div className="ld-body">
              <div className="loan-save-hl">
                <span>Saving balance</span>
                <strong>₹{money(ledger.total)}</strong>
                <em>{ledger.entries} transaction{ledger.entries === 1 ? '' : 's'}</em>
              </div>

              <form className="sav-settle" onSubmit={onSettle}>
                <div className="sav-settle-h">Return / settle</div>
                <div className="mst-form">
                  <div className="mst-fg">
                    <label>Return amount <span className="req">*</span></label>
                    <input
                      className="mst-inp"
                      value={returnAmt}
                      inputMode="decimal"
                      disabled={settling || Number(ledger.total || 0) <= 0}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/[^\d.]/g, '');
                        const cap = Number(ledger.total || 0);
                        const n = Number(cleaned);
                        if (!cleaned) {
                          setReturnAmt('');
                          return;
                        }
                        setReturnAmt(Number.isFinite(n) && n > cap ? String(cap) : cleaned);
                      }}
                    />
                  </div>
                  <div className="mst-fg">
                    <label>Return date <span className="req">*</span></label>
                    <input
                      className="mst-inp"
                      type="date"
                      value={returnOn}
                      disabled={settling}
                      onChange={(e) => setReturnOn(e.target.value)}
                    />
                  </div>
                  <div className="mst-fg span-2">
                    <label>Pay from</label>
                    <div className="acc-pay">
                      <button type="button" className={payMode === 'CASH' ? 'on' : ''} disabled={settling} onClick={() => setPayMode('CASH')}>Cash</button>
                      <button type="button" className={payMode === 'BANK' ? 'on' : ''} disabled={settling} onClick={() => setPayMode('BANK')}>Bank</button>
                    </div>
                  </div>
                  {payMode === 'BANK' ? (
                    <div className="mst-fg span-2">
                      <label>Bank <span className="req">*</span></label>
                      <select className="mst-sel" value={bankId} disabled={settling} onChange={(e) => setBankId(e.target.value)}>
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
                      disabled={settling}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                </div>
                <div className="loan-modal-actions">
                  <button type="submit" className="mst-btn mst-btn-green" disabled={settling || Number(ledger.total || 0) <= 0}>
                    {settling
                      ? 'Returning…'
                      : `Return ₹${money(Number(returnAmt) || 0)} · ${payMode === 'BANK' ? 'Bank' : 'Cash'}`}
                  </button>
                </div>
              </form>

              <div className="br-history">
                <h5>Transactions {ledger.items.length > 0 ? <b>{ledger.items.length}</b> : null}</h5>
                {ledger.items.length === 0 ? (
                  <p className="br-empty">No saving transactions</p>
                ) : (
                  <table className="mst-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Loan</th>
                        <th>Type</th>
                        <th className="num">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledger.items.map((item) => (
                        <tr key={item.id}>
                          <td>{fmtDate(item.collectedOn)}</td>
                          <td>{item.loanNo || loanIdOf(item) || '—'}</td>
                          <td>
                            <span className={`loan-status ${item.kind === 'COLLECT' ? 'paid' : 'overdue'}`}>
                              {item.kind === 'RETURN' ? 'Returned' : item.kind === 'USE' ? 'Used for EMI' : 'Collected'}
                            </span>
                          </td>
                          <td className={`num ${item.kind === 'COLLECT' ? 'loan-pos' : 'loan-neg'}`}>
                            {item.kind === 'COLLECT' ? '+' : '−'}₹{money(item.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </LoanOverlay>
      ) : null}
    </div>
  );
};

export default SavingsPage;
