import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { accData, accError, accountApi } from '../../../api/accounts/account-api-service';
import '../master/Master.css';
import './Account.css';
import { money, todayIso, type BankRow } from './account-format';

type DayEnd = {
  date: string;
  closed: boolean;
  openingCash: number;
  cashIn: number;
  cashOut: number;
  closingCash: number;
  banks: BankRow[];
  voucherCount: number;
  closedAt?: string;
};

const DayEndPage: React.FC = () => {
  const [date, setDate] = useState(todayIso());
  const [data, setData] = useState<DayEnd | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (value: string) => {
    setBusy(true);
    try {
      setData(accData<DayEnd>(await accountApi.dayEnd(value)));
    } catch (err) {
      toast.error(accError(err, 'Could not load day end'));
      setData(null);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { load(date); }, [date, load]);

  const closeDay = async () => {
    if (!data || data.closed) return;
    setBusy(true);
    try {
      setData(accData<DayEnd>(await accountApi.closeDay(date)));
      toast.success('Day closed. No more entries for this date.');
    } catch (err) {
      toast.error(accError(err, 'Could not close day'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mst-page">
      <h2 className="mst-title"><i className="fas fa-lock" /> Day End</h2>
      <div className="mst-card" style={{ maxWidth: 720 }}>
        <div className="mst-card-h">
          Close books
          <input className="mst-inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 170 }} />
        </div>
        <div className="mst-card-b">
          {data ? (
            <>
              <p className={data.closed ? 'acc-closed' : 'acc-open'}>
                {data.closed ? `Closed${data.closedAt ? ` · ${data.closedAt}` : ''}` : 'Open — collections and expenses can still be posted'}
              </p>
              <div className="acc-kpi">
                <div><span>Opening cash</span><strong>₹{money(data.openingCash)}</strong></div>
                <div><span>Cash in</span><strong>₹{money(data.cashIn)}</strong></div>
                <div><span>Cash out</span><strong>₹{money(data.cashOut)}</strong></div>
                <div><span>Closing cash</span><strong>₹{money(data.closingCash)}</strong></div>
              </div>
              <p className="loan-sub">{data.voucherCount || 0} vouchers on this date</p>
              {data.banks?.length ? (
                <table className="mst-table" style={{ marginTop: 12 }}>
                  <thead>
                    <tr>
                      <th>Bank</th>
                      <th className="num">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.banks.map((row) => (
                      <tr key={row.id}>
                        <td>{row.name}</td>
                        <td className="num">₹{money(Number(row.balance || 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              <div className="loan-modal-actions">
                <button
                  type="button"
                  className="mst-btn mst-btn-danger"
                  disabled={busy || data.closed}
                  onClick={closeDay}
                >
                  {data.closed ? 'Already closed' : 'Close day'}
                </button>
              </div>
            </>
          ) : busy ? 'Loading…' : null}
        </div>
      </div>
    </div>
  );
};

export default DayEndPage;
