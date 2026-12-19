import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { accData, accError, accountApi } from '../../../api/accounts/account-api-service';
import '../master/Master.css';
import './Account.css';
import { fmtDate, money, monthStartIso, todayIso, type BankRow, type BookReport } from './account-format';

type Kind = 'cash' | 'bank' | 'ledger';

type Props = { kind: Kind };

const AccountBookPage: React.FC<Props> = ({ kind }) => {
  const [fromDate, setFromDate] = useState(monthStartIso());
  const [toDate, setToDate] = useState(todayIso());
  const [banks, setBanks] = useState<BankRow[]>([]);
  const [accounts, setAccounts] = useState<Array<{ code: string; name: string }>>([]);
  const [bankId, setBankId] = useState('');
  const [account, setAccount] = useState('CASH');
  const [report, setReport] = useState<BookReport | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (kind === 'bank') {
      accountApi.banks(false)
        .then((res) => {
          const rows = accData<BankRow[]>(res) || [];
          setBanks(rows);
          if (rows[0]) setBankId(String(rows[0].id));
        })
        .catch((err) => toast.error(accError(err, 'Could not load banks')));
    }
    if (kind === 'ledger') {
      accountApi.ledgerAccounts()
        .then((res) => {
          const rows = accData<Array<{ code: string; name: string }>>(res) || [];
          setAccounts(rows);
          if (rows[0]) setAccount(rows[0].code);
        })
        .catch((err) => toast.error(accError(err, 'Could not load accounts')));
    }
  }, [kind]);

  const load = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    try {
      let res;
      if (kind === 'cash') res = await accountApi.cashBook(fromDate, toDate);
      else if (kind === 'bank') {
        if (!bankId) {
          toast.warning('Select a bank');
          return;
        }
        res = await accountApi.bankBook(Number(bankId), fromDate, toDate);
      } else {
        res = await accountApi.ledger(account, fromDate, toDate);
      }
      setReport(accData<BookReport>(res));
    } catch (err) {
      toast.error(accError(err, 'Could not load book'));
      setReport(null);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (kind === 'cash') load();
  }, [kind]);

  const title = kind === 'cash' ? 'Cash Book' : kind === 'bank' ? 'Bank Book' : 'Ledger';
  const icon = kind === 'cash' ? 'fas fa-book' : kind === 'bank' ? 'fas fa-book-open' : 'fas fa-balance-scale';

  return (
    <div className="mst-page">
      <h2 className="mst-title"><i className={icon} /> {title}</h2>
      <form className="mst-card loan-date-filter" onSubmit={load}>
        <div className="mst-card-h">Date range</div>
        <div className="mst-card-b loan-date-row">
          {kind === 'bank' ? (
            <div className="mst-fg">
              <label>Bank</label>
              <select className="mst-sel" value={bankId} onChange={(e) => setBankId(e.target.value)}>
                {banks.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </select>
            </div>
          ) : null}
          {kind === 'ledger' ? (
            <div className="mst-fg">
              <label>Account</label>
              <select className="mst-sel" value={account} onChange={(e) => setAccount(e.target.value)}>
                {accounts.map((row) => <option key={row.code} value={row.code}>{row.name}</option>)}
              </select>
            </div>
          ) : null}
          <div className="mst-fg">
            <label>From</label>
            <input className="mst-inp" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="mst-fg">
            <label>To</label>
            <input className="mst-inp" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <button type="submit" className="mst-btn mst-btn-primary" disabled={busy}>{busy ? 'Loading…' : 'Show'}</button>
        </div>
      </form>
      {report ? (
        <>
          <div className="acc-kpi">
            <div><span>Opening</span><strong>₹{money(report.opening)}</strong></div>
            <div><span>Debit</span><strong>₹{money(report.totalDebit)}</strong></div>
            <div><span>Credit</span><strong>₹{money(report.totalCredit)}</strong></div>
            <div><span>Closing</span><strong>₹{money(report.closing)}</strong></div>
          </div>
          <div className="mst-card">
            <div className="mst-card-h">{report.account}</div>
            <div className="mst-table-wrap">
              <table className="mst-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Voucher</th>
                    <th>Type</th>
                    <th>Particular</th>
                    <th className="num">Debit</th>
                    <th className="num">Credit</th>
                    <th className="num">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {report.lines.length === 0 ? (
                    <tr><td className="mst-empty" colSpan={7}>No entries in this range</td></tr>
                  ) : report.lines.map((row, i) => (
                    <tr key={`${row.voucherNo}-${i}`}>
                      <td>{fmtDate(row.date)}</td>
                      <td>{row.voucherNo}</td>
                      <td>{row.type}</td>
                      <td>{row.particular}</td>
                      <td className="num">{Number(row.debit) ? `₹${money(row.debit)}` : '—'}</td>
                      <td className="num">{Number(row.credit) ? `₹${money(row.credit)}` : '—'}</td>
                      <td className="num">₹{money(row.balance)}</td>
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

export default AccountBookPage;
