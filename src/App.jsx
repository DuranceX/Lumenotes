import { useState } from 'react'
import Sidebar from './components/Sidebar'
import EpubReader from './components/EpubReader'
import './App.css'

function App() {
  // 使用树形结构存储文件和文件夹
  const [items, setItems] = useState([])
  const [currentFile, setCurrentFile] = useState(null)
  const [currentFolderId, setCurrentFolderId] = useState(null) // 当前选中的文件夹
  const [annotations, setAnnotations] = useState([]) // 所有标注

  const handleFileUpload = (event) => {
    const file = event.target.files[0]
    if (file && file.name.endsWith('.epub')) {
      const url = URL.createObjectURL(file)
      const newFile = {
        id: Date.now(),
        name: file.name,
        type: 'file',
        url: url,
        parentId: currentFolderId, // 导入到当前文件夹
        addedDate: new Date().toLocaleDateString()
      }

      // 添加到文件列表
      setItems(prevItems => [...prevItems, newFile])
      // 自动选中新添加的文件
      setCurrentFile(newFile)

      // 清空input,允许重复选择相同文件名
      event.target.value = ''
    } else {
      alert('请选择.epub格式的文件')
    }
  }

  const handleFileSelect = (item) => {
    if (item.type === 'file') {
      setCurrentFile(item)
    }
  }

  const handleCreateFolder = (folderName, parentId = null) => {
    const newFolder = {
      id: Date.now(),
      name: folderName,
      type: 'folder',
      parentId: parentId,
      addedDate: new Date().toLocaleDateString()
    }
    setItems(prevItems => [...prevItems, newFolder])
  }

  const handleDeleteItem = (itemId) => {
    // 递归删除文件夹及其子项
    const deleteRecursive = (id) => {
      setItems(prevItems => {
        const itemsToDelete = [id]
        const findChildren = (parentId) => {
          prevItems.forEach(item => {
            if (item.parentId === parentId) {
              itemsToDelete.push(item.id)
              if (item.type === 'folder') {
                findChildren(item.id)
              }
            }
          })
        }
        findChildren(id)
        return prevItems.filter(item => !itemsToDelete.includes(item.id))
      })
    }
    deleteRecursive(itemId)

    // 如果删除的是当前文件,清空选中
    if (currentFile?.id === itemId) {
      setCurrentFile(null)
    }
  }

  return (
    <div className="app">
      {/* 顶部工具栏 */}
      <header className="app-toolbar">
        <div className="toolbar-left">
          <h1 className="app-title">Reader</h1>
        </div>
        <div className="toolbar-center">
          {currentFile && <span className="current-file-name">{currentFile.name}</span>}
        </div>
        <div className="toolbar-right">
          <input
            type="file"
            accept=".epub"
            onChange={handleFileUpload}
            id="file-input"
            style={{ display: 'none' }}
          />
          <label htmlFor="file-input" className="upload-button">
            <span className="upload-icon">+</span>
            <span className="upload-text">导入</span>
          </label>
        </div>
      </header>

      {/* 主内容区 */}
      <div className="app-content">
        {/* 左侧边栏 */}
        <Sidebar
          items={items}
          currentFile={currentFile}
          currentFolderId={currentFolderId}
          annotations={annotations}
          onFileSelect={handleFileSelect}
          onCreateFolder={handleCreateFolder}
          onDeleteItem={handleDeleteItem}
          onFolderSelect={setCurrentFolderId}
        />

        {/* 阅读区域 */}
        <main className="app-main">
          <EpubReader
            url={currentFile?.url}
            onAnnotationsChange={setAnnotations}
          />
        </main>
      </div>
    </div>
  )
}

export default App
