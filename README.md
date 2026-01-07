```markdown
src/
├── views/                      # 📄 页面级组件
│   ├── LibraryView.jsx        # 资料库视图
│   ├── LibraryView.css
│   ├── AnnotationsView.jsx    # 标注视图
│   ├── AnnotationsView.css
│   ├── BookmarkView.jsx       # 书签视图
│   ├── BookmarkView.css
│   ├── EpubReader.jsx         # EPUB阅读器
│   └── EpubReader.css
│
├── components/                 # 🧩 可复用组件
│   ├── ui/                    # 基础UI组件
│   │   ├── Toast.jsx
│   │   ├── Toast.css
│   │   ├── ContextMenu.jsx
│   │   ├── ContextMenu.css
│   │   ├── ConfirmDialog.jsx
│   │   ├── LoadingDialog.jsx
│   │   └── LoadingDialog.css
│   │
│   ├── dialogs/               # 对话框组件
│   │   ├── SettingsDialog.jsx
│   │   ├── SettingsDialog.css
│   │   ├── NoteDialog.jsx
│   │   ├── NoteDialog.css
│   │   ├── RenameDialog.jsx
│   │   ├── RenameDialog.css
│   │   ├── FolderSelectDialog.jsx
│   │   └── FolderSelectDialog.css
│   │
│   ├── Sidebar.jsx            # 侧边栏组件
│   ├── Sidebar.css
│   ├── NoteTooltip.jsx        # 笔记提示
│   └── NoteTooltip.css
│
├── store/                      # 📦 状态管理
│   ├── useSettings.js         # 设置管理 (主题、默认配置等)
│   └── useLibrary.js          # 资料库管理 (文件/文件夹CRUD)
│   ├── useAnnotations.js      # 标注管理
│   └── useBookmarks.js        # 书签管理
│
├── hooks/                      # 🪝 自定义Hooks
│
├── constants/                  # 🔧 常量配置
│   └── colors.js              # 颜色配置 (默认高亮色等)
│
├── utils/                      # 🛠️ 工具函数
│   └── annotationDB.js        # IndexedDB封装
│
├── App.jsx                     # 主应用
├── App.css
├── main.jsx                    # 入口文件
└── index.css
```