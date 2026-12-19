import HttpClientWrapper from '../http-client-wrapper';

export class AccountApiService {
  private http = new HttpClientWrapper();

  banks = (active = false) => this.http.get(`/v1/accounts/banks?active=${active ? 'true' : 'false'}`);

  saveBank = (payload: any) => this.http.post('/v1/accounts/banks', payload);

  expense = (payload: any) => this.http.post('/v1/accounts/expense', payload);

  cashDeposit = (payload: any) => this.http.post('/v1/accounts/cash-deposit', payload);

  transfer = (payload: any) => this.http.post('/v1/accounts/transfer', payload);

  ledgerAccounts = () => this.http.get('/v1/accounts/ledger-accounts');

  balances = () => this.http.get('/v1/accounts/balances');

  cashBook = (from: string, to: string) =>
    this.http.get(`/v1/accounts/cash-book?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);

  bankBook = (bankId: number, from: string, to: string) =>
    this.http.get(`/v1/accounts/bank-book?bankId=${bankId}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);

  ledger = (account: string, from: string, to: string) =>
    this.http.get(`/v1/accounts/ledger?account=${encodeURIComponent(account)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);

  dayEnd = (date: string) => this.http.get(`/v1/accounts/day-end?date=${encodeURIComponent(date)}`);

  closeDay = (date: string) => this.http.post('/v1/accounts/day-end', { date });
}

export const accountApi = new AccountApiService();

export const accData = <T>(res: any): T => {
  if (!res?.success) throw new Error(res?.data?.error || 'Request failed');
  return res.data as T;
};

export const accError = (err: any, fallback: string) =>
  err?.response?.data?.data?.error || err?.message || fallback;
