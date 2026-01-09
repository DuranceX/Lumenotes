import { useState, useEffect, useCallback } from 'react'
import Sidebar from './components/Sidebar'
import EpubReader from './views/EpubReader'
import LibraryView from './views/LibraryView'
import AnnotationsView from './views/AnnotationsView'
import BookmarkView from './views/BookmarkView'
import LoadingDialog from './components/ui/LoadingDialog'
import SettingsDialog from './components/dialogs/SettingsDialog'
import annotationDB from './utils/annotationDB'
import { useSettings } from './store/useSettings'
import { useLibrary } from './store/useLibrary'
import { useAnnotations } from './store/useAnnotations'
import { useBookmarks } from './store/useBookmarks'
import './App.css'

function App() {
  // 使用自定义 hooks 管理状态
  const { settings, saveSettings } = useSettings()
  const {
    items,
    currentFolderId,
    setCurrentFolderId,
    loadLibraryItems,
    addFile,
    createFolder,
    renameItem,
    moveItem,
    deleteItem
  } = useLibrary()
  const {
    annotations,
    loadAnnotations,
    saveAnnotations,
    deleteAnnotation,
    deleteAnnotationsByFile
  } = useAnnotations()
  const {
    bookmarks,
    loadBookmarks,
    addBookmark,
    deleteBookmark: deleteBookmarkById
  } = useBookmarks()

  // UI 状态
  const [currentFile, setCurrentFile] = useState(null)
  const [dbReady, setDbReady] = useState(false)
  const [activeView, setActiveView] = useState('library')
  const [activeSection, setActiveSection] = useState('all')
  const [isLoading, setIsLoading] = useState(false)
  const [loadingMessage, setLoadingMessage] = useState('')
  const [initialCfi, setInitialCfi] = useState(null)
  const [showSettings, setShowSettings] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  // 初始化数据库并加载所有数据
  useEffect(() => {
    const initDB = async () => {
      try {
        await annotationDB.init();

        // 使用 hooks 提供的方法加载数据
        await loadAnnotations();
        await loadBookmarks();
        await loadLibraryItems();

        setDbReady(true);
        console.log('Database initialized');
      } catch (error) {
        console.error('Failed to initialize database:', error);
        setDbReady(true); // 即使失败也设置为true,允许应用继续运行
      }
    };

    initDB();
  }, [loadAnnotations, loadBookmarks, loadLibraryItems]);

  // 动态更新浏览器标签页标题
  useEffect(() => {
    if (currentFile && activeView === 'reader') {
      // 移除文件扩展名
      const bookName = currentFile.name.replace(/\.[^.]+$/, '');
      document.title = `${bookName} - Lumenotes`;
    } else {
      document.title = 'Lumenotes';
    }
  }, [currentFile, activeView]);

  // 处理标注变化并保存到数据库
  const handleAnnotationsChange = useCallback(async (newAnnotations, fileIdentifier) => {
    if (!dbReady) return;
    // 使用 hook 的方法保存标注
    await saveAnnotations(newAnnotations, fileIdentifier);
  }, [dbReady, saveAnnotations]);

  const handleFileUpload = async (event) => {
    const file = event.target.files[0]
    if (file && file.name.endsWith('.epub')) {
      // 显示加载对话框
      setIsLoading(true)
      setLoadingMessage('正在导入文件...')

      try {
        // 确定导入位置
        let targetParentId = settings.useDefaultImportFolder
          ? settings.defaultImportFolderId // 使用设置的默认导入位置（可能是null表示根目录）
          : currentFolderId; // 否则导入到当前文件夹

        // 检查目标文件夹是否存在（如果不是根目录）
        if (targetParentId !== null) {
          const targetFolder = items.find(item => item.id === targetParentId && item.type === 'folder');

          if (!targetFolder && settings.defaultImportFolder && settings.defaultImportFolder !== '/') {
            // 目标文件夹不存在，但设置中有路径信息，尝试自动创建
            console.log('目标文件夹不存在，自动创建:', settings.defaultImportFolder);

            // 解析路径并创建文件夹层级
            const pathParts = settings.defaultImportFolder.split('/').filter(part => part);
            let currentParentId = null;

            for (const folderName of pathParts) {
              // 检查该层级的文件夹是否存在
              let existingFolder = items.find(
                item => item.type === 'folder' &&
                        item.name === folderName &&
                        item.parentId === currentParentId
              );

              if (!existingFolder) {
                // 创建文件夹
                existingFolder = await createFolder(folderName, currentParentId);
                console.log('已创建文件夹:', folderName);
              }

              currentParentId = existingFolder.id;
            }

            targetParentId = currentParentId;
            // 更新设置中的文件夹ID
            saveSettings({ ...settings, defaultImportFolderId: targetParentId });
          } else if (!targetFolder) {
            // 目标文件夹不存在且没有路径信息，使用根目录
            console.warn('目标文件夹不存在，使用根目录');
            targetParentId = null;
          }
        }

        console.log('导入文件设置:', {
          useDefaultImportFolder: settings.useDefaultImportFolder,
          defaultImportFolderId: settings.defaultImportFolderId,
          currentFolderId: currentFolderId,
          targetParentId: targetParentId
        });

        // 使用 hook 添加文件 (addFile 会自动处理 ArrayBuffer)
        const newFile = await addFile(file, targetParentId);

        // 自动选中新添加的文件
        setCurrentFile(newFile)
        setActiveView('reader') // 切换到阅读视图

        // 记录阅读历史(首次打开)
        if (dbReady) {
          try {
            const historyEntry = {
              fileUrl: `file-${newFile.id}`,
              fileName: file.name,
              action: 'import_and_open'
            }
            await annotationDB.addReadingHistory(historyEntry)
            console.log('Reading history recorded:', file.name)
          } catch (error) {
            console.error('Failed to record history:', error)
          }
        }

        // 清空input,允许重复选择相同文件名
        event.target.value = ''
      } catch (error) {
        console.error('Failed to import file:', error)
        alert('导入文件失败: ' + error.message)
      } finally {
        // 关闭加载对话框
        setIsLoading(false)
      }
    } else {
      alert('请选择.epub格式的文件')
    }
  }

  // 导入文件到指定文件夹
  const handleImportToFolder = async (folderId) => {
    // 创建临时文件输入元素
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.epub';

    input.onchange = async (event) => {
      const file = event.target.files[0];
      if (file && file.name.endsWith('.epub')) {
        // 显示加载对话框
        setIsLoading(true);
        setLoadingMessage('正在导入文件...');

        try {
          // 使用 hook 添加文件 (addFile 会自动处理 ArrayBuffer)
          const newFile = await addFile(file, folderId);

          // 记录阅读历史(首次导入)
          if (dbReady) {
            try {
              const historyEntry = {
                fileUrl: `file-${newFile.id}`,
                fileName: file.name,
                action: 'import'
              };
              await annotationDB.addReadingHistory(historyEntry);
              console.log('Reading history recorded:', file.name);
            } catch (error) {
              console.error('Failed to record history:', error);
            }
          }
        } catch (error) {
          console.error('Failed to import file:', error);
          alert('导入文件失败: ' + error.message);
        } finally {
          // 关闭加载对话框
          setIsLoading(false);
        }
      } else {
        alert('请选择.epub格式的文件');
      }
    };

    // 触发文件选择
    input.click();
  };

  const handleFileSelect = async (item) => {
    if (item.type === 'file') {
      setCurrentFile(item)
      setActiveView('reader') // 切换到阅读视图
      setActiveSection(null) // 清除菜单项的选中状态

      // 记录阅读历史
      if (dbReady) {
        try {
          const historyEntry = {
            fileUrl: `file-${item.id}`, // 使用文件ID作为唯一标识
            fileName: item.name,
            action: 'open'
          }
          await annotationDB.addReadingHistory(historyEntry)
          console.log('Reading history recorded:', item.name)
        } catch (error) {
          console.error('Failed to record reading history:', error)
        }
      }
    }
  }

  const handleClearFileSelection = () => {
    setCurrentFile(null)
    setActiveView('library') // 切换回资料库视图
    setActiveSection('all') // 恢复"所有文档"的选中状态
  }

  // 处理侧边栏菜单项切换
  const handleActiveSectionChange = (section) => {
    setActiveSection(section)

    // 根据菜单项切换视图
    if (section === 'all') {
      setActiveView('library')
      setCurrentFile(null)
    } else if (section === 'annotations') {
      setActiveView('annotations')
      setCurrentFile(null)
    } else if (section === 'highlights') {
      setActiveView('annotations')
      setCurrentFile(null)
    } else if (section === 'bookmarks') {
      setActiveView('bookmarks')
      setCurrentFile(null)
    }
  }

  // 处理标注点击，跳转到对应文件和位置
  const handleAnnotationClick = async (annotation) => {
    // 从 fileUrl 中提取文件 ID (格式: file-{id})
    const fileId = annotation.fileUrl.replace('file-', '')
    const file = items.find(item => item.id === parseInt(fileId))

    if (!file) {
      console.error('File not found for annotation:', annotation)
      return
    }

    console.log('Annotation clicked:', {
      fileId,
      currentFileId: currentFile?.id,
      isSameFile: currentFile?.id === parseInt(fileId),
      cfiRange: annotation.cfiRange
    })

    // 设置初始 CFI 位置
    setInitialCfi(annotation.cfiRange)

    // 设置当前文件并切换到阅读视图
    setCurrentFile(file)
    setActiveView('reader')
    setActiveSection(null)

    // 记录阅读历史
    if (dbReady) {
      try {
        const historyEntry = {
          fileUrl: `file-${file.id}`,
          fileName: file.name,
          action: 'open_from_annotation'
        }
        await annotationDB.addReadingHistory(historyEntry)
      } catch (error) {
        console.error('Failed to record reading history:', error)
      }
    }
  }

  // 处理删除单个标注
  const handleDeleteAnnotation = async (annotation) => {
    const fileUrl = annotation.fileUrl

    // 使用 hook 删除标注
    await deleteAnnotation(annotation)

    // 如果删除的标注属于当前打开的文件，需要通知 EpubReader 更新
    if (currentFile && `file-${currentFile.id}` === fileUrl) {
      // 获取该文件的所有剩余标注
      const fileAnnotations = annotations.filter(
        a => a.fileUrl === fileUrl && a.id !== annotation.id
      )
      // 通过 handleAnnotationsChange 通知 EpubReader
      handleAnnotationsChange(fileAnnotations, fileUrl)
    }
  }

  // 添加书签
  const handleAddBookmark = async (bookmarkData) => {
    await addBookmark(bookmarkData);
  };

  // 删除书签
  const handleDeleteBookmark = async (bookmarkId) => {
    await deleteBookmarkById(bookmarkId);
  };

  // 跳转到书签位置
  const handleBookmarkClick = (bookmark) => {
    // 找到对应的文件
    const file = items.find(item => `file-${item.id}` === bookmark.fileUrl);
    if (file) {
      setCurrentFile(file);
      setInitialCfi(bookmark.cfi);
      setActiveView('reader'); // 切换到阅读视图
      setActiveSection(null); // 清除菜单项的选中状态
    }
  };

  const handleCreateFolder = async (folderName, parentId = null) => {
    // 使用 hook 创建文件夹
    await createFolder(folderName, parentId)
  }

  const handleMoveItem = async (itemId, newParentId) => {
    // 使用 hook 移动项目
    await moveItem(itemId, newParentId)
  }

  const handleRenameItem = async (itemId, newName) => {
    // 使用 hook 重命名项目
    await renameItem(itemId, newName)

    // 如果重命名的是当前打开的文件,更新 currentFile
    if (currentFile?.id === itemId) {
      setCurrentFile(prev => ({ ...prev, name: newName }))
    }
  }

  const handleDeleteItem = async (itemId) => {
    // 使用 hook 删除项目(会递归删除子项目)
    await deleteItem(itemId)

    // 还需要删除相关的标注和阅读进度
    if (dbReady) {
      // 收集要删除的所有项目ID
      const itemsToDelete = [itemId]
      const findChildren = (parentId, allItems) => {
        allItems.forEach(item => {
          if (item.parentId === parentId) {
            itemsToDelete.push(item.id)
            if (item.type === 'folder') {
              findChildren(item.id, allItems)
            }
          }
        })
      }
      findChildren(itemId, items)

      try {
        for (const id of itemsToDelete) {
          const item = items.find(i => i.id === id)
          if (item && item.type === 'file') {
            const fileIdentifier = `file-${id}`
            await deleteAnnotationsByFile(fileIdentifier)
            await annotationDB.deleteReadingProgress(fileIdentifier)
            await annotationDB.deleteReadingHistoryByFile(fileIdentifier)
          }
        }
      } catch (error) {
        console.error('Failed to delete related data:', error)
      }
    }

    // 如果删除的是当前文件,清空选中并返回资料库视图
    if (currentFile?.id === itemId) {
      setCurrentFile(null)
      setActiveView('library')
    }
  }

  // 创建稳定的 onCfiChange 回调
  const handleCfiChange = useCallback(() => {
    setInitialCfi(null)
  }, [])

  // 保存设置
  const handleSaveSettings = useCallback((newSettings) => {
    console.log('保存设置:', {
      defaultImportFolder: newSettings.defaultImportFolder,
      defaultImportFolderId: newSettings.defaultImportFolderId,
      useDefaultImportFolder: newSettings.useDefaultImportFolder
    });

    // 使用 hook 保存设置
    saveSettings(newSettings);
    setShowSettings(false);
  }, [saveSettings])

  return (
    <div className="app">
      {/* 全局加载对话框 */}
      {isLoading && <LoadingDialog message={loadingMessage} />}

      {/* 顶部工具栏 */}
      <header className={`app-toolbar ${currentFile && isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="toolbar-left">
          {!(currentFile && isSidebarCollapsed) && <h1 className="app-title">Lumenotes</h1>}
        </div>
        <div className="toolbar-center">
          {currentFile && (
            <span className="current-file-name">
              {currentFile.name.replace(/\.[^.]+$/, '')}
            </span>
          )}
        </div>
      </header>

      {/* 隐藏的文件输入，供LibraryView使用 */}
      <input
        type="file"
        accept=".epub"
        onChange={handleFileUpload}
        id="file-input"
        style={{ display: 'none' }}
      />

      {/* 主内容区 */}
      <div className={`app-content ${isSidebarCollapsed ? 'toolbar-collapsed' : ''}`}>
        {/* 左侧边栏 */}
        <Sidebar
          items={items}
          currentFile={currentFile}
          currentFolderId={currentFolderId}
          annotations={annotations}
          bookmarks={bookmarks}
          activeSection={activeSection}
          libraryName={settings.libraryName}
          libraryIcon={settings.libraryIcon}
          onFileSelect={handleFileSelect}
          onCreateFolder={handleCreateFolder}
          onRenameItem={handleRenameItem}
          onDeleteItem={handleDeleteItem}
          onFolderSelect={setCurrentFolderId}
          onMoveItem={handleMoveItem}
          onClearFileSelection={handleClearFileSelection}
          onActiveSectionChange={handleActiveSectionChange}
          onSettingsClick={() => setShowSettings(true)}
          onCollapseChange={setIsSidebarCollapsed}
          onImportToFolder={handleImportToFolder}
        />

        {/* 主内容区域 */}
        <main className="app-main">
          {activeView === 'library' ? (
            <LibraryView
              items={items}
              onFileSelect={handleFileSelect}
              onRenameItem={handleRenameItem}
              onDeleteItem={handleDeleteItem}
            />
          ) : activeView === 'annotations' ? (
            <AnnotationsView
              annotations={annotations}
              items={items}
              onAnnotationClick={handleAnnotationClick}
              onDeleteAnnotation={handleDeleteAnnotation}
            />
          ) : activeView === 'bookmarks' ? (
            <BookmarkView
              bookmarks={bookmarks}
              onBookmarkClick={handleBookmarkClick}
              onDeleteBookmark={handleDeleteBookmark}
            />
          ) : currentFile ? (
            <EpubReader
              key={currentFile.id} // 使用 key 确保切换文件时重新加载
              fileData={currentFile.fileData}
              fileId={currentFile.id}
              fileName={currentFile.name}
              initialCfi={initialCfi}
              defaultFlowMode={settings.defaultFlowMode}
              settings={settings}
              onAnnotationsChange={handleAnnotationsChange}
              onCfiChange={handleCfiChange}
              onAddBookmark={handleAddBookmark}
              onDeleteBookmark={handleDeleteBookmark}
              bookmarks={bookmarks}
            />
          ) : null}
        </main>
      </div>

      {/* 设置对话框 */}
      {showSettings && (
        <SettingsDialog
          settings={settings}
          items={items}
          onSave={handleSaveSettings}
          onCancel={() => setShowSettings(false)}
        />
      )}
    </div>
  )
}

export default App
