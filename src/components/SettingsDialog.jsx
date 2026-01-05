import { useState } from 'react';
import FolderSelectDialog from './FolderSelectDialog';
import './SettingsDialog.css';

const SettingsDialog = ({ settings, items = [], onSave, onCancel }) => {
  const [localSettings, setLocalSettings] = useState(settings);
  const [activeMenu, setActiveMenu] = useState('basic');
  const [showFolderSelect, setShowFolderSelect] = useState(false);

  const handleChange = (key, value) => {
    setLocalSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleSave = () => {
    onSave(localSettings);
  };

  const handleSelectLibraryIcon = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          handleChange('libraryIcon', event.target.result);
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  };

  const handleSelectDefaultFolder = () => {
    setShowFolderSelect(true);
  };

  const handleFolderSelect = (folder) => {
    if (folder) {
      // 构建文件夹路径
      const path = [];
      let currentId = folder.id;
      const allItems = items;

      while (currentId) {
        const item = allItems.find(i => i.id === currentId);
        if (!item) break;
        path.unshift(item.name);
        currentId = item.parentId;
      }

      const folderPath = '/' + path.join('/');
      handleChange('defaultImportFolder', folderPath);
      handleChange('defaultImportFolderId', folder.id);
    } else {
      // 选择了根目录
      handleChange('defaultImportFolder', '/');
      handleChange('defaultImportFolderId', null);
    }
    setShowFolderSelect(false);
  };

  const menuItems = [
    {
      id: 'basic',
      label: '基本',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      )
    }
  ];

  return (
    <div className="settings-dialog-overlay" onClick={onCancel}>
      <div className="settings-dialog-content" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h2 className="settings-title">设置</h2>
          <button className="settings-close-btn" onClick={onCancel}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>

        <div className="settings-body">
          {/* 左侧菜单 */}
          <div className="settings-menu">
            {menuItems.map(item => (
              <button
                key={item.id}
                className={`settings-menu-item ${activeMenu === item.id ? 'active' : ''}`}
                onClick={() => setActiveMenu(item.id)}
              >
                <span className="settings-menu-icon">{item.icon}</span>
                <span className="settings-menu-label">{item.label}</span>
              </button>
            ))}
          </div>

          {/* 右侧设置内容 */}
          <div className="settings-panel">
            {activeMenu === 'basic' && (
              <div className="settings-section">
                <h3 className="settings-section-title">基本设置</h3>

                {/* 默认阅读模式 */}
                <div className="settings-item">
                  <label className="settings-label">
                    <span className="settings-label-text">默认阅读模式</span>
                    <span className="settings-label-hint">打开书籍时使用的默认阅读模式</span>
                  </label>
                  <select
                    className="settings-select"
                    value={localSettings.defaultFlowMode || 'scrolled'}
                    onChange={(e) => handleChange('defaultFlowMode', e.target.value)}
                  >
                    <option value="scrolled">滚动模式</option>
                    <option value="paginated">翻页模式</option>
                  </select>
                </div>

                {/* 默认导入目录 */}
                <div className="settings-item">
                  <label className="settings-label">
                    <span className="settings-label-text">默认导入目录</span>
                    <span className="settings-label-hint">导入书籍时的默认保存位置，默认为资料库根目录</span>
                  </label>
                  <div className="settings-folder-input">
                    <input
                      type="text"
                      className="settings-input"
                      value={localSettings.defaultImportFolder || '/'}
                      readOnly
                      placeholder="点击选择文件夹"
                    />
                    <button
                      className="settings-folder-btn"
                      onClick={handleSelectDefaultFolder}
                    >
                      选择文件夹
                    </button>
                  </div>
                </div>

                {/* 库名 */}
                <div className="settings-item">
                  <label className="settings-label">
                    <span className="settings-label-text">库名</span>
                    <span className="settings-label-hint">显示在侧边栏顶部的库名称</span>
                  </label>
                  <input
                    type="text"
                    className="settings-input"
                    value={localSettings.libraryName || '我的图书馆'}
                    onChange={(e) => handleChange('libraryName', e.target.value)}
                    placeholder="输入库名"
                  />
                </div>

                {/* 库图标 */}
                <div className="settings-item">
                  <label className="settings-label">
                    <span className="settings-label-text">库图标</span>
                    <span className="settings-label-hint">显示在侧边栏顶部的库图标</span>
                  </label>
                  <div className="settings-icon-input">
                    {localSettings.libraryIcon && (
                      <div className="settings-icon-preview">
                        <img src={localSettings.libraryIcon} alt="库图标" />
                      </div>
                    )}
                    <button
                      className="settings-icon-btn"
                      onClick={handleSelectLibraryIcon}
                    >
                      {localSettings.libraryIcon ? '更换图标' : '选择图标'}
                    </button>
                    {localSettings.libraryIcon && (
                      <button
                        className="settings-icon-remove-btn"
                        onClick={() => handleChange('libraryIcon', null)}
                      >
                        移除
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="settings-footer">
          <button className="settings-button settings-button-cancel" onClick={onCancel}>
            取消
          </button>
          <button className="settings-button settings-button-save" onClick={handleSave}>
            保存
          </button>
        </div>
      </div>

      {/* 文件夹选择对话框 */}
      {showFolderSelect && (
        <FolderSelectDialog
          items={items}
          onSelect={handleFolderSelect}
          onCancel={() => setShowFolderSelect(false)}
        />
      )}
    </div>
  );
};

export default SettingsDialog;
