import { useState, useRef } from 'react';
import FolderSelectDialog from './FolderSelectDialog';
import { HIGHLIGHT_COLORS, UNDERLINE_COLOR, NOTE_COLOR } from '../../constants/colors';
import './SettingsDialog.css';

const SettingsDialog = ({ settings, items = [], onSave, onCancel }) => {
  const [localSettings, setLocalSettings] = useState(settings);
  const [activeMenu, setActiveMenu] = useState('basic');
  const [showFolderSelect, setShowFolderSelect] = useState(false);
  const newColorIndexRef = useRef(null);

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

  const handleEditHighlightColor = (index, newColor) => {
    const currentColors = localSettings.highlightColors || HIGHLIGHT_COLORS;
    const updatedColors = [...currentColors];
    updatedColors[index] = {
      ...updatedColors[index],
      color: newColor,
      label: `自定义颜色 ${newColor}`
    };
    handleChange('highlightColors', updatedColors);
  };

  const handleAddHighlightColorClick = () => {
    // 点击时立即添加一个新颜色
    const currentColors = localSettings.highlightColors || HIGHLIGHT_COLORS;
    const newColorObj = {
      id: `custom-${Date.now()}`,
      color: '#FFFFFF',
      label: '自定义颜色 #FFFFFF'
    };
    const newColors = [...currentColors, newColorObj];
    handleChange('highlightColors', newColors);
    // 记录新添加颜色的索引，然后触发颜色选择器
    newColorIndexRef.current = newColors.length - 1;

    // 等待状态更新后，触发新添加颜色的颜色选择器
    setTimeout(() => {
      const colorInputs = document.querySelectorAll('.color-circle-picker');
      if (colorInputs[newColorIndexRef.current]) {
        colorInputs[newColorIndexRef.current].click();
      }
    }, 50);
  };

  const handleDeleteHighlightColor = (index) => {
    const currentColors = localSettings.highlightColors || HIGHLIGHT_COLORS;
    // 至少保留一个颜色
    if (currentColors.length <= 1) {
      return;
    }
    const updatedColors = currentColors.filter((_, i) => i !== index);
    handleChange('highlightColors', updatedColors);
  };

  const handleDragStart = (e, index) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
    // 找到最外层的 color-circle-wrapper 设置透明度
    const wrapper = e.target.closest('.color-circle-wrapper');
    if (wrapper) {
      wrapper.style.opacity = '0.4';
    }
  };

  const handleDragEnd = (e) => {
    const wrapper = e.target.closest('.color-circle-wrapper');
    if (wrapper) {
      wrapper.style.opacity = '1';
    }
    // 移除所有拖放指示器
    document.querySelectorAll('.color-circle-wrapper').forEach(el => {
      el.classList.remove('drag-over-left', 'drag-over-right');
    });
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    // 移除所有拖放指示器
    document.querySelectorAll('.color-circle-wrapper').forEach(el => {
      el.classList.remove('drag-over-left', 'drag-over-right');
    });

    // 计算鼠标在元素中的位置
    const wrapper = e.currentTarget;
    const rect = wrapper.getBoundingClientRect();
    const midpoint = rect.left + rect.width / 2;

    // 根据鼠标位置显示左侧或右侧指示器
    if (e.clientX < midpoint) {
      wrapper.classList.add('drag-over-left');
    } else {
      wrapper.classList.add('drag-over-right');
    }
  };

  const handleDragLeave = (e) => {
    e.currentTarget.classList.remove('drag-over-left', 'drag-over-right');
  };

  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over-left', 'drag-over-right');

    const dragIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);

    if (dragIndex === dropIndex) {
      return;
    }

    const currentColors = localSettings.highlightColors || HIGHLIGHT_COLORS;
    const updatedColors = [...currentColors];
    const [draggedItem] = updatedColors.splice(dragIndex, 1);

    // 计算鼠标在元素中的位置,决定插入到左侧还是右侧
    const wrapper = e.currentTarget;
    const rect = wrapper.getBoundingClientRect();
    const midpoint = rect.left + rect.width / 2;

    let insertIndex = dropIndex;
    if (e.clientX >= midpoint) {
      // 插入到右侧
      insertIndex = dropIndex + 1;
    }

    // 如果拖动的元素在插入位置之前,需要调整插入索引
    if (dragIndex < insertIndex) {
      insertIndex--;
    }

    updatedColors.splice(insertIndex, 0, draggedItem);
    handleChange('highlightColors', updatedColors);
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
      handleChange('useDefaultImportFolder', true); // 启用默认导入位置
    } else {
      // 选择了根目录
      handleChange('defaultImportFolder', '/');
      handleChange('defaultImportFolderId', null);
      handleChange('useDefaultImportFolder', true); // 启用默认导入位置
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
    },
    {
      id: 'appearance',
      label: '外观',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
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
                    {/* TODO 库图标 */}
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

            {activeMenu === 'appearance' && (
              <div className="settings-section">
                {/* 颜色模式 */}
                <div className="settings-item">
                  <label className="settings-label">
                    {/* TODO: 颜色模式 */}
                    <span className="settings-label-text">颜色模式</span>
                    <span className="settings-label-hint">选择应用的主题颜色模式</span>
                  </label>
                  <select
                    className="settings-select"
                    value={localSettings.colorMode || 'auto'}
                    onChange={(e) => handleChange('colorMode', e.target.value)}
                  >
                    <option value="light">浅色</option>
                    <option value="dark">深色</option>
                    <option value="auto">自动</option>
                  </select>
                </div>

                {/* 高亮颜色 */}
                <div className="settings-item settings-item-column">
                  <label className="settings-label">
                    <span className="settings-label-text">高亮颜色</span>
                    <span className="settings-label-hint">自定义高亮标注的颜色选项,可拖动调整顺序</span>
                  </label>
                  <div className="color-palette">
                    {(localSettings.highlightColors || HIGHLIGHT_COLORS).map((color, index) => (
                      <div
                        key={color.id || index}
                        className="color-circle-wrapper"
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragEnd={handleDragEnd}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, index)}
                      >
                        <div
                          className="color-circle-display"
                          style={{ backgroundColor: color.color }}
                          title={color.label}
                        />
                        <input
                          type="color"
                          className="color-circle-picker"
                          value={color.color}
                          onChange={(e) => handleEditHighlightColor(index, e.target.value)}
                        />
                        <button
                          className="color-delete-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteHighlightColor(index);
                          }}
                          title="删除颜色"
                          disabled={(localSettings.highlightColors || HIGHLIGHT_COLORS).length <= 1}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                            <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </button>
                      </div>
                    ))}
                    <div className="color-circle-wrapper" onClick={handleAddHighlightColorClick}>
                      <div
                        className="color-circle-display add-color-btn"
                        title="添加颜色"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 下划线颜色 */}
                <div className="settings-item">
                  <label className="settings-label">
                    <span className="settings-label-text">下划线颜色</span>
                    <span className="settings-label-hint">下划线标注的颜色</span>
                  </label>
                  <div className="color-input-group">
                    <input
                      type="text"
                      className="settings-input color-text-input"
                      value={localSettings.underlineColor || UNDERLINE_COLOR}
                      onChange={(e) => handleChange('underlineColor', e.target.value)}
                      placeholder="#007AFF"
                    />
                    <input
                      type="color"
                      className="color-picker"
                      value={localSettings.underlineColor || UNDERLINE_COLOR}
                      onChange={(e) => handleChange('underlineColor', e.target.value)}
                    />
                  </div>
                </div>

                {/* 注释颜色 */}
                <div className="settings-item">
                  <label className="settings-label">
                    <span className="settings-label-text">注释颜色</span>
                    <span className="settings-label-hint">纯注释标注的颜色</span>
                  </label>
                  <div className="color-input-group">
                    <input
                      type="text"
                      className="settings-input color-text-input"
                      value={localSettings.noteColor || NOTE_COLOR}
                      onChange={(e) => handleChange('noteColor', e.target.value)}
                      placeholder="#666666"
                    />
                    <input
                      type="color"
                      className="color-picker"
                      value={localSettings.noteColor || NOTE_COLOR}
                      onChange={(e) => handleChange('noteColor', e.target.value)}
                    />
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
