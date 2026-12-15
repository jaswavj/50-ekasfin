import React from 'react';
import { createPortal } from 'react-dom';
import logo from '../../../assets/images/logo.png';
import { loanIdOf } from '../../../api/loans/loan-api-service';
import { useLoanPrintSession } from './loanPrintSession';
import './LoanPrint.css';

export type TodayListRow = {
  id: number;
  loanNo?: string;
  borrowerName: string;
  phone: string;
  address: string;
  collectionType: string;
  scheduleLabel: string;
  loanAmount: number;
  installmentAmount: number;
  currentBalance: number;
  remaining: number;
  paidCount: number;
  installmentCount: number;
  issueDate: string;
};

export type TodayListPrintData = {
  date: string;
  filter: string;
  customers: number;
  totalLoan: number;
  totalEmi: number;
  totalDue: number;
  totalRemaining: number;
  rows: TodayListRow[];
};

const money = (n: number) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const LoanTodayListPrint: React.FC<{ data: TodayListPrintData; onClose: () => void }> = ({ data, onClose }) => {
  const company = useLoanPrintSession(onClose);
  const typeLabel = data.filter && data.filter !== 'all'
    ? data.filter.charAt(0).toUpperCase() + data.filter.slice(1)
    : 'All types';

  return createPortal(
    <div className="la4-host">
      <div className="la4-bar no-print">
        <button type="button" className="la4-go" onClick={() => window.print()}>Print A4</button>
        <button type="button" className="la4-stop" onClick={onClose}>Close</button>
      </div>
      <article className="la4-sheet la4-today">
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
          <h2>Today’s EMI Collection List</h2>
          <p>{data.date} · {typeLabel}</p>
        </div>

        <table className="la4d-meta">
          <tbody>
            <tr>
              <td className="la4-cell">
                <span>Customers</span>
                <strong>{data.customers}</strong>
              </td>
              <td className="la4-cell">
                <span>EMI total</span>
                <strong>₹ {money(data.totalEmi)}</strong>
              </td>
              <td className="la4-cell">
                <span>Due today</span>
                <strong>₹ {money(data.totalDue)}</strong>
              </td>
              <td className="la4-cell">
                <span>Remaining</span>
                <strong>₹ {money(data.totalRemaining)}</strong>
              </td>
            </tr>
          </tbody>
        </table>

        <table className="la4-table la4-today-table">
          <thead>
            <tr>
              <th className="num">#</th>
              <th>Borrower</th>
              <th>Address</th>
              <th>Type</th>
              <th>Issue</th>
              <th className="num">Loan</th>
              <th className="num">EMI</th>
              <th className="num">Due today</th>
              <th className="num">Remaining</th>
              <th className="num">Paid</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, index) => (
              <tr key={row.id}>
                <td className="num">{index + 1}</td>
                <td>
                  <strong>{row.borrowerName}</strong>
                  <div>{loanIdOf(row)} · {row.phone || '—'}</div>
                </td>
                <td>{row.address || '—'}</td>
                <td>
                  {(row.collectionType || '').replace(/^\w/, (c) => c.toUpperCase())}
                  {row.scheduleLabel ? <div>{row.scheduleLabel.replace(/\s·\s(Daily|Weekly|Monthly)$/i, '')}</div> : null}
                </td>
                <td className="la4-nowrap">{row.issueDate}</td>
                <td className="num la4-nowrap">₹ {money(row.loanAmount)}</td>
                <td className="num la4-nowrap">₹ {money(row.installmentAmount)}</td>
                <td className="num la4-nowrap">₹ {money(row.currentBalance)}</td>
                <td className="num la4-nowrap">₹ {money(row.remaining)}</td>
                <td className="num">{row.paidCount}/{row.installmentCount}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="num">{data.customers}</td>
              <td colSpan={4}><strong>Total</strong></td>
              <td className="num la4-nowrap">₹ {money(data.totalLoan)}</td>
              <td className="num la4-nowrap">₹ {money(data.totalEmi)}</td>
              <td className="num la4-nowrap">₹ {money(data.totalDue)}</td>
              <td className="num la4-nowrap">₹ {money(data.totalRemaining)}</td>
              <td />
            </tr>
          </tfoot>
        </table>

        <table className="la4d-sign la4-today-sign">
          <tbody>
            <tr>
              <td>
                <strong>Prepared by</strong>
                <div className="la4d-sign-pad" />
                <em>Name / Signature</em>
              </td>
              <td>
                <strong>Collected by</strong>
                <div className="la4d-sign-pad" />
                <em>Name / Signature</em>
              </td>
              <td>
                <strong>Verified by</strong>
                <div className="la4d-sign-pad" />
                <em>Signature / Date</em>
              </td>
            </tr>
          </tbody>
        </table>
      </article>
    </div>,
    document.body
  );
};

export default LoanTodayListPrint;
