import React from 'react';
import { money, type BankRow } from './account-format';

type Props = {
  cash: number;
  banks: BankRow[];
  active?: string[];
};

const AccountBalanceList: React.FC<Props> = ({ cash, banks, active = [] }) => {
  const on = (key: string) => (active.includes(key) ? 'acc-bal-on' : undefined);
  const total = Number(cash || 0) + banks.reduce((sum, row) => sum + Number(row.balance || 0), 0);

  return (
    <div className="mst-card">
      <div className="mst-card-h">Available</div>
      <div className="mst-table-wrap">
        <table className="mst-table acc-bal-table">
          <thead>
            <tr>
              <th>Account</th>
              <th className="num">Balance</th>
            </tr>
          </thead>
          <tbody>
            <tr className={on('cash')}>
              <td>
                <strong>Cash in hand</strong>
                <div className="loan-sub">Cash</div>
              </td>
              <td className="num acc-bal-cash">₹{money(cash)}</td>
            </tr>
            {banks.length === 0 ? (
              <tr>
                <td className="mst-empty" colSpan={2}>No banks yet</td>
              </tr>
            ) : banks.map((row) => (
              <tr key={row.id} className={on(String(row.id))}>
                <td>
                  <strong>{row.name}</strong>
                  <div className="loan-sub">{row.accountNo || 'Bank'}</div>
                </td>
                <td className="num acc-bal-bank">₹{money(Number(row.balance || 0))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td className="num">₹{money(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

export default AccountBalanceList;
