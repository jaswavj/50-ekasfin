import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { loanApi, loanData, loanError, loanIdOf } from '../../../api/loans/loan-api-service';
import LoanApplicationPrint, { LoanPrintData } from './LoanApplicationPrint';
import { compressLoanImage, MAX_LOAN_IMAGES } from './compressLoanImage';
import { NOMINEE_RELATIONS } from './nomineeRelations';
import '../master/Master.css';
import './Loan.css';

type CollectionType = 'daily' | 'weekly' | 'monthly';

type Borrower = {
  id: number;
  loanNo?: string;
  name: string;
  phone: string;
  address: string;
  idType: string;
  idNo: string;
};

const ID_TYPES = ['Aadhaar', 'PAN', 'Voter ID', 'Driving Licence', 'Passport', 'Ration Card', 'Other'];

const WEEK_DAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 7, label: 'Sunday' },
];

const todayIso = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

const emptyForm = {
  borrowerId: 0,
  name: '',
  phone: '',
  address: '',
  idType: 'Aadhaar',
  idNo: '',
  nomineeName: '',
  nomineePhone: '',
  nomineeRelation: '',
  nomineeAddress: '',
  loanAmount: '',
  savingAmount: '',
  collectionType: 'daily' as CollectionType,
  collectionDay: '',
  installmentCount: '',
  installmentAmount: '',
  issueDate: todayIso(),
  emiStartDate: todayIso(),
  notes: '',
};

const money = (n: number) =>
  n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
};

const collectionDayLabel = (type: CollectionType, day: string) => {
  if (type === 'daily') return 'Every day';
  if (type === 'weekly') {
    return WEEK_DAYS.find((item) => String(item.value) === String(day))?.label || '';
  }
  if (type === 'monthly' && day) return `${day} of every month`;
  return '';
};

