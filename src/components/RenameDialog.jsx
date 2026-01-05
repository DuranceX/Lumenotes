import { useState, useEffect, useRef } from 'react';
import './RenameDialog.css';

const RenameDialog = ({ item, onConfirm, onCancel }) => {
  const [newName, setNewName] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    // 初始化名称（移除扩展名）
    const initialName = item.type === 'file'
      ? item.name.replace(/\.[^.]+$/, '')
      : item.name;
    setNewName(initialName);

    // 聚焦并选中文本
    if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [item]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = newName.trim();

    if (!trimmedName) {
      return;
    }

    // 如果是文件，需要保留原扩展名
    let finalName = trimmedName;
    if (item.type === 'file') {
      const extension = item.name.match(/\.[^.]+$/)?.[0] || '';
      finalName = trimmedName + extension;
    }

    onConfirm(finalName);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onCancel();
    }
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog-content rename-dialog">
        <h3 className="dialog-title">
          重命名{item.type === 'folder' ? '文件夹' : '文件'}
        </h3>

        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="text"
            className="dialog-input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={item.type === 'folder' ? '输入文件夹名称' : '输入文件名称'}
          />

          {item.type === 'file' && (
            <p className="dialog-hint">
              扩展名 {item.name.match(/\.[^.]+$/)?.[0]} 将被保留
            </p>
          )}

          <div className="dialog-actions">
            <button
              type="button"
              className="dialog-button dialog-button-secondary"
              onClick={onCancel}
            >
              取消
            </button>
            <button
              type="submit"
              className="dialog-button dialog-button-primary"
              disabled={!newName.trim()}
            >
              重命名
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RenameDialog;
