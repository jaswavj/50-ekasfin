export const money = (n: number) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const todayIso = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

export const monthStartIso = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${m}-01`;
};

export const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
};

export type BankRow = {
  id: number;
  name: string;
  accountNo?: string;
  ifsc?: string;
  branchName?: string;
  openingBalance?: number;
  openingDate?: string;
  balance?: number;
  active?: boolean;
};

export type AccBalances = {
  cash: number;
  banks: BankRow[];
};

export type BookReport = {
  account: string;
  fromDate: string;
  toDate: string;
  opening: number;
  totalDebit: number;
  totalCredit: number;
  closing: number;
  lines: Array<{
    date: string;
    voucherNo: string;
    type: string;
    particular: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
};

export const EXPENSE_HEADS = [
  'Rent',
  'Salary',
  'Petrol',
  'Electricity',
  'Stationery',
  'Travel',
  'Food',
  'Commission',
  'Maintenance',
  'Other',
];
