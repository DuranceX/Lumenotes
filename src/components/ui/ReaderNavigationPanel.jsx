import { useState, useMemo } from 'react';
import './ReaderNavigationPanel.css';

// TODO：图片提取：从EPUB中提取所有图片并显示在图片标签页
// TODO：搜索功能：实现全文搜索并高亮显示结果
// TODO：图片预览：点击图片时显示大图预览
const ReaderNavigationPanel = ({
  isOpen,
  onClose,
  toc = [],
  annotations = [],
  images = [],
  onTocItemClick,
  onAnnotationClick,
  onImageClick,
  onSearch
}) => {
  const [activeTab, setActiveTab] = useState('toc'); // toc, annotations, images, search
  const [searchQuery, setSearchQuery] = useState('');

  // 处理搜索
  const handleSearch = (e) => {
    e.preventDefault();
    if (onSearch && searchQuery.trim()) {
      onSearch(searchQuery.trim());
    }
  };

  // 格式化时间
  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // 渲染目录内容
  const renderTocContent = () => {
    if (!toc || toc.length === 0) {
      return (
        <div className="panel-empty">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
            <path
              d="M3 7h18M3 12h18M3 17h18"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <p>暂无目录</p>
        </div>
      );
    }

    const renderTocItem = (item, level = 0) => {
      return (
        <div key={item.id} className="toc-item-wrapper">
          <div
            className="toc-item"
            style={{ paddingLeft: `${level * 16 + 12}px` }}
            onClick={() => onTocItemClick && onTocItemClick(item)}
          >
            <span className="toc-label">{item.label}</span>
          </div>
          {item.subitems && item.subitems.length > 0 && (
            <div className="toc-subitems">
              {item.subitems.map(subitem => renderTocItem(subitem, level + 1))}
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="toc-list">
        {toc.map(item => renderTocItem(item))}
      </div>
    );
  };

  // 渲染标注内容
  const renderAnnotationsContent = () => {
    if (!annotations || annotations.length === 0) {
      return (
        <div className="panel-empty">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 20h9"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <p>暂无标注</p>
        </div>
      );
    }

    return (
      <div className="annotations-list">
        {annotations.map(annotation => (
          <div
            key={annotation.id}
            className="annotation-item"
            onClick={() => onAnnotationClick && onAnnotationClick(annotation)}
          >
            <div className="annotation-header">
              <div className="annotation-badges">
                {annotation.type === 'highlight' && (
                  <span
                    className="annotation-badge"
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
                    className="annotation-badge"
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
                    className="annotation-badge"
                    style={{
                      backgroundColor: `${annotation.color}20`,
                      color: annotation.color
                    }}
                  >
                    注释
                  </span>
                )}
                {(annotation.type === 'highlight' || annotation.type === 'underline') && annotation.note && (
                  <span
                    className="annotation-badge"
                    style={{
                      backgroundColor: `${annotation.color}20`,
                      color: annotation.color
                    }}
                  >
                    注释
                  </span>
                )}
              </div>
              <span className="annotation-date">{formatDate(annotation.id)}</span>
            </div>
            <div className="annotation-text">{annotation.text}</div>
            {annotation.note && (
              <div className="annotation-note">{annotation.note}</div>
            )}
            <div className="annotation-color-bar" style={{ backgroundColor: annotation.color }}></div>
          </div>
        ))}
      </div>
    );
  };

  // 渲染图片内容
  const renderImagesContent = () => {
    if (!images || images.length === 0) {
      return (
        <div className="panel-empty">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
            <rect
              x="3"
              y="3"
              width="18"
              height="18"
              rx="2"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" />
            <path
              d="M21 15l-5-5L5 21"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <p>暂无图片</p>
        </div>
      );
    }

    return (
      <div className="images-grid">
        {images.map((image, index) => (
          <div
            key={index}
            className="image-item"
            onClick={() => onImageClick && onImageClick(image)}
          >
            <img src={image.src} alt={image.alt || `图片 ${index + 1}`} />
            {image.caption && <div className="image-caption">{image.caption}</div>}
          </div>
        ))}
      </div>
    );
  };

  // 渲染搜索内容
  const renderSearchContent = () => {
    return (
      <div className="search-container">
        <form onSubmit={handleSearch} className="search-form">
          <input
            type="text"
            className="search-input"
            placeholder="搜索书籍内容..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div
            className="search-button"
            onClick={handleSearch}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <circle
                cx="11"
                cy="11"
                r="8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M21 21l-4.35-4.35"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </form>
        <div className="search-hint">
          <p>输入关键词搜索书籍内容</p>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* 背景遮罩 */}
      {isOpen && <div className="panel-overlay" onClick={onClose}></div>}

      {/* 浮动面板 */}
      <div className={`reader-navigation-panel ${isOpen ? 'open' : ''}`}>
        {/* 顶部标签栏 */}
        <div className="panel-tabs">
          <div
            className={`panel-tab ${activeTab === 'toc' ? 'active' : ''}`}
            onClick={() => setActiveTab('toc')}
            title="目录"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 7h18M3 12h18M3 17h18"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div
            className={`panel-tab ${activeTab === 'annotations' ? 'active' : ''}`}
            onClick={() => setActiveTab('annotations')}
            title="标注"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 20h9"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div
            className={`panel-tab ${activeTab === 'images' ? 'active' : ''}`}
            onClick={() => setActiveTab('images')}
            title="图片"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <rect
                x="3"
                y="3"
                width="18"
                height="18"
                rx="2"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" />
              <path
                d="M21 15l-5-5L5 21"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div
            className={`panel-tab ${activeTab === 'search' ? 'active' : ''}`}
            onClick={() => setActiveTab('search')}
            title="搜索"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <circle
                cx="11"
                cy="11"
                r="8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M21 21l-4.35-4.35"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* 内容区域 */}
        <div className="panel-content">
          {activeTab === 'toc' && renderTocContent()}
          {activeTab === 'annotations' && renderAnnotationsContent()}
          {activeTab === 'images' && renderImagesContent()}
          {activeTab === 'search' && renderSearchContent()}
        </div>
      </div>
    </>
  );
};

export default ReaderNavigationPanel;
