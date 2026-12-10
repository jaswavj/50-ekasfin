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
    document.body.classList.add('loan-modal-open');
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('loan-modal-open');
      document.body.style.overflow = prevOverflow;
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
