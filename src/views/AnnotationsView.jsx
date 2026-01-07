import { useState, useMemo, useEffect } from 'react';
import ContextMenu from '../components/ui/ContextMenu';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import './AnnotationsView.css';

const AnnotationsView = ({ annotations, items, onAnnotationClick, onDeleteAnnotation }) => {
  // 从 localStorage 读取保存的状态
  const [filterType, setFilterType] = useState(() => {
    return localStorage.getItem('annotationsFilterType') || 'all';
  });
  const [sortBy, setSortBy] = useState(() => {
    return localStorage.getItem('annotationsSortBy') || 'newest';
  });
  const [contextMenu, setContextMenu] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);

  // 保存状态到 localStorage
  useEffect(() => {
    localStorage.setItem('annotationsFilterType', filterType);
  }, [filterType]);

  useEffect(() => {
    localStorage.setItem('annotationsSortBy', sortBy);
  }, [sortBy]);

  // 获取文件名映射
  const fileNameMap = useMemo(() => {
    const map = {};
    items.forEach(item => {
      if (item.type === 'file') {
        map[`file-${item.id}`] = item.name.replace(/\.[^.]+$/, '');
      }
    });
    return map;
  }, [items]);

  // 过滤和排序标注
  const filteredAndSortedAnnotations = useMemo(() => {
    let result = [...annotations];

    // 按类型过滤
    if (filterType !== 'all') {
      result = result.filter(ann => {
        // 如果筛选"注释"，则显示纯注释 + 带注释的高亮/下划线
        if (filterType === 'note') {
          return ann.type === 'note' || ann.note;
        }
        // 其他筛选按原有逻辑
        return ann.type === filterType;
      });
    }

    // 排序
    if (sortBy === 'newest') {
      result.sort((a, b) => b.id - a.id);
    } else if (sortBy === 'oldest') {
      result.sort((a, b) => a.id - b.id);
    } else if (sortBy === 'file') {
      result.sort((a, b) => {
        const fileA = fileNameMap[a.fileUrl] || '';
        const fileB = fileNameMap[b.fileUrl] || '';
        // 先按文件名排序
        const fileCompare = fileA.localeCompare(fileB);
        if (fileCompare !== 0) return fileCompare;
        // 同一文件内按时间倒序（最新的在前）
        return b.id - a.id;
      });
    }

    return result;
  }, [annotations, filterType, sortBy, fileNameMap]);

  // 按文件分组
  const annotationsByFile = useMemo(() => {
    const groups = {};
    filteredAndSortedAnnotations.forEach(ann => {
      const fileUrl = ann.fileUrl;
      if (!groups[fileUrl]) {
        groups[fileUrl] = [];
      }
      groups[fileUrl].push(ann);
    });
    return groups;
  }, [filteredAndSortedAnnotations]);

  // 处理右键菜单
  const handleContextMenu = (e, annotation) => {
    e.preventDefault();
    e.stopPropagation();

    const menuItems = [
      {
        label: '删除',
        onClick: () => {
          setConfirmDialog({
            title: '删除标注',
            message: `确定要删除这条标注吗?\n\n"${annotation.text}"`,
            onConfirm: () => {
              if (onDeleteAnnotation) {
                onDeleteAnnotation(annotation);
              }
              setConfirmDialog(null);
            }
          });
        }
      }
    ];

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      items: menuItems
    });
  };

  return (
    <div className="annotations-view">
      {/* 头部 */}
      <div className="annotations-header">
        <div className="header-left">
          <h2 className="annotations-title">标注</h2>
          <span className="annotations-count">{filteredAndSortedAnnotations.length} 条</span>
        </div>

        {/* 过滤和排序控件 */}
        {/* TODO: 既有标注样式又有注释应该在两个筛选中都展示 */}
        <div className="header-controls">
          <div className="filter-group">
            <label>类型:</label>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="all">全部</option>
              <option value="highlight">高亮</option>
              <option value="underline">下划线</option>
              <option value="note">注释</option>
            </select>
          </div>

          <div className="filter-group">
            <label>排序:</label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="newest">按时间（倒序）</option>
              <option value="oldest">按时间（正序）</option>
              <option value="file">按文件分组</option>
            </select>
          </div>
        </div>
      </div>

      {/* 标注列表 */}
      <div className="annotations-content">
        {filteredAndSortedAnnotations.length === 0 ? (
          <div className="annotations-empty">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 20h9"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p>暂无标注</p>
            <p className="annotations-empty-hint">在阅读时选中文字并添加高亮或下划线</p>
          </div>
        ) : sortBy === 'file' ? (
          // 按文件分组显示
          Object.entries(annotationsByFile).map(([fileUrl, fileAnnotations]) => (
            <div key={fileUrl} className="annotation-file-group">
              <div className="file-group-header">
                <h3 className="file-group-title">{fileNameMap[fileUrl] || '未知文件'}</h3>
                <span className="file-group-count">{fileAnnotations.length} 条</span>
              </div>
              <div className="annotation-cards">
                {fileAnnotations.map(annotation => (
                  <AnnotationCard
                    key={annotation.id}
                    annotation={annotation}
                    fileName={fileNameMap[annotation.fileUrl]}
                    onClick={onAnnotationClick}
                    onContextMenu={handleContextMenu}
                  />
                ))}
              </div>
            </div>
          ))
        ) : (
          // 平铺显示
          <div className="annotation-cards">
            {filteredAndSortedAnnotations.map(annotation => (
              <AnnotationCard
                key={annotation.id}
                annotation={annotation}
                fileName={fileNameMap[annotation.fileUrl]}
                onClick={onAnnotationClick}
                onContextMenu={handleContextMenu}
              />
            ))}
          </div>
        )}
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

// 标注卡片组件
const AnnotationCard = ({ annotation, fileName, onClick, onContextMenu }) => {
  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div
      className={`annotation-card ${annotation.type}`}
      onClick={() => onClick && onClick(annotation)}
      onContextMenu={(e) => onContextMenu && onContextMenu(e, annotation)}
    >
      {/* 卡片头部 */}
      <div className="card-header">
        <div className="card-meta">
          <span className="card-file-name">{fileName || '未知文件'}</span>
          <span className="card-divider">•</span>
          <span className="card-date">{formatDate(annotation.id)}</span>
        </div>
        <div className="card-badges">
          {/* 显示标注类型标签 */}
          {annotation.type === 'highlight' && (
            <span
              className="card-type-badge highlight"
              style={{
                backgroundColor: `${annotation.color}20`,
                color: annotation.color
              }}
            >
              高亮
            </span>
          )}
          {annotation.type === 'underline' && (
            <span
              className="card-type-badge underline"
              style={{
                backgroundColor: `${annotation.color}20`,
                color: annotation.color
              }}
            >
              下划线
            </span>
          )}
          {annotation.type === 'note' && (
            <span
              className="card-type-badge note"
              style={{
                backgroundColor: `${annotation.color}20`,
                color: annotation.color
              }}
            >
              注释
            </span>
          )}
          {/* 如果高亮或下划线有注释，额外显示注释标签 */}
          {(annotation.type === 'highlight' || annotation.type === 'underline') && annotation.note && (
            <span
              className="card-type-badge note"
              style={{
                backgroundColor: `${annotation.color}20`,
                color: annotation.color
              }}
            >
              注释
            </span>
          )}
        </div>
      </div>

      {/* 标注内容 */}
      <div className="card-content">
        {annotation.type === 'note' ? (
          // 纯注释 - 引用文本保留样式，注释文本更显眼
          <>
            <div
              className="card-text"
              style={{
                borderLeftColor: annotation.color
              }}
            >
              {annotation.text}
            </div>
            <div className="card-note-prominent">
              {annotation.note}
            </div>
          </>
        ) : (
          // 高亮或下划线 - 显示引用文本
          <>
            <div
              className={`card-text ${annotation.type}`}
              style={
                annotation.type === 'highlight'
                  ? {
                      borderLeftColor: annotation.color,
                      backgroundColor: `${annotation.color}20`
                    }
                  : {
                      borderLeftColor: annotation.color
                    }
              }
            >
              {annotation.text}
            </div>

            {/* 如果有注释内容，显示注释 */}
            {annotation.note && (
              <div className="card-note-prominent">
                {annotation.note}
              </div>
            )}
          </>
        )}
      </div>

      {/* 颜色指示器 */}
      <div className="card-footer">
        <div className="color-indicator" style={{ backgroundColor: annotation.color }}></div>
      </div>
    </div>
  );
};

export default AnnotationsView;
