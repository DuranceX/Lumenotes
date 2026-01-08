import { useState } from 'react';
import './FolderSelectDialog.css';

// TODO: 选择文件夹时自动定位到当前选中的文件夹
const FolderSelectDialog = ({ items, onSelect, onCancel }) => {
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const [expandedFolders, setExpandedFolders] = useState(() => {
    // 默认展开所有文件夹
    const allFolderIds = items.filter(item => item.type === 'folder').map(item => item.id);
    return new Set(allFolderIds);
  });

  // 构建文件夹树
  const buildFolderTree = (items, parentId = null) => {
    return items
      .filter(item => item.type === 'folder' && item.parentId === parentId)
      .map(folder => ({
        ...folder,
        children: buildFolderTree(items, folder.id)
      }));
  };

  const folderTree = buildFolderTree(items);

  // 切换文件夹展开状态
  const toggleFolder = (folderId, e) => {
    e.stopPropagation();
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  const renderFolderTree = (folders, level = 0) => {
    return folders.map(folder => {
      const isExpanded = expandedFolders.has(folder.id);
      const hasChildren = folder.children.length > 0;

      return (
        <div key={folder.id}>
          <div
            className={`folder-item ${selectedFolderId === folder.id ? 'selected' : ''}`}
            style={{ paddingLeft: `${level * 20 + 12}px` }}
            onClick={() => setSelectedFolderId(folder.id)}
          >
            {hasChildren && (
              <div
                className="folder-toggle"
                onClick={(e) => toggleFolder(folder.id, e)}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{
                    transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease'
                  }}
                >
                  <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
            )}
            {!hasChildren && <div className="folder-toggle-placeholder" />}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span className="folder-name">{folder.name}</span>
          </div>
          {hasChildren && isExpanded && renderFolderTree(folder.children, level + 1)}
        </div>
      );
    });
  };

  const handleConfirm = () => {
    if (selectedFolderId === null) {
      // 选择根目录，传递 null
      onSelect(null);
    } else {
      const folder = items.find(item => item.id === selectedFolderId);
      onSelect(folder);
    }
  };

  // 获取选中文件夹的路径
  const getSelectedFolderPath = () => {
    if (!selectedFolderId) return '/';

    const path = [];
    let currentId = selectedFolderId;

    while (currentId) {
      const folder = items.find(item => item.id === currentId);
      if (!folder) break;
      path.unshift(folder.name);
      currentId = folder.parentId;
    }

    return '/' + path.join('/');
  };

  return (
    <div className="folder-select-overlay" onClick={onCancel}>
      <div className="folder-select-content" onClick={(e) => e.stopPropagation()}>
        <div className="folder-select-header">
          <h3 className="folder-select-title">选择文件夹</h3>
          <button className="folder-select-close" onClick={onCancel}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>

        <div className="folder-select-path">
          当前选择: <span className="selected-path">{getSelectedFolderPath()}</span>
        </div>

        <div className="folder-select-body">
          <div
            className={`folder-item root ${selectedFolderId === null ? 'selected' : ''}`}
            onClick={() => setSelectedFolderId(null)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span className="folder-name">根目录</span>
          </div>
          {renderFolderTree(folderTree)}
        </div>

        <div className="folder-select-footer">
          <button className="folder-select-button cancel" onClick={onCancel}>
            取消
          </button>
          <button className="folder-select-button confirm" onClick={handleConfirm}>
            确定
          </button>
        </div>
      </div>
    </div>
  );
};

export default FolderSelectDialog;
