import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { loanApi, loanData, loanError, loanIdOf } from '../../../api/loans/loan-api-service';
import { routerPathNames } from '../../../routes/routerPathNames';
import LoanApplicationPrint, { LoanPrintData } from './LoanApplicationPrint';
import LoanConfirm from './LoanConfirm';
import LoanDateReportPrint from './LoanDateReportPrint';
import LoanDocuments from './LoanDocuments';
import LoanOverlay from './LoanOverlay';
import '../master/Master.css';
import './Loan.css';

type LoanRow = {
  id: number;
  loanNo?: string;
  borrowerId: number;
  borrowerName: string;
  phone: string;
  collectionType: string;
  scheduleLabel: string;
  loanAmount: number;
  savingAmount?: number;
  installmentAmount: number;
  installmentCount: number;
  paidCount: number;
  paidAmount: number;
  totalAmount: number;
  remaining: number;
  issueDate: string;
  emiStartDate?: string;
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
  const [printing, setPrinting] = useState(false);
  const [loanPrint, setLoanPrint] = useState<LoanPrintData | null>(null);
  const [pending, setPending] = useState<LoanRow | null>(null);
  const [docsLoan, setDocsLoan] = useState<LoanRow | null>(null);
  const [cancelling, setCancelling] = useState(false);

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

  const printLoan = async (row: LoanRow) => {
    setBusy(true);
    try {
      const res = await loanApi.borrowerReport(row.borrowerId, row.phone);
      const detail = loanData<{
        name: string;
        phone: string;
        address: string;
        idType: string;
        idNo: string;
        loans: Array<{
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
          scheduleLabel: string;
          loanAmount: number;
          savingAmount?: number;
          installmentAmount: number;
          installmentCount: number;
          totalAmount: number;
          profitAmount: number;
          issueDate: string;
          emiStartDate?: string;
          nextDueDate: string;
        }>;
      }>(res);
      const loan = (detail.loans || []).find((item) => item.id === row.id) || detail.loans?.[0];
      if (!loan) {
        toast.warning('Could not load loan details for print');
        return;
      }
      setPrinting(false);
      setLoanPrint({
        loanNo: loanIdOf(loan),
        name: detail.name || loan.borrowerName,
        phone: detail.phone || loan.phone,
        address: loan.address || detail.address,
        idType: loan.idType || detail.idType,
        idNo: loan.idNo || detail.idNo,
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
    } catch (err) {
      toast.error(loanError(err, 'Could not print loan'));
    } finally {
      setBusy(false);
    }
  };

  const cancelLoan = async () => {
    if (!pending) return;
    setCancelling(true);
    try {
      const res = await loanApi.cancelLoan(pending.id);
      loanData(res);
      toast.success(`Cancelled ${loanIdOf(pending)} for ${pending.borrowerName}`);
      setPending(null);
      await load(fromDate, toDate);
    } catch (err) {
      toast.error(loanError(err, 'Could not cancel this loan'));
    } finally {
      setCancelling(false);
    }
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
      {loanPrint ? (
        <LoanApplicationPrint data={loanPrint} onClose={() => setLoanPrint(null)} />
      ) : null}
      {printing && report ? (
        <LoanDateReportPrint data={report} onClose={() => setPrinting(false)} />
      ) : null}
      {docsLoan ? (
        <LoanOverlay onClose={() => setDocsLoan(null)}>
          <div className="loan-modal loan-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ld-head">
              <div>
                <em>{loanIdOf(docsLoan)}</em>
                <h3>{docsLoan.borrowerName}</h3>
                <p>{docsLoan.phone}</p>
              </div>
              <button type="button" className="ld-close" onClick={() => setDocsLoan(null)} aria-label="Close">
                <i className="fas fa-times" />
              </button>
            </div>
            <div className="ld-body">
              <LoanDocuments loanId={docsLoan.id} />
            </div>
          </div>
        </LoanOverlay>
      ) : null}
      {pending ? (
        <LoanConfirm
          title="Cancel this loan?"
          message={
            Number(pending.paidAmount || 0) > 0
              ? `Cancel ${loanIdOf(pending)} for ${pending.borrowerName}? This will also remove ₹${money(pending.paidAmount)} in collections.`
              : `Cancel ${loanIdOf(pending)} for ${pending.borrowerName}? This loan entry will be removed.`
          }
          confirmLabel="Cancel loan"
          busy={cancelling}
          onKeep={() => setPending(null)}
          onConfirm={cancelLoan}
        />
      ) : null}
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
          <button
            type="button"
            className="mst-btn mst-btn-outline"
            disabled={busy || !report || report.loans.length === 0}
            onClick={() => setPrinting(true)}
          >
            <i className="fas fa-print" /> Print A4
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
                    <th className="act">Print</th>
                    <th className="act">Docs</th>
                    <th className="act">Details</th>
                    <th className="act">Cancel</th>
                  </tr>
                </thead>
                <tbody>
                  {report.loans.length === 0 ? (
                    <tr>
                      <td className="mst-empty" colSpan={11}>
                        {busy ? 'Loading…' : 'No loans in this date range'}
                      </td>
                    </tr>
                  ) : report.loans.map((row) => (
                    <tr key={row.id} className="mst-click-row" onClick={() => openBorrower(row)}>
                      <td data-role="title" data-label="Borrower" className="loan-name">
                        <strong>{row.borrowerName}</strong>
                        <div className="loan-sub">{row.phone} · {loanIdOf(row)}</div>
                      </td>
                      <td data-label="Issue date">{fmtDate(row.issueDate)}</td>
                      <td data-label="Type">{row.scheduleLabel || row.collectionType}</td>
                      <td className="num" data-label="Loan">₹{money(row.loanAmount)}</td>
                      <td className="num" data-label="Paid">₹{money(row.paidAmount)}</td>
                      <td className="num" data-label="Balance">₹{money(row.remaining)}</td>
                      <td data-label="Status">
                        <span className={`loan-status ${(row.status || '').toLowerCase()}`}>{statusLabel(row)}</span>
                      </td>
                      <td className="act" data-label="Print">
                        <button
                          type="button"
                          className="mst-btn mst-btn-outline"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            printLoan(row);
                          }}
                        >
                          <i className="fas fa-print" /> Print
                        </button>
                      </td>
                      <td className="act" data-label="Docs">
                        <button
                          type="button"
                          className="mst-btn mst-btn-outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDocsLoan(row);
                          }}
                        >
                          <i className="fas fa-images" /> Docs
                        </button>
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
                      <td className="act" data-label="Cancel">
                        <button
                          type="button"
                          className="mst-btn mst-btn-danger"
                          disabled={busy || cancelling}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPending(row);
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
        </>
      ) : null}
    </div>
  );
};

export default LoanDateReportPage;
