import { useState, useEffect } from 'react';
import { HIGHLIGHT_COLORS, UNDERLINE_COLOR, NOTE_COLOR } from '../constants/colors';

/**
 * 设置管理 Hook
 * 管理应用的所有设置项,包括主题、默认导入位置、资料库配置等
 */
export const useSettings = () => {
  const [settings, setSettings] = useState(() => {
    // 默认设置
    const defaultSettings = {
      colorMode: 'auto', // 'auto', 'light', 'dark'
      defaultFlowMode: 'scrolled', // 默认阅读模式
      defaultImportFolder: '/', // 默认导入文件夹路径
      defaultImportFolderId: null, // 默认导入文件夹ID
      useDefaultImportFolder: false, // 是否启用默认导入位置
      defaultImportFolderHandle: null, // 文件系统句柄
      libraryName: '我的图书馆', // 资料库名称
      libraryIcon: null, // 资料库图标
      highlightColors: HIGHLIGHT_COLORS, // 高亮颜色配置
      underlineColor: UNDERLINE_COLOR, // 下划线颜色
      noteColor: NOTE_COLOR // 注释颜色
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
  });

  // 保存设置到 localStorage
  const saveSettings = (newSettings) => {
    try {
      localStorage.setItem('appSettings', JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  };

  // 更新单个设置项
  const updateSetting = (key, value) => {
    const newSettings = { ...settings, [key]: value };
    saveSettings(newSettings);
  };

  // 重置为默认设置
  const resetSettings = () => {
    const defaultSettings = {
      colorMode: 'auto',
      defaultFlowMode: 'scrolled',
      defaultImportFolder: '/',
      defaultImportFolderId: null,
      useDefaultImportFolder: false,
      defaultImportFolderHandle: null,
      libraryName: '我的图书馆',
      libraryIcon: null,
      highlightColors: HIGHLIGHT_COLORS,
      underlineColor: UNDERLINE_COLOR,
      noteColor: NOTE_COLOR
    };
    saveSettings(defaultSettings);
  };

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

  return {
    settings,
    saveSettings,
    updateSetting,
    resetSettings
  };
};
