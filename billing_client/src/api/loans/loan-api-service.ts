import HttpClientWrapper from '../http-client-wrapper';

export class LoanApiService {
  private http = new HttpClientWrapper();

  searchBorrowers = (term: string) =>
    this.http.get(`/v1/loans/borrowers?term=${encodeURIComponent(term)}`);

  create = (payload: any) => this.http.post('/v1/loans', payload);

  tracker = (type = '', term = '') =>
    this.http.get(`/v1/loans/tracker?type=${encodeURIComponent(type)}&term=${encodeURIComponent(term)}`);

  collections = (loanId: number) => this.http.get(`/v1/loans/${loanId}/collections`);

  collect = (loanId: number, payload: { amount: number; collectedOn: string; notes?: string }) =>
    this.http.post(`/v1/loans/${loanId}/collect`, payload);

  borrowerReport = (borrowerId = 0, phone = '') =>
    this.http.get(`/v1/loans/report?borrowerId=${encodeURIComponent(String(borrowerId || ''))}&phone=${encodeURIComponent(phone)}`);

  dateReport = (from: string, to: string) =>
    this.http.get(`/v1/loans/date-report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);

  payments = (term = '', borrowerId = 0) =>
    this.http.get(`/v1/loans/payments?term=${encodeURIComponent(term)}&borrowerId=${encodeURIComponent(String(borrowerId || ''))}`);
}

export const loanApi = new LoanApiService();

export const loanData = <T>(res: any): T => {
  if (!res?.success) throw new Error(res?.data?.error || 'Request failed');
  return res.data as T;
};

export const loanError = (err: any, fallback: string) =>
  err?.response?.data?.data?.error || err?.message || fallback;
