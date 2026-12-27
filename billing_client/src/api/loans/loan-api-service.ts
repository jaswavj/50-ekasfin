import HttpClientWrapper from '../http-client-wrapper';

export class LoanApiService {
  private http = new HttpClientWrapper();

  searchBorrowers = (term: string) =>
    this.http.get(`/v1/loans/borrowers?term=${encodeURIComponent(term)}`);

  create = (payload: any) => this.http.post('/v1/loans', payload);

  tracker = (type = '', term = '') =>
    this.http.get(`/v1/loans/tracker?type=${encodeURIComponent(type)}&term=${encodeURIComponent(term)}`);

  collections = (loanId: number) => this.http.get(`/v1/loans/${loanId}/collections`);

  collect = (loanId: number, payload: {
    amount: number;
    savingAmount?: number;
    useSavingAmount?: number;
    collectedOn: string;
    notes?: string;
    payMode?: string;
    bankId?: number | null;
    creditPayMode?: string;
    creditBankId?: number | null;
  }) =>
    this.http.post(`/v1/loans/${loanId}/collect`, payload);

  savings = () => this.http.get('/v1/loans/savings');

  savingLedger = (borrowerId: number) => this.http.get(`/v1/loans/savings/${borrowerId}`);

  settleSaving = (borrowerId: number, payload: { amount: number; collectedOn: string; notes?: string; payMode?: string; bankId?: number | null }) =>
    this.http.post(`/v1/loans/savings/${borrowerId}/settle`, payload);

  cancelCollection = (collectionId: number) =>
    this.http.delete(`/v1/loans/collections/${collectionId}`);

  cancelLoan = (loanId: number) => this.http.delete(`/v1/loans/${loanId}`);

  borrowerReport = (borrowerId = 0, phone = '') =>
    this.http.get(`/v1/loans/report?borrowerId=${encodeURIComponent(String(borrowerId || ''))}&phone=${encodeURIComponent(phone)}`);

  dateReport = (from: string, to: string) =>
    this.http.get(`/v1/loans/date-report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);

  dashboard = (from: string, to: string) =>
    this.http.get(`/v1/loans/dashboard?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);

  payments = (term = '', borrowerId = 0, from = '', to = '') =>
    this.http.get(`/v1/loans/payments?term=${encodeURIComponent(term)}&borrowerId=${encodeURIComponent(String(borrowerId || ''))}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);

  documents = (loanId: number) => this.http.get(`/v1/loans/${loanId}/documents`);

  uploadDocuments = (loanId: number, files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    return this.http.postForm(`/v1/loans/${loanId}/documents`, form);
  };

  documentFile = async (loanId: number, docId: number) => {
    const blob = await this.http.getBlob(`/v1/loans/${loanId}/documents/${docId}/file`);
    if (blob.type && blob.type.includes('application/json')) {
      const text = await blob.text();
      try {
        const json = JSON.parse(text);
        throw new Error(json?.data?.error || 'Could not open image');
      } catch (err) {
        if (err instanceof SyntaxError) throw new Error('Could not open image');
        throw err;
      }
    }
    return blob;
  };

  deleteDocument = (loanId: number, docId: number) =>
    this.http.delete(`/v1/loans/${loanId}/documents/${docId}`);
}

export const loanApi = new LoanApiService();

export const loanData = <T>(res: any): T => {
  if (!res?.success) throw new Error(res?.data?.error || 'Request failed');
  return res.data as T;
};

export const loanError = (err: any, fallback: string) =>
  err?.response?.data?.data?.error || err?.message || fallback;

export const loanIdOf = (row?: { loanNo?: string; id?: number; loanId?: number } | null) => {
  if (row?.loanNo) return row.loanNo;
  const n = row?.id || row?.loanId;
  return n ? `EK${String(n).padStart(3, '0')}` : '—';
};

export type PaidInRow = {
  payMode?: string;
  bankName?: string;
  creditPayMode?: string;
  creditBankName?: string;
  paidIn?: string;
};

export const paidInLabel = (row?: PaidInRow | null) => {
  if (row?.paidIn) return row.paidIn;
  const debit = String(row?.payMode || 'CASH').toUpperCase();
  const credit = String(row?.creditPayMode || '').toUpperCase();
  const debitBank = debit === 'BANK';
  const creditBank = credit === 'BANK';
  const names = [...new Set([
    debitBank ? String(row?.bankName || '').trim() : '',
    creditBank ? String(row?.creditBankName || '').trim() : '',
  ].filter(Boolean))];
  if (credit && debitBank !== creditBank) {
    return names.length ? `Cash and Bank · ${names.join(' · ')}` : 'Cash and Bank';
  }
  if (debitBank || creditBank) {
    return names.length ? `Bank · ${names.join(' · ')}` : 'Bank';
  }
  return 'Cash';
};
