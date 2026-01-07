import { useState, useCallback } from 'react';
import { DEFAULT_APPEARANCE, APPEARANCE_PRESETS } from '../constants/readerAppearance';

/**
 * 阅读器外观管理 Store
 * 管理阅读器的视觉设置(字体、颜色、布局等)
 */
export const useReaderAppearance = () => {
  const [appearance, setAppearance] = useState(() => {
    // 从 localStorage 加载外观设置
    try {
      const saved = localStorage.getItem('readerAppearance');
      if (saved) {
        const parsedAppearance = JSON.parse(saved);
        // 合并默认设置，确保新增的字段有默认值
        return { ...DEFAULT_APPEARANCE, ...parsedAppearance };
      }
    } catch (error) {
      console.error('Failed to load reader appearance:', error);
    }
    return DEFAULT_APPEARANCE;
  });

  // 保存外观设置
  const saveAppearance = useCallback((newAppearance) => {
    try {
      setAppearance(newAppearance);
      localStorage.setItem('readerAppearance', JSON.stringify(newAppearance));
      console.log('Reader appearance saved:', newAppearance);
    } catch (error) {
      console.error('Failed to save reader appearance:', error);
    }
  }, []);

  // 更新单个外观属性
  const updateAppearance = useCallback((key, value) => {
    setAppearance(prev => {
      const updated = { ...prev, [key]: value, preset: 'custom' };
      localStorage.setItem('readerAppearance', JSON.stringify(updated));
      return updated;
    });
  }, []);

  // 应用预设主题
  const applyPreset = useCallback((presetId) => {
    const preset = Object.values(APPEARANCE_PRESETS).find(p => p.id === presetId);
    if (!preset) return;

    const newAppearance = {
      ...appearance,
      backgroundColor: preset.backgroundColor,
      textColor: preset.textColor,
      preset: preset.id
    };

    saveAppearance(newAppearance);
  }, [appearance, saveAppearance]);

  // 重置为默认设置
  const resetAppearance = useCallback(() => {
    saveAppearance(DEFAULT_APPEARANCE);
  }, [saveAppearance]);

  // 获取当前预设（如果当前设置匹配某个预设）
  const getCurrentPreset = useCallback(() => {
    return appearance.preset || 'custom';
  }, [appearance.preset]);

  return {
    appearance,
    saveAppearance,
    updateAppearance,
    applyPreset,
    resetAppearance,
    getCurrentPreset
  };
};
