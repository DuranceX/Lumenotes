import { useState, useEffect, useCallback } from 'react';
import annotationDB from '../utils/annotationDB';

/**
 * 资料库管理 Hook
 * 管理文件和文件夹的CRUD操作
 */
export const useLibrary = () => {
  const [items, setItems] = useState([]);
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // 加载所有资料库项目
  const loadLibraryItems = useCallback(async () => {
    try {
      setIsLoading(true);
      const libraryItems = await annotationDB.getAllLibraryItems();
      setItems(libraryItems);
      console.log('Loaded library items:', libraryItems.length);
    } catch (error) {
      console.error('Failed to load library items:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 添加文件到资料库
  const addFile = useCallback(async (file, parentId = null) => {
    // 读取文件的 ArrayBuffer 数据
    const arrayBuffer = await file.arrayBuffer();

    const newFile = {
      id: Date.now(),
      name: file.name,
      type: 'file',
      fileData: arrayBuffer, // 存储 ArrayBuffer 而不是 File 对象
      parentId: parentId,
      addedAt: new Date().toISOString()
    };

    setItems(prevItems => [...prevItems, newFile]);

    try {
      await annotationDB.saveLibraryItem(newFile);
      console.log('Library item saved to database:', newFile.name);
      return newFile;
    } catch (error) {
      console.error('Failed to save library item:', error);
      // 回滚
      setItems(prevItems => prevItems.filter(item => item.id !== newFile.id));
      throw error;
    }
  }, []);

  // 创建文件夹
  const createFolder = useCallback(async (folderName, parentId = null) => {
    const newFolder = {
      id: Date.now(),
      name: folderName,
      type: 'folder',
      parentId: parentId,
      addedAt: new Date().toISOString()
    };

    setItems(prevItems => [...prevItems, newFolder]);

    try {
      await annotationDB.saveLibraryItem(newFolder);
      console.log('Folder saved to database:', newFolder.name);
      return newFolder;
    } catch (error) {
      console.error('Failed to save folder:', error);
      // 回滚
      setItems(prevItems => prevItems.filter(item => item.id !== newFolder.id));
      throw error;
    }
  }, []);

  // 重命名项目
  const renameItem = useCallback(async (itemId, newName) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;

    const oldName = item.name;
    const updatedItem = { ...item, name: newName };

    // 乐观更新
    setItems(prevItems =>
      prevItems.map(i => (i.id === itemId ? updatedItem : i))
    );

    try {
      await annotationDB.saveLibraryItem(updatedItem);
      console.log('Item renamed in database:', newName);
    } catch (error) {
      console.error('Failed to rename item:', error);
      // 回滚
      setItems(prevItems =>
        prevItems.map(i => (i.id === itemId ? { ...i, name: oldName } : i))
      );
      throw error;
    }
  }, [items]);

  // 移动项目到文件夹
  const moveItem = useCallback(async (itemId, newParentId) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;

    const oldParentId = item.parentId;
    const updatedItem = { ...item, parentId: newParentId };

    // 乐观更新
    setItems(prevItems =>
      prevItems.map(i => (i.id === itemId ? updatedItem : i))
    );

    try {
      await annotationDB.saveLibraryItem(updatedItem);
      console.log('Item moved in database');
    } catch (error) {
      console.error('Failed to move item:', error);
      // 回滚
      setItems(prevItems =>
        prevItems.map(i => (i.id === itemId ? { ...i, parentId: oldParentId } : i))
      );
      throw error;
    }
  }, [items]);

  // 删除项目（递归删除子项目）
  const deleteItem = useCallback(async (itemId) => {
    // 收集所有要删除的项目ID（包括子项目）
    const itemsToDelete = [itemId];

    const collectChildren = (parentId) => {
      items.forEach(item => {
        if (item.parentId === parentId) {
          itemsToDelete.push(item.id);
          if (item.type === 'folder') {
            collectChildren(item.id);
          }
        }
      });
    };

    collectChildren(itemId);

    // 从当前items中查找所有要删除的项目
    const currentItems = items
      .filter(item => itemsToDelete.includes(item.id))
      .map(item => ({ ...item }));

    // 乐观更新
    setItems(prevItems => prevItems.filter(item => !itemsToDelete.includes(item.id)));

    try {
      for (const id of itemsToDelete) {
        await annotationDB.deleteLibraryItem(id);
      }
      console.log('Deleted items from database:', itemsToDelete.length);
    } catch (error) {
      console.error('Failed to delete items from database:', error);
      // 回滚
      setItems(prevItems => [...prevItems, ...currentItems]);
      throw error;
    }
  }, [items]);

  // 根据ID查找项目
  const findItem = useCallback((itemId) => {
    return items.find(item => item.id === itemId);
  }, [items]);

  // 获取文件夹的子项目
  const getChildItems = useCallback((folderId) => {
    return items.filter(item => item.parentId === folderId);
  }, [items]);

  // 获取根目录项目
  const getRootItems = useCallback(() => {
    return items.filter(item => item.parentId === null);
  }, [items]);

  return {
    items,
    currentFolderId,
    isLoading,
    setCurrentFolderId,
    loadLibraryItems,
    addFile,
    createFolder,
    renameItem,
    moveItem,
    deleteItem,
    findItem,
    getChildItems,
    getRootItems
  };
};
