import React from 'react';
import { createPortal } from 'react-dom';
import { paidInLabel } from '../../../api/loans/loan-api-service';
import logo from '../../../assets/images/logo.png';
import { useLoanPrintSession } from './loanPrintSession';
import './LoanPrint.css';

export type CollectionPrintPayment = {
  id?: number;
  amount: number;
  savingAmount?: number;
  collectedOn: string;
  notes?: string;
  installmentNo?: number;
  statusLabel?: string;
  detail?: string;
  payMode?: string;
  bankName?: string;
  creditPayMode?: string;
  creditBankName?: string;
  paidIn?: string;
};

export type CollectionPrintData = {
  loanNo: string;
  borrowerName: string;
  phone: string;
  address: string;
  scheduleLabel: string;
  loanAmount: number;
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
  paidNow: number;
  savingNow?: number;
  paidIn?: string;
  collectedOn: string;
  paymentNotes: string;
  payments: CollectionPrintPayment[];
};

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const twoDigit = (n: number) => {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`.trim();
};

const threeDigit = (n: number) => {
  if (n < 100) return twoDigit(n);
  return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` and ${twoDigit(n % 100)}` : ''}`;
};

const rupeesInWords = (value: number) => {
  const rupees = Math.floor(Math.abs(Number(value) || 0));
  const paise = Math.round((Math.abs(Number(value) || 0) - rupees) * 100);
  if (rupees === 0 && paise === 0) return 'Zero Rupees Only';
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const rest = rupees % 1000;
  const parts: string[] = [];
  if (crore) parts.push(`${threeDigit(crore)} Crore`);
  if (lakh) parts.push(`${threeDigit(lakh)} Lakh`);
  if (thousand) parts.push(`${threeDigit(thousand)} Thousand`);
  if (rest) parts.push(threeDigit(rest));
  let text = (parts.join(' ') || 'Zero') + ' Rupees';
  if (paise) text += ` and ${twoDigit(paise)} Paise`;
  return `${text} Only`;
};

const money = (n: number) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
};

const Field = ({ label, value }: { label: string; value?: React.ReactNode }) => (
  <div className="la4-field">
    <span>{label}</span>
    <strong>{value || '—'}</strong>
  </div>
);

