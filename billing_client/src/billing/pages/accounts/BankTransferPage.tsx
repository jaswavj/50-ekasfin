import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { accData, accError, accountApi } from '../../../api/accounts/account-api-service';
import '../master/Master.css';
import './Account.css';
import AccountBalanceList from './AccountBalanceList';
import { money, todayIso, type AccBalances, type BankRow } from './account-format';

const BankTransferPage: React.FC = () => {
  const [banks, setBanks] = useState<BankRow[]>([]);
  const [cash, setCash] = useState(0);
  const [date, setDate] = useState(todayIso());
  const [amount, setAmount] = useState('');
  const [fromBankId, setFromBankId] = useState('');
  const [toBankId, setToBankId] = useState('');
  const [narration, setNarration] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (keep = true) => {
    const data = accData<AccBalances>(await accountApi.balances());
    const rows = data.banks || [];
    setCash(Number(data.cash || 0));
    setBanks(rows);
    setFromBankId((prev) => {
      if (keep && prev && rows.some((row) => String(row.id) === prev)) return prev;
      return rows[0] ? String(rows[0].id) : '';
    });
    setToBankId((prev) => {
      if (keep && prev && rows.some((row) => String(row.id) === prev)) return prev;
      return rows[1] ? String(rows[1].id) : rows[0] ? String(rows[0].id) : '';
    });
  }, []);

  useEffect(() => {
    load(false).catch((err) => toast.error(accError(err, 'Could not load balances')));
  }, [load]);

  const fromBank = banks.find((row) => String(row.id) === fromBankId);
  const toBank = banks.find((row) => String(row.id) === toBankId);
  const fromBal = Number(fromBank?.balance || 0);
  const toBal = Number(toBank?.balance || 0);
  const pay = Number(amount) || 0;
  const short = pay > 0 && pay > fromBal;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pay) {
      toast.warning('Enter transfer amount');
      return;
    }
    if (!fromBankId || !toBankId) {
      toast.warning('Select from and to bank');
      return;
    }
    if (fromBankId === toBankId) {
      toast.warning('Choose two different banks');
      return;
    }
    if (short) {
      toast.warning(`${fromBank?.name || 'Bank'} balance is only ₹${money(fromBal)}`);
      return;
    }
    setBusy(true);
    try {
      accData(await accountApi.transfer({
        date,
        amount: pay,
        fromBankId: Number(fromBankId),
        toBankId: Number(toBankId),
        narration,
      }));
      toast.success('Bank transfer saved');
      setAmount('');
      setNarration('');
      await load();
    } catch (err) {
      toast.error(accError(err, 'Could not save transfer'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mst-page">
      <h2 className="mst-title"><i className="fas fa-exchange-alt" /> Bank Transfer</h2>
      <div className="acc-split acc-voucher">
      <form className="mst-card" onSubmit={onSubmit}>
        <div className="mst-card-h">Bank to bank</div>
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
                  {fromBank?.name || 'Bank'} available is ₹{money(fromBal)}
                </em>
              ) : pay > 0 && fromBankId && toBankId && fromBankId !== toBankId ? (
                <em className="loan-sub">
                  After transfer · {fromBank?.name} ₹{money(Math.max(0, fromBal - pay))} · {toBank?.name} ₹{money(toBal + pay)}
                </em>
              ) : null}
            </div>
            <div className="mst-fg">
              <label>From bank <span className="req">*</span></label>
              <select className="mst-sel" value={fromBankId} onChange={(e) => setFromBankId(e.target.value)}>
                <option value="">Select bank</option>
                {banks.map((row) => (
                  <option key={row.id} value={row.id}>{row.name} · ₹{money(Number(row.balance || 0))}</option>
                ))}
              </select>
            </div>
            <div className="mst-fg">
              <label>To bank <span className="req">*</span></label>
              <select className="mst-sel" value={toBankId} onChange={(e) => setToBankId(e.target.value)}>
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
            <button type="submit" className="mst-btn mst-btn-primary" disabled={busy || short}>
              {busy ? 'Saving…' : 'Transfer'}
            </button>
          </div>
        </div>
      </form>
      <AccountBalanceList cash={cash} banks={banks} active={[fromBankId, toBankId]} />
      </div>
    </div>
  );
};

export default BankTransferPage;
