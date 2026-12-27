import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { loanApi, loanData, loanError, loanIdOf, paidInLabel } from '../../../api/loans/loan-api-service';
import { routerPathNames } from '../../../routes/routerPathNames';
import LoanCollectionPrint, { CollectionPrintData } from './LoanCollectionPrint';
import LoanConfirm from './LoanConfirm';
import '../master/Master.css';
import './Loan.css';

type PaymentRow = {
  id: number;
  loanId: number;
  loanNo?: string;
  borrowerId: number;
  borrowerName: string;
  phone: string;
  scheduleLabel: string;
  amount: number;
  savingAmount?: number;
  collectedOn: string;
  notes: string;
  payMode?: string;
  bankName?: string;
  creditPayMode?: string;
  creditBankName?: string;
  paidIn?: string;
  installmentNo?: number;
  statusLabel?: string;
  detail?: string;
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

const PaymentHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [fromDate, setFromDate] = useState(todayIso());
  const [toDate, setToDate] = useState(todayIso());
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<CollectionPrintData | null>(null);
  const [pending, setPending] = useState<PaymentRow | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async (search: string, from: string, to: string) => {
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
      const res = await loanApi.payments(search.trim(), 0, from, to);
      setRows(loanData<PaymentRow[]>(res) || []);
    } catch (err) {
      toast.error(loanError(err, 'Could not load payment history'));
      setRows([]);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      load(term, fromDate, toDate);
    }, term ? 250 : 0);
    return () => window.clearTimeout(handle);
  }, [term, fromDate, toDate, load]);

  const openBorrower = (row: PaymentRow) => {
    const q = new URLSearchParams();
    if (row.borrowerId) q.set('borrowerId', String(row.borrowerId));
    if (row.phone) q.set('phone', row.phone);
    if (row.borrowerName) q.set('name', row.borrowerName);
    q.set('tab', 'history');
    navigate(`${routerPathNames.loans.borrowerReport}?${q.toString()}`);
  };

  const printReceipt = async (row: PaymentRow) => {
    setBusy(true);
    try {
      const res = await loanApi.borrowerReport(row.borrowerId, row.phone);
      const detail = loanData<{
        name: string;
        phone: string;
        address: string;
        loans: Array<{
          id: number;
          loanNo?: string;
          borrowerName: string;
          phone: string;
          address: string;
          scheduleLabel: string;
          collectionType: string;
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
          collections: Array<{
            id: number;
            amount: number;
            collectedOn: string;
            notes: string;
            installmentNo?: number;
            statusLabel?: string;
            detail?: string;
          }>;
        }>;
      }>(res);
      const loan = (detail.loans || []).find((item) => item.id === row.loanId) || detail.loans?.[0];
      if (!loan) {
        toast.warning('Could not load loan details for receipt');
        return;
      }
      setReceipt({
        loanNo: loanIdOf(loan),
        borrowerName: detail.name || loan.borrowerName || row.borrowerName,
        phone: detail.phone || loan.phone || row.phone,
        address: loan.address || detail.address || '',
        scheduleLabel: loan.scheduleLabel || loan.collectionType || row.scheduleLabel,
        loanAmount: Number(loan.loanAmount || 0),
        installmentAmount: Number(loan.installmentAmount || 0),
        installmentCount: Number(loan.installmentCount || 0),
        paidCount: Number(loan.paidCount || 0),
        paidAmount: Number(loan.paidAmount || 0),
        totalAmount: Number(loan.totalAmount || 0),
        remaining: Number(loan.remaining || 0),
        issueDate: loan.issueDate,
        nextDueDate: loan.nextDueDate,
        closed: Boolean(loan.closed),
        paidNow: Number(row.amount || 0),
        savingNow: Number(row.savingAmount || 0),
        collectedOn: row.collectedOn,
        paidIn: paidInLabel(row),
        paymentNotes: row.notes || '',
        payments: loan.collections || [],
      });
    } catch (err) {
      toast.error(loanError(err, 'Could not print receipt'));
    } finally {
      setBusy(false);
    }
  };

  const cancelPayment = async () => {
    if (!pending) return;
    setCancelling(true);
    try {
      const res = await loanApi.cancelCollection(pending.id);
      loanData(res);
      toast.success(`Cancelled ₹${money(pending.amount)} for ${pending.borrowerName}`);
      setPending(null);
      await load(term, fromDate, toDate);
    } catch (err) {
      toast.error(loanError(err, 'Could not cancel this payment'));
    } finally {
      setCancelling(false);
    }
  };

  const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);

  return (
    <div className="mst-page loan-tracker">
      {receipt ? (
        <LoanCollectionPrint data={receipt} onClose={() => setReceipt(null)} />
      ) : null}
      {pending ? (
        <LoanConfirm
          title="Cancel this payment?"
          message={`Cancel ₹${money(pending.amount)} collected on ${fmtDate(pending.collectedOn)} from ${pending.borrowerName}? This amount will go back to the loan balance.`}
          confirmLabel="Cancel payment"
          busy={cancelling}
          onKeep={() => setPending(null)}
          onConfirm={cancelPayment}
        />
      ) : null}
      <div className="prd-head">
        <h2 className="mst-title"><i className="fas fa-receipt" /> Payment History</h2>
        <div className="prd-head-actions pay-head-actions">
          <div className="mst-fg">
            <label>From</label>
            <input className="mst-inp" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="mst-fg">
            <label>To</label>
            <input className="mst-inp" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <div className="mst-search prd-search">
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

      <div className="loan-stats">
        <div className="loan-stat">
          <span>Payments</span>
          <strong>{rows.length}</strong>
        </div>
        <div className="loan-stat upcoming">
          <span>Paid total</span>
          <strong>₹{money(total)}</strong>
        </div>
      </div>

      <div className="mst-card">
        <div className="mst-table-wrap">
          <table className="mst-table mst-mobile-cards">
            <thead>
              <tr>
                <th>Date</th>
                <th>Borrower</th>
                <th>Loan</th>
                <th className="num">Amount</th>
                <th className="num">Saving</th>
                <th>Installment</th>
                <th>Mode</th>
                <th>Notes</th>
                <th className="act">Print</th>
                <th className="act">Cancel</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="mst-empty" colSpan={10}>
                    {busy ? 'Loading…' : 'No payments in this date range'}
                  </td>
                </tr>
              ) : rows.map((row) => (
                <tr
                  key={row.id}
                  className="mst-click-row"
                  onClick={() => openBorrower(row)}
                >
                  <td data-role="title" data-label="Date"><strong>{fmtDate(row.collectedOn)}</strong></td>
                  <td data-label="Borrower" className="loan-name">
                    <strong>{row.borrowerName}</strong>
                    <div className="loan-sub">{row.phone}</div>
                  </td>
                  <td data-label="Loan">
                    <strong>{loanIdOf(row)}</strong>
                    <div className="loan-sub">{row.scheduleLabel || '—'}</div>
                  </td>
                  <td className="num" data-label="Amount">₹{money(row.amount)}</td>
                  <td className="num" data-label="Saving">
                    {Number(row.savingAmount || 0) > 0 ? `₹${money(row.savingAmount || 0)}` : '—'}
                  </td>
                  <td data-label="Installment">
                    <span className={`loan-status ${(row.statusLabel || '').toLowerCase()}`}>
                      {row.statusLabel || 'Paid'}
                    </span>
                    <div className="loan-sub">{row.detail || (row.installmentNo ? `EMI ${row.installmentNo}` : '—')}</div>
                  </td>
                  <td data-label="Mode">{paidInLabel(row)}</td>
                  <td data-label="Notes">{row.notes || '—'}</td>
                  <td className="act" data-label="Print">
                    <button
                      type="button"
                      className="mst-btn mst-btn-outline"
                      disabled={busy || cancelling}
                      onClick={(e) => {
                        e.stopPropagation();
                        printReceipt(row);
                      }}
                    >
                      <i className="fas fa-print" /> Print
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
    </div>
  );
};

export default PaymentHistoryPage;
