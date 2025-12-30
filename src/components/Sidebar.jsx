import { useState } from 'react';
import './Sidebar.css';

const Sidebar = ({
  items = [],
  currentFile,
  currentFolderId,
  annotations = [],
  onFileSelect,
  onCreateFolder,
  onDeleteItem,
  onFolderSelect
}) => {
  const [activeSection, setActiveSection] = useState('all');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState(new Set());
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  // 构建树形结构
  const buildTree = (items, parentId = null) => {
    return items
      .filter(item => item.parentId === parentId)
      .sort((a, b) => {
        // 文件夹排在前面
        if (a.type !== b.type) {
          return a.type === 'folder' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
  };

  // 切换文件夹展开/折叠
  const toggleFolder = (folderId) => {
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

  // 创建新文件夹
  const handleCreateFolder = () => {
    if (newFolderName.trim()) {
      onCreateFolder(newFolderName.trim(), currentFolderId);
      setNewFolderName('');
      setShowNewFolderInput(false);
    }
  };

  // 统计文件总数
  const getTotalFileCount = () => {
    return items.filter(item => item.type === 'file').length;
  };

  // 统计标注总数
  const getTotalAnnotationCount = () => {
    return annotations.length;
  };

  // 统计高亮数量
  const getHighlightCount = () => {
    return annotations.filter(a => a.type === 'highlight').length;
  };

  // 渲染树形项目
  const renderTreeItem = (item, level = 0) => {
    const isFolder = item.type === 'folder';
    const isExpanded = expandedFolders.has(item.id);
    const isActive = !isFolder && currentFile?.id === item.id; // 只有文件才高亮
    const children = isFolder ? buildTree(items, item.id) : [];

    return (
      <div key={item.id}>
        <a
          href="#"
          className={`nav-item file-item ${isActive ? 'is-active' : ''}`}
          style={{ paddingLeft: `${10 + level * 16}px` }}
          onClick={(e) => {
            e.preventDefault();
            if (isFolder) {
              toggleFolder(item.id);
              onFolderSelect(item.id);
            } else {
              onFileSelect(item);
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            if (window.confirm(`确定要删除 "${item.name}" 吗?`)) {
              onDeleteItem(item.id);
            }
          }}
          title={item.name}
        >
          {isFolder && (
            <svg
              className="nav-icon folder-chevron"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              style={{
                transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s ease'
              }}
            >
              <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          )}
          <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
            {isFolder ? (
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            ) : (
              <>
                <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-7-7z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M13 2v7h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </>
            )}
          </svg>
          <div className="file-info">
            <span className="nav-label">{item.name}</span>
          </div>
        </a>
        {isFolder && isExpanded && children.length > 0 && (
          <div className="folder-children">
            {children.map(child => renderTreeItem(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      {/* 折叠按钮 - 始终显示 */}
      <div className="sidebar-collapse-btn-wrapper">
        <div
          className="btn-base collapse-btn"
          onClick={() => setIsCollapsed(!isCollapsed)}
          title={isCollapsed ? '展开侧边栏' : '折叠侧边栏'}
          type="button"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{
              display: 'block',
              transform: isCollapsed ? 'rotate(0deg)' : 'rotate(180deg)',
              transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
            }}
          >
            <rect x="2" y="3" width="20" height="18" rx="3" stroke="currentColor" strokeWidth="1.5"/>
            <rect x="5" y="6" width="2" height="12" rx="1" fill="currentColor"/>
            <path d="M12 9L15 12L12 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      </div>

      {/* 空间头部 */}
      <div className="sidebar-space-header">
            <button className="space-button">
              <div className="space-avatar">
                <span>📚</span>
              </div>
              <div className="space-name">我的书库</div>
            </button>
          </div>

          {/* 导航区域 */}
          <div className="sidebar-navigation">
            <div className="nav-section">
              <a
                href="#all"
                className={`nav-item ${activeSection === 'all' ? 'is-active' : ''}`}
                onClick={(e) => { e.preventDefault(); setActiveSection('all'); }}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <span className="nav-label">所有文档</span>
                <span className="nav-count">{getTotalFileCount()}</span>
              </a>

              <a
                href="#annotations"
                className={`nav-item ${activeSection === 'annotations' ? 'is-active' : ''}`}
                onClick={(e) => { e.preventDefault(); setActiveSection('annotations'); }}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <span className="nav-label">标注</span>
                <span className="nav-count">{getTotalAnnotationCount()}</span>
              </a>

              <a
                href="#highlights"
                className={`nav-item ${activeSection === 'highlights' ? 'is-active' : ''}`}
                onClick={(e) => { e.preventDefault(); setActiveSection('highlights'); }}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <span className="nav-label">高亮</span>
                <span className="nav-count">{getHighlightCount()}</span>
              </a>

              <a
                href="#bookmarks"
                className={`nav-item ${activeSection === 'bookmarks' ? 'is-active' : ''}`}
                onClick={(e) => { e.preventDefault(); setActiveSection('bookmarks'); }}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <span className="nav-label">书签</span>
                <span className="nav-count">0</span>
              </a>
            </div>

            <div className="nav-divider"></div>

            {/* 文件列表区域 */}
            <div className="nav-section">
              <div className="section-title">
                <span>资料库</span>
                <button
                  className="btn-base new-folder-btn"
                  onClick={() => setShowNewFolderInput(true)}
                  title="新建文件夹"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <path d="M12 5v14m-7-7h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                  </svg>
                </button>
              </div>

              {showNewFolderInput && (
                <div className="new-folder-input-container">
                  <input
                    type="text"
                    className="new-folder-input"
                    placeholder="文件夹名称"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleCreateFolder();
                      } else if (e.key === 'Escape') {
                        setShowNewFolderInput(false);
                        setNewFolderName('');
                      }
                    }}
                    autoFocus
                  />
                  <button className="btn-base confirm-btn" onClick={handleCreateFolder}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>
                  <button
                    className="btn-base cancel-btn"
                    onClick={() => {
                      setShowNewFolderInput(false);
                      setNewFolderName('');
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>
                </div>
              )}

              {items.length === 0 ? (
                <div className="empty-state-small">
                  <p>暂无文件</p>
                  <p style={{ fontSize: '12px', marginTop: '4px' }}>点击 + 创建文件夹</p>
                </div>
              ) : (
                <div className="file-tree">
                  {buildTree(items).map(item => renderTreeItem(item))}
                </div>
              )}
            </div>
          </div>

          {/* 底部设置按钮 */}
          <div className="sidebar-footer">
            <div className="btn-base settings-btn" title="设置">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          </div>
    </div>
  );
};

export default Sidebar;
