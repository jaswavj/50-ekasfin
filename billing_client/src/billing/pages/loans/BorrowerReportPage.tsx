import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { loanApi, loanData, loanError, loanIdOf, paidInLabel } from '../../../api/loans/loan-api-service';
import LoanApplicationPrint, { LoanPrintData } from './LoanApplicationPrint';
import LoanConfirm from './LoanConfirm';
import '../master/Master.css';
import './Loan.css';
import LoanDocuments from './LoanDocuments';
import LoanOverlay from './LoanOverlay';

type Borrower = {
  id: number;
  loanNo?: string;
  name: string;
  phone: string;
  address: string;
  idType: string;
  idNo: string;
};

type CollectionRow = {
  id: number;
  amount: number;
  savingAmount?: number;
  collectedOn: string;
  notes: string;
  installmentNo?: number;
  statusLabel?: string;
  detail?: string;
  payMode?: string;
  bankName?: string;
  creditPayMode?: string;
  creditBankName?: string;
  paidIn?: string;
};

type LoanDetail = {
  id: number;
  loanNo?: string;
  borrowerName: string;
  phone: string;
  address: string;
  idType: string;
  idNo: string;
  nomineeName: string;
  nomineePhone: string;
  nomineeRelation?: string;
  nomineeAddress: string;
  notes: string;
  collectionType: string;
  collectionDay: number | null;
  scheduleLabel: string;
  loanAmount: number;
  savingAmount?: number;
  savingCollected?: number;
  borrowerSavingTotal?: number;
  installmentAmount: number;
  installmentCount: number;
  paidCount: number;
  remainingCount: number;
  paidAmount: number;
  totalAmount: number;
  remaining: number;
  currentPaid?: number;
  currentDue?: number;
  currentBalance?: number;
  profitAmount: number;
  issueDate: string;
  emiStartDate?: string;
  nextDueDate: string;
  overdueDays: number;
  todayDue: boolean;
  closed: boolean;
  status: string;
  collections: CollectionRow[];
};

type Report = {
  borrowerId: number;
  name: string;
  phone: string;
  address: string;
  idType: string;
  idNo: string;
  loanCount: number;
  openCount: number;
  totalLoan: number;
  totalCollectable: number;
  totalPaid: number;
  totalBalance: number;
  totalSaving?: number;
  loans: LoanDetail[];
};

const money = (n: number) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
};

