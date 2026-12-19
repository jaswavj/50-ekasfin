import React from 'react';
import LoanOverlay from './LoanOverlay';

type Props = {
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onKeep: () => void;
  onConfirm: () => void;
};

const LoanConfirm: React.FC<Props> = ({
  title,
  message,
  confirmLabel = 'Cancel entry',
  busy,
  onKeep,
  onConfirm,
}) => (
  <LoanOverlay onClose={busy ? () => undefined : onKeep}>
    <div className="loan-modal loan-confirm" onClick={(e) => e.stopPropagation()}>
      <div className="mst-card-h">{title}</div>
      <div className="mst-card-b">
        <p className="loan-confirm-msg">{message}</p>
        <div className="loan-modal-actions">
          <button type="button" className="mst-btn mst-btn-outline" disabled={busy} onClick={onKeep}>
            Keep
          </button>
          <button type="button" className="mst-btn mst-btn-danger" disabled={busy} onClick={onConfirm}>
            {busy ? 'Cancelling…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  </LoanOverlay>
);

export default LoanConfirm;
