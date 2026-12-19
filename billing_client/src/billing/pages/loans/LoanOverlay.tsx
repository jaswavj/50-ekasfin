import React, { useEffect, useRef } from 'react';

type Props = {
  onClose: () => void;
  children: React.ReactNode;
};

const LoanOverlay: React.FC<Props> = ({ onClose, children }) => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const open = Number(document.body.dataset.loanModals || '0') + 1;
    document.body.dataset.loanModals = String(open);
    document.body.classList.add('loan-modal-open');
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      const left = Math.max(0, Number(document.body.dataset.loanModals || '1') - 1);
      document.body.dataset.loanModals = String(left);
      if (left === 0) {
        document.body.classList.remove('loan-modal-open');
        document.body.style.overflow = prevOverflow;
        delete document.body.dataset.loanModals;
      }
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="loan-overlay" onClick={onClose} role="presentation">
      {children}
    </div>
  );
};

export default LoanOverlay;
