import { useState, useCallback } from 'react';
import annotationDB from '../utils/annotationDB';

/**
 * 书签管理 Hook
 * 管理EPUB文件的书签
 */
export const useBookmarks = () => {
  const [bookmarks, setBookmarks] = useState([]);

  // 加载所有书签
  const loadBookmarks = useCallback(async () => {
    try {
      const loadedBookmarks = await annotationDB.getAllBookmarks();
      setBookmarks(loadedBookmarks);
      console.log('Loaded bookmarks:', loadedBookmarks.length);
      return loadedBookmarks;
    } catch (error) {
      console.error('Failed to load bookmarks:', error);
      return [];
    }
  }, []);

  // 添加书签
  const addBookmark = useCallback(async (bookmarkData) => {
    try {
      const bookmark = await annotationDB.addBookmark(bookmarkData);
      setBookmarks(prev => [bookmark, ...prev]);
      console.log('Bookmark added:', bookmark);
      return bookmark;
    } catch (error) {
      console.error('Failed to add bookmark:', error);
      return null;
    }
  }, []);

  // 删除书签
  const deleteBookmark = useCallback(async (bookmarkId) => {
    try {
      // 备份书签（用于回滚）
      const bookmark = bookmarks.find(b => b.id === bookmarkId);

      // 乐观更新
      setBookmarks(prev => prev.filter(b => b.id !== bookmarkId));

      // 从数据库删除
      await annotationDB.deleteBookmark(bookmarkId);
      console.log('Bookmark deleted:', bookmarkId);

      return true;
    } catch (error) {
      console.error('Failed to delete bookmark:', error);
      // 回滚
      const bookmark = bookmarks.find(b => b.id === bookmarkId);
      if (bookmark) {
        setBookmarks(prev => [bookmark, ...prev]);
      }
      return false;
    }
  }, [bookmarks]);

  // 删除文件的所有书签
  const deleteBookmarksByFile = useCallback(async (fileUrl) => {
    try {
      // 备份书签（用于回滚）
      const fileBookmarks = bookmarks.filter(b => b.fileUrl === fileUrl);

      // 乐观更新
      setBookmarks(prev => prev.filter(b => b.fileUrl !== fileUrl));

      // 从数据库删除
      for (const bookmark of fileBookmarks) {
        await annotationDB.deleteBookmark(bookmark.id);
      }
      console.log('Deleted bookmarks for file:', fileUrl);

      return true;
    } catch (error) {
      console.error('Failed to delete bookmarks for file:', error);
      // 回滚
      const fileBookmarks = bookmarks.filter(b => b.fileUrl === fileUrl);
      setBookmarks(prev => [...prev, ...fileBookmarks]);
      return false;
    }
  }, [bookmarks]);

  // 根据文件获取书签
  const getBookmarksByFile = useCallback((fileUrl) => {
    return bookmarks.filter(b => b.fileUrl === fileUrl);
  }, [bookmarks]);

  // 根据ID查找书签
  const findBookmark = useCallback((bookmarkId) => {
    return bookmarks.find(b => b.id === bookmarkId);
  }, [bookmarks]);

  // 检查位置是否已有书签
  const hasBookmarkAtLocation = useCallback((fileUrl, cfi) => {
    return bookmarks.some(b => b.fileUrl === fileUrl && b.cfi === cfi);
  }, [bookmarks]);

  return {
    bookmarks,
    loadBookmarks,
    addBookmark,
    deleteBookmark,
    deleteBookmarksByFile,
    getBookmarksByFile,
    findBookmark,
    hasBookmarkAtLocation
  };
};
