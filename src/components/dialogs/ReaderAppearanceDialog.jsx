import { useState, useEffect } from 'react';
import {
  VIEW_MODES,
  FONT_FAMILIES,
  FONT_SIZES,
  FONT_WEIGHTS,
  LINE_HEIGHTS,
  APPEARANCE_PRESETS
} from '../../constants/readerAppearance';
import './ReaderAppearanceDialog.css';

const ReaderAppearanceDialog = ({ appearance, onSave, onCancel }) => {
  const [localAppearance, setLocalAppearance] = useState(appearance);

  useEffect(() => {
    setLocalAppearance(appearance);
  }, [appearance]);

  const handleChange = (key, value) => {
    setLocalAppearance(prev => ({
      ...prev,
      [key]: value,
      preset: 'custom' // 自定义修改后，预设改为 custom
    }));
  };

  const handlePresetChange = (presetId) => {
    const preset = Object.values(APPEARANCE_PRESETS).find(p => p.id === presetId);
    if (preset) {
      setLocalAppearance(prev => ({
        ...prev,
        backgroundColor: preset.backgroundColor,
        textColor: preset.textColor,
        preset: preset.id
      }));
    }
  };

  const handleSave = () => {
    onSave(localAppearance);
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog-content reader-appearance-dialog">
        <h3 className="dialog-title">阅读器外观</h3>

        <div className="appearance-content">
          {/* 预设主题 */}
          <div className="appearance-section">
            <label className="appearance-label">预设主题</label>
            <div className="preset-buttons">
              {Object.values(APPEARANCE_PRESETS).map(preset => (
                <div
                  key={preset.id}
                  className={`preset-btn ${localAppearance.preset === preset.id ? 'active' : ''}`}
                  onClick={() => handlePresetChange(preset.id)}
                >
                  <div
                    className="preset-preview"
                    style={{
                      backgroundColor: preset.backgroundColor,
                      color: preset.textColor
                    }}
                  >
                    Aa
                  </div>
                  <span>{preset.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 视图模式 */}
          <div className="appearance-section">
            <label className="appearance-label">视图模式</label>
            <div className="button-group">
              <div
                className={`group-btn ${localAppearance.viewMode === VIEW_MODES.SINGLE ? 'active' : ''}`}
                onClick={() => handleChange('viewMode', VIEW_MODES.SINGLE)}
              >
                单页
              </div>
              <div
                className={`group-btn ${localAppearance.viewMode === VIEW_MODES.DOUBLE ? 'active' : ''}`}
                onClick={() => handleChange('viewMode', VIEW_MODES.DOUBLE)}
              >
                双页
              </div>
            </div>
          </div>

          {/* 字体 */}
          <div className="appearance-section">
            <label className="appearance-label">字体</label>
            <select
              className="appearance-select"
              value={localAppearance.fontFamily}
              onChange={(e) => handleChange('fontFamily', e.target.value)}
            >
              {FONT_FAMILIES.map(font => (
                <option key={font.id} value={font.value}>
                  {font.name}
                </option>
              ))}
            </select>
          </div>

          {/* 字号 */}
          <div className="appearance-section">
            <label className="appearance-label">
              字号
              <span className="label-value">{localAppearance.fontSize}px</span>
            </label>
            <div className="slider-group">
              <span className="slider-label">A</span>
              <input
                type="range"
                className="appearance-slider"
                min="12"
                max="32"
                step="1"
                value={localAppearance.fontSize}
                onChange={(e) => handleChange('fontSize', Number(e.target.value))}
              />
              <span className="slider-label large">A</span>
            </div>
          </div>

          {/* 字重 */}
          <div className="appearance-section">
            <label className="appearance-label">字重</label>
            <div className="button-group">
              {FONT_WEIGHTS.map(weight => (
                <div
                  key={weight.id}
                  className={`group-btn ${localAppearance.fontWeight === weight.value ? 'active' : ''}`}
                  onClick={() => handleChange('fontWeight', weight.value)}
                >
                  {weight.name}
                </div>
              ))}
            </div>
          </div>

          {/* 行高 */}
          <div className="appearance-section">
            <label className="appearance-label">
              行高
              <span className="label-value">{localAppearance.lineHeight}</span>
            </label>
            <div className="slider-group">
              <input
                type="range"
                className="appearance-slider"
                min="1.0"
                max="3.0"
                step="0.1"
                value={localAppearance.lineHeight}
                onChange={(e) => handleChange('lineHeight', Number(e.target.value))}
              />
            </div>
          </div>

          {/* 背景颜色 */}
          <div className="appearance-section">
            <label className="appearance-label">背景颜色</label>
            <div className="color-input-group">
              <input
                type="text"
                className="appearance-input color-text-input"
                value={localAppearance.backgroundColor}
                onChange={(e) => handleChange('backgroundColor', e.target.value)}
              />
              <input
                type="color"
                className="color-picker"
                value={localAppearance.backgroundColor}
                onChange={(e) => handleChange('backgroundColor', e.target.value)}
              />
            </div>
          </div>

          {/* 字体颜色 */}
          <div className="appearance-section">
            <label className="appearance-label">字体颜色</label>
            <div className="color-input-group">
              <input
                type="text"
                className="appearance-input color-text-input"
                value={localAppearance.textColor}
                onChange={(e) => handleChange('textColor', e.target.value)}
              />
              <input
                type="color"
                className="color-picker"
                value={localAppearance.textColor}
                onChange={(e) => handleChange('textColor', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="dialog-actions">
          <button
            type="button"
            className="dialog-button dialog-button-secondary"
            onClick={onCancel}
          >
            取消
          </button>
          <button
            type="button"
            className="dialog-button dialog-button-primary"
            onClick={handleSave}
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReaderAppearanceDialog;
