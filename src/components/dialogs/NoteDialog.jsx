import { useState, useEffect, useRef } from 'react';
import './NoteDialog.css';

const NoteDialog = ({ title, initialNote = '', onConfirm, onCancel }) => {
  const [note, setNote] = useState(initialNote);
  const textareaRef = useRef(null);

  useEffect(() => {
    // 自动聚焦到文本框
    if (textareaRef.current) {
      textareaRef.current.focus();
      // 将光标移到末尾
      textareaRef.current.setSelectionRange(note.length, note.length);
    }
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (note.trim()) {
      onConfirm(note.trim());
    }
  };

  const handleKeyDown = (e) => {
    // Cmd/Ctrl + Enter 提交
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      handleSubmit(e);
    }
  };

  return (
    <div className="note-dialog-overlay" onClick={onCancel}>
      <div className="note-dialog-content" onClick={(e) => e.stopPropagation()}>
        <h3 className="note-dialog-title">{title}</h3>

        <form onSubmit={handleSubmit}>
          <textarea
            ref={textareaRef}
            className="note-dialog-textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入注释内容..."
            rows={4}
          />

          <div className="note-dialog-hint">
            按 {navigator.platform.includes('Mac') ? 'Cmd' : 'Ctrl'} + Enter 快速提交
          </div>

          <div className="note-dialog-buttons">
            <button
              type="button"
              className="note-dialog-button note-dialog-button-cancel"
              onClick={onCancel}
            >
              取消
            </button>
            <button
              type="submit"
              className="note-dialog-button note-dialog-button-confirm"
              disabled={!note.trim()}
            >
              确定
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NoteDialog;
