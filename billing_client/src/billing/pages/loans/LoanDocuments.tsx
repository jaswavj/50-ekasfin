import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { loanApi, loanData, loanError } from '../../../api/loans/loan-api-service';
import { compressLoanImage, MAX_LOAN_IMAGES } from './compressLoanImage';

export type LoanDocument = {
  id: number;
  loanId?: number;
  fileName: string;
  contentType?: string;
  size?: number;
  uploadedOn?: string;
};

type Props = {
  loanId: number;
  canChange?: boolean;
};

const LoanDocuments: React.FC<Props> = ({ loanId, canChange = true }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [docs, setDocs] = useState<LoanDocument[]>([]);
  const [previews, setPreviews] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<{ id: number; name: string; url: string } | null>(null);

  const load = useCallback(async () => {
    const res = await loanApi.documents(loanId);
    setDocs(loanData<LoanDocument[]>(res) || []);
  }, [loanId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await load();
      } catch (err) {
        if (!cancelled) toast.error(loanError(err, 'Could not load documents'));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    let alive = true;
    const urls: string[] = [];
    (async () => {
      const next: Record<number, string> = {};
      for (const doc of docs) {
        try {
          const blob = await loanApi.documentFile(loanId, doc.id);
          if (!alive) return;
          const url = URL.createObjectURL(blob);
          urls.push(url);
          next[doc.id] = url;
        } catch {
          // leave missing thumbs empty
        }
      }
      if (alive) setPreviews(next);
    })();
    return () => {
      alive = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [docs, loanId]);

  const onPick = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const remaining = MAX_LOAN_IMAGES - docs.length;
    if (remaining <= 0) {
      toast.warning(`Maximum ${MAX_LOAN_IMAGES} images`);
      return;
    }
    const picked = Array.from(list).slice(0, remaining);
    setBusy(true);
    try {
      const compressed: File[] = [];
      for (const file of picked) {
        compressed.push(await compressLoanImage(file));
      }
      const res = await loanApi.uploadDocuments(loanId, compressed);
      setDocs(loanData<LoanDocument[]>(res) || []);
      toast.success(compressed.length === 1 ? 'Image uploaded' : `${compressed.length} images uploaded`);
    } catch (err) {
      toast.error(loanError(err, 'Could not upload images'));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = async (doc: LoanDocument) => {
    setBusy(true);
    try {
      const res = await loanApi.deleteDocument(loanId, doc.id);
      loanData(res);
      setDocs((prev) => prev.filter((row) => row.id !== doc.id));
      toast.success('Image deleted');
    } catch (err) {
      toast.error(loanError(err, 'Could not delete image'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="loan-docs">
      <div className="loan-docs-h">
        <h5>Documents {docs.length > 0 ? <b>{docs.length}/{MAX_LOAN_IMAGES}</b> : <b>0/{MAX_LOAN_IMAGES}</b>}</h5>
        {canChange ? (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => onPick(e.target.files)}
            />
            <button
              type="button"
              className="mst-btn mst-btn-outline"
              disabled={busy || docs.length >= MAX_LOAN_IMAGES}
              onClick={() => inputRef.current?.click()}
            >
              <i className="fas fa-compress" /> {busy ? 'Uploading…' : 'Add images'}
            </button>
          </>
        ) : null}
      </div>
      {docs.length === 0 ? (
        <p className="br-empty">No documents uploaded</p>
      ) : (
        <div className="loan-docs-grid">
          {docs.map((doc) => (
            <div key={doc.id} className="loan-doc">
              <button
                type="button"
                className="loan-doc-thumb"
                onClick={() => previews[doc.id] && setViewing({ id: doc.id, name: doc.fileName, url: previews[doc.id] })}
              >
                {previews[doc.id] ? (
                  <img src={previews[doc.id]} alt={doc.fileName} />
                ) : (
                  <span><i className="fas fa-image" /></span>
                )}
              </button>
              <em title={doc.fileName}>{doc.fileName}</em>
              {canChange ? (
                <button type="button" className="loan-doc-del" disabled={busy} onClick={() => remove(doc)}>
                  <i className="fas fa-trash" /> Delete
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
      {viewing ? (
        <div className="loan-doc-lightbox" onClick={() => setViewing(null)}>
          <div className="loan-doc-view" onClick={(e) => e.stopPropagation()}>
            <div className="ld-head">
              <div>
                <em>Document</em>
                <h3>{viewing.name}</h3>
              </div>
              <button type="button" className="ld-close" onClick={() => setViewing(null)} aria-label="Close">
                <i className="fas fa-times" />
              </button>
            </div>
            <div className="loan-doc-view-body">
              <img src={viewing.url} alt={viewing.name} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default LoanDocuments;
