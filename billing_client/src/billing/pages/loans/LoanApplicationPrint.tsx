import React from 'react';
import { createPortal } from 'react-dom';
import logo from '../../../assets/images/logo.png';
import { useLoanPrintSession } from './loanPrintSession';
import './LoanPrint.css';

export type LoanPrintData = {
  loanNo: string;
  name: string;
  phone: string;
  address: string;
  idType: string;
  idNo: string;
  nomineeName: string;
  nomineePhone: string;
  nomineeRelation: string;
  nomineeAddress: string;
  loanAmount: number;
  savingAmount?: number;
  collectionType: string;
  collectionDayLabel: string;
  installmentCount: number;
  installmentAmount: number;
  totalAmount: number;
  profitAmount: number;
  issueDate: string;
  emiStartDate?: string;
  lastDate: string;
  notes: string;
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

const Cell = ({ label, value, span = 1 }: { label: string; value?: React.ReactNode; span?: number }) => (
  <td className="la4-cell" colSpan={span}>
    <span>{label}</span>
    <strong>{value || '—'}</strong>
  </td>
);

const LoanApplicationPrint: React.FC<{ data: LoanPrintData; onClose: () => void }> = ({ data, onClose }) => {
  const company = useLoanPrintSession(onClose);

  return createPortal(
    <div className="la4-host">
      <div className="la4-bar no-print">
        <button type="button" className="la4-go" onClick={() => window.print()}>Print A4</button>
        <button type="button" className="la4-stop" onClick={onClose}>Close</button>
      </div>
      <article className="la4-sheet la4-disburse">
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
          <div className="la4-photo">
            <em>Affix photograph</em>
          </div>
        </header>

        <div className="la4d-title">
          <h2>Loan Disbursement Document</h2>
          <p>Original · To be retained with the office copy</p>
        </div>

        <table className="la4d-meta">
          <tbody>
            <tr>
              <Cell label="Loan ID" value={data.loanNo} />
              <Cell label="Disbursement date" value={data.issueDate} />
              <Cell
                label="Collection schedule"
                value={`${data.collectionType}${data.collectionDayLabel ? ` · ${data.collectionDayLabel}` : ''}`}
              />
            </tr>
          </tbody>
        </table>

        <div className="la4d-split">
          <table className="la4d-form">
            <thead>
              <tr><th colSpan={2}>Borrower</th></tr>
            </thead>
            <tbody>
              <tr>
                <Cell label="Name" value={data.name} />
                <Cell label="Phone" value={data.phone} />
              </tr>
              <tr>
                <Cell label="ID type" value={data.idType} />
                <Cell label="ID no" value={data.idNo} />
              </tr>
              <tr>
                <Cell label="Address" value={data.address} span={2} />
              </tr>
            </tbody>
          </table>
          <table className="la4d-form">
            <thead>
              <tr><th colSpan={2}>Nominee</th></tr>
            </thead>
            <tbody>
              <tr>
                <Cell label="Name" value={data.nomineeName} />
                <Cell label="Relation" value={data.nomineeRelation || '—'} />
              </tr>
              <tr>
                <Cell label="Phone" value={data.nomineePhone} />
                <Cell label="Address" value={data.nomineeAddress || '—'} />
              </tr>
            </tbody>
          </table>
        </div>

        <table className="la4d-form la4d-full">
          <thead>
            <tr><th colSpan={3}>Disbursement particulars</th></tr>
          </thead>
          <tbody>
            <tr>
              <Cell label="Loan amount" value={`₹ ${money(data.loanAmount)}`} />
              <Cell label="Saving / EMI" value={`₹ ${money(data.savingAmount || 0)}`} />
              <Cell label="Each collection" value={`₹ ${money(data.installmentAmount)}`} />
            </tr>
            <tr>
              <Cell label="Total collectable" value={`₹ ${money(data.totalAmount)}`} />
              <Cell label="EMI start date" value={data.emiStartDate || data.issueDate} />
              <Cell label="Last collection date" value={data.lastDate} />
            </tr>
            <tr>
              <Cell label="No. of collections" value={data.installmentCount} />
              <Cell label="Amount in words" value={rupeesInWords(data.loanAmount)} span={2} />
            </tr>
            <tr>
              <Cell label="Notes" value={data.notes || '—'} span={3} />
            </tr>
          </tbody>
        </table>

        <p className="la4d-declare">
          I, <b>{data.name}</b>, confirm that the particulars above are true and that I have received
          the disbursed amount of <b>₹ {money(data.loanAmount)}</b> ({rupeesInWords(data.loanAmount)}).
          I agree to repay <b>₹ {money(data.installmentAmount)}</b> per collection for{' '}
          <b>{data.installmentCount}</b> instalments as per the schedule stated in this document.
        </p>

        <div className="la4d-terms">
          <h3>Terms of disbursement</h3>
          <ol>
            <li>This document is the official record of loan disbursement and shall be retained by the office.</li>
            <li>The borrower shall repay the total collectable amount in the number of collections and on the dates stated above.</li>
            <li>Collections missed or delayed may be treated as default as per the company’s policy.</li>
            <li>The nominee named herein is authorised to be contacted for collection and related communication.</li>
          </ol>
        </div>

        <table className="la4d-sign">
          <tbody>
            <tr>
              <td>
                <strong>Borrower</strong>
                <span>{data.name}</span>
                <div className="la4d-sign-pad" />
                <em>Signature / Date</em>
              </td>
              <td>
                <strong>Nominee{data.nomineeRelation ? ` (${data.nomineeRelation})` : ''}</strong>
                <span>{data.nomineeName || '—'}</span>
                <div className="la4d-sign-pad" />
                <em>Signature / Date</em>
              </td>
              <td>
                <strong>Authorised signatory</strong>
                <span>{company.shopName}</span>
                <div className="la4d-sign-pad" />
                <em>Signature / Date / Seal</em>
              </td>
            </tr>
          </tbody>
        </table>
      </article>
    </div>,
    document.body
  );
};

export default LoanApplicationPrint;
