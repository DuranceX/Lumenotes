import { useState, useEffect } from 'react';
import ePub from 'epubjs';
import ContextMenu from '../components/ui/ContextMenu';
import RenameDialog from '../components/dialogs/RenameDialog';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import './LibraryView.css';

const LibraryView = ({ items, onFileSelect, onRenameItem, onDeleteItem }) => {
  const [bookCovers, setBookCovers] = useState({});
  const [contextMenu, setContextMenu] = useState(null);
  const [renameDialog, setRenameDialog] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // 提取书籍封面
  useEffect(() => {
    const extractCovers = async () => {
      const covers = {};

      for (const item of items) {
        if (item.type === 'file' && item.fileData) {
          try {
            const book = ePub(item.fileData);
            await book.ready;

            // 尝试获取封面
            const coverUrl = await book.coverUrl();
            if (coverUrl) {
              covers[item.id] = coverUrl;
            }

            // 清理book实例
            book.destroy();
          } catch (error) {
            console.error('Failed to extract cover for', item.name, error);
          }
        }
      }

      setBookCovers(covers);
    };

    if (items.length > 0) {
      extractCovers();
    }
  }, [items]);

  // 获取文件列表（只显示文件，不显示文件夹）
  const getFiles = () => {
    const allFiles = items.filter(item => item.type === 'file');

    // 如果有搜索查询，按标题过滤
    if (searchQuery.trim()) {
      return allFiles.filter(file =>
        getDisplayName(file.name).toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    return allFiles;
  };

  // 移除文件扩展名
  const getDisplayName = (filename) => {
    return filename.replace(/\.[^.]+$/, '');
  };

  // 处理右键菜单
  const handleContextMenu = (e, file) => {
    e.preventDefault();
    e.stopPropagation();

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      file
    });
  };

  // 关闭右键菜单
  const closeContextMenu = () => {
    setContextMenu(null);
  };

  // 处理重命名
  const handleRename = (file) => {
    setRenameDialog(file);
  };

  // 确认重命名
  const handleRenameConfirm = (newName) => {
    if (renameDialog && onRenameItem) {
      onRenameItem(renameDialog.id, newName);
    }
    setRenameDialog(null);
  };

  // 取消重命名
  const handleRenameCancel = () => {
    setRenameDialog(null);
  };

  // 处理删除
  const handleDelete = (file) => {
    setDeleteDialog(file);
  };

  // 确认删除
  const handleDeleteConfirm = () => {
    if (deleteDialog && onDeleteItem) {
      onDeleteItem(deleteDialog.id);
    }
    setDeleteDialog(null);
  };

  // 取消删除
  const handleDeleteCancel = () => {
    setDeleteDialog(null);
  };

  const files = getFiles();

  return (
    <div className="library-view">
      <div className="library-header">
        <div className="library-header-left">
          <h2 className="library-title">所有文档</h2>
          <span className="library-count">{files.length} 本书</span>
        </div>
        <div className="library-header-right">
          <div className="search-input-wrapper">
            <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none">
              <circle
                cx="11"
                cy="11"
                r="8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M21 21l-4.35-4.35"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <input
              type="text"
              className="search-input"
              placeholder="搜索..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <div
                className="search-clear"
                onClick={() => setSearchQuery('')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M18 6L6 18M6 6l12 12"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="library-grid">
        {files.map(file => (
          <div
            key={file.id}
            className="book-card"
            onClick={() => onFileSelect(file)}
            onContextMenu={(e) => handleContextMenu(e, file)}
          >
            <div className="book-cover">
              {bookCovers[file.id] ? (
                <img
                  src={bookCovers[file.id]}
                  alt={file.name}
                  className="book-cover-image"
                />
              ) : (
                <div className="book-cover-placeholder">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-7-7z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M13 2v7h7"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
            </div>
            <div className="book-info">
              <div className="book-title">{getDisplayName(file.name)}</div>
              <div className="book-date">{file.addedDate}</div>
            </div>
          </div>
        ))}

        {/* 导入卡片 */}
        <label htmlFor="file-input" className="book-card add-book-card">
          <div className="book-cover add-book-cover">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 5v14m-7-7h14"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="book-info">
            <div className="book-title">导入文档</div>
          </div>
        </label>

        {files.length === 0 && (
          <div className="library-empty">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
              <path
                d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-7-7z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M13 2v7h7"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p>暂无文档</p>
            <p className="library-empty-hint">点击"导入文档"卡片添加 EPUB 文件</p>
          </div>
        )}
      </div>

      {/* 右键菜单 */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={[
            {
              label: '重命名',
              onClick: () => handleRename(contextMenu.file)
            },
            {
              type: 'divider'
            },
            {
              label: '删除',
              onClick: () => handleDelete(contextMenu.file)
            }
          ]}
          onClose={closeContextMenu}
        />
      )}

      {/* 重命名对话框 */}
      {renameDialog && (
        <RenameDialog
          item={renameDialog}
          onConfirm={handleRenameConfirm}
          onCancel={handleRenameCancel}
        />
      )}

      {/* 删除确认对话框 */}
      {deleteDialog && (
        <ConfirmDialog
          title="删除文件"
          message={`确定要删除"${getDisplayName(deleteDialog.name)}"吗？此操作无法撤销。`}
          confirmText="删除"
          cancelText="取消"
          danger={true}
          onConfirm={handleDeleteConfirm}
          onCancel={handleDeleteCancel}
        />
      )}
    </div>
  );
};

export default LibraryView;
