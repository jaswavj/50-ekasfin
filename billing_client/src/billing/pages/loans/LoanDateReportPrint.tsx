import React from 'react';
import { createPortal } from 'react-dom';
import logo from '../../../assets/images/logo.png';
import { loanIdOf } from '../../../api/loans/loan-api-service';
import { useLoanPrintSession } from './loanPrintSession';
import './LoanPrint.css';

type ReportLoan = {
  id: number;
  loanNo?: string;
  borrowerName: string;
  phone: string;
  collectionType: string;
  scheduleLabel: string;
  loanAmount: number;
  paidAmount: number;
  remaining: number;
  issueDate: string;
  closed: boolean;
  status: string;
  todayDue: boolean;
  overdueDays: number;
};

type ReportPrintData = {
  fromDate: string;
  toDate: string;
  loanCount: number;
  totalLoan: number;
  totalCollectable: number;
  totalPaid: number;
  totalBalance: number;
  loans: ReportLoan[];
};

const money = (n: number) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
};

const statusLabel = (row: ReportLoan) => {
  if (row.closed || row.status === 'CLOSED') return 'Closed';
  if (row.todayDue || row.status === 'TODAY') return 'Today';
  if (row.status === 'OVERDUE') return row.overdueDays > 1 ? `${row.overdueDays} days overdue` : 'Overdue';
  return 'Upcoming';
};

const LoanDateReportPrint: React.FC<{ data: ReportPrintData; onClose: () => void }> = ({ data, onClose }) => {
  const company = useLoanPrintSession(onClose);

  return createPortal(
    <div className="la4-host">
      <div className="la4-bar no-print">
        <button type="button" className="la4-go" onClick={() => window.print()}>Print A4</button>
        <button type="button" className="la4-stop" onClick={onClose}>Close</button>
      </div>
      <article className="la4-sheet la4-report">
        <header className="la4d-head">
          <div className="la4d-brand">
            <img src={logo} alt="" />
            <div>
              <h1>{company.shopName}</h1>
              {company.address ? <p>{company.address}</p> : null}
              <p>
                {company.branchCode ? `Branch ${company.branchCode}` : ''}
                {company.branchCode && company.gstin ? '  |  ' : ''}
                {company.gstin ? `GSTIN ${company.gstin}` : ''}
              </p>
            </div>
          </div>
        </header>

        <div className="la4d-title">
          <h2>Loan Report</h2>
          <p>Issue date {fmtDate(data.fromDate)} to {fmtDate(data.toDate)}</p>
        </div>

        <table className="la4d-meta">
          <tbody>
            <tr>
              <td className="la4-cell">
                <span>Loans</span>
                <strong>{data.loanCount}</strong>
              </td>
              <td className="la4-cell">
                <span>Loan amount</span>
                <strong>₹ {money(data.totalLoan)}</strong>
              </td>
              <td className="la4-cell">
                <span>Paid</span>
                <strong>₹ {money(data.totalPaid)}</strong>
              </td>
              <td className="la4-cell">
                <span>Balance</span>
                <strong>₹ {money(data.totalBalance)}</strong>
              </td>
            </tr>
          </tbody>
        </table>

        <table className="la4-table la4d-report">
          <thead>
            <tr>
              <th>#</th>
              <th>Loan ID</th>
              <th>Borrower</th>
              <th>Issue date</th>
              <th>Type</th>
              <th>Loan</th>
              <th>Paid</th>
              <th>Balance</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data.loans.length === 0 ? (
              <tr>
                <td colSpan={9}>No loans in this date range</td>
              </tr>
            ) : data.loans.map((row, index) => (
              <tr key={row.id}>
                <td>{index + 1}</td>
                <td>{loanIdOf(row)}</td>
                <td>
                  <strong>{row.borrowerName}</strong>
                  <div>{row.phone}</div>
                </td>
                <td>{fmtDate(row.issueDate)}</td>
                <td>{row.scheduleLabel || row.collectionType}</td>
                <td>₹ {money(row.loanAmount)}</td>
                <td>₹ {money(row.paidAmount)}</td>
                <td>₹ {money(row.remaining)}</td>
                <td>{statusLabel(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </div>,
    document.body
  );
};

export default LoanDateReportPrint;
