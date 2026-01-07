// 阅读器外观设置常量

// 视图模式
export const VIEW_MODES = {
  SINGLE: 'single',
  DOUBLE: 'double'
};

// 常用字体
export const FONT_FAMILIES = [
  { id: 'system', name: '系统默认', value: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { id: 'serif', name: '衬线字体', value: 'Georgia, "Times New Roman", serif' },
  { id: 'sans-serif', name: '无衬线字体', value: 'Arial, Helvetica, sans-serif' },
  { id: 'songti', name: '宋体', value: 'SimSun, STSong, serif' },
  { id: 'heiti', name: '黑体', value: 'SimHei, STHeiti, sans-serif' },
  { id: 'kaiti', name: '楷体', value: 'KaiTi, STKaiti, serif' },
  { id: 'fangsong', name: '仿宋', value: 'FangSong, STFangsong, serif' }
];

// 字号选项 (px)
export const FONT_SIZES = [
  { id: 'xs', name: '特小', value: 14 },
  { id: 'sm', name: '较小', value: 16 },
  { id: 'md', name: '中等', value: 18 },
  { id: 'lg', name: '较大', value: 20 },
  { id: 'xl', name: '特大', value: 24 },
  { id: 'xxl', name: '超大', value: 28 }
];

// 字重选项
export const FONT_WEIGHTS = [
  { id: 'light', name: '细', value: 300 },
  { id: 'normal', name: '正常', value: 400 },
  { id: 'medium', name: '中等', value: 500 },
  { id: 'semibold', name: '半粗', value: 600 },
  { id: 'bold', name: '粗', value: 700 }
];

// 行高选项
export const LINE_HEIGHTS = [
  { id: 'tight', name: '紧凑', value: 1.4 },
  { id: 'default', name: '默认', value: 1.5 },
  { id: 'normal', name: '正常', value: 1.6 },
  { id: 'relaxed', name: '舒适', value: 1.8 },
  { id: 'loose', name: '宽松', value: 2.0 },
  { id: 'extra-loose', name: '超宽松', value: 2.4 }
];

// 预设主题
export const APPEARANCE_PRESETS = {
  LIGHT: {
    id: 'light',
    name: '浅色模式',
    backgroundColor: '#f5f5f7',
    textColor: '#1d1d1f'
  },
  DARK: {
    id: 'dark',
    name: '深色模式',
    backgroundColor: '#2c2c2e',
    textColor: '#d4d4d4'
  },
  SEPIA: {
    id: 'sepia',
    name: '护眼模式',
    backgroundColor: '#f4ecd8',
    textColor: '#5b4636'
  }
};

// 默认外观设置
export const DEFAULT_APPEARANCE = {
  viewMode: VIEW_MODES.SINGLE,
  fontFamily: FONT_FAMILIES[0].value,
  fontSize: FONT_SIZES[1].value, // 16px
  fontWeight: FONT_WEIGHTS[1].value, // 400
  lineHeight: LINE_HEIGHTS[1].value, // 1.6
  backgroundColor: APPEARANCE_PRESETS.LIGHT.backgroundColor,
  textColor: APPEARANCE_PRESETS.LIGHT.textColor,
  preset: APPEARANCE_PRESETS.LIGHT.id
};
