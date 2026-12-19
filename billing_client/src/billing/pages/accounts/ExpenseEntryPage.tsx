import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { accData, accError, accountApi } from '../../../api/accounts/account-api-service';
import '../master/Master.css';
import './Account.css';
import AccountBalanceList from './AccountBalanceList';
import { EXPENSE_HEADS, money, todayIso, type AccBalances, type BankRow } from './account-format';

const ExpenseEntryPage: React.FC = () => {
  const [banks, setBanks] = useState<BankRow[]>([]);
  const [cash, setCash] = useState(0);
  const [date, setDate] = useState(todayIso());
  const [amount, setAmount] = useState('');
  const [payMode, setPayMode] = useState<'CASH' | 'BANK'>('CASH');
  const [bankId, setBankId] = useState('');
  const [head, setHead] = useState('Rent');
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
  const pay = Number(amount) || 0;
  const available = payMode === 'BANK' ? bankBal : cash;
  const short = pay > 0 && pay > available;
  const after = Math.max(0, available - pay);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pay) {
      toast.warning('Enter expense amount');
      return;
    }
    if (payMode === 'BANK' && !bankId) {
      toast.warning('Select a bank');
      return;
    }
    if (short) {
      toast.warning(`${payMode === 'BANK' ? 'Bank balance' : 'Cash in hand'} is only ₹${money(available)}`);
      return;
    }
    setBusy(true);
    try {
      accData(await accountApi.expense({
        date,
        amount: pay,
        payMode,
        bankId: payMode === 'BANK' ? Number(bankId) : null,
        head,
        narration,
      }));
      toast.success('Expense saved');
      setAmount('');
      setNarration('');
      await load();
    } catch (err) {
      toast.error(accError(err, 'Could not save expense'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mst-page">
      <h2 className="mst-title"><i className="fas fa-money-bill-wave" /> Expense Entry</h2>
      <div className="acc-split acc-voucher">
      <form className="mst-card" onSubmit={onSubmit}>
        <div className="mst-card-h">Pay expense</div>
        <div className="mst-card-b">
          <div className="mst-form">
            <div className="mst-fg">
              <label>Date <span className="req">*</span></label>
              <input className="mst-inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="mst-fg">
              <label>Amount <span className="req">*</span></label>
              <input className="mst-inp" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
              {short ? (
                <em className="loan-sub" style={{ color: '#b91c1c' }}>
                  {payMode === 'BANK' ? 'Bank' : 'Cash'} available is ₹{money(available)}
                </em>
              ) : pay > 0 ? (
                <em className="loan-sub">After expense · {payMode === 'BANK' ? 'bank' : 'cash'} ₹{money(after)}</em>
              ) : null}
            </div>
            <div className="mst-fg span-2">
              <label>Paid by</label>
              <div className="acc-pay">
                <button type="button" className={payMode === 'CASH' ? 'on' : ''} onClick={() => setPayMode('CASH')}>Cash</button>
                <button type="button" className={payMode === 'BANK' ? 'on' : ''} onClick={() => setPayMode('BANK')}>Bank</button>
              </div>
            </div>
            {payMode === 'BANK' ? (
              <div className="mst-fg span-2">
                <label>Bank <span className="req">*</span></label>
                <select className="mst-sel" value={bankId} onChange={(e) => setBankId(e.target.value)}>
                  <option value="">Select bank</option>
                  {banks.map((row) => (
                    <option key={row.id} value={row.id}>{row.name} · ₹{money(Number(row.balance || 0))}</option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="mst-fg">
              <label>Head <span className="req">*</span></label>
              <select className="mst-sel" value={head} onChange={(e) => setHead(e.target.value)}>
                {EXPENSE_HEADS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="mst-fg">
              <label>Narration</label>
              <input className="mst-inp" value={narration} onChange={(e) => setNarration(e.target.value)} />
            </div>
          </div>
          <div className="loan-modal-actions">
            <button type="submit" className="mst-btn mst-btn-primary" disabled={busy || short}>
              {busy ? 'Saving…' : 'Save expense'}
            </button>
          </div>
        </div>
      </form>
      <AccountBalanceList
        cash={cash}
        banks={banks}
        active={payMode === 'BANK' ? [bankId] : ['cash']}
      />
      </div>
    </div>
  );
};

export default ExpenseEntryPage;
