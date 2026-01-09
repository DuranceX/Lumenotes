import { useState, useMemo } from 'react';
import './ReaderNavigationPanel.css';

const ReaderNavigationPanel = ({
  toc = [],
  annotations = [],
  images = [],
  searchResults = [],
  isSearching = false,
  onTocItemClick,
  onAnnotationClick,
  onImageClick,
  onSearch,
  onSearchResultClick,
  onTabChange,
  className = ''
}) => {
  const [activeTab, setActiveTab] = useState('toc'); // toc, annotations, images, search
  const [searchQuery, setSearchQuery] = useState('');

  // 处理标签页切换
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    // 如果切换到非搜索标签页，通知父组件清除搜索高亮
    if (tab !== 'search' && onTabChange) {
      onTabChange(tab);
    }
  };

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
            disabled={isSearching}
          />
          <div
            className={`search-button ${isSearching ? 'searching' : ''}`}
            onClick={handleSearch}
          >
            {isSearching ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="spinner">
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="60"
                  strokeDashoffset="30"
                />
              </svg>
            ) : (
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
            )}
          </div>
        </form>

        {/* 搜索结果列表 */}
        {searchQuery && !isSearching && searchResults.length > 0 && (
          <div className="search-results">
            <div className="search-results-header">
              <span className="search-results-count">找到 {searchResults.length} 个结果</span>
            </div>
            <div className="search-results-list">
              {searchResults.map((result, index) => (
                <div
                  key={index}
                  className="search-result-item"
                  onClick={() => onSearchResultClick && onSearchResultClick(result)}
                >
                  <div className="search-result-chapter">{result.chapterTitle}</div>
                  <div className="search-result-excerpt">
                    {result.excerpt.substring(0, result.highlightStart)}
                    <span className="search-result-highlight">
                      {result.excerpt.substring(result.highlightStart, result.highlightEnd)}
                    </span>
                    {result.excerpt.substring(result.highlightEnd)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 空结果提示 */}
        {searchQuery && !isSearching && searchResults.length === 0 && (
          <div className="search-empty">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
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
            <p>未找到匹配的内容</p>
          </div>
        )}

        {/* 初始提示 */}
        {!searchQuery && !isSearching && (
          <div className="search-hint">
            <p>输入关键词搜索书籍内容</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`reader-navigation-panel ${className}`.trim()}>
        {/* 顶部标签栏 */}
        <div className="panel-tabs">
          <div
            className={`panel-tab ${activeTab === 'toc' ? 'active' : ''}`}
            onClick={() => handleTabChange('toc')}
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
            onClick={() => handleTabChange('annotations')}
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
            onClick={() => handleTabChange('images')}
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
            onClick={() => handleTabChange('search')}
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
  );
};

export default ReaderNavigationPanel;