const lastCollectionDate = (issueDate: string, collectionType: string, count: number) => {
  if (!issueDate || count < 1) return '—';
  const start = new Date(`${issueDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return fmtDate(issueDate);
  const end = new Date(start);
  const type = (collectionType || '').toLowerCase();
  if (type === 'weekly') end.setDate(end.getDate() + (count - 1) * 7);
  else if (type === 'monthly') end.setMonth(end.getMonth() + (count - 1));
  else end.setDate(end.getDate() + (count - 1));
  const y = end.getFullYear();
  const m = String(end.getMonth() + 1).padStart(2, '0');
  const d = String(end.getDate()).padStart(2, '0');
  return fmtDate(`${y}-${m}-${d}`);
};

const statusLabel = (row: LoanDetail) => {
  if (row.closed || row.status === 'CLOSED') return 'Closed';
  if (row.todayDue || row.status === 'TODAY') return 'Today';
  if (row.status === 'OVERDUE') return row.overdueDays > 1 ? `${row.overdueDays} days overdue` : 'Overdue';
  return 'Upcoming';
};

const Metric = ({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: string }) => (
  <div className={`br-metric ${tone || ''}`}>
    <span>{label}</span>
    <strong>{value}</strong>
    {hint ? <em>{hint}</em> : null}
  </div>
);

const BorrowerReportPage: React.FC = () => {
  const [params] = useSearchParams();
  const [term, setTerm] = useState('');
  const [suggestions, setSuggestions] = useState<Borrower[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [tab, setTab] = useState<'loans' | 'history'>('loans');
  const [selected, setSelected] = useState<LoanDetail | null>(null);
  const [loanPrint, setLoanPrint] = useState<LoanPrintData | null>(null);
  const [pending, setPending] = useState<{ id: number; amount: number; collectedOn: string; loanId: number } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const searchSeq = useRef(0);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const searchBorrowers = (value: string) => {
    const q = value.trim();
    setOpen(true);
    if (q.length < 1) {
      setSuggestions([]);
      return;
    }
    const seq = ++searchSeq.current;
    loanApi.searchBorrowers(q)
      .then((res) => {
        if (seq !== searchSeq.current) return;
        setSuggestions(loanData<Borrower[]>(res) || []);
      })
      .catch(() => {
        if (seq !== searchSeq.current) return;
        setSuggestions([]);
      });
  };

  const loadReport = useCallback(async (borrower: Pick<Borrower, 'id' | 'phone' | 'name'>) => {
    setBusy(true);
    setOpen(false);
    setSuggestions([]);
    setSelected(null);
    try {
      const res = await loanApi.borrowerReport(borrower.id, borrower.phone);
      setReport(loanData<Report>(res));
    } catch (err) {
      toast.error(loanError(err, 'Could not load borrower report'));
      setReport(null);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const id = Number(params.get('borrowerId') || 0);
    const phone = params.get('phone') || '';
    const name = params.get('name') || '';
    if (params.get('tab') === 'history') {
      setTab('history');
    }
    if (id > 0 || phone) {
      setTerm(name && phone ? `${name} · ${phone}` : name || phone);
      loadReport({ id, phone, name });
    }
  }, [params, loadReport]);

  const pickBorrower = (row: Borrower) => {
    setTerm(`${row.name} · ${row.phone}`);
    loadReport(row);
  };

  const onSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = term.trim();
    if (!q) {
      toast.warning('Type a name, phone or loan ID');
      return;
    }
    if (suggestions.length === 1) {
      pickBorrower(suggestions[0]);
      return;
    }
    const digits = q.replace(/\D/g, '');
    if (digits.length === 10) {
      loadReport({ id: 0, phone: digits, name: q });
      return;
    }
    if (suggestions.length > 0) {
      pickBorrower(suggestions[0]);
      return;
    }
    toast.warning('Choose a borrower from the list');
  };

  const closeLoan = () => setSelected(null);

  const printLoan = (loan: LoanDetail) => {
    if (!report) return;
    setLoanPrint({
      loanNo: loanIdOf(loan),
      name: report.name || loan.borrowerName,
      phone: report.phone || loan.phone,
      address: loan.address || report.address,
      idType: loan.idType || report.idType,
      idNo: loan.idNo || report.idNo,
      nomineeName: loan.nomineeName || '',
      nomineePhone: loan.nomineePhone || '',
      nomineeRelation: loan.nomineeRelation || '',
      nomineeAddress: loan.nomineeAddress || '',
      loanAmount: Number(loan.loanAmount || 0),
      savingAmount: Number(loan.savingAmount || 0),
      collectionType: String(loan.collectionType || '').replace(/^\w/, (c) => c.toUpperCase()),
      collectionDayLabel: loan.scheduleLabel || '',
      installmentCount: Number(loan.installmentCount || 0),
      installmentAmount: Number(loan.installmentAmount || 0),
      totalAmount: Number(loan.totalAmount || 0),
      profitAmount: Number(loan.profitAmount || 0),
      issueDate: fmtDate(loan.issueDate),
      emiStartDate: fmtDate(loan.emiStartDate || loan.issueDate),
      lastDate: lastCollectionDate(loan.emiStartDate || loan.issueDate, loan.collectionType, Number(loan.installmentCount || 0)),
      notes: loan.notes || '',
    });
  };

  const payments = useMemo(() => {
    if (!report) return [];
    const rows = report.loans.flatMap((loan) =>
      (loan.collections || []).map((item) => ({
        ...item,
        loanId: loan.id,
        loanNo: loan.loanNo,
        scheduleLabel: loan.scheduleLabel || loan.collectionType,
      }))
    );
    return rows.sort((a, b) => {
      const byDate = (b.collectedOn || '').localeCompare(a.collectedOn || '');
      return byDate !== 0 ? byDate : Number(b.id || 0) - Number(a.id || 0);
    });
  }, [report]);

  const refreshReport = async (keepLoanId?: number) => {
    if (!report) return;
    const res = await loanApi.borrowerReport(report.borrowerId, report.phone);
    const next = loanData<Report>(res);
    setReport(next);
    if (keepLoanId) {
      setSelected(next.loans.find((loan) => loan.id === keepLoanId) || null);
    }
  };

  const cancelPayment = async () => {
    if (!pending) return;
    setCancelling(true);
    try {
      const res = await loanApi.cancelCollection(pending.id);
      loanData(res);
      toast.success(`Cancelled ₹${money(pending.amount)}`);
      const loanId = selected?.id || pending.loanId;
      setPending(null);
      await refreshReport(loanId);
    } catch (err) {
      toast.error(loanError(err, 'Could not cancel this payment'));
    } finally {
      setCancelling(false);
    }
  };

  const openLoanFromPayment = (loanId: number) => {
    const loan = report?.loans.find((row) => row.id === loanId);
    if (loan) setSelected(loan);
  };

  const rowClass = (loan: LoanDetail) => {
    if (loan.closed) return '';
    if (loan.todayDue || loan.status === 'TODAY') return 'loan-row-today';
    if (loan.status === 'OVERDUE') return 'loan-row-overdue';
    return '';
  };

  return (
    <div className="mst-page loan-report">
      {loanPrint ? (
        <LoanApplicationPrint data={loanPrint} onClose={() => setLoanPrint(null)} />
      ) : null}
      <div className="prd-head br-head">
        <h2 className="mst-title"><i className="fas fa-id-card" /> Member profile view</h2>
        <form className="br-search" onSubmit={onSearchSubmit} ref={boxRef}>
          <div className="rpt-ac">
            <input
              className="mst-inp"
              value={term}
              autoComplete="off"
              placeholder="Search name, phone or loan ID"
              onChange={(e) => {
                setTerm(e.target.value);
                searchBorrowers(e.target.value);
              }}
              onFocus={() => term.trim() && searchBorrowers(term)}
            />
            {open && suggestions.length > 0 ? (
              <div className="rpt-suggest">
                {suggestions.map((row) => (
                  <button key={row.id} type="button" onClick={() => pickBorrower(row)}>
                    <span>{row.name} · {row.phone}{row.loanNo ? ` · ${row.loanNo}` : ''}</span>
                    {row.idNo ? <em className="rpt-suggest-tag">{row.idType} {row.idNo}</em> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <button type="submit" className="mst-btn mst-btn-primary" disabled={busy}>
            {busy ? 'Loading…' : 'Show'}
          </button>
        </form>
      </div>

      {!report && !busy ? (
        <div className="mst-card">
          <div className="prd-empty">Search a borrower to see loans. Click a row for full details and payment history.</div>
        </div>
      ) : null}

      {report ? (
        <>
          <section className="br-profile">
            <div className="br-who">
              <h3>{report.name}</h3>
              <p>
                <i className="fas fa-phone" /> {report.phone || '—'}
                {report.idType && report.idNo ? <span> · {report.idType} {report.idNo}</span> : null}
              </p>
              {report.address ? <p className="br-address">{report.address}</p> : null}
            </div>
            <div className="br-summary">
              <Metric label="Balance" value={`₹${money(report.totalBalance)}`} tone="warn" />
              <Metric label="Paid" value={`₹${money(report.totalPaid)}`} tone="ok" />
              <Metric label="Loan amount" value={`₹${money(report.totalLoan)}`} tone="loan" />
              <Metric label="Savings" value={`₹${money(report.totalSaving || 0)}`} tone="ok" />
              <Metric
                label="Loans"
                value={report.loanCount}
                hint={report.openCount > 0 ? `${report.openCount} open` : 'All closed'}
                tone="count"
              />
            </div>
          </section>

          <div className="loan-seg br-tabs">
            <button type="button" className={tab === 'loans' ? 'on' : ''} onClick={() => setTab('loans')}>
              Loans
            </button>
            <button type="button" className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
              Payment history
            </button>
          </div>

          {tab === 'loans' ? (
          <div className="mst-card">
            <div className="mst-table-wrap">
              <table className="mst-table mst-mobile-cards">
                <thead>
                  <tr>
                    <th>Loan</th>
                    <th>Type</th>
                    <th className="num">EMI</th>
                    <th>Paid</th>
                    <th className="num">Balance</th>
                    <th>Next EMI</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {report.loans.length === 0 ? (
                    <tr>
                      <td className="mst-empty" colSpan={7}>
                        {busy ? 'Loading…' : 'No loans found for this borrower.'}
                      </td>
                    </tr>
                  ) : report.loans.map((loan) => (
                    <tr
                      key={loan.id}
                      className={`mst-click-row ${rowClass(loan)}`.trim()}
                      onClick={() => setSelected(loan)}
                    >
                      <td data-role="title" data-label="Loan" className="loan-name">
                        <strong>{loanIdOf(loan)}</strong>
                        <div className="loan-sub">{fmtDate(loan.issueDate)}</div>
                      </td>
                      <td data-label="Type">{loan.scheduleLabel || loan.collectionType}</td>
                      <td className="num" data-label="EMI">
                        ₹{money(loan.installmentAmount)}
                        {Number(loan.savingAmount || 0) > 0 ? (
                          <div className="loan-sub">Saving ₹{money(loan.savingAmount || 0)}</div>
                        ) : null}
                      </td>
                      <td data-label="Paid">
                        {loan.paidCount}/{loan.installmentCount}
                        <div className="loan-sub">₹{money(loan.paidAmount)}</div>
                      </td>
                      <td className="num" data-label="Balance">₹{money(loan.remaining)}</td>
                      <td data-label="Next EMI">
                        <strong>{loan.closed ? 'Closed' : fmtDate(loan.nextDueDate)}</strong>
                        {loan.todayDue && !loan.closed ? <em className="loan-today-tag">Today</em> : null}
                      </td>
                      <td data-label="Status">
                        <span className={`loan-status ${(loan.status || '').toLowerCase()}`}>{statusLabel(loan)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          ) : (
          <div className="mst-card">
            <div className="mst-table-wrap">
              <table className="mst-table mst-mobile-cards">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Loan</th>
                    <th className="num">Amount</th>
                    <th className="num">Saving</th>
                    <th>Installment</th>
                    <th>Paid in</th>
                    <th>Notes</th>
                    <th className="act">Cancel</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.length === 0 ? (
                    <tr>
                      <td className="mst-empty" colSpan={8}>
                        {busy ? 'Loading…' : 'No payments yet'}
                      </td>
                    </tr>
                  ) : payments.map((item) => (
                    <tr
                      key={item.id}
                      className="mst-click-row"
                      onClick={() => openLoanFromPayment(item.loanId)}
                    >
                      <td data-role="title" data-label="Date"><strong>{fmtDate(item.collectedOn)}</strong></td>
                      <td data-label="Loan">
                        <strong>{loanIdOf(item)}</strong>
                        <div className="loan-sub">{item.scheduleLabel || '—'}</div>
                      </td>
                      <td className="num" data-label="Amount">₹{money(item.amount)}</td>
                      <td className="num" data-label="Saving">
                        {Number(item.savingAmount || 0) > 0 ? `₹${money(item.savingAmount || 0)}` : '—'}
                      </td>
                      <td data-label="Installment">
                        <span className={`loan-status ${(item.statusLabel || '').toLowerCase()}`}>
                          {item.statusLabel || 'Paid'}
                        </span>
                        <div className="loan-sub">{item.detail || (item.installmentNo ? `EMI ${item.installmentNo}` : '—')}</div>
                      </td>
                      <td data-label="Paid in">{paidInLabel(item)}</td>
                      <td data-label="Notes">{item.notes || '—'}</td>
                      <td className="act" data-label="Cancel">
                        <button
                          type="button"
                          className="mst-btn mst-btn-danger"
                          disabled={busy || cancelling}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPending({
                              id: item.id,
                              amount: item.amount,
                              collectedOn: item.collectedOn,
                              loanId: item.loanId,
                            });
                          }}
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </>
      ) : null}

      {selected ? (
        <LoanOverlay onClose={pending ? () => undefined : closeLoan}>
          <div className="loan-modal loan-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ld-head">
              <div>
                <em>{loanIdOf(selected)}</em>
                <h3>{selected.scheduleLabel || selected.collectionType}</h3>
                <p>Issued {fmtDate(selected.issueDate)} · EMI from {fmtDate(selected.emiStartDate || selected.issueDate)}</p>
              </div>
              <div className="ld-head-actions">
                <button
                  type="button"
                  className="mst-btn mst-btn-outline"
                  onClick={() => printLoan(selected)}
                >
                  <i className="fas fa-print" /> Print
                </button>
                <span className={`loan-status ${(selected.status || '').toLowerCase()}`}>{statusLabel(selected)}</span>
                <button type="button" className="ld-close" onClick={closeLoan} aria-label="Close">
                  <i className="fas fa-times" />
                </button>
              </div>
            </div>
            <div className="ld-body">
              <div className="ld-hero">
                <div className={`ld-hero-card ${selected.remaining > 0 ? 'warn' : 'ok'}`}>
                  <span>Balance</span>
                  <strong>₹{money(selected.remaining)}</strong>
                  <em>{selected.remaining > 0 ? 'Still to collect' : 'Fully collected'}</em>
                </div>
                <div className={`ld-hero-card ${selected.closed ? 'ok' : selected.todayDue ? 'today' : 'info'}`}>
                  <span>Next EMI</span>
                  <strong>{selected.closed ? 'Closed' : fmtDate(selected.nextDueDate)}</strong>
                  <em>EMI ₹{money(selected.installmentAmount)}</em>
                </div>
                <div className="ld-hero-card loan">
                  <span>Collected</span>
                  <strong>{selected.paidCount}/{selected.installmentCount}</strong>
                  <em>
                    {Number(selected.currentPaid || 0) > 0
                      ? `This EMI ₹${money(selected.currentPaid || 0)} / ₹${money(selected.currentDue || selected.installmentAmount)}`
                      : `₹${money(selected.paidAmount)} paid`}
                  </em>
                </div>
              </div>
              <div className="br-split">
                <div className="br-box">
                  <h5>Loan</h5>
                  <dl>
                    <div><dt>Loan amount</dt><dd>₹{money(selected.loanAmount)}</dd></div>
                    <div><dt>Saving / EMI</dt><dd>₹{money(selected.savingAmount || 0)}</dd></div>
                    <div><dt>Saving collected</dt><dd>₹{money(selected.savingCollected || 0)}</dd></div>
                    <div><dt>Issue date</dt><dd>{fmtDate(selected.issueDate)}</dd></div>
                    <div><dt>EMI start date</dt><dd>{fmtDate(selected.emiStartDate || selected.issueDate)}</dd></div>
                    <div><dt>Total to collect</dt><dd>₹{money(selected.totalAmount)}</dd></div>
                    <div><dt>Paid</dt><dd className="loan-pos">₹{money(selected.paidAmount)}</dd></div>
                    <div><dt>Profit</dt><dd className={selected.profitAmount >= 0 ? 'loan-pos' : 'loan-neg'}>₹{money(selected.profitAmount)}</dd></div>
                    {selected.notes ? <div className="full"><dt>Notes</dt><dd>{selected.notes}</dd></div> : null}
                  </dl>
                </div>
                <div className="br-box">
                  <h5>Nominee</h5>
                  <dl>
                    <div><dt>Name</dt><dd>{selected.nomineeName || '—'}</dd></div>
                    <div><dt>Relation</dt><dd>{selected.nomineeRelation || '—'}</dd></div>
                    <div><dt>Phone</dt><dd>{selected.nomineePhone || '—'}</dd></div>
                    <div className="full"><dt>Address</dt><dd>{selected.nomineeAddress || '—'}</dd></div>
                  </dl>
                </div>
              </div>
              <LoanDocuments loanId={selected.id} />
              <div className="br-history">
                <h5>Payment history {selected.collections.length > 0 ? <b>{selected.collections.length}</b> : null}</h5>
                {selected.collections.length === 0 ? (
                  <p className="br-empty">No collections yet</p>
                ) : (
                  <table className="mst-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Date</th>
                        <th className="num">Amount</th>
                        <th className="num">Saving</th>
                        <th>Installment</th>
                        <th>Paid in</th>
                        <th>Notes</th>
                        <th className="act">Cancel</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.collections.map((item, index) => (
                        <tr key={item.id}>
                          <td>{index + 1}</td>
                          <td>{fmtDate(item.collectedOn)}</td>
                          <td className="num">₹{money(item.amount)}</td>
                          <td className="num">{Number(item.savingAmount || 0) > 0 ? `₹${money(item.savingAmount || 0)}` : '—'}</td>
                          <td>
                            <span className={`loan-status ${(item.statusLabel || '').toLowerCase()}`}>
                              {item.statusLabel || 'Paid'}
                            </span>
                            <div className="loan-sub">{item.detail || (item.installmentNo ? `EMI ${item.installmentNo}` : '—')}</div>
                          </td>
                          <td>{paidInLabel(item)}</td>
                          <td>{item.notes || '—'}</td>
                          <td className="act">
                            <button
                              type="button"
                              className="mst-btn mst-btn-danger"
                              disabled={cancelling}
                              onClick={() => setPending({
                                id: item.id,
                                amount: item.amount,
                                collectedOn: item.collectedOn,
                                loanId: selected.id,
                              })}
                            >
                              Cancel
                            </button>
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

      {pending ? (
        <LoanConfirm
          title="Cancel this payment?"
          message={`Cancel ₹${money(pending.amount)} collected on ${fmtDate(pending.collectedOn)}? This amount will go back to the loan balance.`}
          confirmLabel="Cancel payment"
          busy={cancelling}
          onKeep={() => setPending(null)}
          onConfirm={cancelPayment}
        />
      ) : null}
    </div>
  );
};

export default BorrowerReportPage;