const NewLoanApplicationPage: React.FC = () => {
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState<Borrower[]>([]);
  const [printData, setPrintData] = useState<LoanPrintData | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const photoRef = useRef<HTMLInputElement>(null);
  const [openOn, setOpenOn] = useState<'name' | 'phone' | null>(null);
  const boxRef = useRef<HTMLFormElement>(null);
  const searchSeq = useRef(0);

  const loanAmount = Number(form.loanAmount) || 0;
  const savingAmount = Number(form.savingAmount) || 0;
  const times = Math.max(0, Math.floor(Number(form.installmentCount) || 0));
  const installmentAmount = Number(form.installmentAmount) || 0;
  const totalAmount = times > 0 && installmentAmount > 0
    ? Math.round(installmentAmount * times * 100) / 100
    : 0;
  const profitAmount = Math.round((totalAmount - loanAmount) * 100) / 100;
  const totalTooLow = loanAmount > 0 && totalAmount > 0 && totalAmount < loanAmount;

  const countLabel = form.collectionType === 'weekly'
    ? 'How many weeks'
    : form.collectionType === 'monthly'
      ? 'How many months'
      : 'How many days';

  const selectedSnapshot = useRef<Borrower | null>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpenOn(null);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    const urls = photos.map((file) => URL.createObjectURL(file));
    setPhotoUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [photos]);

  const addPhotos = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const remaining = MAX_LOAN_IMAGES - photos.length;
    if (remaining <= 0) {
      toast.warning(`Maximum ${MAX_LOAN_IMAGES} images`);
      return;
    }
    const picked = Array.from(list).slice(0, remaining);
    try {
      const next: File[] = [];
      for (const file of picked) {
        next.push(await compressLoanImage(file));
      }
      setPhotos((prev) => [...prev, ...next].slice(0, MAX_LOAN_IMAGES));
    } catch (err) {
      toast.error(loanError(err, 'Could not compress image'));
    } finally {
      if (photoRef.current) photoRef.current.value = '';
    }
  };

  const searchBorrowers = (term: string, field: 'name' | 'phone') => {
    const q = term.trim();
    setOpenOn(field);
    if (q.length < 1) {
      setSuggestions([]);
      return;
    }
    const seq = ++searchSeq.current;
    loanApi.searchBorrowers(q)
      .then((res) => {
        if (seq !== searchSeq.current) return;
        setSuggestions(loanData<Borrower[]>(res) || []);
      })
      .catch(() => {
        if (seq !== searchSeq.current) return;
        setSuggestions([]);
      });
  };

  const markNewIfChanged = (next: typeof form) => {
    const picked = selectedSnapshot.current;
    if (!picked || !next.borrowerId) return next;
    const same =
      next.name.trim() === picked.name
      && next.phone.trim() === picked.phone
      && next.address.trim() === (picked.address || '')
      && next.idType === (picked.idType || 'Aadhaar')
      && next.idNo.trim() === (picked.idNo || '');
    if (same) return next;
    selectedSnapshot.current = null;
    return { ...next, borrowerId: 0 };
  };

  const setField = (patch: Partial<typeof emptyForm>) => {
    setForm((prev) => markNewIfChanged({ ...prev, ...patch }));
  };

  const pickBorrower = (row: Borrower) => {
    selectedSnapshot.current = row;
    setForm((prev) => ({
      ...prev,
      borrowerId: row.id,
      name: row.name || '',
      phone: row.phone || '',
      address: row.address || '',
      idType: row.idType || prev.idType || 'Aadhaar',
      idNo: row.idNo || '',
    }));
    setSuggestions([]);
    setOpenOn(null);
  };

  const onCollectionType = (collectionType: CollectionType) => {
    setForm((prev) => ({
      ...prev,
      collectionType,
      collectionDay: collectionType === 'daily' ? '' : prev.collectionDay,
    }));
  };

  const lastDate = useMemo(() => {
    const startIso = form.emiStartDate || form.issueDate;
    if (!startIso || times < 1) return '';
    const start = new Date(`${startIso}T00:00:00`);
    if (Number.isNaN(start.getTime())) return '';
    const end = new Date(start);
    if (form.collectionType === 'weekly') end.setDate(end.getDate() + (times - 1) * 7);
    else if (form.collectionType === 'monthly') end.setMonth(end.getMonth() + (times - 1));
    else end.setDate(end.getDate() + (times - 1));
    return end.toLocaleDateString('en-IN');
  }, [form.emiStartDate, form.issueDate, form.collectionType, times]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim() || !form.idNo.trim()) {
      toast.warning('Fill all borrower details');
      return;
    }
    if (!/^\d{10}$/.test(form.phone.trim())) {
      toast.warning('Borrower phone must be 10 digits');
      return;
    }
    if (!form.nomineeName.trim() || !form.nomineePhone.trim()) {
      toast.warning('Nominee name and phone are required');
      return;
    }
    if (!form.nomineeRelation) {
      toast.warning('Choose nominee relation');
      return;
    }
    if (!/^\d{10}$/.test(form.nomineePhone.trim())) {
      toast.warning('Nominee phone must be 10 digits');
      return;
    }
    if (loanAmount <= 0) {
      toast.warning('Enter a valid loan amount');
      return;
    }
    if (times < 1) {
      toast.warning(`Enter ${countLabel.toLowerCase()}`);
      return;
    }
    if (installmentAmount <= 0) {
      toast.warning('Enter each collection amount');
      return;
    }
    if (totalAmount < loanAmount) {
      toast.warning('Total cannot be less than loan amount');
      return;
    }
    if (form.collectionType === 'weekly' && !form.collectionDay) {
      toast.warning('Choose collection day');
      return;
    }
    if (form.collectionType === 'monthly' && !form.collectionDay) {
      toast.warning('Choose collection date of the month');
      return;
    }
    if (!form.issueDate) {
      toast.warning('Issue date is required');
      return;
    }
    if (!form.emiStartDate) {
      toast.warning('EMI start date is required');
      return;
    }
    setBusy(true);
    try {
      const res = await loanApi.create({
        borrowerId: form.borrowerId || null,
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        idType: form.idType,
        idNo: form.idNo.trim(),
        nomineeName: form.nomineeName.trim(),
        nomineePhone: form.nomineePhone.trim(),
        nomineeRelation: form.nomineeRelation,
        nomineeAddress: form.nomineeAddress.trim(),
        loanAmount,
        savingAmount,
        collectionType: form.collectionType,
        collectionDay: form.collectionType === 'daily' ? null : Number(form.collectionDay),
        installmentCount: times,
        installmentAmount,
        issueDate: form.issueDate,
        emiStartDate: form.emiStartDate,
        notes: form.notes.trim(),
      });
      const saved = loanData<{ id: number; loanNo?: string; totalAmount: number; installmentAmount: number }>(res);
      const loanNo = loanIdOf(saved);
      if (photos.length > 0 && saved.id) {
        try {
          const uploadRes = await loanApi.uploadDocuments(saved.id, photos);
          loanData(uploadRes);
        } catch (uploadErr) {
          toast.warning(loanError(uploadErr, 'Loan saved, but documents did not upload'));
        }
      }
      toast.success(`Loan ${loanNo} saved. Total ₹${money(saved.totalAmount)}`);
      setPrintData({
        loanNo,
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        idType: form.idType,
        idNo: form.idNo.trim(),
        nomineeName: form.nomineeName.trim(),
        nomineePhone: form.nomineePhone.trim(),
        nomineeRelation: form.nomineeRelation,
        nomineeAddress: form.nomineeAddress.trim(),
        loanAmount,
        savingAmount,
        collectionType: form.collectionType.charAt(0).toUpperCase() + form.collectionType.slice(1),
        collectionDayLabel: collectionDayLabel(form.collectionType, form.collectionDay),
        installmentCount: times,
        installmentAmount: saved.installmentAmount || installmentAmount,
        totalAmount: saved.totalAmount || totalAmount,
        profitAmount,
        issueDate: fmtDate(form.issueDate),
        emiStartDate: fmtDate(form.emiStartDate),
        lastDate: lastDate || '—',
        notes: form.notes.trim(),
      });
      selectedSnapshot.current = null;
      setForm({ ...emptyForm, issueDate: todayIso(), emiStartDate: todayIso() });
      setPhotos([]);
      setSuggestions([]);
    } catch (err) {
      toast.error(loanError(err, 'Could not save loan'));
    } finally {
      setBusy(false);
    }
  };

  const suggestList = (field: 'name' | 'phone') =>
    openOn === field && suggestions.length > 0 ? (
      <div className="rpt-suggest">
        {suggestions.map((row) => (
          <button key={row.id} type="button" onClick={() => pickBorrower(row)}>
            <span>{row.name} · {row.phone}{row.loanNo ? ` · ${row.loanNo}` : ''}</span>
            {row.idNo ? <em className="rpt-suggest-tag">{row.idType} {row.idNo}</em> : null}
          </button>
        ))}
      </div>
    ) : null;

  return (
    <div className="mst-page">
      {printData ? (
        <LoanApplicationPrint data={printData} onClose={() => setPrintData(null)} />
      ) : null}
      <h2 className="mst-title"><i className="fas fa-file-signature" /> New Loan Application</h2>
      <form ref={boxRef} className="loan-layout" onSubmit={onSubmit}>
        <div className="mst-card">
          <div className="mst-card-h">
            Borrower details
            {form.borrowerId ? <span className="loan-pill">Existing borrower</span> : <span className="loan-pill new">New borrower</span>}
          </div>
          <div className="mst-card-b mst-form">
            <div className="mst-fg">
              <label>Borrower name <span className="req">*</span></label>
              <div className="rpt-ac">
                <input
                  className="mst-inp"
                  value={form.name}
                  autoComplete="off"
                  placeholder="Search name, phone or loan ID"
                  onChange={(e) => {
                    setField({ name: e.target.value });
                    searchBorrowers(e.target.value, 'name');
                  }}
                  onFocus={() => form.name.trim() && searchBorrowers(form.name, 'name')}
                />
                {suggestList('name')}
              </div>
            </div>
            <div className="mst-fg">
              <label>Phone number <span className="req">*</span></label>
              <div className="rpt-ac">
                <input
                  className="mst-inp"
                  value={form.phone}
                  autoComplete="off"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10 digit mobile"
                  onChange={(e) => {
                    const phone = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setField({ phone });
                    searchBorrowers(phone, 'phone');
                  }}
                  onFocus={() => form.phone.trim() && searchBorrowers(form.phone, 'phone')}
                />
                {suggestList('phone')}
              </div>
            </div>
            <div className="mst-fg span-2">
              <label>Address <span className="req">*</span></label>
              <textarea
                className="mst-area"
                value={form.address}
                onChange={(e) => setField({ address: e.target.value })}
              />
            </div>
            <div className="mst-fg">
              <label>ID type <span className="req">*</span></label>
              <select className="mst-sel" value={form.idType} onChange={(e) => setField({ idType: e.target.value })}>
                {ID_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="mst-fg">
              <label>ID no <span className="req">*</span></label>
              <input className="mst-inp" value={form.idNo} onChange={(e) => setField({ idNo: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="mst-card">
          <div className="mst-card-h">Nominee</div>
          <div className="mst-card-b mst-form">
            <div className="loan-3col span-2">
            <div className="mst-fg">
              <label>Nominee name <span className="req">*</span></label>
              <input className="mst-inp" value={form.nomineeName} onChange={(e) => setForm({ ...form, nomineeName: e.target.value })} />
            </div>
            <div className="mst-fg">
              <label>Relation <span className="req">*</span></label>
              <select
                className="mst-sel"
                value={form.nomineeRelation}
                onChange={(e) => setForm({ ...form, nomineeRelation: e.target.value })}
              >
                <option value="">Select relation</option>
                {NOMINEE_RELATIONS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            <div className="mst-fg">
              <label>Phone number <span className="req">*</span></label>
              <input
                className="mst-inp"
                inputMode="numeric"
                maxLength={10}
                value={form.nomineePhone}
                onChange={(e) => setForm({ ...form, nomineePhone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              />
            </div>
            </div>
            <div className="mst-fg span-2">
              <label>Address</label>
              <textarea
                className="mst-area"
                value={form.nomineeAddress}
                onChange={(e) => setForm({ ...form, nomineeAddress: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="mst-card">
          <div className="mst-card-h">
            Loan details
            <span className="loan-pill">Loan ID auto EK001</span>
          </div>
          <div className="mst-card-b mst-form">
            <div className="loan-2col span-2">
              <div className="mst-fg">
                <label>Loan amount <span className="req">*</span></label>
                <input
                  className="mst-inp"
                  type="number"
                  min={1}
                  step="0.01"
                  value={form.loanAmount}
                  onChange={(e) => setForm({ ...form, loanAmount: e.target.value })}
                />
              </div>
              <div className="mst-fg">
                <label>Saving amount</label>
                <input
                  className="mst-inp"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.savingAmount}
                  placeholder="Collected with every EMI"
                  onChange={(e) => setForm({ ...form, savingAmount: e.target.value })}
                />
              </div>
            </div>
            <div className="mst-fg">
              <label>Collection type <span className="req">*</span></label>
              <select
                className="mst-sel"
                value={form.collectionType}
                onChange={(e) => onCollectionType(e.target.value as CollectionType)}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            {form.collectionType === 'weekly' && (
              <div className="mst-fg">
                <label>Collection day <span className="req">*</span></label>
                <select
                  className="mst-sel"
                  value={form.collectionDay}
                  onChange={(e) => setForm({ ...form, collectionDay: e.target.value })}
                >
                  <option value="">Select day</option>
                  {WEEK_DAYS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
              </div>
            )}
            {form.collectionType === 'monthly' && (
              <div className="mst-fg">
                <label>Collection date every month <span className="req">*</span></label>
                <select
                  className="mst-sel"
                  value={form.collectionDay}
                  onChange={(e) => setForm({ ...form, collectionDay: e.target.value })}
                >
                  <option value="">Select date</option>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="mst-fg">
              <label>{countLabel} <span className="req">*</span></label>
              <input
                className="mst-inp"
                type="number"
                min={1}
                step={1}
                value={form.installmentCount}
                onChange={(e) => setForm({ ...form, installmentCount: e.target.value })}
              />
            </div>
            <div className="mst-fg">
              <label>Each collection <span className="req">*</span></label>
              <input
                className="mst-inp"
                type="number"
                min={1}
                step="0.01"
                value={form.installmentAmount}
                onChange={(e) => setForm({ ...form, installmentAmount: e.target.value })}
              />
            </div>
            <div className="mst-fg">
              <label>Issue date <span className="req">*</span></label>
              <input
                className="mst-inp"
                type="date"
                value={form.issueDate}
                onChange={(e) => {
                  const issueDate = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    issueDate,
                    emiStartDate: !prev.emiStartDate || prev.emiStartDate < issueDate ? issueDate : prev.emiStartDate,
                  }));
                }}
              />
            </div>
            <div className="mst-fg">
              <label>EMI start date <span className="req">*</span></label>
              <input
                className="mst-inp"
                type="date"
                value={form.emiStartDate}
                onChange={(e) => setForm({ ...form, emiStartDate: e.target.value })}
              />
            </div>
            <div className="mst-fg span-2">
              <label>Documents <span className="loan-docs-hint">{photos.length}/{MAX_LOAN_IMAGES} images · compressed on upload</span></label>
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => addPhotos(e.target.files)}
              />
              <div className="loan-docs-grid">
                {photos.map((file, index) => (
                  <div key={`${file.name}-${index}`} className="loan-doc">
                    <div className="loan-doc-thumb">
                      {photoUrls[index] ? <img src={photoUrls[index]} alt={file.name} /> : <span><i className="fas fa-image" /></span>}
                    </div>
                    <em title={file.name}>{file.name}</em>
                    <button
                      type="button"
                      className="loan-doc-del"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== index))}
                    >
                      <i className="fas fa-trash" /> Delete
                    </button>
                  </div>
                ))}
                {photos.length < MAX_LOAN_IMAGES ? (
                  <button type="button" className="loan-doc-add" onClick={() => photoRef.current?.click()}>
                    <i className="fas fa-plus" /> Add image
                  </button>
                ) : null}
              </div>
            </div>
            <div className="mst-fg span-2">
              <label>Notes</label>
              <textarea
                className="mst-area"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div className={`loan-calc loan-calc-4 span-2${totalTooLow ? ' is-bad' : ''}`}>
              <div>
                <span>Total</span>
                <strong>₹ {money(totalAmount)}</strong>
              </div>
              <div>
                <span>Profit</span>
                <strong className={profitAmount < 0 ? 'loan-neg' : 'loan-pos'}>₹ {money(profitAmount)}</strong>
              </div>
              <div>
                <span>Saving / EMI</span>
                <strong>₹ {money(savingAmount)}</strong>
              </div>
              <div>
                <span>Last collection</span>
                <strong>{lastDate || '—'}</strong>
              </div>
            </div>
            {totalTooLow ? (
              <div className="mst-note span-2" style={{ color: '#b91c1c' }}>
                Total cannot be less than loan amount.
              </div>
            ) : null}
            <div className="mst-actions">
              <button className="mst-btn mst-btn-primary" type="submit" disabled={busy || totalTooLow}>
                {busy ? 'Saving…' : 'Save loan'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default NewLoanApplicationPage;
