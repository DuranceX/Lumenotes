import { useEffect } from 'react';
import '../dialogs/RenameDialog.css';

const ConfirmDialog = ({ title, message, confirmText = '确定', cancelText = '取消', danger = false, onConfirm, onCancel }) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCancel();
      } else if (e.key === 'Enter') {
        onConfirm();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onConfirm, onCancel]);

  return (
    <div className="dialog-overlay">
      <div className="dialog-content confirm-dialog">
        <h3 className="dialog-title">{title}</h3>

        {message && (
          <p className="dialog-message">{message}</p>
        )}

        <div className="dialog-actions">
          <button
            type="button"
            className="dialog-button dialog-button-secondary"
            onClick={onCancel}
          >
            {cancelText}
          </button>
          <button
            type="button"
            className={`dialog-button ${danger ? 'dialog-button-danger' : 'dialog-button-primary'}`}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