const LoanCollectionPrint: React.FC<{ data: CollectionPrintData; onClose: () => void }> = ({ data, onClose }) => {
  const company = useLoanPrintSession(onClose);
  const receivedNow = Number(data.paidNow || 0) + Number(data.savingNow || 0);

  return createPortal(
    <div className="la4-host">
      <div className="la4-bar no-print">
        <button type="button" className="la4-go" onClick={() => window.print()}>Print A4</button>
        <button type="button" className="la4-stop" onClick={onClose}>Close</button>
      </div>
      <article className="la4-sheet">
        <header className="la4-head">
          <div className="la4-brand">
            <img src={logo} alt="" />
            <div>
              <p className="la4-kicker">Collection receipt</p>
              <h1>{company.shopName}</h1>
              {company.address ? <p>{company.address}</p> : null}
              <p>
                {company.branchCode ? `Branch ${company.branchCode}` : null}
                {company.branchCode && company.gstin ? ' · ' : null}
                {company.gstin ? `GSTIN ${company.gstin}` : null}
              </p>
            </div>
          </div>
          <div className="la4-receipt-stamp">
            <span>{data.closed ? 'Closed' : 'Received'}</span>
            <strong>₹ {money(receivedNow)}</strong>
          </div>
        </header>

        <div className="la4-idrow">
          <div>
            <span>Loan ID</span>
            <strong>{data.loanNo}</strong>
          </div>
          <div>
            <span>Receipt date</span>
            <strong>{fmtDate(data.collectedOn)}</strong>
          </div>
          <div>
            <span>Schedule</span>
            <strong>{data.scheduleLabel || '—'}</strong>
          </div>
        </div>

        <section className="la4-sec">
          <h2>Loan details</h2>
          <div className="la4-grid">
            <Field label="Borrower" value={data.borrowerName} />
            <Field label="Phone" value={data.phone} />
            <Field label="Issue date" value={fmtDate(data.issueDate)} />
            <Field label="EMI start date" value={fmtDate(data.emiStartDate || data.issueDate)} />
            <Field label="Next EMI" value={data.closed ? 'Closed' : fmtDate(data.nextDueDate)} />
            <div className="la4-field la4-span">
              <span>Address</span>
              <strong>{data.address || '—'}</strong>
            </div>
          </div>
          <div className="la4-money">
            <div>
              <span>Loan amount</span>
              <strong>₹ {money(data.loanAmount)}</strong>
            </div>
            <div>
              <span>EMI</span>
              <strong>₹ {money(data.installmentAmount)}</strong>
            </div>
            <div>
              <span>Total collectable</span>
              <strong>₹ {money(data.totalAmount)}</strong>
            </div>
            <div>
              <span>Balance</span>
              <strong>₹ {money(data.remaining)}</strong>
            </div>
          </div>
        </section>

        <section className="la4-sec">
          <h2>This collection</h2>
          <div className="la4-money la4-money-now">
            <div>
              <span>Paid now</span>
              <strong>₹ {money(data.paidNow)}</strong>
            </div>
            <div>
              <span>Saving collected</span>
              <strong>₹ {money(data.savingNow || 0)}</strong>
            </div>
            <div>
              <span>Total paid</span>
              <strong>₹ {money(data.paidAmount)}</strong>
            </div>
            <div>
              <span>EMIs complete</span>
              <strong>{data.paidCount}/{data.installmentCount}</strong>
            </div>
            <div>
              <span>Remaining</span>
              <strong>₹ {money(data.remaining)}</strong>
            </div>
          </div>
          <div className="la4-grid">
            <Field label="Amount in words" value={rupeesInWords(receivedNow)} />
            <Field label="Paid in" value={data.paidIn || paidInLabel(data.payments[data.payments.length - 1])} />
            <Field label="Notes" value={data.paymentNotes || '—'} />
          </div>
        </section>

        <section className="la4-sec">
          <h2>Paid details</h2>
          {data.payments.length === 0 ? (
            <p className="la4-empty">No collections recorded.</p>
          ) : (
            <table className="la4-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Saving</th>
                  <th>Installment</th>
                  <th>Paid in</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((row, index) => (
                  <tr key={row.id || `${row.collectedOn}-${index}`}>
                    <td>{index + 1}</td>
                    <td>{fmtDate(row.collectedOn)}</td>
                    <td>₹ {money(row.amount)}</td>
                    <td>{Number(row.savingAmount || 0) > 0 ? `₹ ${money(row.savingAmount || 0)}` : '—'}</td>
                    <td>
                      {row.statusLabel || 'Paid'}
                      {row.detail || row.installmentNo ? ` · ${row.detail || `EMI ${row.installmentNo}`}` : ''}
                    </td>
                    <td>{paidInLabel(row)}</td>
                    <td>{row.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Total paid</td>
                  <td>₹ {money(data.paidAmount)}</td>
                  <td />
                  <td colSpan={3}>{data.paidCount}/{data.installmentCount} EMIs · Balance ₹ {money(data.remaining)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </section>

        <p className="la4-declare">
          Received ₹ {money(receivedNow)} ({rupeesInWords(receivedNow)}) towards loan {data.loanNo}
          from {data.borrowerName}. Remaining balance after this collection is ₹ {money(data.remaining)}.
        </p>

        <footer className="la4-signs">
          <div>
            <div className="la4-sign-line" />
            <strong>Borrower signature</strong>
            <span>Name: {data.borrowerName}</span>
            <span>Date: {fmtDate(data.collectedOn)}</span>
          </div>
          <div>
            <div className="la4-sign-line" />
            <strong>Collector signature</strong>
            <span>For {company.shopName}</span>
            <span>Date: {fmtDate(data.collectedOn)}</span>
          </div>
        </footer>
      </article>
    </div>,
    document.body
  );
};

export default LoanCollectionPrint;
