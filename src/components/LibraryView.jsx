import { useState, useEffect } from 'react';
import ePub from 'epubjs';
import './LibraryView.css';

const LibraryView = ({ items, onFileSelect }) => {
  const [bookCovers, setBookCovers] = useState({});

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
    return items.filter(item => item.type === 'file');
  };

  // 移除文件扩展名
  const getDisplayName = (filename) => {
    return filename.replace(/\.[^.]+$/, '');
  };

  const files = getFiles();

  return (
    <div className="library-view">
      <div className="library-header">
        <h2 className="library-title">所有文档</h2>
        <span className="library-count">{files.length} 本书</span>
      </div>

      <div className="library-grid">
        {files.map(file => (
          <div
            key={file.id}
            className="book-card"
            onClick={() => onFileSelect(file)}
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
            <p className="library-empty-hint">点击顶部"导入"按钮添加 EPUB 文件</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LibraryView;
