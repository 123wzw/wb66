import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { GRID_SIZE, DEFAULT_ZOOM, ZOOM_LEVELS } from '../constants';

interface PixelCanvasProps {
  width?: number;
  height?: number;
  pixels: Map<string, string>;
  pixelVersion?: number;
  selectedColor: string;
  isDrawing: boolean;
  onPixelClick: (x: number, y: number) => void;
  onPixelHover?: (x: number | null, y: number | null) => void;
  disabled?: boolean;
}

const PixelCanvas: React.FC<PixelCanvasProps> = ({
  width = GRID_SIZE,
  height = GRID_SIZE,
  pixels,
  pixelVersion = 0,
  selectedColor,
  isDrawing,
  onPixelClick,
  onPixelHover,
  disabled = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoverPixel, setHoverPixel] = useState<{ x: number; y: number } | null>(null);
  const [isPanningMode, setIsPanningMode] = useState(false);
  const lastDrawRef = useRef<{ x: number; y: number } | null>(null);
  const pixelsCacheRef = useRef<Map<string, string>>(new Map());

  const canvasWidth = useMemo(() => width * zoom, [width, zoom]);
  const canvasHeight = useMemo(() => height * zoom, [height, zoom]);

  const getPixelKey = (x: number, y: number) => `${x},${y}`;

  const hexToRgb = (hex: string): [number, number, number] => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return [255, 255, 255];
    return [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)];
  };

  const initOffscreen = useCallback(() => {
    if (!offscreenCanvasRef.current) {
      offscreenCanvasRef.current = document.createElement('canvas');
      offscreenCanvasRef.current.width = width;
      offscreenCanvasRef.current.height = height;
      offscreenCtxRef.current = offscreenCanvasRef.current.getContext('2d', { alpha: false });
      if (offscreenCtxRef.current) {
        offscreenCtxRef.current.imageSmoothingEnabled = false;
        imageDataRef.current = offscreenCtxRef.current.createImageData(width, height);
      }
    }
  }, [width, height]);

  const setPixelInImageData = useCallback((x: number, y: number, color: string) => {
    if (!imageDataRef.current) return;
    const [r, g, b] = hexToRgb(color);
    const idx = (y * width + x) * 4;
    imageDataRef.current.data[idx] = r;
    imageDataRef.current.data[idx + 1] = g;
    imageDataRef.current.data[idx + 2] = b;
    imageDataRef.current.data[idx + 3] = 255;
  }, [width]);

  const renderFullImageData = useCallback((pixelMap: Map<string, string>) => {
    initOffscreen();
    if (!imageDataRef.current || !offscreenCtxRef.current) return;

    const data = imageDataRef.current.data;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = 255;
    }

    pixelMap.forEach((color, key) => {
      const [xStr, yStr] = key.split(',');
      const x = parseInt(xStr);
      const y = parseInt(yStr);
      const [r, g, b] = hexToRgb(color);
      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    });

    offscreenCtxRef.current.putImageData(imageDataRef.current, 0, 0);
    pixelsCacheRef.current = new Map(pixelMap);
  }, [initOffscreen, width]);

  const updateImageDataIncremental = useCallback((changes: Array<{ x: number; y: number; color: string }>) => {
    initOffscreen();
    if (!imageDataRef.current || !offscreenCtxRef.current) return;

    const data = imageDataRef.current.data;
    for (const change of changes) {
      const { x, y, color } = change;
      const [r, g, b] = hexToRgb(color);
      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;

      const key = getPixelKey(x, y);
      if (color === '#FFFFFF') {
        pixelsCacheRef.current.delete(key);
      } else {
        pixelsCacheRef.current.set(key, color);
      }
    }

    offscreenCtxRef.current.putImageData(imageDataRef.current, 0, 0);
  }, [initOffscreen, width]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    initOffscreen();
    if (!offscreenCanvasRef.current) return;

    const changedPixels: Array<{ x: number; y: number; color: string }> = [];
    let isFullRedraw = false;

    if (pixelsCacheRef.current.size !== pixels.size) {
      isFullRedraw = true;
    } else {
      for (const [key, color] of pixels) {
        const cached = pixelsCacheRef.current.get(key);
        if (cached !== color) {
          const [xStr, yStr] = key.split(',');
          changedPixels.push({ x: parseInt(xStr), y: parseInt(yStr), color });
        }
      }
      if (changedPixels.length > pixels.size * 0.5) {
        isFullRedraw = true;
      }
    }

    if (isFullRedraw) {
      renderFullImageData(pixels);
    } else if (changedPixels.length > 0) {
      updateImageDataIncremental(changedPixels);
    }

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(offscreenCanvasRef.current, 0, 0, width, height, 0, 0, canvasWidth, canvasHeight);

    if (zoom >= 6) {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      for (let x = 0; x <= width; x++) {
        ctx.moveTo(x * zoom + 0.5, 0);
        ctx.lineTo(x * zoom + 0.5, canvasHeight);
      }
      for (let y = 0; y <= height; y++) {
        ctx.moveTo(0, y * zoom + 0.5);
        ctx.lineTo(canvasWidth, y * zoom + 0.5);
      }
      ctx.stroke();
    }

    if (hoverPixel && !disabled) {
      ctx.save();
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.95)';
      ctx.lineWidth = Math.max(2, zoom * 0.15);
      const x = hoverPixel.x * zoom;
      const y = hoverPixel.y * zoom;
      ctx.strokeRect(x + 1, y + 1, zoom - 2, zoom - 2);

      if (isDrawing) {
        ctx.fillStyle = selectedColor + '80';
        ctx.fillRect(x, y, zoom, zoom);
      }
      ctx.restore();
    }
  }, [
    canvasWidth,
    canvasHeight,
    width,
    height,
    zoom,
    pixels,
    pixelVersion,
    hoverPixel,
    disabled,
    isDrawing,
    selectedColor,
    initOffscreen,
    renderFullImageData,
    updateImageDataIncremental,
  ]);

  useEffect(() => {
    pixelsCacheRef.current = new Map();
    offscreenCanvasRef.current = null;
    offscreenCtxRef.current = null;
    imageDataRef.current = null;
  }, [width, height]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  const getPixelFromEvent = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      const canvasX = (e.clientX - rect.left) * scaleX;
      const canvasY = (e.clientY - rect.top) * scaleY;

      const x = Math.floor(canvasX / zoom);
      const y = Math.floor(canvasY / zoom);

      if (x < 0 || x >= width || y < 0 || y >= height) return null;
      return { x, y };
    },
    [zoom, width, height]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        setIsPanningMode(true);
        setIsDragging(true);
        setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
        return;
      }

      if (disabled) return;

      const pixel = getPixelFromEvent(e);
      if (pixel) {
        onPixelClick(pixel.x, pixel.y);
        lastDrawRef.current = pixel;
      }
    },
    [disabled, getPixelFromEvent, onPixelClick, offset]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isDragging && isPanningMode) {
        setOffset({
          x: e.clientX - dragStart.x,
          y: e.clientY - dragStart.y,
        });
        return;
      }

      const pixel = getPixelFromEvent(e);
      setHoverPixel(pixel || null);
      onPixelHover?.(pixel?.x ?? null, pixel?.y ?? null);

      if (isDrawing && !disabled && pixel && e.buttons === 1) {
        const last = lastDrawRef.current;
        if (!last || last.x !== pixel.x || last.y !== pixel.y) {
          onPixelClick(pixel.x, pixel.y);
          lastDrawRef.current = pixel;
        }
      }
    },
    [isDragging, isPanningMode, dragStart, getPixelFromEvent, onPixelHover, isDrawing, disabled, onPixelClick]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setIsPanningMode(false);
    lastDrawRef.current = null;
  }, []);

  const handleMouseLeave = useCallback(() => {
    setHoverPixel(null);
    onPixelHover?.(null, null);
    setIsDragging(false);
    setIsPanningMode(false);
    lastDrawRef.current = null;
  }, [onPixelHover]);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -1 : 1;
      const currentIndex = ZOOM_LEVELS.indexOf(zoom);
      const newIndex = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, currentIndex + delta));
      if (ZOOM_LEVELS[newIndex] !== zoom) {
        setZoom(ZOOM_LEVELS[newIndex]);
      }
    },
    [zoom]
  );

  const handleZoomIn = () => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoom);
    if (currentIndex < ZOOM_LEVELS.length - 1) {
      setZoom(ZOOM_LEVELS[currentIndex + 1]);
    }
  };

  const handleZoomOut = () => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoom);
    if (currentIndex > 0) {
      setZoom(ZOOM_LEVELS[currentIndex - 1]);
    }
  };

  const handleResetView = () => {
    setZoom(DEFAULT_ZOOM);
    setOffset({ x: 0, y: 0 });
  };

  const currentPixelColor = hoverPixel
    ? pixels.get(getPixelKey(hoverPixel.x, hoverPixel.y)) || '#FFFFFF'
    : null;

  return (
    <div className="flex flex-col items-center w-full h-full">
      <div className="flex items-center gap-2 mb-3 flex-wrap justify-center">
        <div className="flex items-center gap-1 bg-pixel-panel rounded-lg p-1 border border-pixel-border">
          <button
            onClick={handleZoomOut}
            className="px-3 py-1.5 rounded text-sm hover:bg-slate-700 transition-colors text-slate-300 font-bold"
            disabled={ZOOM_LEVELS.indexOf(zoom) === 0}
          >
            －
          </button>
          <div className="px-3 py-1 bg-slate-800 rounded text-sm text-pixel-accent font-mono min-w-[70px] text-center">
            {zoom}x
          </div>
          <button
            onClick={handleZoomIn}
            className="px-3 py-1.5 rounded text-sm hover:bg-slate-700 transition-colors text-slate-300 font-bold"
            disabled={ZOOM_LEVELS.indexOf(zoom) === ZOOM_LEVELS.length - 1}
          >
            ＋
          </button>
        </div>
        <button
          onClick={handleResetView}
          className="px-3 py-2 bg-pixel-panel rounded-lg text-sm hover:bg-slate-700 transition-colors text-slate-300 border border-pixel-border"
        >
          🔄 重置视图
        </button>
        {hoverPixel && (
          <div className="flex items-center gap-2 bg-pixel-panel rounded-lg px-3 py-2 border border-pixel-border">
            <span className="text-xs text-slate-400">坐标</span>
            <span className="text-sm font-mono text-pixel-accent font-bold">
              ({hoverPixel.x}, {hoverPixel.y})
            </span>
            <div className="w-4 h-4 rounded border border-slate-600" style={{ backgroundColor: currentPixelColor || '#FFF' }} />
          </div>
        )}
        <div className="flex items-center gap-2 bg-pixel-panel rounded-lg px-3 py-2 border border-pixel-border">
          <span className="text-xs text-slate-400">已绘制</span>
          <span className="text-sm font-mono text-green-400 font-bold">{pixels.size}</span>
          <span className="text-xs text-slate-500">/ {width * height}</span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative overflow-auto rounded-xl bg-slate-900/50 border-2 border-pixel-border shadow-inner"
        style={{
          maxWidth: '100%',
          maxHeight: '70vh',
          scrollbarWidth: 'thin',
        }}
        onWheel={handleWheel}
      >
        <div
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px)`,
            padding: '20px',
            minWidth: canvasWidth + 40,
            minHeight: canvasHeight + 40,
          }}
        >
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            className="pixel-canvas-container shadow-2xl cursor-crosshair border border-slate-700"
            style={{
              width: canvasWidth,
              height: canvasHeight,
              cursor: disabled ? 'not-allowed' : isPanningMode ? 'grab' : isDrawing ? 'cell' : 'crosshair',
              touchAction: 'none',
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            onContextMenu={(e) => e.preventDefault()}
          />
        </div>
      </div>

      <div className="mt-3 flex items-center gap-4 text-xs text-slate-400 flex-wrap justify-center">
        <span className="flex items-center gap-1">
          <kbd className="px-2 py-0.5 bg-slate-800 rounded text-slate-300 text-xs">滚轮</kbd> 缩放
        </span>
        <span className="flex items-center gap-1">
          <kbd className="px-2 py-0.5 bg-slate-800 rounded text-slate-300 text-xs">Alt+拖拽</kbd> 平移
        </span>
        <span className="flex items-center gap-1">
          <kbd className="px-2 py-0.5 bg-slate-800 rounded text-slate-300 text-xs">点击/拖拽</kbd> 绘制
        </span>
      </div>
    </div>
  );
};

export default PixelCanvas;
