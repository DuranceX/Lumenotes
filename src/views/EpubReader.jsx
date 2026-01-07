import { useEffect, useRef, useState, useCallback } from 'react';
import ePub from 'epubjs';
import JSZip from 'jszip';
import annotationDB from '../utils/annotationDB';
import { HIGHLIGHT_COLORS, UNDERLINE_COLOR, NOTE_COLOR } from '../constants/colors';
import NoteDialog from '../components/dialogs/NoteDialog';
import Toast from '../components/ui/Toast';
import ReaderAppearanceDialog from '../components/dialogs/ReaderAppearanceDialog';
import ReaderAppearancePanel from '../components/ui/ReaderAppearancePanel';
import ReaderNavigationPanel from '../components/ui/ReaderNavigationPanel';
import { useReaderAppearance } from '../store/useReaderAppearance';
import './EpubReader.css';

// 配置 epubjs 使用 JSZip
if (typeof window !== 'undefined') {
  window.JSZip = JSZip;
}

const EpubReader = ({ fileData, fileId, fileName, initialCfi, defaultFlowMode = 'scrolled', settings = {}, onAnnotationsChange, onCfiChange, onAddBookmark }) => {
  const viewerRef = useRef(null);
  const renditionRef = useRef(null);
  const bookRef = useRef(null);
  const annotationsRef = useRef([]); // 使用 ref 避免重新加载
  const initialCfiRef = useRef(initialCfi); // 使用 ref 存储 initialCfi,避免依赖链
  const isNavigatingRef = useRef(false); // 标识是否正在主动导航（用于禁用滚动修正）
  const relocatedCountRef = useRef(0); // 追踪修正后的relocated事件数量
  const lastCfiRef = useRef(null); // 追踪上一次的CFI位置，用于判断是否真正发生了位置变化
  const savedCfiBeforeCorrectionRef = useRef(null); // 保存修正前的CFI，用于在修正期间保持正确的进度

  // 从设置中获取颜色配置，如果没有则使用默认值
  const highlightColors = settings.highlightColors || HIGHLIGHT_COLORS;
  const underlineColor = settings.underlineColor || UNDERLINE_COLOR;
  const noteColor = settings.noteColor || NOTE_COLOR;

  // 根据颜色ID和标注类型获取实际颜色值
  const getColorValue = useCallback((annotation) => {
    // 新数据格式：有 colorId 字段
    if (annotation.colorId) {
      if (annotation.type === 'highlight') {
        const colorConfig = highlightColors.find(c => c.id === annotation.colorId);
        return colorConfig ? colorConfig.color : '#FFD54F';
      } else if (annotation.type === 'underline') {
        return underlineColor;
      } else if (annotation.type === 'note') {
        return noteColor;
      }
    }

    // 旧数据格式：尝试根据颜色值匹配到对应的 colorId，然后使用当前设置
    if (annotation.color && annotation.color.startsWith('#')) {
      const savedColor = annotation.color.toUpperCase();

      if (annotation.type === 'highlight') {
        // 尝试在当前高亮颜色中找到匹配的颜色
        // 首先在默认颜色中查找
        const defaultMatch = HIGHLIGHT_COLORS.find(c => c.color.toUpperCase() === savedColor);
        if (defaultMatch) {
          // 找到了默认颜色，使用当前设置中对应ID的颜色
          const currentColor = highlightColors.find(c => c.id === defaultMatch.id);
          return currentColor ? currentColor.color : annotation.color;
        }
        // 如果不是默认颜色，保持原样（自定义颜色）
        return annotation.color;
      } else if (annotation.type === 'underline') {
        // 下划线类型：使用当前设置的下划线颜色
        return underlineColor;
      } else if (annotation.type === 'note') {
        // 注释类型：使用当前设置的注释颜色
        return noteColor;
      }

      return annotation.color;
    }

    // 默认返回
    return '#FFD54F';
  }, [highlightColors, underlineColor, noteColor]);

  // 更新 initialCfiRef 当 initialCfi prop 变化时
  useEffect(() => {
    initialCfiRef.current = initialCfi;
  }, [initialCfi]);

  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [readingProgress, setReadingProgress] = useState(0); // 阅读进度百分比
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [flowMode, setFlowMode] = useState(() => {
    return defaultFlowMode;
  }); // 'paginated' 或 'scrolled'
  const [annotations, setAnnotations] = useState([]); // 存储所有标注（用于UI显示）
  const [showToolbar, setShowToolbar] = useState(false);
  const [toolbarPosition, setToolbarPosition] = useState({ x: 0, y: 0 });
  const [selectedText, setSelectedText] = useState(null); // 当前选中的文本信息
  const [selectedAnnotation, setSelectedAnnotation] = useState(null); // 当前选中的已有标注
  const [showNoteDialog, setShowNoteDialog] = useState(false); // 是否显示注释对话框
  const [noteDialogMode, setNoteDialogMode] = useState('add'); // 'add' 或 'edit'
  const [editingNote, setEditingNote] = useState(null); // 正在编辑的注释
  const [showFloatingMenu, setShowFloatingMenu] = useState(false); // 是否显示浮动菜单
  const [showAppearancePanel, setShowAppearancePanel] = useState(false); // 是否显示外观面板
  const [showToast, setShowToast] = useState(false); // 是否显示 Toast 提示
  const [toastMessage, setToastMessage] = useState(''); // Toast 消息内容
  const [showAppearanceDialog, setShowAppearanceDialog] = useState(false); // 是否显示外观设置对话框
  const [showNavigationPanel, setShowNavigationPanel] = useState(false); // 是否显示导航面板
  const [toc, setToc] = useState([]); // 目录数据
  const [images, setImages] = useState([]); // 图片数据
  const [searchResults, setSearchResults] = useState([]); // 搜索结果
  const [isSearching, setIsSearching] = useState(false); // 是否正在搜索
  const searchHighlightCfiRef = useRef(null); // 当前搜索高亮的 CFI

  // 使用外观设置 store
  const { appearance, saveAppearance } = useReaderAppearance();

  // 使用 ref 存储 appearance，确保滚动监控逻辑能访问最新的状态
  const appearanceRef = useRef(appearance);

  // 同步更新 appearanceRef
  useEffect(() => {
    appearanceRef.current = appearance;
  }, [appearance]);

  // 添加书签处理函数
  const handleAddBookmark = useCallback(() => {
    if (!renditionRef.current || !onAddBookmark) return;

    const currentLocation = renditionRef.current.currentLocation();
    if (!currentLocation || !currentLocation.start) return;

    // 获取当前位置的文本作为书签标题
    const cfi = currentLocation.start.cfi;
    let titleText = '';

    try {
      const range = renditionRef.current.getRange(cfi);
      if (range) {
        // 获取当前位置附近的文本（最多50个字符）
        titleText = range.startContainer.textContent?.substring(0, 50).trim() || '';
        if (titleText.length === 50) {
          titleText += '...';
        }
      }
    } catch (err) {
      console.warn('Failed to get text for bookmark:', err);
      titleText = `书签 - 进度 ${readingProgress}%`;
    }

    const bookmarkData = {
      fileUrl: `file-${fileId}`,
      fileName: fileName,
      title: titleText || `书签 - 进度 ${readingProgress}%`,
      cfi: cfi,
      progress: readingProgress,
    };

    onAddBookmark(bookmarkData);
    setShowFloatingMenu(false); // 添加书签后关闭菜单

    // 显示成功提示
    setToastMessage('书签已添加');
    setShowToast(true);
  }, [fileId, fileName, readingProgress, onAddBookmark]);

  // 切换浮动菜单
  const toggleFloatingMenu = useCallback(() => {
    // 如果外观面板正在显示，关闭外观面板
    if (showAppearancePanel) {
      setShowAppearancePanel(false);
    } else if (showNavigationPanel) {
      // 如果导航面板正在显示，关闭导航面板并清除搜索高亮
      if (renditionRef.current && searchHighlightCfiRef.current) {
        try {
          renditionRef.current.annotations.remove(searchHighlightCfiRef.current, 'highlight');
          searchHighlightCfiRef.current = null;
          console.log('已清除搜索高亮');
        } catch (err) {
          console.warn('清除搜索高亮失败:', err);
        }
      }
      setShowNavigationPanel(false);
    } else {
      // 否则切换菜单
      setShowFloatingMenu(prev => !prev);
    }
  }, [showAppearancePanel, showNavigationPanel]);

  // 处理导航面板标签切换
  const handleNavigationTabChange = useCallback((tab) => {
    // 如果切换到非搜索标签页，清除搜索高亮
    if (tab !== 'search' && renditionRef.current && searchHighlightCfiRef.current) {
      try {
        renditionRef.current.annotations.remove(searchHighlightCfiRef.current, 'highlight');
        searchHighlightCfiRef.current = null;
        console.log('已清除搜索高亮 (标签切换)');
      } catch (err) {
        console.warn('清除搜索高亮失败:', err);
      }
    }
  }, []);

  // 处理TOC项点击
  const handleTocItemClick = useCallback((item) => {
    if (!renditionRef.current || !item.href) return;

    // 设置导航标志，禁用滚动修正
    isNavigatingRef.current = true;
    console.log('🔒 禁用滚动修正(目录), isNavigatingRef.current =', isNavigatingRef.current);

    renditionRef.current.display(item.href).then(() => {
      console.log('Successfully navigated to TOC item');

      // 滚动模式下，延迟恢复滚动修正
      if (flowMode === 'scrolled') {
        setTimeout(() => {
          isNavigatingRef.current = false;
          console.log('🔓 恢复滚动修正(目录), isNavigatingRef.current =', isNavigatingRef.current);
        }, 1500);
      } else {
        // paginated模式立即恢复
        setTimeout(() => {
          isNavigatingRef.current = false;
          console.log('🔓 恢复滚动修正(目录), isNavigatingRef.current =', isNavigatingRef.current);
        }, 500);
      }
    }).catch(err => {
      console.error('Failed to navigate to TOC item:', err);
      isNavigatingRef.current = false;
      console.log('🔓 恢复滚动修正(目录-错误), isNavigatingRef.current =', isNavigatingRef.current);
    });
  }, [flowMode]);

  // 处理标注点击（跳转到标注位置）
  const handleNavigationAnnotationClick = useCallback((annotation) => {
    console.log('Navigation annotation clicked:', annotation);

    if (!renditionRef.current) {
      console.warn('renditionRef is null');
      return;
    }

    if (!annotation.cfiRange) {
      console.warn('annotation.cfiRange is missing:', annotation);
      return;
    }

    // 设置导航标志，禁用滚动修正
    isNavigatingRef.current = true;
    console.log('🔒 禁用滚动修正, isNavigatingRef.current =', isNavigatingRef.current);

    // 从 CFI range 中提取基础 CFI
    let cfiBase = annotation.cfiRange;
    if (annotation.cfiRange.includes(',')) {
      const match = annotation.cfiRange.match(/epubcfi\(([^)]+)\)/);
      if (match) {
        const parts = match[1].split(',');
        cfiBase = `epubcfi(${parts[0]})`;
      }
    }

    console.log('Displaying cfiRange:', cfiBase);
    renditionRef.current.display(cfiBase).then(() => {
      console.log('Successfully navigated to annotation');

      // 滚动模式下，等待渲染完成后直接滚动容器
      if (flowMode === 'scrolled') {
        setTimeout(() => {
          // 直接滚动到目标章节的顶部即可，不需要精确定位（避免CFI range错误）
          console.log('Navigation complete, 等待内容稳定...');

          // 延迟恢复滚动修正
          setTimeout(() => {
            isNavigatingRef.current = false;
            console.log('🔓 恢复滚动修正, isNavigatingRef.current =', isNavigatingRef.current);
          }, 1500);
        }, 300);
      } else {
        // paginated模式立即恢复
        setTimeout(() => {
          isNavigatingRef.current = false;
          console.log('🔓 恢复滚动修正, isNavigatingRef.current =', isNavigatingRef.current);
        }, 500);
      }
    }).catch(err => {
      console.error('Failed to navigate to annotation:', err);
      isNavigatingRef.current = false;
      console.log('🔓 恢复滚动修正(错误), isNavigatingRef.current =', isNavigatingRef.current);
    });
  }, [flowMode]);

  // 处理图片点击 - 跳转到图片位置
  const handleImageClick = useCallback((image) => {
    console.log('Image clicked:', image);
    if (!renditionRef.current) return;

    // 优先使用 CFI 进行精确跳转，如果没有 CFI 则使用章节 href
    const target = image.cfi || image.href;
    if (!target) return;

    // 设置导航标志，禁用滚动修正
    isNavigatingRef.current = true;
    console.log('🔒 禁用滚动修正(图片), isNavigatingRef.current =', isNavigatingRef.current);

    console.log('Navigating to:', target);
    renditionRef.current.display(target).then(() => {
      console.log('Successfully navigated to image');

      // 滚动模式下，延迟恢复滚动修正
      if (flowMode === 'scrolled') {
        setTimeout(() => {
          isNavigatingRef.current = false;
          console.log('🔓 恢复滚动修正(图片), isNavigatingRef.current =', isNavigatingRef.current);
        }, 1500);
      } else {
        // paginated模式立即恢复
        setTimeout(() => {
          isNavigatingRef.current = false;
          console.log('🔓 恢复滚动修正(图片), isNavigatingRef.current =', isNavigatingRef.current);
        }, 500);
      }
    }).catch(err => {
      console.error('Failed to navigate to image:', err);
      isNavigatingRef.current = false;
      console.log('🔓 恢复滚动修正(图片-错误), isNavigatingRef.current =', isNavigatingRef.current);
    });
  }, [flowMode]);

  // 处理搜索
  const handleSearch = useCallback(async (query) => {
    if (!query || !bookRef.current) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    console.log('开始搜索:', query);

    try {
      const results = [];
      const spine = bookRef.current.spine;

      console.log('spine.spineItems 数量:', spine.spineItems.length);

      // 遍历所有章节进行搜索
      for (const item of spine.spineItems) {
        try {
          // 使用 Section 的 load 方法加载章节内容并获取文本
          await item.load(bookRef.current.load.bind(bookRef.current));

          // 使用 item.find 方法查找匹配项，这会返回精确的 CFI Range
          const searchResults = await item.find(query);

          console.log(`章节 ${item.index} (${item.href}):`, searchResults.length, '个匹配');

          // 处理每个搜索结果
          for (const searchResult of searchResults) {
            try {
              // 提取摘录文本和上下文
              const excerpt = searchResult.excerpt || '';

              // 如果没有摘录，尝试从 cfi 范围提取文本
              let context = excerpt;
              if (!context && item.document) {
                // 从文档中提取更多上下文
                const range = searchResult.cfi ? item.contents.range(searchResult.cfi) : null;
                if (range) {
                  const startOffset = Math.max(0, range.startOffset - 50);
                  const endOffset = Math.min(range.endContainer.textContent.length, range.endOffset + 50);
                  const parentText = range.startContainer.textContent || range.endContainer.textContent || '';
                  context = parentText.substring(startOffset, endOffset);

                  if (startOffset > 0) context = '...' + context;
                  if (endOffset < parentText.length) context = context + '...';
                }
              }

              // 计算高亮位置
              const lowerContext = context.toLowerCase();
              const lowerQuery = query.toLowerCase();
              const matchIndex = lowerContext.indexOf(lowerQuery);

              let highlightStart = 0;
              let highlightEnd = context.length;
              if (matchIndex !== -1) {
                highlightStart = matchIndex;
                highlightEnd = matchIndex + query.length;
              }

              // 从 TOC 中查找对应的章节标题
              let chapterTitle = item.href.split('/').pop().replace(/\.[^.]+$/, '');

              // 尝试从 TOC 中找到匹配的章节
              const findTocTitle = (tocItems, href) => {
                for (const tocItem of tocItems) {
                  if (tocItem.href) {
                    // 移除 TOC href 中的锚点部分
                    const tocHref = tocItem.href.split('#')[0];
                    const itemHref = href.split('#')[0];

                    // 比较基础路径，支持不同的匹配方式
                    if (tocHref === itemHref ||
                        itemHref.endsWith('/' + tocHref) ||
                        tocHref.endsWith('/' + itemHref) ||
                        itemHref.includes(tocHref)) {
                      return tocItem.label;
                    }
                  }
                  // 递归搜索子项
                  if (tocItem.subitems && tocItem.subitems.length > 0) {
                    const found = findTocTitle(tocItem.subitems, href);
                    if (found) return found;
                  }
                }
                return null;
              };

              const tocTitle = findTocTitle(toc, item.href);
              if (tocTitle) {
                chapterTitle = tocTitle;
              }

              results.push({
                cfi: searchResult.cfi, // 使用精确的 CFI Range
                href: item.href,
                excerpt: context || excerpt || query,
                highlightStart,
                highlightEnd,
                chapter: item.index,
                chapterTitle,
                query: query // 保存查询词用于高亮
              });
            } catch (excerptErr) {
              console.warn('处理搜索结果失败:', excerptErr);
            }
          }

          // 卸载文档以释放内存
          item.unload();
        } catch (err) {
          console.warn('搜索章节失败:', item.href, err);
        }
      }

      console.log(`搜索完成，找到 ${results.length} 个结果`);
      setSearchResults(results);
    } catch (err) {
      console.error('搜索失败:', err);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  // 处理搜索结果点击
  const handleSearchResultClick = useCallback((result) => {
    if (!renditionRef.current) return;

    console.log('跳转到搜索结果:', result);

    // 设置导航标志，禁用滚动修正
    isNavigatingRef.current = true;
    console.log('🔒 禁用滚动修正(搜索), isNavigatingRef.current =', isNavigatingRef.current);

    // 清除之前的搜索高亮
    if (searchHighlightCfiRef.current) {
      try {
        renditionRef.current.annotations.remove(searchHighlightCfiRef.current, 'highlight');
        searchHighlightCfiRef.current = null;
      } catch (err) {
        console.warn('清除之前的搜索高亮失败:', err);
      }
    }

    // 使用 CFI 跳转到精确位置
    const targetCfi = result.cfi || result.href;
    renditionRef.current.display(targetCfi).then(() => {
      console.log('Successfully navigated to search result');

      // 跳转后添加高亮
      if (result.cfi && result.query) {
        try {
          renditionRef.current.annotations.highlight(
            result.cfi,
            {},
            (e) => {
              console.log('点击搜索高亮:', e);
            },
            'search-highlight',
            {
              fill: 'rgba(255, 140, 0, 0.6)', // 亮橙色背景
              'fill-opacity': '0.6',
              'mix-blend-mode': 'multiply'
            }
          );
          // 保存高亮的 CFI，用于之后清除
          searchHighlightCfiRef.current = result.cfi;
          console.log('已添加搜索高亮:', result.cfi);
        } catch (err) {
          console.warn('添加搜索高亮失败:', err);
        }
      }

      // 滚动模式下，延迟恢复滚动修正
      if (flowMode === 'scrolled') {
        setTimeout(() => {
          isNavigatingRef.current = false;
          console.log('🔓 恢复滚动修正(搜索), isNavigatingRef.current =', isNavigatingRef.current);
        }, 1500);
      } else {
        // paginated模式立即恢复
        setTimeout(() => {
          isNavigatingRef.current = false;
          console.log('🔓 恢复滚动修正(搜索), isNavigatingRef.current =', isNavigatingRef.current);
        }, 500);
      }
    }).catch(err => {
      console.error('Failed to navigate to search result:', err);
      isNavigatingRef.current = false;
      console.log('🔓 恢复滚动修正(搜索-错误), isNavigatingRef.current =', isNavigatingRef.current);
    });
  }, [flowMode]);

  // 从 EPUB 中提取所有图片
  const extractImages = useCallback(async (book) => {
    if (!book) return;

    try {
      console.log('开始提取图片...');
      const extractedImages = [];

      // 等待 manifest 加载完成
      await book.loaded.resources;

      const manifest = book.packaging.manifest;
      console.log('Manifest 加载完成，资源数:', Object.keys(manifest).length);

      // 获取 archive 中的文件列表
      const archiveFiles = Object.keys(book.archive.zip.files);
      console.log('Archive 中的文件数:', archiveFiles.length);
      console.log('Archive 文件示例:', archiveFiles.slice(0, 10));

      // 找出所有图片文件（用于调试）
      const imageFilesInArchive = archiveFiles.filter(f =>
        /\.(jpg|jpeg|png|gif|svg|webp)$/i.test(f)
      );
      console.log(`Archive 中的图片文件数: ${imageFilesInArchive.length}`);
      console.log('图片文件示例:', imageFilesInArchive.slice(0, 5));

      // 直接从 manifest 中找到所有图片资源
      const imageItems = Object.values(manifest).filter(item => {
        const mediaType = item['media-type'] || item.type || '';
        return mediaType.startsWith('image/');
      });

      console.log(`在 manifest 中找到 ${imageItems.length} 个图片资源`);

      // 遍历所有章节，查找包含图片的章节，并生成 CFI
      const spine = book.spine;
      const imageToDataMap = new Map(); // 图片文件名 -> { href, cfi }

      for (const item of spine.spineItems) {
        try {
          await item.load(book.load.bind(book));

          if (item.document) {
            const images = item.document.querySelectorAll('img');
            images.forEach((img, index) => {
              const src = img.getAttribute('src');
              if (src) {
                // 提取图片文件名
                const imgFileName = src.split('/').pop();

                try {
                  // 尝试多种方法生成 CFI
                  let cfi = null;

                  // 方法1: 使用 cfiFromElement (如果可用)
                  if (typeof item.cfiFromElement === 'function') {
                    cfi = item.cfiFromElement(img);
                    console.log(`图片 ${imgFileName} CFI (方法1-cfiFromElement):`, cfi);
                  }

                  // 方法2: 使用 range
                  if (!cfi) {
                    const range = item.document.createRange();
                    range.selectNode(img);
                    cfi = item.cfiFromRange(range);
                    console.log(`图片 ${imgFileName} CFI (方法2-cfiFromRange):`, cfi);
                  }

                  // 构建完整的 CFI (包含 spine 位置)
                  if (cfi && book.spine) {
                    const spineIndex = book.spine.spineItems.indexOf(item);
                    if (spineIndex !== -1) {
                      // 如果 CFI 不包含完整路径，添加 spine 索引
                      if (!cfi.startsWith('epubcfi(/6/')) {
                        const fullCfi = `epubcfi(/6/${(spineIndex + 1) * 2}!${cfi.replace('epubcfi(', '').replace(')', '')})`;
                        console.log(`图片 ${imgFileName} 完整 CFI:`, fullCfi);
                        cfi = fullCfi;
                      }
                    }
                  }

                  imageToDataMap.set(imgFileName, {
                    href: item.href,
                    cfi: cfi
                  });

                  console.log(`✅ 图片 ${imgFileName} 映射完成 - href: ${item.href}, cfi: ${cfi}`);
                } catch (cfiErr) {
                  console.warn(`生成图片 ${imgFileName} 的 CFI 失败:`, cfiErr);
                  // 如果 CFI 生成失败，至少保存章节 href
                  imageToDataMap.set(imgFileName, {
                    href: item.href,
                    cfi: null
                  });
                }
              }
            });
          }

          item.unload();
        } catch (err) {
          console.warn('加载章节失败:', item.href, err);
        }
      }

      console.log('图片到位置的映射:', imageToDataMap);

      // 提取每个图片
      for (const imgItem of imageItems) {
        try {
          console.log(`处理图片: manifest href = "${imgItem.href}"`);

          // 从 manifest href 中获取文件名
          const fileName = imgItem.href.split('/').pop();
          console.log(`  文件名: "${fileName}"`);

          // 在 archive 中查找匹配的文件
          // 方法1: 完全匹配
          let matchingFile = archiveFiles.find(f => f === imgItem.href);

          // 方法2: 文件名匹配（不含路径）
          if (!matchingFile) {
            matchingFile = archiveFiles.find(f => {
              const archiveFileName = f.split('/').pop();
              return archiveFileName === fileName;
            });
          }

          // 方法3: 尾部匹配
          if (!matchingFile) {
            matchingFile = archiveFiles.find(f => f.endsWith('/' + fileName));
          }

          console.log(`  匹配到的文件: "${matchingFile}"`);

          if (!matchingFile) {
            console.warn(`  ❌ 未找到匹配的文件`);
            continue;
          }

          // 直接从 zip 文件中获取数据并创建 blob URL
          const zipFile = book.archive.zip.files[matchingFile];
          if (!zipFile) {
            console.warn(`  ❌ ZIP 文件不存在: ${matchingFile}`);
            continue;
          }

          // 获取文件数据
          const blob = await zipFile.async('blob');
          const imgUrl = URL.createObjectURL(blob);
          const caption = fileName.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');

          // 查找包含此图片的章节和 CFI
          const imageData = imageToDataMap.get(fileName);
          const chapterHref = imageData?.href || imgItem.href;
          const imageCfi = imageData?.cfi;

          extractedImages.push({
            src: imgUrl,
            alt: fileName,
            caption: caption,
            href: chapterHref, // 章节 href（作为后备）
            cfi: imageCfi // 图片的精确 CFI 位置
          });

          console.log(`  ✅ 成功提取，章节: ${chapterHref}, CFI: ${imageCfi || '无'}`);
        } catch (err) {
          console.warn('  ❌ 提取失败:', err.message);
        }
      }

      console.log(`成功提取 ${extractedImages.length} 张图片`);
      setImages(extractedImages);
    } catch (err) {
      console.error('提取图片失败:', err);
    }
  }, []);

  // 当设置中的默认阅读模式改变时，更新当前阅读模式
  useEffect(() => {
    setFlowMode(defaultFlowMode);
  }, [defaultFlowMode]);

  // 处理文本选择（添加新标注）
  const handleTextSelection = useCallback((cfiRange, contents) => {
    if (!cfiRange || !contents) {
      return;
    }

    const selection = contents.window.getSelection();
    if (!selection || selection.isCollapsed) {
      return;
    }

    const range = selection.getRangeAt(0);
    const text = selection.toString();

    // 获取选中文本的位置 - 需要考虑 iframe 的位置
    const rect = range.getBoundingClientRect();
    const iframe = contents.document.defaultView.frameElement;
    const iframeRect = iframe?.getBoundingClientRect();
    const viewerRect = viewerRef.current?.getBoundingClientRect();

    if (rect && iframeRect && viewerRect) {
      const position = {
        x: iframeRect.left - viewerRect.left + rect.left + rect.width / 2,
        y: iframeRect.top - viewerRect.top + rect.top - 50 // 工具栏显示在选中文本上方
      };

      // 先隐藏工具栏
      setShowToolbar(false);
      // 短暂延迟后重新显示，触发渐入动画效果
      setTimeout(() => {
        setToolbarPosition(position);
        setSelectedText({
          text: text,
          cfiRange: cfiRange,
          range: range
        });

        // 清空已选中的标注（因为这是新选择的文本）
        setSelectedAnnotation(null);

        setShowToolbar(true);
      }, 50);
    }
  }, []);

  // 处理标注点击的回调函数
  const handleAnnotationClick = useCallback((annotation) => {
    return (e) => {
      console.log('Annotation clicked!', annotation);

      // 阻止事件冒泡和默认行为
      e.stopPropagation();
      e.preventDefault();

      // 获取点击元素的位置
      const target = e.target;
      const rect = target.getBoundingClientRect();

      const contents = renditionRef.current?.getContents()[0];
      if (!contents) return;

      const iframe = contents.window.frameElement;
      const iframeRect = iframe?.getBoundingClientRect();
      const viewerRect = viewerRef.current?.getBoundingClientRect();

      if (iframeRect && viewerRect) {
        // 计算相对于viewer容器的位置,需要加上iframe的偏移
        const position = {
          x: iframeRect.left - viewerRect.left + rect.left + rect.width / 2,
          y: iframeRect.top - viewerRect.top + rect.top - 50 // 工具栏显示在标注上方
        };

        console.log('Click position:', { rect, iframeRect, viewerRect, position });

        // 使用 setTimeout 延迟设置状态，确保在 rendition.on('click') 之后执行
        setTimeout(() => {
          // 先隐藏工具栏
          setShowToolbar(false);
          // 短暂延迟后重新显示，触发渐入动画效果
          setTimeout(() => {
            setToolbarPosition(position);
            setSelectedAnnotation(annotation);
            setSelectedText(null);
            setShowToolbar(true);
            console.log('Toolbar visible for annotation:', annotation.id);
          }, 50); // 快速切换，与编辑工具栏一致
        }, 50); // 延迟50ms，大于 rendition click handler 的 10ms
      }
    };
  }, []);

  // 使用 ref 保存 handleAnnotationClick 避免依赖链
  const handleAnnotationClickRef = useRef(handleAnnotationClick);
  useEffect(() => {
    handleAnnotationClickRef.current = handleAnnotationClick;
  }, [handleAnnotationClick]);

  // 渲染自定义标注到DOM
  const renderCustomAnnotation = useCallback((annotation) => {
    if (!renditionRef.current) {
      console.log('renderCustomAnnotation: No rendition');
      return;
    }

    // 获取当前标注的实际颜色值
    const actualColor = getColorValue(annotation);

    // 获取所有内容区域，确保在所有可见页面渲染标注
    const allContents = renditionRef.current.getContents();
    if (!allContents || allContents.length === 0) {
      console.log('renderCustomAnnotation: No contents');
      return;
    }

    // 遍历所有内容区域
    allContents.forEach(contents => {
      if (!contents || !contents.document) return;

      try {
        const range = renditionRef.current.getRange(annotation.cfiRange);
        if (!range) {
          // CFI不在当前页面，跳过
          console.debug(`Annotation ${annotation.id} not in current page`);
          return;
        }

        // 检查是否已经渲染过这个标注
        const existingMarker = contents.document.querySelector(
          `[data-annotation-id="${annotation.id}"]`
        );
        if (existingMarker) {
          // 已经存在，不需要重复渲染
          console.debug(`Annotation ${annotation.id} already rendered`);
          return;
        }

        const marker = contents.document.createElement('span');
        marker.setAttribute('data-annotation-id', annotation.id);
        marker.setAttribute('data-annotation-type', annotation.type);

        if (annotation.type === 'note') {
          // 纯注释 - 使用虚线下划线
          marker.style.textDecoration = 'underline';
          marker.style.textDecorationColor = actualColor;
          marker.style.textDecorationThickness = '2px';
          marker.style.textDecorationStyle = 'dashed';
          marker.style.textUnderlineOffset = '2px';
        } else if (annotation.type === 'underline') {
          // 下划线
          if (annotation.note) {
            // 如果有注释，使用双重下划线（实线 + 虚线）
            marker.style.textDecoration = 'underline';
            marker.style.textDecorationColor = actualColor;
            marker.style.textDecorationThickness = '2px';
            marker.style.textDecorationStyle = 'solid';
            marker.style.textUnderlineOffset = '2px';

            // 添加虚线效果通过伪元素（使用 CSS 变量）
            marker.style.setProperty('--note-color', actualColor);
            marker.classList.add('has-note');
          } else {
            // 无注释时使用普通实线下划线
            marker.style.textDecoration = 'underline';
            marker.style.textDecorationColor = actualColor;
            marker.style.textDecorationThickness = '2px';
            marker.style.textUnderlineOffset = '2px';
          }
        } else {
          // 高亮 - 使用rgba颜色实现半透明背景，不影响文字
          const hexToRgba = (hex, alpha) => {
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
          };
          marker.style.backgroundColor = hexToRgba(actualColor, 0.3);

          // 如果高亮有注释，添加虚线下划线
          if (annotation.note) {
            marker.style.textDecoration = 'underline';
            marker.style.textDecorationColor = noteColor;
            marker.style.textDecorationThickness = '2px';
            marker.style.textDecorationStyle = 'dashed';
            marker.style.textUnderlineOffset = '2px';
          }
        }

        // 如果有注释内容，添加自定义 tooltip
        if (annotation.note) {
          marker.setAttribute('data-note', annotation.note);
          marker.classList.add('has-note-tooltip');

          // 确保样式已注入到当前 iframe
          const ensureTooltipStyles = () => {
            const doc = contents.document;
            if (!doc.getElementById('custom-tooltip-styles')) {
              const style = doc.createElement('style');
              style.id = 'custom-tooltip-styles';
              style.textContent = `

                .custom-note-tooltip {
                  position: fixed;
                  z-index: 10001;
                  background: rgba(255, 255, 255, 0.98);
                  backdrop-filter: blur(10px);
                  -webkit-backdrop-filter: blur(10px);
                  color: #1f2225;
                  padding: 8px 12px;
                  border-radius: 6px;
                  border: 1px solid #d1d1d6;
                  font-size: 13px;
                  line-height: 1.5;
                  max-width: 300px;
                  word-break: break-word;
                  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                  pointer-events: none;
                  animation: tooltipFadeIn 0.15s ease-out;
                }

                @keyframes tooltipFadeIn {
                  from {
                    opacity: 0;
                    transform: translateY(5px);
                  }
                  to {
                    opacity: 1;
                    transform: translateY(0);
                  }
                }

                .custom-note-tooltip.below::after {
                  content: '';
                  position: absolute;
                  top: -7px;
                  left: 50%;
                  transform: translateX(-50%);
                  width: 0;
                  height: 0;
                  border-left: 7px solid transparent;
                  border-right: 7px solid transparent;
                  border-bottom: 7px solid rgba(255, 255, 255, 0.98);
                  filter: drop-shadow(0 -1px 1px rgba(0, 0, 0, 0.1));
                }

                .custom-note-tooltip:not(.below)::after {
                  content: '';
                  position: absolute;
                  bottom: -7px;
                  left: 50%;
                  transform: translateX(-50%);
                  width: 0;
                  height: 0;
                  border-left: 7px solid transparent;
                  border-right: 7px solid transparent;
                  border-top: 7px solid rgba(255, 255, 255, 0.98);
                  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.1));
                }
              `;
              doc.head.appendChild(style);
            }
          };

          // 创建 tooltip 元素
          const createTooltip = () => {
            const tooltip = contents.document.createElement('div');
            tooltip.className = 'custom-note-tooltip';
            tooltip.textContent = annotation.note;
            return tooltip;
          };

          let tooltipElement = null;
          let showTimeout = null;

          marker.addEventListener('mouseenter', () => {
            // 确保样式已注入
            ensureTooltipStyles();

            // 快速显示（200ms 延迟）
            showTimeout = setTimeout(() => {
              tooltipElement = createTooltip();
              contents.document.body.appendChild(tooltipElement);

              const markerRect = marker.getBoundingClientRect();
              const tooltipRect = tooltipElement.getBoundingClientRect();

              // 计算位置（标注上方居中）
              let left = markerRect.left + markerRect.width / 2 - tooltipRect.width / 2;
              let top = markerRect.top - tooltipRect.height - 10;

              // 确保不超出视口
              const padding = 10;
              if (left < padding) left = padding;
              if (left + tooltipRect.width > window.innerWidth - padding) {
                left = window.innerWidth - tooltipRect.width - padding;
              }
              if (top < padding) {
                // 如果上方空间不够，显示在下方
                top = markerRect.bottom + 10;
                tooltipElement.classList.add('below');
              }

              tooltipElement.style.left = `${left}px`;
              tooltipElement.style.top = `${top}px`;
            }, 200);
          });

          marker.addEventListener('mouseleave', () => {
            if (showTimeout) {
              clearTimeout(showTimeout);
              showTimeout = null;
            }
            if (tooltipElement && tooltipElement.parentNode) {
              tooltipElement.parentNode.removeChild(tooltipElement);
              tooltipElement = null;
            }
          });
        }

        marker.style.cursor = 'pointer';
        marker.classList.add('custom-annotation');

        // 使用 ref 中的最新版本
        marker.addEventListener('click', handleAnnotationClickRef.current(annotation));

        range.surroundContents(marker);
        console.debug(`Successfully rendered annotation ${annotation.id}`);
      } catch (err) {
        // CFI 可能因为 DOM 结构变化而失效
        console.warn(`Failed to render annotation ${annotation.id}:`, err.message, 'CFI:', annotation.cfiRange);
      }
    });
  }, [getColorValue, noteColor, flowMode]);

  // 使用 ref 保存 renderCustomAnnotation 避免依赖
  const renderCustomAnnotationRef = useRef(renderCustomAnnotation);
  useEffect(() => {
    renderCustomAnnotationRef.current = renderCustomAnnotation;
  }, [renderCustomAnnotation]);

  // 使用 ref 保存 onAnnotationsChange 避免依赖
  const onAnnotationsChangeRef = useRef(onAnnotationsChange);
  useEffect(() => {
    onAnnotationsChangeRef.current = onAnnotationsChange;
  }, [onAnnotationsChange]);

  // 添加标注
  const addAnnotation = useCallback((type, colorId) => {
    if (!selectedText || !renditionRef.current) return;

    const annotation = {
      id: Date.now(),
      type,
      colorId, // 保存颜色ID而不是颜色值
      text: selectedText.text,
      cfiRange: selectedText.cfiRange,
      createdAt: new Date().toISOString()
    };

    // 添加到标注列表
    annotationsRef.current = [...annotationsRef.current, annotation];
    const newAnnotations = [...annotationsRef.current];
    setAnnotations(newAnnotations);

    console.log('Adding annotation:', annotation);

    // 通知父组件标注已更新（传递 fileId）
    if (onAnnotationsChangeRef.current) {
      onAnnotationsChangeRef.current(newAnnotations, `file-${fileId}`);
    }

    // 渲染自定义标注
    renderCustomAnnotationRef.current(annotation);

    setShowToolbar(false);
    setSelectedText(null);
  }, [selectedText]);

  // 打开添加注释对话框
  const openAddNoteDialog = useCallback(() => {
    setNoteDialogMode('add');
    setEditingNote(null);
    setShowNoteDialog(true);
  }, []);

  // 打开编辑注释对话框
  const openEditNoteDialog = useCallback(() => {
    if (selectedAnnotation && selectedAnnotation.note) {
      setNoteDialogMode('edit');
      setEditingNote(selectedAnnotation);
      setShowNoteDialog(true);
    }
  }, [selectedAnnotation]);

  // 添加注释（从选中文本）
  const addNote = useCallback((noteText) => {
    if (!selectedText || !renditionRef.current) return;

    const annotation = {
      id: Date.now(),
      type: 'note',
      colorId: 'note', // 使用固定的colorId
      text: selectedText.text,
      note: noteText,
      cfiRange: selectedText.cfiRange,
      createdAt: new Date().toISOString()
    };

    // 添加到标注列表
    annotationsRef.current = [...annotationsRef.current, annotation];
    const newAnnotations = [...annotationsRef.current];
    setAnnotations(newAnnotations);

    console.log('Adding note:', annotation);

    // 通知父组件标注已更新（传递 fileId）
    if (onAnnotationsChangeRef.current) {
      onAnnotationsChangeRef.current(newAnnotations, `file-${fileId}`);
    }

    // 渲染自定义标注
    renderCustomAnnotationRef.current(annotation);

    setShowNoteDialog(false);
    setShowToolbar(false);
    setSelectedText(null);
  }, [selectedText, fileId, noteColor]);

  // 为已有标注添加注释
  const addNoteToAnnotation = useCallback((noteText) => {
    if (!selectedAnnotation || !renditionRef.current) return;

    // 找到标注并添加注释
    const annotationIndex = annotationsRef.current.findIndex(a => a.id === selectedAnnotation.id);
    if (annotationIndex === -1) return;

    const updatedAnnotation = {
      ...annotationsRef.current[annotationIndex],
      note: noteText
    };

    annotationsRef.current[annotationIndex] = updatedAnnotation;
    const newAnnotations = [...annotationsRef.current];
    setAnnotations(newAnnotations);

    console.log('Note added to annotation:', updatedAnnotation);

    // 通知父组件标注已更新
    if (onAnnotationsChangeRef.current) {
      onAnnotationsChangeRef.current(newAnnotations, `file-${fileId}`);
    }

    // 重新渲染标注
    const contents = renditionRef.current.getContents()[0];
    if (contents) {
      const marker = contents.document.querySelector(`[data-annotation-id="${selectedAnnotation.id}"]`);
      if (marker) {
        marker.parentNode.removeChild(marker);
      }
    }
    renderCustomAnnotationRef.current(updatedAnnotation);

    setShowNoteDialog(false);
    setShowToolbar(false);
    setSelectedAnnotation(null);
  }, [selectedAnnotation, fileId]);

  // 更新注释
  const updateNote = useCallback((noteText) => {
    if (!editingNote || !renditionRef.current) return;

    const annotationIndex = annotationsRef.current.findIndex(a => a.id === editingNote.id);
    if (annotationIndex === -1) return;

    const updatedAnnotation = {
      ...annotationsRef.current[annotationIndex],
      note: noteText
    };

    annotationsRef.current[annotationIndex] = updatedAnnotation;
    const newAnnotations = [...annotationsRef.current];
    setAnnotations(newAnnotations);

    console.log('Note updated:', updatedAnnotation);

    // 通知父组件标注已更新
    if (onAnnotationsChangeRef.current) {
      onAnnotationsChangeRef.current(newAnnotations, `file-${fileId}`);
    }

    // 重新渲染标注
    const contents = renditionRef.current.getContents()[0];
    if (contents) {
      const marker = contents.document.querySelector(`[data-annotation-id="${editingNote.id}"]`);
      if (marker) {
        marker.parentNode.removeChild(marker);
      }
    }
    renderCustomAnnotationRef.current(updatedAnnotation);

    setShowNoteDialog(false);
    setShowToolbar(false);
    setEditingNote(null);
    setSelectedAnnotation(null);
  }, [editingNote, fileId]);

  // 处理注释对话框确认
  const handleNoteConfirm = useCallback((noteText) => {
    if (noteDialogMode === 'edit') {
      updateNote(noteText);
    } else if (selectedAnnotation) {
      // 为已有标注添加注释
      addNoteToAnnotation(noteText);
    } else {
      // 添加新注释
      addNote(noteText);
    }
  }, [noteDialogMode, selectedAnnotation, updateNote, addNoteToAnnotation, addNote]);

  // 移除标注（包括所有关联的注释）
  const removeAnnotation = useCallback((annotationId) => {
    const annotation = annotationsRef.current.find(a => a.id === annotationId);
    if (!annotation || !renditionRef.current) return;

    // 从DOM中移除自定义标注
    const contents = renditionRef.current.getContents()[0];
    if (contents) {
      const marker = contents.document.querySelector(`[data-annotation-id="${annotationId}"]`);
      if (marker) {
        // 将marker的内容替换为纯文本
        const parent = marker.parentNode;
        while (marker.firstChild) {
          parent.insertBefore(marker.firstChild, marker);
        }
        parent.removeChild(marker);
        console.log('Custom annotation removed from DOM:', annotationId);
      }
    }

    // 从列表中移除
    annotationsRef.current = annotationsRef.current.filter(a => a.id !== annotationId);
    const newAnnotations = [...annotationsRef.current];
    setAnnotations(newAnnotations);

    // 通知父组件标注已更新（传递 fileId）
    if (onAnnotationsChangeRef.current) {
      onAnnotationsChangeRef.current(newAnnotations, `file-${fileId}`);
    }

    // 隐藏工具栏
    setShowToolbar(false);
    setSelectedAnnotation(null);
  }, [fileId]);

  useEffect(() => {
    // 需要 fileData 和 fileId 才能加载
    if (!fileData || !fileId) return;

    setLoading(true);
    setError(null);

    // 清理之前的资源
    if (renditionRef.current) {
      renditionRef.current.destroy();
      renditionRef.current = null;
    }
    if (bookRef.current) {
      bookRef.current.destroy();
      bookRef.current = null;
    }

    // 清空当前标注
    annotationsRef.current = [];
    setAnnotations([]);

    let isMounted = true;

    const loadBook = async () => {
      try {
        console.log('开始加载EPUB, 文件ID:', fileId, '模式:', flowMode, 'initialCfi:', initialCfi);

        // 从数据库加载该文件的标注
        const fileUrl = `file-${fileId}`;
        try {
          const savedAnnotations = await annotationDB.getAnnotationsByFile(fileUrl);
          if (isMounted && savedAnnotations.length > 0) {
            annotationsRef.current = savedAnnotations;
            setAnnotations(savedAnnotations);
            console.log('Loaded annotations from database:', savedAnnotations.length, savedAnnotations);
          } else {
            console.log('No annotations found for file:', fileUrl);
          }
        } catch (dbError) {
          console.error('Failed to load annotations from database:', dbError);
        }

        // 使用传入的 fileData (ArrayBuffer)
        const arrayBuffer = fileData;
        console.log('文件已加载，大小:', arrayBuffer.byteLength);

        // 创建book实例，传入ArrayBuffer
        const book = ePub(arrayBuffer);
        bookRef.current = book;
        console.log('Book实例已创建');

        // 等待book准备好
        await book.ready;
        console.log('Book已准备好');

        // 加载目录
        try {
          const navigation = await book.loaded.navigation;
          if (navigation && navigation.toc) {
            setToc(navigation.toc);
            console.log('TOC loaded:', navigation.toc);
          }
        } catch (tocError) {
          console.error('Failed to load TOC:', tocError);
        }

        // 异步提取图片，不阻塞界面渲染
        extractImages(book).catch(err => {
          console.error('图片提取失败:', err);
        });

        // 异步生成 locations，不阻塞界面渲染
        book.locations.generate(1024).then(() => {
          console.log('Locations已生成，总数:', book.locations.total);
          // locations生成完成后，如果rendition已渲染，立即更新百分比
          if (renditionRef.current) {
            const currentLocation = renditionRef.current.currentLocation();
            if (currentLocation && currentLocation.start && currentLocation.start.cfi) {
              try {
                const percentage = book.locations.percentageFromCfi(currentLocation.start.cfi);
                const progress = Math.round(percentage * 100);
                setReadingProgress(progress);
                console.log('Locations生成完成，立即更新百分比:', progress, '%');
              } catch (err) {
                console.warn('计算百分比失败:', err);
              }
            }
          }
        }).catch((locError) => {
          console.warn('生成locations失败:', locError);
        });

        if (!isMounted || !viewerRef.current) return;

        // 获取容器尺寸
        const container = viewerRef.current;
        const rect = container.getBoundingClientRect();
        const width = rect.width || container.offsetWidth;
        const height = rect.height || container.offsetHeight;

        console.log('容器尺寸:', width, height);

        // 使用实际尺寸或默认值
        const finalWidth = width > 0 ? width : 800;
        const finalHeight = height > 0 ? height : 600;

        console.log('最终尺寸:', finalWidth, finalHeight);

        // 渲染到容器，根据模式设置flow参数
        const rendition = book.renderTo(container, {
          width: finalWidth,
          height: flowMode === 'scrolled' ? '100%' : finalHeight,
          spread: appearanceRef.current.viewMode === 'double' ? 'auto' : 'none',
          flow: flowMode === 'scrolled' ? 'scrolled-doc' : 'paginated',
          manager: flowMode === 'scrolled' ? 'continuous' : 'default',
          allowScriptedContent: true
        });

        console.log('Rendition已创建, 模式:', flowMode);
        renditionRef.current = rendition;

        // 优先使用 initialCfi（如果存在），否则恢复上次阅读位置
        let startLocation = null;
        const currentInitialCfi = initialCfiRef.current;
        if (currentInitialCfi) {
          // 从 CFI range 中提取基础 CFI
          let cfiBase = currentInitialCfi;
          if (currentInitialCfi.includes(',')) {
            const match = currentInitialCfi.match(/epubcfi\(([^)]+)\)/);
            if (match) {
              const parts = match[1].split(',');
              cfiBase = `epubcfi(${parts[0]})`;
            }
          }
          startLocation = cfiBase;
          console.log('Jumping to annotation position:', {
            original: currentInitialCfi,
            base: cfiBase
          });
        } else {
          // 恢复上次阅读位置
          try {
            const savedProgress = await annotationDB.getReadingProgress(fileUrl);
            if (savedProgress && savedProgress.cfiPosition) {
              startLocation = savedProgress.cfiPosition;
              console.log('Restoring reading position:', startLocation);
            }
          } catch (dbError) {
            console.error('Failed to load reading progress:', dbError);
          }
        }

        // 显示书籍(从保存的位置或第一页开始)
        try {
          await rendition.display(startLocation);
          console.log('渲染完成');

          // 延迟清除 initialCfi,确保 StrictMode 第二次执行时仍能获取到它
          if (currentInitialCfi && onCfiChange) {
            setTimeout(() => {
              onCfiChange();
            }, 100);
          }
        } catch (displayError) {
          // 如果恢复位置失败,尝试从头开始
          console.warn('Failed to restore position, starting from beginning:', displayError);
          await rendition.display();
          console.log('渲染完成(从头开始)');
        }

        if (!isMounted) return;

        // 在滚动模式下,监听滚动位置变化
        let lastScrollState = { height: 0, top: 0, timestamp: Date.now() };
        let scrollCheckInterval = null;
        let lastRenderedSectionCount = 0; // 追踪已渲染的章节数量
        let isNewSectionLoadedRef = { value: false }; // 使用对象引用避免闭包问题

        // 监听页面渲染事件，恢复标注
        rendition.on('rendered', (section) => {
          console.log('Page rendered, section:', section?.href, 'flowMode:', flowMode);

          // 应用外观设置到所有已渲染的 iframe（使用 ref 获取最新的 appearance）
          const isLightMode = appearanceRef.current.preset === 'light';

          // 亮色模式：不注入任何自定义样式，保持书籍原始样式
          if (!isLightMode) {
            const allContents = rendition.getContents();
            allContents.forEach(contents => {
              if (contents && contents.document) {
                const doc = contents.document;
                const body = doc.body;
                if (body) {
                  // 应用基础样式到 body
                  body.style.backgroundColor = appearanceRef.current.backgroundColor;

                  // 创建或更新样式标签，使用 !important 确保优先级
                  let styleTag = doc.getElementById('reader-custom-styles');
                  if (!styleTag) {
                    styleTag = doc.createElement('style');
                    styleTag.id = 'reader-custom-styles';
                    doc.head.appendChild(styleTag);
                  }

                  // 动态获取特殊类的原始背景色并计算调整后的颜色
                  const baseColor = appearanceRef.current.backgroundColor;

                  // 辅助函数：将十六进制颜色转换为 RGB
                  const hexToRgb = (hex) => {
                    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
                    return result ? {
                      r: parseInt(result[1], 16),
                      g: parseInt(result[2], 16),
                      b: parseInt(result[3], 16)
                    } : null;
                  };

                  // 辅助函数：调整颜色亮度（factor: 0-1 变暗，>1 变亮）
                  const adjustBrightness = (hex, factor) => {
                    const rgb = hexToRgb(hex);
                    if (!rgb) return hex;

                    const adjust = (value) => {
                      const adjusted = Math.round(value * factor);
                      return Math.max(0, Math.min(255, adjusted));
                    };

                    const r = adjust(rgb.r);
                    const g = adjust(rgb.g);
                    const b = adjust(rgb.b);

                    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
                  };

                  // 根据基础背景色生成不同层次的背景色
                  // 深色模式通常需要加亮，浅色/护眼模式需要加深
                  const isDarkTheme = appearanceRef.current.preset === 'dark';
                  const bgLevel1 = isDarkTheme ? adjustBrightness(baseColor, 1.2) : adjustBrightness(baseColor, 0.95);
                  const bgLevel2 = isDarkTheme ? adjustBrightness(baseColor, 1.4) : adjustBrightness(baseColor, 0.90);
                  const bgLevel3 = isDarkTheme ? adjustBrightness(baseColor, 1.6) : adjustBrightness(baseColor, 0.85);

                  // 计算标题的相对字号
                  const baseFontSize = appearanceRef.current.fontSize;
                  const h1Size = Math.round(baseFontSize * 2.0);
                  const h2Size = Math.round(baseFontSize * 1.5);
                  const h3Size = Math.round(baseFontSize * 1.25);
                  const h4Size = Math.round(baseFontSize * 1.125);
                  const h5Size = Math.round(baseFontSize * 1.0);
                  const h6Size = Math.round(baseFontSize * 0.875);

                  // 注入自定义样式
                  styleTag.textContent = `
                    /* 设置 body 的背景色和默认文字颜色 */
                    body {
                      background-color: ${baseColor} !important;
                      color: ${appearanceRef.current.textColor} !important;
                      font-family: ${appearanceRef.current.fontFamily} !important;
                    }

                    /* 为所有文本元素应用字体、字号、字重和颜色 */
                    body, p, li, td, th, div, span, a {
                      font-family: ${appearanceRef.current.fontFamily} !important;
                      font-size: ${baseFontSize}px !important;
                      font-weight: ${appearanceRef.current.fontWeight} !important;
                      color: ${appearanceRef.current.textColor} !important;
                    }

                    /* 为非标题元素应用行高 */
                    p, li, td, th, div, span {
                      line-height: ${appearanceRef.current.lineHeight} !important;
                    }

                    /* 强制覆盖所有带类名的元素的文字颜色 */
                    p[class], div[class], span[class], li[class], td[class], th[class], a[class] {
                      color: ${appearanceRef.current.textColor} !important;
                    }

                    /* 标题使用相对字号，保持层次感 */
                    h1 {
                      font-family: ${appearanceRef.current.fontFamily} !important;
                      font-size: ${h1Size}px !important;
                      font-weight: ${appearanceRef.current.fontWeight} !important;
                      color: ${appearanceRef.current.textColor} !important;
                    }
                    h2 {
                      font-family: ${appearanceRef.current.fontFamily} !important;
                      font-size: ${h2Size}px !important;
                      font-weight: ${appearanceRef.current.fontWeight} !important;
                      color: ${appearanceRef.current.textColor} !important;
                    }
                    h3 {
                      font-family: ${appearanceRef.current.fontFamily} !important;
                      font-size: ${h3Size}px !important;
                      font-weight: ${appearanceRef.current.fontWeight} !important;
                      color: ${appearanceRef.current.textColor} !important;
                    }
                    h4 {
                      font-family: ${appearanceRef.current.fontFamily} !important;
                      font-size: ${h4Size}px !important;
                      font-weight: ${appearanceRef.current.fontWeight} !important;
                      color: ${appearanceRef.current.textColor} !important;
                    }
                    h5 {
                      font-family: ${appearanceRef.current.fontFamily} !important;
                      font-size: ${h5Size}px !important;
                      font-weight: ${appearanceRef.current.fontWeight} !important;
                      color: ${appearanceRef.current.textColor} !important;
                    }
                    h6 {
                      font-family: ${appearanceRef.current.fontFamily} !important;
                      font-size: ${h6Size}px !important;
                      font-weight: ${appearanceRef.current.fontWeight} !important;
                      color: ${appearanceRef.current.textColor} !important;
                    }

                    /* 为特殊类设置不同层次的背景色，保持层次感 */
                    .bjcolor, [class*="bg-color"] {
                      background-color: ${bgLevel1} !important;
                    }
                    .bjcolor1 {
                      background-color: ${bgLevel2} !important;
                    }
                    .bjcolor2, .bjcolor3 {
                      background-color: ${bgLevel3} !important;
                    }
                  `;
                }
              }
            });
          } else {
            // 亮色模式：移除之前可能注入的自定义样式
            const allContents = rendition.getContents();
            allContents.forEach(contents => {
              if (contents && contents.document) {
                const doc = contents.document;
                const styleTag = doc.getElementById('reader-custom-styles');
                if (styleTag) {
                  styleTag.remove();
                }
                // 清除 body 的背景色样式
                if (doc.body) {
                  doc.body.style.backgroundColor = '';
                }
              }
            });
          }

          // 在滚动模式下设置滚动位置监控
          const firstContents = rendition.getContents()[0];
          if (flowMode === 'scrolled' && firstContents && firstContents.document) {
            // 每次渲染时更新章节计数
            const currentSectionCount = rendition.getContents().length;
            if (currentSectionCount > lastRenderedSectionCount) {
              isNewSectionLoadedRef.value = true; // 设置标志
              console.log(`📚 新章节加载! 章节数: ${lastRenderedSectionCount} → ${currentSectionCount}`);
            }
            lastRenderedSectionCount = currentSectionCount;

            // 如果还没有设置监控,启动定时检查
            if (!scrollCheckInterval) {
              console.log('🔧 启动滚动位置监控');

              // 尝试找到真正的外层滚动容器
              // epub.js 的 scrolled-doc 模式通常有一个包含所有 iframe 的外层容器
              const viewerElement = rendition.manager?.container;
              console.log('📦 Viewer container:', viewerElement);
              console.log('📦 Container scrollHeight:', viewerElement?.scrollHeight);
              console.log('📦 Container scrollTop:', viewerElement?.scrollTop);

              // 每16ms检查一次(约60fps)
              scrollCheckInterval = setInterval(() => {
                if (!viewerElement) return;

                const currentHeight = viewerElement.scrollHeight;
                const currentTop = viewerElement.scrollTop;
                const now = Date.now();

                // 如果高度增加了
                if (currentHeight > lastScrollState.height) {
                  const heightDiff = currentHeight - lastScrollState.height;
                  const scrollTopDiff = currentTop - lastScrollState.top;
                  const timeDiff = now - lastScrollState.timestamp;

                  console.log(`📏 容器高度增加: ${heightDiff}px, scrollTop从${lastScrollState.top}变为${currentTop}(增量${scrollTopDiff}px), 时间差${timeDiff}ms`);

                  // 检查是否发生了异常跳转
                  // 只有在向上滚动（新章节在前面插入）时才需要修正
                  const expectedScrollTop = lastScrollState.top + heightDiff;
                  const scrollTopError = Math.abs(currentTop - expectedScrollTop);

                  // 判断是向上滚动还是向下滚动
                  // 关键观察：
                  // - 向上滚动时：用户在顶部附近，新章节在前面插入，需要修正保持视觉位置
                  // - 向下滚动时：用户在中间/底部，新章节在后面添加，不需要修正
                  //
                  // 最可靠的判断：直接看上次位置是否在顶部附近
                  // 如果上次在顶部(< 3000px)，不管scrollTop怎么跳，都应该修正
                  const wasNearTop = lastScrollState.top < 3000;
                  const isScrollingUp = wasNearTop;

                  console.log(`📊 滚动方向判断: lastScrollTop=${lastScrollState.top}, wasNearTop=${wasNearTop}, isScrollingUp=${isScrollingUp}`);

                  // 修正条件：
                  // 1. scrollTop偏差超过200px
                  // 2. 高度增量较大(>100px),说明是内容增加而非宽度调整
                  // 3. 有新章节加载(通过rendered事件更新的标志)
                  // 4. 不是正在主动导航
                  // 5. 是向上滚动（新章节在前面插入）
                  const shouldCorrect = scrollTopError > 200 && heightDiff > 100 && isNewSectionLoadedRef.value && !isNavigatingRef.current && isScrollingUp;

                  if (shouldCorrect) {
                    console.log(`⚠️ 检测到异常跳转(向上滚动)! 期望scrollTop=${expectedScrollTop}, 实际=${currentTop}, 偏差=${scrollTopError}px, isNavigating=${isNavigatingRef.current}`);

                    // 使用lastCfiRef保存的CFI（这是上一次relocated事件中的CFI，即修正前用户真实的阅读位置）
                    const savedCfi = lastCfiRef.current;
                    if (savedCfi) {
                      console.log('💾 保存修正前的CFI(来自lastCfi):', savedCfi);
                    } else {
                      console.warn('⚠️ lastCfiRef为空，无法保存修正前的CFI');
                    }

                    // 设置导航标志和计数器，跳过修正后的relocated事件
                    isNavigatingRef.current = true;
                    relocatedCountRef.current = 3; // 跳过接下来的3个relocated事件
                    console.log('🔒 禁用进度保存(滚动修正), 计数器设置为:', relocatedCountRef.current);

                    // 立即修正scrollTop
                    viewerElement.scrollTop = expectedScrollTop;
                    console.log(`✅ 已修正scrollTop到: ${viewerElement.scrollTop}`);

                    // 关键：修正scrollTop后，立即让rendition跳转到正确的位置
                    if (savedCfi && renditionRef.current) {
                      setTimeout(() => {
                        console.log('🎯 强制跳转到修正前的CFI位置:', savedCfi);
                        renditionRef.current.display(savedCfi);
                      }, 100);
                    }

                    // 更新状态为修正后的值,并重置新章节标志
                    lastScrollState = {
                      height: currentHeight,
                      top: expectedScrollTop,
                      timestamp: now
                    };
                    isNewSectionLoadedRef.value = false; // 重置标志

                    // 设置一个安全超时(10秒),即使计数器没有归零也恢复标志
                    setTimeout(() => {
                      if (isNavigatingRef.current) {
                        isNavigatingRef.current = false;
                        relocatedCountRef.current = 0;
                        console.log('🔓 恢复进度保存(超时兜底)');
                      }
                    }, 10000);
                  } else {
                    // 如果偏差较大但不需要修正，记录原因
                    if (scrollTopError > 200 && heightDiff > 100 && isNewSectionLoadedRef.value) {
                      if (isNavigatingRef.current) {
                        console.log(`⏭️ 跳过修正（导航中）: 偏差=${scrollTopError}px`);
                      } else if (!isScrollingUp) {
                        console.log(`⏬ 跳过修正（向下滚动）: scrollTop=${currentTop}, 高度增加=${heightDiff}px`);
                        // 注意：向下滚动时不重置标志，因为可能还有向上的章节在加载
                      }
                    }

                    // 正常更新状态
                    lastScrollState = {
                      height: currentHeight,
                      top: currentTop,
                      timestamp: now
                    };
                  }
                } else if (currentTop !== lastScrollState.top) {
                  // 高度没变但位置变了,更新位置
                  lastScrollState = {
                    height: currentHeight,
                    top: currentTop,
                    timestamp: now
                  };
                }
              }, 16);

              // 初始化状态
              if (viewerElement) {
                lastScrollState = {
                  height: viewerElement.scrollHeight,
                  top: viewerElement.scrollTop,
                  timestamp: Date.now()
                };
                console.log(`📊 初始容器状态: height=${lastScrollState.height}, top=${lastScrollState.top}`);
              }

              console.log('✅ 滚动监控已启动');
            }
          }

          // 为所有内容添加自定义样式
          const allContents = rendition.getContents();
          allContents.forEach(contents => {
            if (contents && contents.document) {
              // 为翻页模式添加底部padding，防止阅读信息栏遮挡文本
              if (flowMode === 'paginated') {
                const paddingStyle = contents.document.getElementById('custom-padding-style');
                if (!paddingStyle) {
                  const style = contents.document.createElement('style');
                  style.id = 'custom-padding-style';
                  style.textContent = `
                    body {
                      padding-bottom: 40px !important;
                    }
                  `;
                  contents.document.head.appendChild(style);
                  console.log('已注入翻页模式底部padding: 40px');
                }
              }

              // 注入 tooltip 样式
              const existingStyle = contents.document.getElementById('custom-tooltip-styles');
              if (!existingStyle) {
                const style = contents.document.createElement('style');
                style.id = 'custom-tooltip-styles';
                style.textContent = `

                  .custom-note-tooltip {
                    position: fixed;
                    z-index: 10001;
                    background: rgba(255, 255, 255, 0.98);
                    backdrop-filter: blur(10px);
                    -webkit-backdrop-filter: blur(10px);
                    color: #1f2225;
                    padding: 8px 12px;
                    border-radius: 6px;
                    border: 1px solid #d1d1d6;
                    font-size: 13px;
                    line-height: 1.5;
                    max-width: 300px;
                    word-break: break-word;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                    pointer-events: none;
                    animation: tooltipFadeIn 0.15s ease-out;
                  }

                  @keyframes tooltipFadeIn {
                    from {
                      opacity: 0;
                      transform: translateY(5px);
                    }
                    to {
                      opacity: 1;
                      transform: translateY(0);
                    }
                  }

                  .custom-note-tooltip.below::after {
                    content: '';
                    position: absolute;
                    top: -7px;
                    left: 50%;
                    transform: translateX(-50%);
                    width: 0;
                    height: 0;
                    border-left: 7px solid transparent;
                    border-right: 7px solid transparent;
                    border-bottom: 7px solid rgba(255, 255, 255, 0.98);
                    filter: drop-shadow(0 -1px 1px rgba(0, 0, 0, 0.1));
                  }

                  .custom-note-tooltip:not(.below)::after {
                    content: '';
                    position: absolute;
                    bottom: -7px;
                    left: 50%;
                    transform: translateX(-50%);
                    width: 0;
                    height: 0;
                    border-left: 7px solid transparent;
                    border-right: 7px solid transparent;
                    border-top: 7px solid rgba(255, 255, 255, 0.98);
                    filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.1));
                  }
                `;
                contents.document.head.appendChild(style);
              }
            }
          });

          // 恢复所有标注，使用 ref 获取最新的渲染函数
          annotationsRef.current.forEach(annotation => {
            renderCustomAnnotationRef.current(annotation);
          });
        });

        setLoading(false);

        // 初始加载完成后，延迟渲染标注（确保第一次打开时标注能显示）
        setTimeout(() => {
          console.log('Initial render complete, rendering annotations...');
          annotationsRef.current.forEach(annotation => {
            renderCustomAnnotationRef.current(annotation);
          });
        }, 300);

        // 监听位置变化
        rendition.on('relocated', async (location) => {
          console.log('位置变化:', location);
          if (location && location.start) {
            // 如果正在导航或修正中，跳过数据库保存
            if (isNavigatingRef.current && relocatedCountRef.current > 0) {
              relocatedCountRef.current--;
              console.log(`⏭️ 跳过数据库保存(导航/修正中), 剩余计数: ${relocatedCountRef.current}`);

              // 如果计数器归零,立即恢复标志
              if (relocatedCountRef.current === 0) {
                isNavigatingRef.current = false;
                console.log('🔓 恢复正常(计数器归零)');
              }

              // 跳过数据库保存，但不跳过UI更新
              // 继续执行后面的代码来更新lastCfi和进度显示
            }

            // 更新lastCfi（正常情况下更新）
            lastCfiRef.current = location.start.cfi;

            // 更新页面信息和阅读进度
            if (location.start.displayed) {
              const current = location.start.displayed.page;
              const total = location.start.displayed.total;
              setCurrentPage(current);
              setTotalPages(total);
            }

            // 使用 locations API 计算整本书的百分比
            if (bookRef.current && bookRef.current.locations && bookRef.current.locations.total > 0) {
              try {
                const percentage = bookRef.current.locations.percentageFromCfi(location.start.cfi);
                const progress = Math.round(percentage * 100);
                setReadingProgress(progress);
                console.log('更新百分比:', progress, '%');
              } catch (err) {
                console.warn('计算百分比失败:', err);
                setReadingProgress(0);
              }
            } else {
              console.warn('Locations未生成，无法计算百分比');
              setReadingProgress(0);
            }

            // 保存阅读进度（修正期间跳过保存）
            if (!isNavigatingRef.current) {
              try {
                const progressData = {
                  fileUrl: fileUrl,
                  cfiPosition: location.start.cfi,
                  currentPage: location.start.displayed?.page || 1,
                  totalPages: location.start.displayed?.total || 1,
                  percentage: location.start.percentage || 0
                };
                await annotationDB.saveReadingProgress(progressData);
                console.log('Reading progress saved');
              } catch (dbError) {
                console.error('Failed to save reading progress:', dbError);
              }
            } else {
              console.log('⏭️ 跳过数据库保存(修正中)');
            }

            // 在位置变化后也尝试渲染标注（确保滚动模式下标注及时显示）
            setTimeout(() => {
              annotationsRef.current.forEach(annotation => {
                renderCustomAnnotationRef.current(annotation);
              });
            }, 100);
          }
        });

        // 绑定文本选择事件
        rendition.on('selected', handleTextSelection);

        // 监听点击事件来隐藏工具栏(当点击非选中文本区域时)
        rendition.on('click', () => {
          // 检查是否还有选中的文本
          setTimeout(() => {
            const contents = rendition.getContents()[0];
            if (contents) {
              const selection = contents.window.getSelection();
              if (!selection || selection.isCollapsed) {
                setShowToolbar(false);
              }
            }
          }, 10);
        });

      } catch (err) {
        console.error('加载错误:', err);
        if (isMounted) {
          setError('加载电子书失败: ' + err.message);
          setLoading(false);
        }
      }
    };

    // 延迟加载以确保容器已渲染
    const timer = setTimeout(() => {
      loadBook();
    }, 100);

    // 清理函数
    return () => {
      isMounted = false;
      clearTimeout(timer);
      if (renditionRef.current) {
        renditionRef.current.destroy();
        renditionRef.current = null;
      }
      if (bookRef.current) {
        bookRef.current.destroy();
        bookRef.current = null;
      }
    };
  }, [fileData, fileId, flowMode, extractImages]);

  // 单独处理 initialCfi 变化，用于在同一文件内跳转到标注位置
  // （当文件已经打开，只是 CFI 变化时使用）
  useEffect(() => {
    // 只有当 rendition 已存在且 initialCfi 变化时才执行
    // 如果 rendition 不存在，说明是新文件加载，主 useEffect 会处理
    if (!initialCfi || !renditionRef.current) {
      return
    }

    console.log('Navigating within same file to CFI:', initialCfi);

    // 从 CFI range 中提取基础 CFI
    let cfiBase = initialCfi;
    if (initialCfi.includes(',')) {
      const match = initialCfi.match(/epubcfi\(([^)]+)\)/);
      if (match) {
        const parts = match[1].split(',');
        cfiBase = `epubcfi(${parts[0]})`;
      }
    }

    // 导航到标注位置
    renditionRef.current.display(cfiBase).then(() => {
      console.log('Successfully navigated to annotation within same file');

      // 如果是滚动模式，额外滚动到精确位置
      if (flowMode === 'scrolled') {
        setTimeout(() => {
          try {
            const range = renditionRef.current.getRange(initialCfi);
            if (range) {
              const element = range.startContainer.parentElement;
              element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          } catch (scrollError) {
            console.warn('Could not scroll to annotation:', scrollError);
          }
        }, 500);
      }

      // 导航完成后清除 initialCfi
      if (onCfiChange) {
        onCfiChange();
      }
    }).catch((error) => {
      console.error('Failed to navigate to annotation:', error);
      if (onCfiChange) {
        onCfiChange();
      }
    });
  }, [initialCfi, flowMode, onCfiChange]);

  const nextPage = useCallback(() => {
    if (renditionRef.current) {
      renditionRef.current.next();
    }
  }, []);

  const prevPage = useCallback(() => {
    if (renditionRef.current) {
      renditionRef.current.prev();
    }
  }, []);

  const toggleFlowMode = () => {
    setFlowMode(prev => prev === 'paginated' ? 'scrolled' : 'paginated');
  };

  // 监听窗口尺寸变化,重新调整 rendition 尺寸
  useEffect(() => {
    if (!renditionRef.current || !viewerRef.current) return;

    let resizeTimeout = null;

    const handleResize = () => {
      if (!viewerRef.current || !renditionRef.current) return;

      // 清除之前的定时器
      if (resizeTimeout) {
        clearTimeout(resizeTimeout);
      }

      // 添加防抖,避免频繁调用
      // 延迟到侧边栏动画完成后(0.3s)再执行 resize,减少视觉闪烁
      resizeTimeout = setTimeout(() => {
        const container = viewerRef.current;
        const rect = container.getBoundingClientRect();
        const width = rect.width || container.offsetWidth;
        const height = rect.height || container.offsetHeight;

        console.log('Resizing to:', width, height);

        if (width > 0 && height > 0) {
          try {
            // 添加轻微的透明度过渡来柔化 EPUB 重新渲染的闪烁
            if (container) {
              container.style.opacity = '0.97';
              setTimeout(() => {
                container.style.opacity = '1';
              }, 100);
            }

            renditionRef.current.resize(width, flowMode === 'scrolled' ? '100%' : height);
          } catch (err) {
            console.error('Resize error:', err);
          }
        }
      }, 320); // 设置为 320ms,略大于侧边栏的 300ms 动画时长
    };

    // 使用 ResizeObserver 监听容器尺寸变化
    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });

    if (viewerRef.current) {
      resizeObserver.observe(viewerRef.current);
    }

    // 也监听 window resize 作为备用
    window.addEventListener('resize', handleResize);

    return () => {
      if (resizeTimeout) {
        clearTimeout(resizeTimeout);
      }
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [flowMode, loading]); // 添加 loading 依赖,确保加载完成后重新绑定监听器

  // 监听 flowMode 变化，切换模式后重新渲染标注
  useEffect(() => {
    if (!renditionRef.current || loading) return;

    // 延迟渲染，等待模式切换动画完成
    const timer = setTimeout(() => {
      console.log('Flow mode changed, re-rendering annotations...');
      annotationsRef.current.forEach(annotation => {
        renderCustomAnnotationRef.current(annotation);
      });
    }, 500);

    return () => clearTimeout(timer);
  }, [flowMode, loading]);

  // 监听颜色设置变化，重新渲染所有标注以应用新颜色
  useEffect(() => {
    if (!renditionRef.current || loading) return;

    console.log('Color settings changed, re-rendering annotations...');

    // 清除所有已渲染的标注标记
    const contents = renditionRef.current.getContents()[0];
    if (contents && contents.document) {
      const markers = contents.document.querySelectorAll('[data-annotation-id]');
      markers.forEach(marker => {
        const parent = marker.parentNode;
        while (marker.firstChild) {
          parent.insertBefore(marker.firstChild, marker);
        }
        parent.removeChild(marker);
      });
    }

    // 重新渲染所有标注
    setTimeout(() => {
      annotationsRef.current.forEach(annotation => {
        renderCustomAnnotationRef.current(annotation);
      });
    }, 100);
  }, [highlightColors, underlineColor, noteColor, loading]);

  // 监听外观设置变化，应用新样式
  useEffect(() => {
    if (!renditionRef.current || loading) return;

    console.log('Appearance changed, applying new styles...');

    const isLightMode = appearance.preset === 'light';
    const allContents = renditionRef.current.getContents();

    // 亮色模式：移除自定义样式，恢复原始样式
    if (isLightMode) {
      allContents.forEach(contents => {
        if (contents && contents.document) {
          const doc = contents.document;
          const styleTag = doc.getElementById('reader-custom-styles');
          if (styleTag) {
            styleTag.remove();
          }
          // 清除 body 的背景色样式
          if (doc.body) {
            doc.body.style.backgroundColor = '';
          }
        }
      });
    } else {
      // 非亮色模式：应用自定义样式
      allContents.forEach(contents => {
        if (contents && contents.document) {
          const doc = contents.document;
          const body = doc.body;
          if (body) {
            // 应用基础样式到 body
            body.style.backgroundColor = appearance.backgroundColor;

            // 创建或更新样式标签
            let styleTag = doc.getElementById('reader-custom-styles');
            if (!styleTag) {
              styleTag = doc.createElement('style');
              styleTag.id = 'reader-custom-styles';
              doc.head.appendChild(styleTag);
            }

            // 动态获取特殊类的原始背景色并计算调整后的颜色
            const baseColor = appearance.backgroundColor;

            // 辅助函数：将十六进制颜色转换为 RGB
            const hexToRgb = (hex) => {
              const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
              return result ? {
                r: parseInt(result[1], 16),
                g: parseInt(result[2], 16),
                b: parseInt(result[3], 16)
              } : null;
            };

            // 辅助函数：调整颜色亮度（factor: 0-1 变暗，>1 变亮）
            const adjustBrightness = (hex, factor) => {
              const rgb = hexToRgb(hex);
              if (!rgb) return hex;

              const adjust = (value) => {
                const adjusted = Math.round(value * factor);
                return Math.max(0, Math.min(255, adjusted));
              };

              const r = adjust(rgb.r);
              const g = adjust(rgb.g);
              const b = adjust(rgb.b);

              return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
            };

            // 根据基础背景色生成不同层次的背景色
            // 深色模式通常需要加亮，浅色/护眼模式需要加深
            const isDarkTheme = appearance.preset === 'dark';
            const bgLevel1 = isDarkTheme ? adjustBrightness(baseColor, 1.2) : adjustBrightness(baseColor, 0.95);
            const bgLevel2 = isDarkTheme ? adjustBrightness(baseColor, 1.4) : adjustBrightness(baseColor, 0.90);
            const bgLevel3 = isDarkTheme ? adjustBrightness(baseColor, 1.6) : adjustBrightness(baseColor, 0.85);

            // 计算标题的相对字号
            const baseFontSize = appearance.fontSize;
            const h1Size = Math.round(baseFontSize * 2.0);
            const h2Size = Math.round(baseFontSize * 1.5);
            const h3Size = Math.round(baseFontSize * 1.25);
            const h4Size = Math.round(baseFontSize * 1.125);
            const h5Size = Math.round(baseFontSize * 1.0);
            const h6Size = Math.round(baseFontSize * 0.875);

            // 注入自定义样式
            styleTag.textContent = `
              /* 设置 body 的背景色和默认文字颜色 */
              body {
                background-color: ${baseColor} !important;
                color: ${appearance.textColor} !important;
                font-family: ${appearance.fontFamily} !important;
              }

              /* 为所有文本元素应用字体、字号、字重和颜色 */
              body, p, li, td, th, div, span, a {
                font-family: ${appearance.fontFamily} !important;
                font-size: ${baseFontSize}px !important;
                font-weight: ${appearance.fontWeight} !important;
                color: ${appearance.textColor} !important;
              }

              /* 为非标题元素应用行高 */
              p, li, td, th, div, span {
                line-height: ${appearance.lineHeight} !important;
              }

              /* 强制覆盖所有带类名的元素的文字颜色 */
              p[class], div[class], span[class], li[class], td[class], th[class], a[class] {
                color: ${appearance.textColor} !important;
              }

              /* 标题使用相对字号，保持层次感 */
              h1 {
                font-family: ${appearance.fontFamily} !important;
                font-size: ${h1Size}px !important;
                font-weight: ${appearance.fontWeight} !important;
                color: ${appearance.textColor} !important;
              }
              h2 {
                font-family: ${appearance.fontFamily} !important;
                font-size: ${h2Size}px !important;
                font-weight: ${appearance.fontWeight} !important;
                color: ${appearance.textColor} !important;
              }
              h3 {
                font-family: ${appearance.fontFamily} !important;
                font-size: ${h3Size}px !important;
                font-weight: ${appearance.fontWeight} !important;
                color: ${appearance.textColor} !important;
              }
              h4 {
                font-family: ${appearance.fontFamily} !important;
                font-size: ${h4Size}px !important;
                font-weight: ${appearance.fontWeight} !important;
                color: ${appearance.textColor} !important;
              }
              h5 {
                font-family: ${appearance.fontFamily} !important;
                font-size: ${h5Size}px !important;
                font-weight: ${appearance.fontWeight} !important;
                color: ${appearance.textColor} !important;
              }
              h6 {
                font-family: ${appearance.fontFamily} !important;
                font-size: ${h6Size}px !important;
                font-weight: ${appearance.fontWeight} !important;
                color: ${appearance.textColor} !important;
              }

              /* 为特殊类设置不同层次的背景色，保持层次感 */
              .bjcolor, [class*="bg-color"] {
                background-color: ${bgLevel1} !important;
              }
              .bjcolor1 {
                background-color: ${bgLevel2} !important;
              }
              .bjcolor2, .bjcolor3 {
                background-color: ${bgLevel3} !important;
              }
            `;
          }
        }
      });
    }
  }, [appearance, loading]);

  // 点击其他地方隐藏工具栏和浮动菜单
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showToolbar && !e.target.closest('.annotation-toolbar')) {
        setShowToolbar(false);
      }
      if (showFloatingMenu && !e.target.closest('.floating-menu-container')) {
        setShowFloatingMenu(false);
      }
      if (showAppearancePanel && !e.target.closest('.floating-menu-container')) {
        setShowAppearancePanel(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showToolbar, showFloatingMenu, showAppearancePanel]);

  // 滚动时隐藏工具栏
  useEffect(() => {
    if (!showToolbar) return;

    const handleScroll = () => {
      setShowToolbar(false);
    };

    // 监听 viewer 容器的滚动
    const viewer = viewerRef.current;
    if (viewer) {
      viewer.addEventListener('scroll', handleScroll);
    }

    // 也监听 window 滚动
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      if (viewer) {
        viewer.removeEventListener('scroll', handleScroll);
      }
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [showToolbar]);

  // 监听方向键翻页（仅在翻页模式下）
  useEffect(() => {
    const handleKeyDown = (e) => {
      // 只在翻页模式下处理方向键
      if (flowMode !== 'paginated' || !renditionRef.current) return;

      // 检查是否在输入框或文本区域中
      const target = e.target;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        prevPage();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        nextPage();
      }
    };

    // 使用 capture 阶段以确保优先处理
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [flowMode, prevPage, nextPage]);

  if (!fileData || !fileId) {
    return (
      <div className="epub-placeholder">
        <p>请上传epub文件</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="epub-placeholder">
        <p style={{ color: 'red' }}>错误: {error}</p>
      </div>
    );
  }

  return (
    <div className="epub-reader-container">
      {loading && (
        <div className="epub-loading">
          <div className="loading-spinner">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
              <circle
                cx="24"
                cy="24"
                r="20"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="80 40"
                className="spinner-circle"
              />
            </svg>
          </div>
          <p>正在加载电子书...</p>
        </div>
      )}
      <div className="epub-viewer" ref={viewerRef}></div>

      {/* 浮动菜单按钮 */}
      <div className="floating-menu-container">
        <div
          className="floating-button"
          onClick={toggleFloatingMenu}
          title="更多选项"
        >
          ···
        </div>

        {/* 浮动菜单 */}
        {showFloatingMenu && (
          <div className="floating-menu">
            <div className="floating-menu-item" onClick={() => { setShowNavigationPanel(true); setShowFloatingMenu(false); }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M3 7h18M3 12h18M3 17h18"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <span>书籍导航</span>
            </div>
            <div className="floating-menu-item" onClick={handleAddBookmark}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>添加书签</span>
            </div>
            <div className="floating-menu-item" onClick={() => { setShowAppearancePanel(true); setShowFloatingMenu(false); }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2a10 10 0 0 0-9.95 9h11.64L9.74 7.05a1 1 0 0 1 1.41-1.41l5.66 5.65a1 1 0 0 1 0 1.42l-5.66 5.65a1 1 0 0 1-1.41 0 1 1 0 0 1 0-1.41L13.69 13H2.05A10 10 0 1 0 12 2z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>外观设置</span>
            </div>
          </div>
        )}

        {/* 外观设置面板 */}
        {showAppearancePanel && (
          <ReaderAppearancePanel
            appearance={appearance}
            onChange={(newAppearance) => {
              saveAppearance(newAppearance);
            }}
          />
        )}

        {/* 导航面板 */}
        {showNavigationPanel && (
          <ReaderNavigationPanel
            toc={toc}
            annotations={annotations}
            images={images}
            searchResults={searchResults}
            isSearching={isSearching}
            onTocItemClick={handleTocItemClick}
            onAnnotationClick={handleNavigationAnnotationClick}
            onImageClick={handleImageClick}
            onSearch={handleSearch}
            onSearchResultClick={handleSearchResultClick}
            onTabChange={handleNavigationTabChange}
          />
        )}
      </div>

      {/* 阅读信息栏 */}
      {!loading && totalPages > 0 && (
        <div className="reading-info-bar">
          <div className="page-indicator">
            {currentPage} / {totalPages}
          </div>
          <div className="progress-indicator">
            {readingProgress}%
          </div>
        </div>
      )}

      {/* 标注工具栏 */}
      {showToolbar && (
        <div
          className="annotation-toolbar"
          style={{
            position: 'absolute',
            left: `${toolbarPosition.x}px`,
            top: `${toolbarPosition.y}px`,
            transform: 'translateX(-50%)'
          }}
        >
          {selectedAnnotation ? (
            // 如果选中了已有标注
            <>
              {selectedAnnotation.type === 'note' ? (
                // 如果是纯注释，显示编辑和删除按钮
                <>
                  <div
                    className="toolbar-btn edit-btn"
                    onClick={openEditNoteDialog}
                    title="编辑注释"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <div
                    className="toolbar-btn delete-btn"
                    onClick={() => removeAnnotation(selectedAnnotation.id)}
                    title="删除注释"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M10 11v6M14 11v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                </>
              ) : (
                // 如果是高亮或下划线，显示添加注释和删除按钮
                <>
                  {!selectedAnnotation.note && (
                    <div
                      className="toolbar-btn note-btn"
                      onClick={openAddNoteDialog}
                      title="添加注释"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path d="M14 3v4a1 1 0 0 0 1 1h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M9 13h6M9 17h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                  )}
                  {selectedAnnotation.note && (
                    <div
                      className="toolbar-btn edit-btn"
                      onClick={openEditNoteDialog}
                      title="编辑注释"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                  )}
                  <div
                    className="toolbar-btn delete-btn"
                    onClick={() => removeAnnotation(selectedAnnotation.id)}
                    title="删除标注"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M10 11v6M14 11v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                </>
              )}
            </>
          ) : (
            // 否则显示添加标注的按钮
            <>
              {highlightColors.map((highlightColor) => (
                <div
                  key={highlightColor.id}
                  className={`toolbar-btn highlight-${highlightColor.id}`}
                  onClick={() => addAnnotation('highlight', highlightColor.id)}
                  title={highlightColor.label}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <rect x="4" y="4" width="16" height="16" rx="2" fill={highlightColor.color} opacity="0.6"/>
                  </svg>
                </div>
              ))}
              <div className="toolbar-divider"></div>
              <div
                className="toolbar-btn underline-btn"
                onClick={() => addAnnotation('underline', 'underline')}
                title="下划线"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M6 20h12M7 4v7a5 5 0 0 0 10 0V4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
              </div>
              <div className="toolbar-divider"></div>
              <div
                className="toolbar-btn note-btn"
                onClick={openAddNoteDialog}
                title="添加注释"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M14 3v4a1 1 0 0 0 1 1h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M9 13h6M9 17h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
            </>
          )}
        </div>
      )}

      {/* 注释对话框 */}
      {showNoteDialog && (
        <NoteDialog
          title={noteDialogMode === 'edit' ? '编辑注释' : '添加注释'}
          initialNote={editingNote?.note || ''}
          onConfirm={handleNoteConfirm}
          onCancel={() => {
            setShowNoteDialog(false);
            setEditingNote(null);
          }}
        />
      )}

      {/* Toast 提示 */}
      {showToast && (
        <Toast
          message={toastMessage}
          onClose={() => setShowToast(false)}
        />
      )}

      {/* 外观设置对话框 */}
      {showAppearanceDialog && (
        <ReaderAppearanceDialog
          appearance={appearance}
          onSave={(newAppearance) => {
            const oldViewMode = appearance.viewMode;
            saveAppearance(newAppearance);
            setShowAppearanceDialog(false);

            // 如果视图模式改变，重新渲染
            if (oldViewMode !== newAppearance.viewMode && renditionRef.current && bookRef.current) {
              const currentLocation = renditionRef.current.currentLocation();
              const currentCfi = currentLocation?.start?.cfi;

              // 清空容器
              if (viewerRef.current) {
                viewerRef.current.innerHTML = '';
              }

              // 重新创建 rendition
              const newSpread = newAppearance.viewMode === 'double' ? 'auto' : 'none';
              const newRendition = bookRef.current.renderTo(viewerRef.current, {
                width: '100%',
                height: flowMode === 'scrolled' ? '100%' : '100%',
                spread: newSpread,
                flow: flowMode === 'scrolled' ? 'scrolled-doc' : 'paginated',
                manager: flowMode === 'scrolled' ? 'continuous' : 'default',
                allowScriptedContent: true
              });

              renditionRef.current = newRendition;

              // 恢复位置并触发页面更新
              const displayPromise = currentCfi ? newRendition.display(currentCfi) : newRendition.display();

              displayPromise.then(() => {
                // 触发页面更新
                if (flowMode === 'paginated') {
                  const location = newRendition.currentLocation();
                  if (location && location.start) {
                    setCurrentPage(location.start.displayed.page);
                    setTotalPages(location.start.displayed.total);
                  }
                }
              });
            }
          }}
          onCancel={() => setShowAppearanceDialog(false)}
        />
      )}
    </div>
  );
};

export default EpubReader;
