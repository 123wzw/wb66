import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useQuery } from '@apollo/client';
import { PixelChange } from '../types';
import { GET_CANVAS_HISTORY, GET_USER_PIXEL_HISTORY, GET_PIXEL_HISTORY } from '../graphql/queries';

interface HistoryPanelProps {
  canvasId: string;
  userId?: string;
  selectedPixel?: { x: number; y: number } | null;
  onPixelClick?: (x: number, y: number) => void;
  onReplayStart?: () => void;
  onReplayProgress?: (pixels: Map<string, string>) => void;
  onReplayEnd?: () => void;
}

const REPLAY_SPEEDS = [
  { label: '0.5x', value: 8 },
  { label: '1x', value: 16 },
  { label: '2x', value: 32 },
  { label: '5x', value: 80 },
  { label: '10x', value: 160 },
  { label: '极速', value: 500 },
];

const HistoryPanel: React.FC<HistoryPanelProps> = ({
  canvasId,
  userId,
  selectedPixel,
  onPixelClick,
  onReplayStart,
  onReplayProgress,
  onReplayEnd,
}) => {
  const [activeTab, setActiveTab] = useState<'canvas' | 'user' | 'pixel'>('canvas');
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const LIMIT = 20;
  const [replayIndex, setReplayIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(2);
  const animationRef = useRef<number | null>(null);
  const replayPixelsRef = useRef<Map<string, string>>(new Map());
  const lastFrameTimeRef = useRef(0);
  const frameAccumulatorRef = useRef(0);

  const pixelsPerFrame = REPLAY_SPEEDS[speedIdx].value;

  useEffect(() => {
    setOffset(0);
    setHasMore(true);
    setReplayIndex(0);
    setIsPlaying(false);
    replayPixelsRef.current = new Map();
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, [activeTab, canvasId, userId, selectedPixel]);

  const variables = activeTab === 'canvas'
    ? { canvasId, limit: LIMIT + 1, offset }
    : activeTab === 'user' && userId
    ? { userId, canvasId, limit: LIMIT + 1, offset }
    : activeTab === 'pixel' && selectedPixel
    ? { x: selectedPixel.x, y: selectedPixel.y, canvasId, limit: LIMIT + 1, offset }
    : null;

  const query =
    activeTab === 'canvas'
      ? GET_CANVAS_HISTORY
      : activeTab === 'user'
      ? GET_USER_PIXEL_HISTORY
      : GET_PIXEL_HISTORY;

  const { data, loading, fetchMore } = useQuery(query, {
    variables,
    skip:
      (activeTab === 'user' && !userId) || (activeTab === 'pixel' && !selectedPixel),
    fetchPolicy: 'cache-first',
  });

  const history: PixelChange[] = useMemo(() => {
    const list: PixelChange[] =
      activeTab === 'canvas'
        ? data?.getCanvasHistory || []
        : activeTab === 'user'
        ? data?.getUserPixelHistory || []
        : data?.getPixelHistory || [];
    return list.slice(0, LIMIT + offset);
  }, [activeTab, data, LIMIT, offset]);

  useEffect(() => {
    const total =
      activeTab === 'canvas'
        ? data?.getCanvasHistory?.length || 0
        : activeTab === 'user'
        ? data?.getUserPixelHistory?.length || 0
        : data?.getPixelHistory?.length || 0;
    setHasMore(total > LIMIT + offset);
  }, [data, activeTab, LIMIT, offset]);

  const handleLoadMore = () => {
    fetchMore({
      variables: { offset: offset + LIMIT },
      updateQuery: (prev, { fetchMoreResult }) => {
        if (!fetchMoreResult) return prev;
        const key =
          activeTab === 'canvas'
            ? 'getCanvasHistory'
            : activeTab === 'user'
            ? 'getUserPixelHistory'
            : 'getPixelHistory';
        return {
          [key]: [...(prev[key] || []), ...fetchMoreResult[key]],
        };
      },
    });
    setOffset((prev) => prev + LIMIT);
  };

  const formatTime = (iso: string) => {
    const date = new Date(iso);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}小时前`;
    const days = Math.floor(hours / 24);
    return `${days}天前`;
  };

  const sortedHistory = useMemo(() => {
    return [...history].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }, [history]);

  const runReplayFrame = useCallback(
    (now: number) => {
      const delta = now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;
      frameAccumulatorRef.current += delta;

      const frameInterval = 1000 / 60;
      if (frameAccumulatorRef.current >= frameInterval) {
        frameAccumulatorRef.current = 0;

        setReplayIndex((prevIdx) => {
          const nextIdx = Math.min(prevIdx + pixelsPerFrame, sortedHistory.length);

          for (let i = prevIdx; i < nextIdx; i++) {
            const change = sortedHistory[i];
            const key = `${change.x},${change.y}`;
            replayPixelsRef.current.set(key, change.color);
          }

          onReplayProgress?.(new Map(replayPixelsRef.current));

          if (nextIdx >= sortedHistory.length) {
            setIsPlaying(false);
            onReplayEnd?.();
            return sortedHistory.length;
          }

          return nextIdx;
        });
      }

      animationRef.current = requestAnimationFrame(runReplayFrame);
    },
    [sortedHistory, pixelsPerFrame, onReplayProgress, onReplayEnd]
  );

  const startReplay = useCallback(() => {
    if (sortedHistory.length === 0) return;
    setReplayIndex(0);
    replayPixelsRef.current = new Map();
    setIsPlaying(true);
    onReplayStart?.();
    lastFrameTimeRef.current = performance.now();
    frameAccumulatorRef.current = 0;
    animationRef.current = requestAnimationFrame(runReplayFrame);
  }, [sortedHistory, runReplayFrame, onReplayStart]);

  const pauseReplay = useCallback(() => {
    setIsPlaying(false);
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  const resetReplay = useCallback(() => {
    pauseReplay();
    setReplayIndex(0);
    replayPixelsRef.current = new Map();
    onReplayProgress?.(new Map());
    onReplayEnd?.();
  }, [pauseReplay, onReplayProgress, onReplayEnd]);

  const togglePlay = () => {
    if (isPlaying) {
      pauseReplay();
    } else {
      if (replayIndex === 0 || replayIndex >= sortedHistory.length) {
        startReplay();
      } else {
        lastFrameTimeRef.current = performance.now();
        setIsPlaying(true);
        animationRef.current = requestAnimationFrame(runReplayFrame);
      }
    }
  };

  const cycleSpeed = () => {
    setSpeedIdx((prev) => (prev + 1) % REPLAY_SPEEDS.length);
  };

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  const progress =
    sortedHistory.length > 0 ? (replayIndex / sortedHistory.length) * 100 : 0;

  const showReplay = activeTab !== 'pixel' && sortedHistory.length > 1;

  return (
    <div className="flex flex-col h-full">
      <div className="flex gap-1 mb-3 bg-slate-800 rounded-lg p-1">
        {[
          { key: 'canvas', label: '全局' },
          { key: 'user', label: '我的', disabled: !userId },
          { key: 'pixel', label: '像素', disabled: !selectedPixel },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            disabled={tab.disabled as boolean}
            className={`flex-1 py-2 px-2 rounded-md text-xs font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-pixel-accent text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-transparent'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {showReplay && (
        <div className="mb-3 p-3 bg-slate-800/50 rounded-lg border border-pixel-border">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-300 font-medium">⏱️ 历史回放</span>
            <button
              onClick={cycleSpeed}
              className="text-xs text-pixel-accent hover:text-indigo-400 font-medium"
              title="点击切换速度"
            >
              {REPLAY_SPEEDS[speedIdx].label}
            </button>
          </div>
          <div className="flex items-center gap-2 mb-2">
            <button
              onClick={togglePlay}
              className="flex-1 py-1.5 bg-pixel-accent hover:bg-indigo-500 text-white text-xs rounded-md transition-all active:scale-95"
            >
              {isPlaying ? '⏸️ 暂停' : replayIndex === 0 ? '▶️ 播放' : '▶️ 继续'}
            </button>
            <button
              onClick={resetReplay}
              className="py-1.5 px-3 bg-slate-700 hover:bg-slate-600 text-white text-xs rounded-md transition-all active:scale-95"
              title="重置"
            >
              ↺
            </button>
          </div>
          <div className="relative h-2 bg-slate-700 rounded-full overflow-hidden cursor-pointer"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = (e.clientX - rect.left) / rect.width;
              const targetIdx = Math.floor(pct * sortedHistory.length);
              const newMap = new Map<string, string>();
              for (let i = 0; i < targetIdx; i++) {
                const change = sortedHistory[i];
                newMap.set(`${change.x},${change.y}`, change.color);
              }
              replayPixelsRef.current = newMap;
              setReplayIndex(targetIdx);
              onReplayProgress?.(new Map(newMap));
            }}
          >
            <div
              className="h-full bg-gradient-to-r from-pixel-accent to-purple-500 transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between mt-1 text-[10px] text-slate-500">
            <span>{replayIndex} 笔修改</span>
            <span>共 {sortedHistory.length} 笔</span>
          </div>
        </div>
      )}

      {activeTab === 'pixel' && !selectedPixel && (
        <div className="text-center py-8 text-slate-500 text-sm">
          <div className="text-3xl mb-2">🖱️</div>
          在画布上悬停以查看像素历史
        </div>
      )}

      {activeTab === 'user' && !userId && (
        <div className="text-center py-8 text-slate-500 text-sm">
          <div className="text-3xl mb-2">🔐</div>
          登录后查看你的绘制历史
        </div>
      )}

      {variables && (
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 -mr-1">
          {loading && history.length === 0 && (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="animate-pulse bg-slate-800 rounded-lg p-3 h-16" />
              ))}
            </div>
          )}

          {!loading && history.length === 0 && (
            <div className="text-center py-8 text-slate-500 text-sm">
              <div className="text-3xl mb-2">📜</div>
              暂无历史记录
            </div>
          )}

          {history.map((change) => (
            <div
              key={change.id}
              onClick={() => onPixelClick?.(change.x, change.y)}
              className="flex items-center gap-3 p-3 bg-slate-800/50 hover:bg-slate-800 rounded-lg cursor-pointer transition-all border border-transparent hover:border-pixel-border group"
            >
              <div
                className="w-10 h-10 rounded-md border border-slate-600 flex-shrink-0 group-hover:scale-110 transition-transform shadow-md"
                style={{ backgroundColor: change.color }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-mono text-pixel-accent font-bold">
                    ({change.x}, {change.y})
                  </span>
                  <span className="text-slate-400 text-xs">
                    #{change.color}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                  {change.user && (
                    <span className="truncate max-w-[100px]">
                      👤 {change.user.username}
                    </span>
                  )}
                  <span>•</span>
                  <span>{formatTime(change.createdAt)}</span>
                </div>
              </div>
            </div>
          ))}

          {hasMore && (
            <button
              onClick={handleLoadMore}
              disabled={loading}
              className="w-full py-2 text-center text-sm text-slate-400 hover:text-pixel-accent transition-colors disabled:opacity-50"
            >
              {loading ? '加载中...' : '📥 加载更多'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default HistoryPanel;
