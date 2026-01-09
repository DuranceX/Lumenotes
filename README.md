<div align="center">
  <img src="public/logo.png" alt="Lumenotes" width="120" height="120">

  <br/>

  **优雅的 EPUB 阅读与笔记应用**

  一款现代化的 EPUB 阅读器，支持高亮标注、书签管理和笔记功能

  [![React](https://img.shields.io/badge/React-19.2-61dafb?logo=react&logoColor=white)](https://react.dev/)
  [![Vite](https://img.shields.io/badge/Vite-7.2-646cff?logo=vite&logoColor=white)](https://vitejs.dev/)
  [![EPUB.js](https://img.shields.io/badge/EPUB.js-0.3.93-success)](https://github.com/futurepress/epub.js)
  [![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

  [功能特性](#-功能特性) · [快速开始](#-快速开始) · [使用指南](#-使用指南)
</div>

---

## ✨ 功能特性

### 📚 资料库管理
- 支持导入 EPUB 文件
- 自动提取并展示书籍封面
- 搜索定位文档

### 📖 阅读体验
- 流畅的翻页和进度记忆
- 浅色/深色主题切换

### ✏️ 标注功能
- **多色高亮** - 多种预设颜色 + 自定义颜色
- **下划线标注** - 两种标注样式自由选择
- **笔记添加** - 为标注添加详细笔记
- **标注管理** - 统一查看和管理，点击跳转原文

### 🔖 书签系统
- 一键标记重要页面
- 集中管理和快速导航

---

## 🚀 快速开始

### 前置要求

- **Node.js** >= 18.0.0
- **npm** >= 9.0.0 或 **yarn** >= 1.22.0

### 安装步骤

```bash
# 克隆仓库
git clone https://github.com/yourusername/lumenotes.git
cd lumenotes

# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 访问 http://localhost:5174
```

### 构建生产版本

```bash
npm run build
npm run preview
```

---

## 🛠 技术栈

- **[React 19](https://react.dev/)** - 用户界面库
- **[Vite 7](https://vitejs.dev/)** - 构建工具
- **[EPUB.js](https://github.com/futurepress/epub.js)** - EPUB 解析和渲染
- **[JSZip](https://stuvus.github.io/JSZip/)** - ZIP 文件处理
- **IndexedDB** - 本地数据存储

---

## 📁 项目结构

```
lumenotes/
├── src/
│   ├── views/                 # 页面级组件
│   │   ├── LibraryView.jsx   # 资料库视图
│   │   ├── AnnotationsView.jsx # 标注管理
│   │   ├── BookmarkView.jsx  # 书签管理
│   │   └── EpubReader.jsx    # 阅读器主界面
│   │
│   ├── components/            # 可复用组件
│   │   ├── ui/               # 基础UI组件
│   │   ├── dialogs/          # 对话框组件
│   │   └── Sidebar.jsx       # 侧边栏
│   │
│   ├── store/                 # 状态管理
│   │   ├── useSettings.js    # 设置管理
│   │   ├── useLibrary.js     # 资料库管理
│   │   ├── useAnnotations.js # 标注管理
│   │   └── useBookmarks.js   # 书签管理
│   │
│   └── utils/                 # 工具函数
│       └── annotationDB.js   # IndexedDB 封装
│
└── public/                    # 静态资源
```

---

## 📖 使用指南

### 导入书籍

1. 点击资料库中的"导入文档"卡片
2. 选择 EPUB 格式的文件
3. 等待上传和封面提取完成

### 阅读操作

- **翻页** - 点击页面左右侧 / 键盘方向键 / 触摸滑动
- **添加书签** - 点击右上角书签图标
- **切换主题** - 点击设置图标选择浅色/深色模式

### 标注文本

1. 在阅读界面选中文字
2. 从弹出菜单选择标注颜色或下划线
3. （可选）添加笔记说明
4. 标注会自动保存

### 管理标注

1. 点击侧边栏"标注"按钮
2. 查看当前书籍的所有标注
3. 点击任意标注跳转到原文
4. 右键删除标注

---

## 🤝 贡献指南

欢迎贡献代码、报告问题或提出建议！

1. Fork 本仓库
2. 创建功能分支 (`git checkout -b feat/AmazingFeature`)
3. 提交更改 (`git commit -m 'feat: Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feat/AmazingFeature`)
5. 开启 Pull Request

---

## 🙏 致谢

[EPUB.js](https://github.com/futurepress/epub.js) · [React](https://react.dev/) · [Vite](https://vitejs.dev/)

---

## 📧 联系方式

- 提交 [Issue](https://github.com/yourusername/lumenotes/issues)
- 发送邮件至 your.email@example.com

---

<div align="center">

  **用心打造的阅读体验 📚**

  如果这个项目对你有帮助，请给一个 ⭐️ Star！

  Made with ❤️ by [Your Name](https://github.com/yourusername)

</div>
