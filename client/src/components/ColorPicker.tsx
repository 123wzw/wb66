import React, { useState } from 'react';
import { COLOR_PALETTE, DEFAULT_COLOR } from '../constants';

interface ColorPickerProps {
  selectedColor: string;
  onColorSelect: (color: string) => void;
  recentColors?: string[];
  onRecentColorsChange?: (colors: string[]) => void;
}

const ColorPicker: React.FC<ColorPickerProps> = ({
  selectedColor,
  onColorSelect,
  recentColors = [],
  onRecentColorsChange,
}) => {
  const [customColor, setCustomColor] = useState(selectedColor);

  const handleColorClick = (color: string) => {
    onColorSelect(color);
    if (onRecentColorsChange) {
      const updated = [color, ...recentColors.filter((c) => c !== color)].slice(0, 10);
      onRecentColorsChange(updated);
    }
  };

  const handleCustomColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const color = e.target.value;
    setCustomColor(color);
    onColorSelect(color.toUpperCase());
    if (onRecentColorsChange) {
      const updated = [color.toUpperCase(), ...recentColors.filter((c) => c !== color.toUpperCase())].slice(0, 10);
      onRecentColorsChange(updated);
    }
  };

  const handlePresetClear = () => {
    onColorSelect(DEFAULT_COLOR);
  };

  const rows = [];
  const colorsPerRow = 16;
  for (let i = 0; i < COLOR_PALETTE.length; i += colorsPerRow) {
    rows.push(COLOR_PALETTE.slice(i, i + colorsPerRow));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="flex flex-col items-center">
          <span className="text-xs text-slate-400 mb-1">当前颜色</span>
          <div
            className="w-14 h-14 rounded-lg border-2 border-white/20 shadow-lg transition-all"
            style={{ backgroundColor: selectedColor, boxShadow: `0 0 20px ${selectedColor}40` }}
          />
        </div>
        <div className="flex flex-col gap-2 flex-1">
          <div>
            <label className="text-xs text-slate-400 mb-1 block">自定义颜色</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={customColor}
                onChange={handleCustomColorChange}
                className="w-10 h-10 rounded-lg cursor-pointer border border-slate-600 bg-transparent"
              />
              <input
                type="text"
                value={selectedColor}
                onChange={(e) => {
                  const val = e.target.value;
                  if (/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(val)) {
                    onColorSelect(val.toUpperCase());
                  }
                  setCustomColor(val);
                }}
                className="flex-1 input-field font-mono text-sm uppercase"
                placeholder="#FFFFFF"
                maxLength={7}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">RGB:</span>
            <span className="text-xs font-mono text-slate-300">
              {hexToRgb(selectedColor)}
            </span>
          </div>
        </div>
      </div>

      {recentColors.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-400">最近使用</span>
            <button
              onClick={handlePresetClear}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
            >
              清空
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {recentColors.map((color, idx) => (
              <button
                key={`recent-${idx}`}
                onClick={() => handleColorClick(color)}
                className={`w-7 h-7 rounded-md border-2 transition-all hover:scale-110 ${
                  selectedColor === color
                    ? 'border-pixel-accent ring-2 ring-pixel-accent/40'
                    : 'border-slate-600 hover:border-slate-400'
                }`}
                style={{ backgroundColor: color }}
                title={color}
              />
            ))}
          </div>
        </div>
      )}

      <div>
        <span className="text-xs text-slate-400 mb-2 block">调色板</span>
        <div className="space-y-1 color-picker-grid max-h-[220px] overflow-y-auto pr-1">
          {rows.map((row, rowIdx) => (
            <div key={rowIdx} className="flex gap-1">
              {row.map((color) => (
                <button
                  key={color}
                  onClick={() => handleColorClick(color)}
                  className={`w-7 h-7 rounded transition-all hover:scale-110 hover:z-10 relative group ${
                    selectedColor === color
                      ? 'ring-2 ring-pixel-accent ring-offset-1 ring-offset-slate-900 z-20'
                      : ''
                  }`}
                  style={{ backgroundColor: color }}
                  title={color}
                >
                  <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-slate-900 border border-slate-600 px-2 py-0.5 rounded text-xs font-mono text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                    {color}
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div>
        <span className="text-xs text-slate-400 mb-2 block">快速选择</span>
        <div className="grid grid-cols-8 gap-1">
          {['#000000', '#FFFFFF', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#6366F1', '#EC4899'].map((color) => (
            <button
              key={color}
              onClick={() => handleColorClick(color)}
              className={`w-full aspect-square rounded border transition-all hover:scale-105 ${
                selectedColor === color
                  ? 'border-pixel-accent ring-2 ring-pixel-accent/50'
                  : 'border-slate-600 hover:border-slate-400'
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

function hexToRgb(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return 'rgb(0, 0, 0)';
  return `rgb(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)})`;
}

export default ColorPicker;
