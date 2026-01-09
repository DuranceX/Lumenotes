import {
  VIEW_MODES,
  FONT_FAMILIES,
  FONT_SIZES,
  FONT_WEIGHTS,
  LINE_HEIGHTS,
  APPEARANCE_PRESETS
} from '../../constants/readerAppearance';
import './ReaderAppearancePanel.css';

const ReaderAppearancePanel = ({ appearance, onChange, className = '' }) => {
  const handleChange = (key, value) => {
    onChange({
      ...appearance,
      [key]: value,
      preset: 'custom' // 自定义修改后，预设改为 custom
    });
  };

  const handlePresetChange = (presetId) => {
    const preset = Object.values(APPEARANCE_PRESETS).find(p => p.id === presetId);
    if (preset) {
      onChange({
        ...appearance,
        backgroundColor: preset.backgroundColor,
        textColor: preset.textColor,
        preset: preset.id
      });
    }
  };

  return (
    <div className={`reader-appearance-panel ${className}`.trim()}>
      {/* 预设主题 */}
      <div className="panel-section">
        <label className="section-label">预设主题</label>
        <div className="preset-buttons">
          {Object.values(APPEARANCE_PRESETS).map(preset => (
            <div
              key={preset.id}
              className={`preset-btn ${appearance.preset === preset.id ? 'active' : ''}`}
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
              <span className="preset-name">{preset.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 视图模式 */}
      <div className="panel-section">
        <label className="section-label">视图模式</label>
        <div className="button-group">
          <div
            className={`group-btn ${appearance.viewMode === VIEW_MODES.SINGLE ? 'active' : ''}`}
            onClick={() => handleChange('viewMode', VIEW_MODES.SINGLE)}
          >
            单页
          </div>
          <div
            className={`group-btn ${appearance.viewMode === VIEW_MODES.DOUBLE ? 'active' : ''}`}
            onClick={() => handleChange('viewMode', VIEW_MODES.DOUBLE)}
          >
            双页
          </div>
        </div>
      </div>

      {/* 字体 */}
      <div className="panel-section">
        <label className="section-label">字体</label>
        <select
          className="panel-select"
          value={appearance.fontFamily}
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
      <div className="panel-section">
        <label className="section-label">
          字号
          <span className="label-value">{appearance.fontSize}px</span>
        </label>
        <div className="slider-group">
          <span className="slider-label">A</span>
          <input
            type="range"
            className="panel-slider"
            min="12"
            max="32"
            step="1"
            value={appearance.fontSize}
            onChange={(e) => handleChange('fontSize', Number(e.target.value))}
          />
          <span className="slider-label large">A</span>
        </div>
      </div>

      {/* 字重 */}
      <div className="panel-section">
        <label className="section-label">字重</label>
        <div className="button-group">
          {FONT_WEIGHTS.map(weight => (
            <div
              key={weight.id}
              className={`group-btn ${appearance.fontWeight === weight.value ? 'active' : ''}`}
              onClick={() => handleChange('fontWeight', weight.value)}
            >
              {weight.name}
            </div>
          ))}
        </div>
      </div>

      {/* 行高 */}
      <div className="panel-section">
        <label className="section-label">
          行高
          <span className="label-value">{appearance.lineHeight}</span>
        </label>
        <div className="slider-group">
          <input
            type="range"
            className="panel-slider"
            min="1.0"
            max="3.0"
            step="0.1"
            value={appearance.lineHeight}
            onChange={(e) => handleChange('lineHeight', Number(e.target.value))}
          />
        </div>
      </div>

      {/* 背景颜色 */}
      <div className="panel-section">
        <label className="section-label">背景颜色</label>
        <div className="color-input-group">
          <input
            type="text"
            className="panel-input color-text-input"
            value={appearance.backgroundColor}
            onChange={(e) => handleChange('backgroundColor', e.target.value)}
          />
          <input
            type="color"
            className="color-picker"
            value={appearance.backgroundColor}
            onChange={(e) => handleChange('backgroundColor', e.target.value)}
          />
        </div>
      </div>

      {/* 字体颜色 */}
      <div className="panel-section">
        <label className="section-label">字体颜色</label>
        <div className="color-input-group">
          <input
            type="text"
            className="panel-input color-text-input"
            value={appearance.textColor}
            onChange={(e) => handleChange('textColor', e.target.value)}
          />
          <input
            type="color"
            className="color-picker"
            value={appearance.textColor}
            onChange={(e) => handleChange('textColor', e.target.value)}
          />
        </div>
      </div>
    </div>
  );
};

export default ReaderAppearancePanel;
