import { useState, useEffect } from 'react';
import ContextMenu from './ContextMenu';
import RenameDialog from './RenameDialog';
import ConfirmDialog from './ConfirmDialog';
import './Sidebar.css';

const Sidebar = ({
  items = [],
  currentFile,
  currentFolderId,
  annotations = [],
  activeSection: externalActiveSection,
  libraryName = '我的书库',
  libraryIcon,
  onFileSelect,
  onCreateFolder,
  onRenameItem,
  onDeleteItem,
  onFolderSelect,
  onMoveItem,
  onClearFileSelection,
  onActiveSectionChange,
  onSettingsClick,
  onCollapseChange,
  onImportToFolder
}) => {
  // 使用外部传入的 activeSection，如果没有则使用内部状态
  const activeSection = externalActiveSection !== undefined ? externalActiveSection : 'all';
  const setActiveSection = onActiveSectionChange || (() => {});
  const [isCollapsed, setIsCollapsed] = useState(false);

  // 通知父组件折叠状态变化
  const handleCollapseToggle = () => {
    const newCollapsed = !isCollapsed;
    setIsCollapsed(newCollapsed);
    if (onCollapseChange) {
      onCollapseChange(newCollapsed);
    }
  };

  // 从 localStorage 读取展开的文件夹状态
  const [expandedFolders, setExpandedFolders] = useState(() => {
    try {
      const saved = localStorage.getItem('expandedFolders');
      if (saved) {
        const folderIds = JSON.parse(saved);
        return new Set(folderIds);
      }
    } catch (error) {
      console.error('Failed to load expanded folders:', error);
    }
    return new Set();
  });

  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newSubfolderParentId, setNewSubfolderParentId] = useState(null); // 用于创建子文件夹
  const [draggedItem, setDraggedItem] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [renameDialog, setRenameDialog] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);

  // 保存展开的文件夹状态到 localStorage
  useEffect(() => {
    try {
      const folderIds = Array.from(expandedFolders);
      localStorage.setItem('expandedFolders', JSON.stringify(folderIds));
    } catch (error) {
      console.error('Failed to save expanded folders:', error);
    }
  }, [expandedFolders]);

  // 构建树形结构
  const buildTree = (items, parentId = null) => {
    if (!Array.isArray(items)) {
      return [];
    }

    return items
      .filter(item => {
        // 确保 item 是有效对象，且有必要的属性
        return item &&
               typeof item === 'object' &&
               item.parentId === parentId &&
               item.name !== undefined &&
               item.type !== undefined;
      })
      .sort((a, b) => {
        // 文件夹排在前面
        if (a.type !== b.type) {
          return a.type === 'folder' ? -1 : 1;
        }
        // 确保 name 属性存在且是字符串，使用 String() 强制转换
        const aName = String(a.name || '');
        const bName = String(b.name || '');
        return aName.localeCompare(bName);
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
      // 如果 newSubfolderParentId 有值，说明是创建子文件夹
      // 否则是在根目录创建文件夹
      onCreateFolder(newFolderName.trim(), newSubfolderParentId);
      setNewFolderName('');
      setShowNewFolderInput(false);
      setNewSubfolderParentId(null);
    }
  };

  // 统计文件总数
  const getTotalFileCount = () => {
    return items.filter(item => item.type === 'file').length;
  };

  // 统计所有文档的标注总数
  const getTotalAnnotationCount = () => {
    return annotations.length;
  };

  // 拖拽处理函数
  const handleDragStart = (e, item) => {
    e.stopPropagation();
    setDraggedItem(item);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', e.currentTarget);
  };

  const handleDragOver = (e, item) => {
    e.preventDefault();
    e.stopPropagation();

    // 只允许拖放到文件夹或根目录
    if (draggedItem && draggedItem.id !== item.id) {
      // 检查是否试图将文件夹拖到其子文件夹中
      if (draggedItem.type === 'folder' && isDescendant(draggedItem.id, item.id)) {
        return;
      }

      if (item.type === 'folder') {
        setDropTarget(item.id);
      }
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTarget(null);
  };

  const handleDrop = (e, targetItem) => {
    e.preventDefault();
    e.stopPropagation();

    if (!draggedItem || draggedItem.id === targetItem.id) {
      setDraggedItem(null);
      setDropTarget(null);
      return;
    }

    // 只允许拖放到文件夹
    if (targetItem.type === 'folder') {
      // 检查是否试图将文件夹拖到其子文件夹中
      if (draggedItem.type === 'folder' && isDescendant(draggedItem.id, targetItem.id)) {
        setDraggedItem(null);
        setDropTarget(null);
        return;
      }

      // 移动项目
      if (onMoveItem) {
        onMoveItem(draggedItem.id, targetItem.id);
      }
    }

    setDraggedItem(null);
    setDropTarget(null);
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDropTarget(null);
  };

  // 处理拖拽到根目录
  const handleDropToRoot = (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!draggedItem) {
      setDropTarget(null);
      return;
    }

    // 移动到根目录 (parentId: null)
    if (onMoveItem) {
      onMoveItem(draggedItem.id, null);
    }

    setDraggedItem(null);
    setDropTarget(null);
  };

  const handleDragOverRoot = (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (draggedItem) {
      setDropTarget('root');
    }
  };

  const handleDragLeaveRoot = (e) => {
    e.preventDefault();
    e.stopPropagation();

    // 只有当离开的是根区域本身时才清除
    if (e.currentTarget === e.target) {
      setDropTarget(null);
    }
  };

  // 检查 childId 是否是 parentId 的子孙项目
  const isDescendant = (parentId, childId) => {
    let current = items.find(item => item.id === childId);
    while (current && current.parentId !== null) {
      if (current.parentId === parentId) return true;
      current = items.find(item => item.id === current.parentId);
    }
    return false;
  };

  // 移除文件扩展名（用于显示，不影响实际文件名）
  const getDisplayName = (item) => {
    // 如果是文件夹，直接返回名称
    if (item.type === 'folder') {
      return item.name;
    }
    // 如果是文件，移除扩展名
    return item.name.replace(/\.[^.]+$/, '');
  };

  // 处理右键菜单
  const handleContextMenu = (e, item) => {
    e.preventDefault();
    e.stopPropagation();

    const menuItems = [];

    // 如果是文件夹，添加"导入文档"和"新建文件夹"选项
    if (item.type === 'folder') {
      if (onImportToFolder) {
        menuItems.push({
          label: '导入文档',
          onClick: () => {
            onImportToFolder(item.id);
            setContextMenu(null);
          }
        });
      }

      if (onCreateFolder) {
        menuItems.push({
          label: '新建文件夹',
          onClick: () => {
            setNewSubfolderParentId(item.id); // 设置父文件夹ID
            setShowNewFolderInput(true); // 显示输入框
            // 确保文件夹展开,这样可以看到输入框
            setExpandedFolders(prev => {
              const next = new Set(prev);
              next.add(item.id);
              return next;
            });
            setContextMenu(null);
          }
        });
      }

      menuItems.push({
        type: 'divider'
      });
    }

    // 添加通用选项
    menuItems.push({
      label: '重命名',
      onClick: () => {
        setRenameDialog(item);
      }
    });
    menuItems.push({
      type: 'divider'
    });
    menuItems.push({
      label: '删除',
      onClick: () => {
        const itemType = item.type === 'folder' ? '文件夹' : '文件';
        setConfirmDialog({
          title: `删除${itemType}`,
          message: `确定要删除 "${getDisplayName(item)}" 吗?${item.type === 'folder' ? ' 文件夹内的所有内容也将被删除。' : ''}`,
          onConfirm: () => {
            onDeleteItem(item.id);
            setConfirmDialog(null);
          }
        });
      }
    });

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      items: menuItems
    });
  };

  // 处理重命名确认
  const handleRenameConfirm = (newName) => {
    if (renameDialog && onRenameItem) {
      onRenameItem(renameDialog.id, newName);
    }
    setRenameDialog(null);
  };

  // 渲染树形项目
  const renderTreeItem = (item, level = 0) => {
    const isFolder = item.type === 'folder';
    const isExpanded = expandedFolders.has(item.id);
    const isActive = !isFolder && currentFile?.id === item.id; // 只有文件才高亮
    const children = isFolder ? buildTree(items, item.id) : [];
    const isDragging = draggedItem?.id === item.id;
    const isDropTargetFolder = isFolder && dropTarget === item.id;

    return (
      <div key={item.id}>
        <a
          href="#"
          className={`nav-item file-item ${isActive ? 'is-active' : ''} ${isDragging ? 'dragging' : ''} ${isDropTargetFolder ? 'drop-target' : ''}`}
          style={{ paddingLeft: `${10 + level * 16}px` }}
          draggable
          onDragStart={(e) => handleDragStart(e, item)}
          onDragOver={(e) => handleDragOver(e, item)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, item)}
          onDragEnd={handleDragEnd}
          onClick={(e) => {
            e.preventDefault();
            if (isFolder) {
              toggleFolder(item.id);
              onFolderSelect(item.id);
            } else {
              // 选中文件时,父组件会处理清除菜单选中状态
              onFileSelect(item);
            }
          }}
          onContextMenu={(e) => handleContextMenu(e, item)}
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
            <span className="nav-label">{getDisplayName(item)}</span>
          </div>
        </a>
        {isFolder && isExpanded && (
          <div className="folder-children">
            {/* 如果正在为这个文件夹创建子文件夹,显示输入框 */}
            {showNewFolderInput && newSubfolderParentId === item.id && (
              <div className="new-folder-input-container" style={{ paddingLeft: `${10 + (level + 1) * 16}px` }}>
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
                      setNewSubfolderParentId(null);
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
                    setNewSubfolderParentId(null);
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              </div>
            )}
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
          onClick={handleCollapseToggle}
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
                {libraryIcon ? (
                  <img src={libraryIcon} alt="库图标" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span>📚</span>
                )}
              </div>
              <div className="space-name">{libraryName}</div>
            </button>
          </div>

          {/* 导航区域 */}
          <div className="sidebar-navigation">
            <div className="nav-section">
              <a
                href="#all"
                className={`nav-item ${activeSection === 'all' ? 'is-active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveSection('all');
                  if (onClearFileSelection) onClearFileSelection();
                }}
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
                onClick={(e) => {
                  e.preventDefault();
                  setActiveSection('annotations');
                }}
              >
                <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <span className="nav-label">标注</span>
                <span className="nav-count">{getTotalAnnotationCount()}</span>
              </a>

              <a
                href="#bookmarks"
                className={`nav-item ${activeSection === 'bookmarks' ? 'is-active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveSection('bookmarks');
                  if (onClearFileSelection) onClearFileSelection();
                }}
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
              <div
                className={`section-title ${dropTarget === 'root' ? 'drop-target-root' : ''}`}
                onDragOver={handleDragOverRoot}
                onDragLeave={handleDragLeaveRoot}
                onDrop={handleDropToRoot}
              >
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

              {showNewFolderInput && newSubfolderParentId === null && (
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
                        setNewSubfolderParentId(null);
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
                      setNewSubfolderParentId(null);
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
            <div
              className="btn-base settings-btn"
              title="设置"
              onClick={onSettingsClick}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          </div>

      {/* 右键菜单 */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenu.items}
          onClose={() => setContextMenu(null)}
        />
      )}

      {/* 重命名对话框 */}
      {renameDialog && (
        <RenameDialog
          item={renameDialog}
          onConfirm={handleRenameConfirm}
          onCancel={() => setRenameDialog(null)}
        />
      )}

      {/* 删除确认对话框 */}
      {confirmDialog && (
        <ConfirmDialog
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmText="删除"
          cancelText="取消"
          danger={true}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}
    </div>
  );
};

export default Sidebar;
