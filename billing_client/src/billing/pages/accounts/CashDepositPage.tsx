import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { accData, accError, accountApi } from '../../../api/accounts/account-api-service';
import '../master/Master.css';
import './Account.css';
import AccountBalanceList from './AccountBalanceList';
import { money, todayIso, type AccBalances, type BankRow } from './account-format';

const CashDepositPage: React.FC = () => {
  const [banks, setBanks] = useState<BankRow[]>([]);
  const [cash, setCash] = useState(0);
  const [date, setDate] = useState(todayIso());
  const [amount, setAmount] = useState('');
  const [bankId, setBankId] = useState('');
  const [narration, setNarration] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (keepBank = true) => {
    const data = accData<AccBalances>(await accountApi.balances());
    const rows = data.banks || [];
    setCash(Number(data.cash || 0));
    setBanks(rows);
    setBankId((prev) => {
      if (keepBank && prev && rows.some((row) => String(row.id) === prev)) return prev;
      return rows[0] ? String(rows[0].id) : '';
    });
  }, []);

  useEffect(() => {
    load(false).catch((err) => toast.error(accError(err, 'Could not load balances')));
  }, [load]);

  const selected = banks.find((row) => String(row.id) === bankId);
  const bankBal = Number(selected?.balance || 0);
  const deposit = Number(amount) || 0;
  const cashShort = deposit > 0 && deposit > cash;

  const after = useMemo(() => ({
    cash: Math.max(0, cash - deposit),
    bank: bankBal + deposit,
  }), [cash, bankBal, deposit]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deposit) {
      toast.warning('Enter deposit amount');
      return;
    }
    if (!bankId) {
      toast.warning('Select a bank');
      return;
    }
    if (cashShort) {
      toast.warning(`Cash in hand is only ₹${money(cash)}`);
      return;
    }
    setBusy(true);
    try {
      accData(await accountApi.cashDeposit({
        date,
        amount: deposit,
        toBankId: Number(bankId),
        narration,
      }));
      toast.success('Cash deposited to bank');
      setAmount('');
      setNarration('');
      await load();
    } catch (err) {
      toast.error(accError(err, 'Could not save deposit'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mst-page">
      <h2 className="mst-title"><i className="fas fa-piggy-bank" /> Cash Deposit</h2>
      <div className="acc-split acc-voucher">
      <form className="mst-card" onSubmit={onSubmit}>
        <div className="mst-card-h">Cash to bank</div>
        <div className="mst-card-b">
          <div className="mst-form">
            <div className="mst-fg">
              <label>Date <span className="req">*</span></label>
              <input className="mst-inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="mst-fg">
              <label>Amount <span className="req">*</span></label>
              <input className="mst-inp" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
              {cashShort ? (
                <em className="loan-sub" style={{ color: '#b91c1c' }}>Cash available is ₹{money(cash)}</em>
              ) : deposit > 0 ? (
                <em className="loan-sub">After deposit · cash ₹{money(after.cash)} · bank ₹{money(after.bank)}</em>
              ) : null}
            </div>
            <div className="mst-fg span-2">
              <label>Deposit to bank <span className="req">*</span></label>
              <select className="mst-sel" value={bankId} onChange={(e) => setBankId(e.target.value)}>
                <option value="">Select bank</option>
                {banks.map((row) => (
                  <option key={row.id} value={row.id}>{row.name} · ₹{money(Number(row.balance || 0))}</option>
                ))}
              </select>
            </div>
            <div className="mst-fg span-2">
              <label>Narration</label>
              <input className="mst-inp" value={narration} onChange={(e) => setNarration(e.target.value)} />
            </div>
          </div>
          <div className="loan-modal-actions">
            <button type="submit" className="mst-btn mst-btn-primary" disabled={busy || cashShort}>
              {busy ? 'Saving…' : 'Deposit'}
            </button>
          </div>
        </div>
      </form>
      <AccountBalanceList cash={cash} banks={banks} active={['cash', bankId]} />
      </div>
    </div>
  );
};

export default CashDepositPage;
