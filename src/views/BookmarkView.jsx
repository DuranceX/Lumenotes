import { useState } from 'react';
import ContextMenu from '../components/ui/ContextMenu';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import './BookmarkView.css';

const BookmarkView = ({ bookmarks, onBookmarkClick, onDeleteBookmark }) => {
  const [contextMenu, setContextMenu] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState(null);

  // 格式化日期
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      return '今天';
    } else if (days === 1) {
      return '昨天';
    } else if (days < 7) {
      return `${days}天前`;
    } else {
      return date.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
    }
  };

  // 处理右键菜单
  const handleContextMenu = (e, bookmark) => {
    e.preventDefault();
    e.stopPropagation();

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      bookmark
    });
  };

  // 关闭右键菜单
  const closeContextMenu = () => {
    setContextMenu(null);
  };

  // 处理删除
  const handleDelete = (bookmark) => {
    setDeleteDialog(bookmark);
  };

  // 确认删除
  const handleDeleteConfirm = () => {
    if (deleteDialog && onDeleteBookmark) {
      onDeleteBookmark(deleteDialog.id);
    }
    setDeleteDialog(null);
  };

  // 取消删除
  const handleDeleteCancel = () => {
    setDeleteDialog(null);
  };

  // 按文件分组书签
  const groupedBookmarks = bookmarks.reduce((groups, bookmark) => {
    const fileName = bookmark.fileName || '未知文件';
    if (!groups[fileName]) {
      groups[fileName] = [];
    }
    groups[fileName].push(bookmark);
    return groups;
  }, {});

  return (
    <div className="bookmark-view">
      <div className="bookmark-header">
        <h2 className="bookmark-title">书签</h2>
        <span className="bookmark-count">{bookmarks.length} 个书签</span>
      </div>

      {bookmarks.length === 0 ? (
        <div className="bookmark-empty">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
            <path
              d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <p>暂无书签</p>
          <p className="bookmark-empty-hint">在阅读时添加书签以便快速返回</p>
        </div>
      ) : (
        <div className="bookmark-list">
          {Object.entries(groupedBookmarks).map(([fileName, fileBookmarks]) => (
            <div key={fileName} className="bookmark-group">
              <div className="bookmark-group-title">{fileName.replace(/\.[^.]+$/, '')}</div>
              {fileBookmarks.map((bookmark) => (
                <div
                  key={bookmark.id}
                  className="bookmark-item"
                  onClick={() => onBookmarkClick(bookmark)}
                  onContextMenu={(e) => handleContextMenu(e, bookmark)}
                >
                  <div className="bookmark-item-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="currentColor"
                      />
                    </svg>
                  </div>
                  <div className="bookmark-item-content">
                    <div className="bookmark-item-title">
                      {bookmark.title || '书签'}
                    </div>
                    {bookmark.note && (
                      <div className="bookmark-item-note">{bookmark.note}</div>
                    )}
                    <div className="bookmark-item-meta">
                      <span className="bookmark-item-date">{formatDate(bookmark.createdAt)}</span>
                      {bookmark.progress && (
                        <span className="bookmark-item-progress">· 进度 {bookmark.progress}%</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* 右键菜单 */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={[
            {
              label: '跳转到此位置',
              onClick: () => {
                onBookmarkClick(contextMenu.bookmark);
                closeContextMenu();
              }
            },
            {
              type: 'divider'
            },
            {
              label: '删除',
              onClick: () => {
                handleDelete(contextMenu.bookmark);
                closeContextMenu();
              }
            }
          ]}
          onClose={closeContextMenu}
        />
      )}

      {/* 删除确认对话框 */}
      {deleteDialog && (
        <ConfirmDialog
          title="删除书签"
          message={`确定要删除书签"${deleteDialog.title || '书签'}"吗？`}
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

export default BookmarkView;
