import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { loanApi, loanData, loanError } from '../../../api/loans/loan-api-service';
import { routerPathNames } from '../../../routes/routerPathNames';
import '../master/Master.css';
import './Loan.css';

type LoanRow = {
  id: number;
  borrowerId: number;
  borrowerName: string;
  phone: string;
  collectionType: string;
  scheduleLabel: string;
  loanAmount: number;
  installmentAmount: number;
  installmentCount: number;
  paidCount: number;
  paidAmount: number;
  totalAmount: number;
  remaining: number;
  issueDate: string;
  nextDueDate: string;
  closed: boolean;
  status: string;
  todayDue: boolean;
  overdueDays: number;
};

type DateReport = {
  fromDate: string;
  toDate: string;
  loanCount: number;
  totalLoan: number;
  totalCollectable: number;
  totalPaid: number;
  totalBalance: number;
  loans: LoanRow[];
};

const money = (n: number) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const todayIso = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

const monthStartIso = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${m}-01`;
};

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
};

const statusLabel = (row: LoanRow) => {
  if (row.closed || row.status === 'CLOSED') return 'Closed';
  if (row.todayDue || row.status === 'TODAY') return 'Today';
  if (row.status === 'OVERDUE') return row.overdueDays > 1 ? `${row.overdueDays} days overdue` : 'Overdue';
  return 'Upcoming';
};

const LoanDateReportPage: React.FC = () => {
  const navigate = useNavigate();
  const [fromDate, setFromDate] = useState(monthStartIso());
  const [toDate, setToDate] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<DateReport | null>(null);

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
      const res = await loanApi.dateReport(from, to);
      setReport(loanData<DateReport>(res));
    } catch (err) {
      toast.error(loanError(err, 'Could not load loan report'));
      setReport(null);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    load(monthStartIso(), todayIso());
  }, [load]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    load(fromDate, toDate);
  };

  const openBorrower = (row: LoanRow) => {
    const q = new URLSearchParams();
    if (row.borrowerId) q.set('borrowerId', String(row.borrowerId));
    if (row.phone) q.set('phone', row.phone);
    if (row.borrowerName) q.set('name', row.borrowerName);
    navigate(`${routerPathNames.loans.borrowerReport}?${q.toString()}`);
  };

  return (
    <div className="mst-page loan-tracker">
      <h2 className="mst-title"><i className="fas fa-list-alt" /> Loan Report</h2>
      <form className="mst-card loan-date-filter" onSubmit={onSubmit}>
        <div className="mst-card-h">Issue date</div>
        <div className="mst-card-b loan-date-row">
          <div className="mst-fg">
            <label>From</label>
            <input className="mst-inp" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="mst-fg">
            <label>To</label>
            <input className="mst-inp" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <button type="submit" className="mst-btn mst-btn-primary" disabled={busy}>
            {busy ? 'Loading…' : 'Show report'}
          </button>
        </div>
      </form>

      {report ? (
        <>
          <div className="loan-stats">
            <div className="loan-stat">
              <span>Loans</span>
              <strong>{report.loanCount}</strong>
            </div>
            <div className="loan-stat">
              <span>Loan amount</span>
              <strong>₹{money(report.totalLoan)}</strong>
            </div>
            <div className="loan-stat upcoming">
              <span>Paid</span>
              <strong>₹{money(report.totalPaid)}</strong>
            </div>
            <div className="loan-stat overdue">
              <span>Balance</span>
              <strong>₹{money(report.totalBalance)}</strong>
            </div>
          </div>

          <div className="mst-card">
            <div className="mst-table-wrap">
              <table className="mst-table mst-mobile-cards">
                <thead>
                  <tr>
                    <th>Borrower</th>
                    <th>Issue date</th>
                    <th>Type</th>
                    <th className="num">Loan</th>
                    <th className="num">Paid</th>
                    <th className="num">Balance</th>
                    <th>Status</th>
                    <th className="act">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {report.loans.length === 0 ? (
                    <tr>
                      <td className="mst-empty" colSpan={8}>
                        {busy ? 'Loading…' : 'No loans in this date range'}
                      </td>
                    </tr>
                  ) : report.loans.map((row) => (
                    <tr key={row.id} className="mst-click-row" onClick={() => openBorrower(row)}>
                      <td data-role="title" data-label="Borrower" className="loan-name">
                        <strong>{row.borrowerName}</strong>
                        <div className="loan-sub">{row.phone} · Loan #{row.id}</div>
                      </td>
                      <td data-label="Issue date">{fmtDate(row.issueDate)}</td>
                      <td data-label="Type">{row.scheduleLabel || row.collectionType}</td>
                      <td className="num" data-label="Loan">₹{money(row.loanAmount)}</td>
                      <td className="num" data-label="Paid">₹{money(row.paidAmount)}</td>
                      <td className="num" data-label="Balance">₹{money(row.remaining)}</td>
                      <td data-label="Status">
                        <span className={`loan-status ${(row.status || '').toLowerCase()}`}>{statusLabel(row)}</span>
                      </td>
                      <td className="act" data-label="Details">
                        <button
                          type="button"
                          className="mst-btn mst-btn-outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            openBorrower(row);
                          }}
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

export default LoanDateReportPage;
