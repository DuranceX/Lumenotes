import { useState, useEffect, useCallback } from 'react'
import Sidebar from './components/Sidebar'
import EpubReader from './components/EpubReader'
import LibraryView from './components/LibraryView'
import AnnotationsView from './components/AnnotationsView'
import BookmarkView from './components/BookmarkView'
import LoadingDialog from './components/LoadingDialog'
import SettingsDialog from './components/SettingsDialog'
import annotationDB from './utils/annotationDB'
import './App.css'

function App() {
  // 使用树形结构存储文件和文件夹
  const [items, setItems] = useState([])
  const [currentFile, setCurrentFile] = useState(null)
  const [currentFolderId, setCurrentFolderId] = useState(null) // 当前选中的文件夹
  const [annotations, setAnnotations] = useState([]) // 所有标注
  const [bookmarks, setBookmarks] = useState([]) // 所有书签
  const [dbReady, setDbReady] = useState(false) // 数据库是否已准备好
  const [activeView, setActiveView] = useState('library') // 'library', 'reader', 或 'annotations'
  const [activeSection, setActiveSection] = useState('all') // 侧边栏激活的菜单项
  const [isLoading, setIsLoading] = useState(false) // 全局加载状态
  const [loadingMessage, setLoadingMessage] = useState('') // 加载提示信息
  const [initialCfi, setInitialCfi] = useState(null) // 初始CFI位置，用于跳转到标注位置
  const [showSettings, setShowSettings] = useState(false) // 是否显示设置对话框
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false) // 侧边栏是否折叠
  const [settings, setSettings] = useState(() => {
    // 默认设置
    const defaultSettings = {
      colorMode: 'auto', // 'auto', 'light', 'dark'
      defaultFlowMode: 'scrolled',
      defaultImportFolder: '/',
      defaultImportFolderId: null,
      useDefaultImportFolder: false, // 是否启用默认导入位置
      defaultImportFolderHandle: null,
      libraryName: '我的图书馆',
      libraryIcon: null
    };

    // 从 localStorage 加载设置并合并默认值
    try {
      const saved = localStorage.getItem('appSettings');
      if (saved) {
        const parsedSettings = JSON.parse(saved);
        // 合并默认设置和已保存的设置，确保新增的字段有默认值
        return { ...defaultSettings, ...parsedSettings };
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }

    return defaultSettings;
  })

  // 初始化数据库并加载所有数据
  useEffect(() => {
    const initDB = async () => {
      try {
        await annotationDB.init();

        // 加载所有标注
        const allAnnotations = await annotationDB.getAllAnnotations();
        setAnnotations(allAnnotations);

        // 加载所有书签
        const loadedBookmarks = await annotationDB.getAllBookmarks();
        setBookmarks(loadedBookmarks);

        // 加载所有资料库项目
        const libraryItems = await annotationDB.getAllLibraryItems();
        setItems(libraryItems);

        setDbReady(true);
        console.log('Database initialized');
        console.log('- Loaded annotations:', allAnnotations.length);
        console.log('- Loaded bookmarks:', loadedBookmarks.length);
        console.log('- Loaded library items:', libraryItems.length);
      } catch (error) {
        console.error('Failed to initialize database:', error);
        setDbReady(true); // 即使失败也设置为true,允许应用继续运行
      }
    };

    initDB();
  }, []);

  // 应用颜色模式
  useEffect(() => {
    const applyColorMode = () => {
      const { colorMode } = settings;
      const root = document.documentElement;

      if (colorMode === 'auto') {
        // 检测系统主题
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
      } else {
        root.setAttribute('data-theme', colorMode);
      }
    };

    applyColorMode();

    // 如果是自动模式,监听系统主题变化
    if (settings.colorMode === 'auto') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => applyColorMode();

      // 使用新的API或降级到旧API
      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
      } else {
        mediaQuery.addListener(handleChange);
        return () => mediaQuery.removeListener(handleChange);
      }
    }
  }, [settings.colorMode]);

  // 处理标注变化并保存到数据库
  const handleAnnotationsChange = useCallback(async (newAnnotations, fileIdentifier) => {
    // 更新全局标注状态：保留其他文件的标注，只更新当前文件的标注
    setAnnotations(prevAnnotations => {
      // 过滤掉当前文件的旧标注
      const otherFileAnnotations = prevAnnotations.filter(a => a.fileUrl !== fileIdentifier);
      // 为新标注添加 fileUrl
      const newAnnotationsWithFile = newAnnotations.map(ann => ({
        ...ann,
        fileUrl: fileIdentifier
      }));
      // 合并其他文件的标注和当前文件的新标注
      return [...otherFileAnnotations, ...newAnnotationsWithFile];
    });

    if (!dbReady) return;

    // 保存到数据库
    try {
      // 为每个标注添加文件标识符
      const annotationsWithFile = newAnnotations.map(ann => ({
        ...ann,
        fileUrl: fileIdentifier
      }));

      // 先获取该文件的旧标注,删除不在新列表中的
      const oldAnnotations = await annotationDB.getAnnotationsByFile(fileIdentifier);
      const newIds = new Set(newAnnotations.map(a => a.id));

      for (const oldAnn of oldAnnotations) {
        if (!newIds.has(oldAnn.id)) {
          await annotationDB.deleteAnnotation(oldAnn.id);
        }
      }

      // 保存新标注
      await annotationDB.saveAnnotations(annotationsWithFile);
      console.log('Annotations saved to database');
    } catch (error) {
      console.error('Failed to save annotations:', error);
    }
  }, [dbReady]);

  const handleFileUpload = async (event) => {
    const file = event.target.files[0]
    if (file && file.name.endsWith('.epub')) {
      // 显示加载对话框
      setIsLoading(true)
      setLoadingMessage('正在导入文件...')

      try {
        // 读取文件内容为 ArrayBuffer
        const arrayBuffer = await file.arrayBuffer()

        // 确定导入位置
        const targetParentId = settings.useDefaultImportFolder
          ? settings.defaultImportFolderId // 使用设置的默认导入位置（可能是null表示根目录）
          : currentFolderId; // 否则导入到当前文件夹

        console.log('导入文件设置:', {
          useDefaultImportFolder: settings.useDefaultImportFolder,
          defaultImportFolderId: settings.defaultImportFolderId,
          currentFolderId: currentFolderId,
          targetParentId: targetParentId
        });

        const newFile = {
          id: Date.now(),
          name: file.name,
          type: 'file',
          fileData: arrayBuffer, // 存储实际文件内容
          parentId: targetParentId,
          addedDate: new Date().toLocaleDateString()
        }

        // 添加到文件列表
        setItems(prevItems => [...prevItems, newFile])
        // 自动选中新添加的文件
        setCurrentFile(newFile)
        setActiveView('reader') // 切换到阅读视图

        // 保存到数据库
        if (dbReady) {
          try {
            await annotationDB.saveLibraryItem(newFile)
            console.log('Library item saved to database:', newFile.name)

            // 记录阅读历史(首次打开)
            const historyEntry = {
              fileUrl: `file-${newFile.id}`, // 使用文件ID作为唯一标识
              fileName: file.name,
              action: 'import_and_open'
            }
            await annotationDB.addReadingHistory(historyEntry)
            console.log('Reading history recorded:', file.name)
          } catch (error) {
            console.error('Failed to save library item or history:', error)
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
          // 读取文件内容为 ArrayBuffer
          const arrayBuffer = await file.arrayBuffer();

          const newFile = {
            id: Date.now(),
            name: file.name,
            type: 'file',
            fileData: arrayBuffer,
            parentId: folderId, // 导入到指定文件夹
            addedDate: new Date().toLocaleDateString()
          };

          // 添加到文件列表
          setItems(prevItems => [...prevItems, newFile]);

          // 保存到数据库
          if (dbReady) {
            try {
              await annotationDB.saveLibraryItem(newFile);
              console.log('Library item saved to database:', newFile.name);

              // 记录阅读历史(首次导入)
              const historyEntry = {
                fileUrl: `file-${newFile.id}`,
                fileName: file.name,
                action: 'import'
              };
              await annotationDB.addReadingHistory(historyEntry);
              console.log('Reading history recorded:', file.name);
            } catch (error) {
              console.error('Failed to save library item or history:', error);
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

    // 从状态中删除该标注
    setAnnotations(prevAnnotations =>
      prevAnnotations.filter(a => a.id !== annotation.id)
    )

    // 从数据库中删除
    if (dbReady) {
      try {
        await annotationDB.deleteAnnotation(annotation.id)
        console.log('Annotation deleted from database:', annotation.id)
      } catch (error) {
        console.error('Failed to delete annotation:', error)
      }
    }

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
    try {
      const bookmark = await annotationDB.addBookmark(bookmarkData);
      setBookmarks(prev => [bookmark, ...prev]);
    } catch (error) {
      console.error('Failed to add bookmark:', error);
    }
  };

  // 删除书签
  const handleDeleteBookmark = async (bookmarkId) => {
    try {
      await annotationDB.deleteBookmark(bookmarkId);
      setBookmarks(prev => prev.filter(b => b.id !== bookmarkId));
    } catch (error) {
      console.error('Failed to delete bookmark:', error);
    }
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
    const newFolder = {
      id: Date.now(),
      name: folderName,
      type: 'folder',
      parentId: parentId,
      addedDate: new Date().toLocaleDateString()
    }
    setItems(prevItems => [...prevItems, newFolder])

    // 保存到数据库
    if (dbReady) {
      try {
        await annotationDB.saveLibraryItem(newFolder)
        console.log('Folder saved to database:', newFolder.name)
      } catch (error) {
        console.error('Failed to save folder:', error)
      }
    }
  }

  const handleMoveItem = async (itemId, newParentId) => {
    // 更新状态
    setItems(prevItems =>
      prevItems.map(item =>
        item.id === itemId
          ? { ...item, parentId: newParentId }
          : item
      )
    )

    // 更新数据库
    if (dbReady) {
      try {
        const item = items.find(i => i.id === itemId)
        if (item) {
          const updatedItem = { ...item, parentId: newParentId }
          await annotationDB.saveLibraryItem(updatedItem)
          console.log('Item moved in database:', item.name, '-> parent:', newParentId)
        }
      } catch (error) {
        console.error('Failed to move item in database:', error)
      }
    }
  }

  const handleRenameItem = async (itemId, newName) => {
    // 更新状态
    setItems(prevItems =>
      prevItems.map(item =>
        item.id === itemId
          ? { ...item, name: newName }
          : item
      )
    )

    // 更新数据库
    if (dbReady) {
      try {
        const item = items.find(i => i.id === itemId)
        if (item) {
          const updatedItem = { ...item, name: newName }
          await annotationDB.saveLibraryItem(updatedItem)
          console.log('Item renamed in database:', newName)
        }
      } catch (error) {
        console.error('Failed to rename item in database:', error)
      }
    }

    // 如果重命名的是当前打开的文件,更新 currentFile
    if (currentFile?.id === itemId) {
      setCurrentFile(prev => ({ ...prev, name: newName }))
    }
  }

  const handleDeleteItem = async (itemId) => {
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

    // 从当前items中查找所有要删除的项目
    const currentItems = items
    findChildren(itemId, currentItems)

    // 从状态中删除
    setItems(prevItems => prevItems.filter(item => !itemsToDelete.includes(item.id)))

    // 从数据库中删除
    if (dbReady) {
      try {
        for (const id of itemsToDelete) {
          await annotationDB.deleteLibraryItem(id)

          // 如果是文件,还要删除相关的标注和阅读进度
          const item = currentItems.find(i => i.id === id)
          if (item && item.type === 'file') {
            const fileIdentifier = `file-${id}`
            await annotationDB.deleteAnnotationsByFile(fileIdentifier)
            await annotationDB.deleteReadingProgress(fileIdentifier)
            await annotationDB.deleteReadingHistoryByFile(fileIdentifier)
          }
        }
        console.log('Deleted items from database:', itemsToDelete.length)
      } catch (error) {
        console.error('Failed to delete items from database:', error)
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
    // 过滤掉不能序列化的属性（如 FileSystemDirectoryHandle）
    const settingsToSave = {
      defaultFlowMode: newSettings.defaultFlowMode,
      defaultImportFolder: newSettings.defaultImportFolder,
      defaultImportFolderId: newSettings.defaultImportFolderId,
      useDefaultImportFolder: newSettings.useDefaultImportFolder,
      libraryName: newSettings.libraryName,
      libraryIcon: newSettings.libraryIcon,
      highlightColors: newSettings.highlightColors,
      underlineColor: newSettings.underlineColor,
      noteColor: newSettings.noteColor,
      colorMode: newSettings.colorMode
    };

    console.log('保存设置:', {
      defaultImportFolder: settingsToSave.defaultImportFolder,
      defaultImportFolderId: settingsToSave.defaultImportFolderId,
      useDefaultImportFolder: settingsToSave.useDefaultImportFolder
    });

    setSettings(newSettings);
    localStorage.setItem('appSettings', JSON.stringify(settingsToSave));
    setShowSettings(false);
  }, [])

  return (
    <div className="app">
      {/* 全局加载对话框 */}
      {isLoading && <LoadingDialog message={loadingMessage} />}

      {/* 顶部工具栏 */}
      <header className={`app-toolbar ${currentFile && isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="toolbar-left">
          {!(currentFile && isSidebarCollapsed) && <h1 className="app-title">Reader</h1>}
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
