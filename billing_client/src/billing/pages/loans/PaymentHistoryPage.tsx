import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { loanApi, loanData, loanError } from '../../../api/loans/loan-api-service';
import { routerPathNames } from '../../../routes/routerPathNames';
import '../master/Master.css';
import './Loan.css';

type PaymentRow = {
  id: number;
  loanId: number;
  borrowerId: number;
  borrowerName: string;
  phone: string;
  scheduleLabel: string;
  amount: number;
  collectedOn: string;
  notes: string;
  installmentNo?: number;
  statusLabel?: string;
  detail?: string;
};

const money = (n: number) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
};

const PaymentHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (search: string) => {
    setBusy(true);
    try {
      const res = await loanApi.payments(search.trim());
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
      load(term);
    }, term ? 250 : 0);
    return () => window.clearTimeout(handle);
  }, [term, load]);

  const openBorrower = (row: PaymentRow) => {
    const q = new URLSearchParams();
    if (row.borrowerId) q.set('borrowerId', String(row.borrowerId));
    if (row.phone) q.set('phone', row.phone);
    if (row.borrowerName) q.set('name', row.borrowerName);
    q.set('tab', 'history');
    navigate(`${routerPathNames.loans.borrowerReport}?${q.toString()}`);
  };

  const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);

  return (
    <div className="mst-page loan-tracker">
      <div className="prd-head">
        <h2 className="mst-title"><i className="fas fa-receipt" /> Payment History</h2>
        <div className="prd-head-actions">
          <div className="mst-search prd-search">
            <i className="fas fa-search" />
            <input
              className="mst-inp"
              value={term}
              placeholder="Search name or phone"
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
          <span>Last paid total</span>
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
                <th>Installment</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="mst-empty" colSpan={6}>
                    {busy ? 'Loading…' : 'No payments found'}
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
                    <strong>#{row.loanId}</strong>
                    <div className="loan-sub">{row.scheduleLabel || '—'}</div>
                  </td>
                  <td className="num" data-label="Amount">₹{money(row.amount)}</td>
                  <td data-label="Installment">
                    <span className={`loan-status ${(row.statusLabel || '').toLowerCase()}`}>
                      {row.statusLabel || 'Paid'}
                    </span>
                    <div className="loan-sub">{row.detail || (row.installmentNo ? `EMI ${row.installmentNo}` : '—')}</div>
                  </td>
                  <td data-label="Notes">{row.notes || '—'}</td>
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
