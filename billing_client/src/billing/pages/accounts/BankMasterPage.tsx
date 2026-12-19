import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { accData, accError, accountApi } from '../../../api/accounts/account-api-service';
import '../master/Master.css';
import './Account.css';
import { fmtDate, money, todayIso, type BankRow } from './account-format';

const empty = {
  id: 0,
  name: '',
  accountNo: '',
  ifsc: '',
  branchName: '',
  openingBalance: '',
  openingDate: todayIso(),
  active: true,
};

const BankMasterPage: React.FC = () => {
  const [rows, setRows] = useState<BankRow[]>([]);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);

  const load = () => {
    accountApi.banks(false)
      .then((res) => setRows(accData<BankRow[]>(res) || []))
      .catch((err) => toast.error(accError(err, 'Could not load banks')));
  };

  useEffect(() => { load(); }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.warning('Bank name is required');
      return;
    }
    setBusy(true);
    try {
      await accountApi.saveBank({
        id: form.id || undefined,
        name: form.name.trim(),
        accountNo: form.accountNo.trim(),
        ifsc: form.ifsc.trim(),
        branchName: form.branchName.trim(),
        openingBalance: form.id ? undefined : Number(form.openingBalance || 0),
        openingDate: form.openingDate,
        active: form.active,
      });
      toast.success(form.id ? 'Bank updated' : 'Bank saved');
      setForm(empty);
      load();
    } catch (err) {
      toast.error(accError(err, 'Could not save bank'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mst-page">
      <h2 className="mst-title"><i className="fas fa-landmark" /> Bank Master</h2>
      <div className="acc-split">
        <form className="mst-card" onSubmit={onSubmit}>
          <div className="mst-card-h">{form.id ? 'Edit bank' : 'New bank'}</div>
          <div className="mst-card-b">
            <div className="mst-form one-col">
              <div className="mst-fg">
                <label>Bank name <span className="req">*</span></label>
                <input className="mst-inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="mst-fg">
                <label>Account no</label>
                <input className="mst-inp" value={form.accountNo} onChange={(e) => setForm({ ...form, accountNo: e.target.value })} />
              </div>
              <div className="mst-fg">
                <label>IFSC</label>
                <input className="mst-inp" value={form.ifsc} onChange={(e) => setForm({ ...form, ifsc: e.target.value })} />
              </div>
              <div className="mst-fg">
                <label>Branch</label>
                <input className="mst-inp" value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} />
              </div>
              {form.id ? null : (
                <>
                  <div className="mst-fg">
                    <label>Opening balance</label>
                    <input className="mst-inp" inputMode="decimal" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: e.target.value.replace(/[^\d.]/g, '') })} />
                  </div>
                  <div className="mst-fg">
                    <label>Opening date</label>
                    <input className="mst-inp" type="date" value={form.openingDate} onChange={(e) => setForm({ ...form, openingDate: e.target.value })} />
                  </div>
                </>
              )}
              <label className="mst-check">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                Active
              </label>
            </div>
            <div className="loan-modal-actions">
              {form.id ? (
                <button type="button" className="mst-btn mst-btn-outline" onClick={() => setForm(empty)}>New</button>
              ) : null}
              <button type="submit" className="mst-btn mst-btn-primary" disabled={busy}>
                {busy ? 'Saving…' : form.id ? 'Update' : 'Save bank'}
              </button>
            </div>
          </div>
        </form>
        <div className="mst-card">
          <div className="mst-card-h">Banks</div>
          <div className="mst-table-wrap">
            <table className="mst-table">
              <thead>
                <tr>
                  <th>Bank</th>
                  <th>Account</th>
                  <th className="num">Balance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td className="mst-empty" colSpan={4}>Add a bank to collect by NEFT / transfer</td></tr>
                ) : rows.map((row) => (
                  <tr key={row.id} className="mst-click-row" onClick={() => setForm({
                    id: row.id,
                    name: row.name || '',
                    accountNo: row.accountNo || '',
                    ifsc: row.ifsc || '',
                    branchName: row.branchName || '',
                    openingBalance: '',
                    openingDate: row.openingDate || todayIso(),
                    active: row.active !== false,
                  })}>
                    <td>
                      <strong>{row.name}</strong>
                      <div className="loan-sub">{row.branchName || fmtDate(row.openingDate)}</div>
                    </td>
                    <td>{row.accountNo || '—'}</td>
                    <td className="num">₹{money(Number(row.balance || 0))}</td>
                    <td>{row.active === false ? 'Inactive' : 'Active'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BankMasterPage;
