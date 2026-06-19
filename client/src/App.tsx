import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useQuery, useMutation, useSubscription, useLazyQuery } from '@apollo/client';
import Header from './components/Header';
import PixelCanvas from './components/PixelCanvas';
import ColorPicker from './components/ColorPicker';
import HistoryPanel from './components/HistoryPanel';
import NftExportPanel from './components/NftExportPanel';
import OnlineUsers from './components/OnlineUsers';
import AuthModal from './components/AuthModal';
import LayerPanel from './components/LayerPanel';
import PlagiarismWarning from './components/PlagiarismWarning';
import { useAuth } from './context/AuthContext';
import { User, Layer, PlagiarismCheckResult } from './types';
import {
  GET_ACTIVE_CANVAS,
  GET_ALL_PIXELS,
  SET_PIXEL_MUTATION,
  PIXEL_UPDATED_SUBSCRIPTION,
  GET_ONLINE_USERS,
  USER_JOINED_SUBSCRIPTION,
  CHECK_PLAGIARISM,
  LAYER_UPDATED_SUBSCRIPTION,
  LAYER_DELETED_SUBSCRIPTION,
} from './graphql/queries';
import { DEFAULT_COLOR, GRID_SIZE } from './constants';

type PanelTab = 'tools' | 'layers' | 'history' | 'nft' | 'users';

const App: React.FC = () => {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [showUnauthModal, setShowUnauthModal] = useState(false);
  const [selectedColor, setSelectedColor] = useState(DEFAULT_COLOR);
  const [recentColors, setRecentColors] = useState<string[]>([]);
  const [activePanel, setActivePanel] = useState<PanelTab>('tools');
  const [hoveredPixel, setHoveredPixel] = useState<{ x: number; y: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const notifTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [, setTick] = useState(0);
  const forceUpdate = useCallback(() => setTick((t) => t + 1), []);
  const pixelsByLayerRef = useRef<Map<string, Map<string, string>>>(new Map());
  const [isReplaying, setIsReplaying] = useState(false);
  const replayPixelsRef = useRef<Map<string, string>>(new Map());
  const [pixelVersion, setPixelVersion] = useState(0);
  const bumpPixelVersion = useCallback(() => setPixelVersion((v) => v + 1), []);

  const [activeLayerId, setActiveLayerId] = useState<string | null>(null);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [visibleLayerIds, setVisibleLayerIds] = useState<Set<string>>(new Set());
  const [plagiarismResult, setPlagiarismResult] = useState<PlagiarismCheckResult | null>(null);
  const [isCheckingPlagiarism, setIsCheckingPlagiarism] = useState(false);

  const { data: canvasData, refetch: refetchCanvas } = useQuery(GET_ACTIVE_CANVAS, {
    fetchPolicy: 'cache-first',
  });
  const canvasId = canvasData?.getActiveCanvas?.id;

  useEffect(() => {
    const canvasLayers = canvasData?.getActiveCanvas?.layers;
    if (canvasLayers && canvasLayers.length > 0) {
      setLayers(canvasLayers);
      const visible = new Set(canvasLayers.filter((l: Layer) => l.isVisible).map((l: Layer) => l.id));
      setVisibleLayerIds(visible);
      if (!activeLayerId) {
        const defaultLayer = canvasLayers[canvasLayers.length - 1];
        if (defaultLayer && !defaultLayer.isLocked) {
          setActiveLayerId(defaultLayer.id);
        }
      }
    }
  }, [canvasData, activeLayerId]);

  const visibleLayerIdArray = useMemo(() => Array.from(visibleLayerIds), [visibleLayerIds]);

  const { data: pixelsData, loading: pixelsLoading, refetch: refetchPixels } = useQuery(
    GET_ALL_PIXELS,
    {
      variables: { canvasId, layerIds: visibleLayerIdArray },
      skip: !canvasId,
      fetchPolicy: 'cache-first',
    }
  );

  const mergeLayerPixels = useCallback((layerList: Layer[], pixelsList: any[]) => {
    const sorted = [...layerList].sort((a, b) => a.zIndex - b.zIndex);
    const merged = new Map<string, string>();

    for (const layer of sorted) {
      if (!visibleLayerIds.has(layer.id)) continue;

      const layerPixels = pixelsList.filter((p) => p.layerId === layer.id);
      for (const p of layerPixels) {
        const key = `${p.x},${p.y}`;
        if (p.color !== '#FFFFFF') {
          merged.set(key, p.color);
        }
      }
    }

    return merged;
  }, [visibleLayerIds]);

  const pixels = useMemo(() => {
    if (!pixelsData?.getAllPixels || layers.length === 0) {
      return new Map<string, string>();
    }

    const pixelsByLayer = new Map<string, Map<string, string>>();
    for (const p of pixelsData.getAllPixels) {
      const layerId = p.layerId || 'default';
      if (!pixelsByLayer.has(layerId)) {
        pixelsByLayer.set(layerId, new Map());
      }
      const key = `${p.x},${p.y}`;
      if (p.color !== '#FFFFFF') {
        pixelsByLayer.get(layerId)!.set(key, p.color);
      }
    }
    pixelsByLayerRef.current = pixelsByLayer;

    return mergeLayerPixels(layers, pixelsData.getAllPixels);
  }, [pixelsData, layers, mergeLayerPixels]);

  useEffect(() => {
    if (pixels.size > 0 || pixelsData) {
      bumpPixelVersion();
    }
  }, [pixels, pixelsData, bumpPixelVersion]);

  const { data: onlineData, refetch: refetchOnline } = useQuery(GET_ONLINE_USERS, {
    pollInterval: 30000,
    skip: !canvasId,
  });
  const [onlineUsers, setOnlineUsers] = useState<User[]>([]);

  useEffect(() => {
    if (onlineData?.getOnlineUsers) {
      setOnlineUsers(onlineData.getOnlineUsers);
    }
  }, [onlineData]);

  const showNotification = useCallback((message: string) => {
    if (notifTimeoutRef.current) {
      clearTimeout(notifTimeoutRef.current);
    }
    setNotification(message);
    notifTimeoutRef.current = setTimeout(() => setNotification(null), 2500);
  }, []);

  useSubscription(USER_JOINED_SUBSCRIPTION, {
    skip: !canvasId,
    onData: (options) => {
      const joinedUser = options.data?.data?.userJoined;
      if (joinedUser) {
        setOnlineUsers((prev) => {
          if (prev.some((u) => u.id === joinedUser.id)) return prev;
          return [...prev, joinedUser];
        });
        showNotification(`👋 ${joinedUser.username} 加入了画布`);
        refetchOnline();
      }
    },
  });

  useSubscription(PIXEL_UPDATED_SUBSCRIPTION, {
    variables: { canvasId },
    skip: !canvasId,
    onData: (options) => {
      const update = options.data?.data?.pixelUpdated;
      if (update) {
        const layerId = update.layerId || 'default';
        if (!pixelsByLayerRef.current.has(layerId)) {
          pixelsByLayerRef.current.set(layerId, new Map());
        }
        const key = `${update.x},${update.y}`;
        pixelsByLayerRef.current.get(layerId)!.set(key, update.color);
        forceUpdate();

        if (!isReplaying) {
          bumpPixelVersion();
        }

        if (update.userId !== Number(user?.id) && !isReplaying) {
          showNotification(`🎨 ${update.username} 绘制了像素 (${update.x}, ${update.y})`);
        }
      }
    },
  });

  useSubscription(LAYER_UPDATED_SUBSCRIPTION, {
    variables: { canvasId },
    skip: !canvasId,
    onData: (options) => {
      const updatedLayer = options.data?.data?.layerUpdated;
      if (updatedLayer) {
        setLayers((prev) => {
          const idx = prev.findIndex((l) => l.id === updatedLayer.id);
          if (idx >= 0) {
            const newLayers = [...prev];
            newLayers[idx] = updatedLayer;
            return newLayers;
          }
          return [...prev, updatedLayer];
        });
        if (updatedLayer.isVisible) {
          setVisibleLayerIds((prev) => new Set([...prev, updatedLayer.id]));
        } else {
          setVisibleLayerIds((prev) => {
            const newSet = new Set(prev);
            newSet.delete(updatedLayer.id);
            return newSet;
          });
        }
        refetchPixels();
      }
    },
  });

  useSubscription(LAYER_DELETED_SUBSCRIPTION, {
    variables: { canvasId },
    skip: !canvasId,
    onData: (options) => {
      const deletedId = options.data?.data?.layerDeleted;
      if (deletedId) {
        setLayers((prev) => prev.filter((l) => l.id !== deletedId));
        setVisibleLayerIds((prev) => {
          const newSet = new Set(prev);
          newSet.delete(deletedId);
          return newSet;
        });
        pixelsByLayerRef.current.delete(deletedId);
        if (activeLayerId === deletedId) {
          const remaining = layers.filter((l) => l.id !== deletedId && !l.isLocked);
          if (remaining.length > 0) {
            setActiveLayerId(remaining[remaining.length - 1].id);
          }
        }
        forceUpdate();
        bumpPixelVersion();
      }
    },
  });

  const [setPixel] = useMutation(SET_PIXEL_MUTATION);

  const [checkPlagiarismQuery] = useLazyQuery(CHECK_PLAGIARISM, {
    fetchPolicy: 'no-cache',
    onCompleted: (data) => {
      setPlagiarismResult(data.checkPlagiarism);
      setIsCheckingPlagiarism(false);
    },
    onError: (err) => {
      setIsCheckingPlagiarism(false);
      alert(err.graphQLErrors?.[0]?.message || err.message);
    },
  });

  const handleCheckPlagiarism = useCallback(() => {
    if (!canvasId) return;
    setIsCheckingPlagiarism(true);
    checkPlagiarismQuery({
      variables: {
        canvasId,
        layerId: activeLayerId || undefined,
        threshold: 0.9,
      },
    });
  }, [canvasId, activeLayerId, checkPlagiarismQuery]);

  const handleReplayStart = useCallback(() => {
    setIsReplaying(true);
    replayPixelsRef.current = new Map();
    showNotification('⏱️ 开始回放历史');
  }, [showNotification]);

  const handleReplayProgress = useCallback((pixels: Map<string, string>) => {
    replayPixelsRef.current = pixels;
    bumpPixelVersion();
  }, [bumpPixelVersion]);

  const handleReplayEnd = useCallback(() => {
    setIsReplaying(false);
    replayPixelsRef.current = new Map();
    bumpPixelVersion();
    showNotification('✅ 回放完成');
  }, [bumpPixelVersion, showNotification]);

  const displayPixels = isReplaying ? replayPixelsRef.current : pixels;

  const handleActiveLayerChange = useCallback((layerId: string) => {
    const layer = layers.find((l) => l.id === layerId);
    if (layer && !layer.isLocked) {
      setActiveLayerId(layerId);
    }
  }, [layers]);

  const handleToggleLayerVisibility = useCallback((layerId: string) => {
    setVisibleLayerIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(layerId)) {
        newSet.delete(layerId);
      } else {
        newSet.add(layerId);
      }
      return newSet;
    });
  }, []);

  const handleLayersChange = useCallback((newLayers: Layer[]) => {
    setLayers(newLayers);
    const visible = new Set(newLayers.filter((l) => l.isVisible).map((l) => l.id));
    setVisibleLayerIds(visible);
    if (newLayers.length > 0 && !activeLayerId) {
      const defaultLayer = newLayers[newLayers.length - 1];
      if (defaultLayer && !defaultLayer.isLocked) {
        setActiveLayerId(defaultLayer.id);
      }
    }
  }, [activeLayerId]);

  const activeLayer = useMemo(() => layers.find((l) => l.id === activeLayerId), [layers, activeLayerId]);
  const isActiveLayerLocked = activeLayer?.isLocked ?? false;

  const handlePixelClick = async (x: number, y: number) => {
    if (!isAuthenticated) {
      setShowUnauthModal(true);
      return;
    }
    if (!canvasId) return;
    if (!activeLayerId) {
      showNotification('❌ 请先选择一个图层');
      return;
    }
    if (isActiveLayerLocked) {
      showNotification('❌ 当前图层已锁定，请选择其他图层');
      return;
    }

    const key = `${x},${y}`;
    const currentColor = pixels.get(key);
    if (currentColor === selectedColor) return;

    const newMap = new Map(pixels);
    newMap.set(key, selectedColor);
    bumpPixelVersion();

    try {
      await setPixel({
        variables: { x, y, color: selectedColor, canvasId, layerId: activeLayerId },
      });
    } catch (err: any) {
      const message = err?.graphQLErrors?.[0]?.message || '绘制失败';
      showNotification(`❌ ${message}`);
      const revertMap = new Map(pixels);
      if (currentColor) {
        revertMap.set(key, currentColor);
      } else {
        revertMap.delete(key);
      }
      bumpPixelVersion();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && (e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
        e.preventDefault();
        setIsDrawing((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const panelTabs: { key: PanelTab; label: string; icon: string }[] = [
    { key: 'tools', label: '工具', icon: '🎨' },
    { key: 'layers', label: '图层', icon: '📑' },
    { key: 'history', label: '历史', icon: '📜' },
    { key: 'nft', label: '版权', icon: '💎' },
    { key: 'users', label: '用户', icon: '👥' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        canvasName={canvasData?.getActiveCanvas?.name}
        onlineCount={onlineUsers.length}
        totalPixels={pixels.size}
      />

      {notification && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-top-4 fade-in duration-300">
          <div className="panel px-5 py-3 text-sm text-white shadow-2xl border-pixel-accent/50">
            {notification}
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col lg:flex-row gap-4 p-4 max-w-[1920px] w-full mx-auto">
        <div className="flex-1 min-w-0">
          {pixelsLoading && (
            <div className="panel p-8 text-center">
              <div className="text-4xl mb-3 animate-pulse">🎨</div>
              <div className="text-slate-400 text-sm">正在加载画布数据...</div>
            </div>
          )}

          {!pixelsLoading && (
            <div className="panel p-4 sm:p-6">
              {isReplaying && (
                <div className="mb-4 px-4 py-2 bg-amber-500/20 border border-amber-500/50 rounded-lg text-amber-200 text-sm text-center">
                  ⏱️ 历史回放模式 — 正在重放像素修改历史
                </div>
              )}
              {activeLayer && (
                <div className="mb-4 px-4 py-2 bg-purple-500/20 border border-purple-500/50 rounded-lg flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-purple-300 text-sm">
                      📑 当前图层: <strong className="text-purple-100">{activeLayer.name}</strong>
                    </span>
                    {isActiveLayerLocked && (
                      <span className="text-amber-400 text-xs">🔒 已锁定</span>
                    )}
                  </div>
                  <button
                    onClick={handleCheckPlagiarism}
                    disabled={isCheckingPlagiarism || !isAuthenticated}
                    className="px-4 py-1.5 bg-gradient-to-r from-rose-500 to-orange-500 text-white rounded-lg text-xs font-medium hover:from-rose-600 hover:to-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg"
                  >
                    {isCheckingPlagiarism ? '检测中...' : '🔍 抄袭检测'}
                  </button>
                </div>
              )}
              <PixelCanvas
                width={canvasData?.getActiveCanvas?.width || GRID_SIZE}
                height={canvasData?.getActiveCanvas?.height || GRID_SIZE}
                pixels={displayPixels}
                pixelVersion={pixelVersion}
                selectedColor={selectedColor}
                isDrawing={isDrawing && !isReplaying}
                onPixelClick={handlePixelClick}
                onPixelHover={(x, y) => {
                  if (x !== null && y !== null) {
                    setHoveredPixel({ x, y });
                  } else {
                    setHoveredPixel(null);
                  }
                }}
                disabled={!isAuthenticated || isReplaying || isActiveLayerLocked}
              />
            </div>
          )}

          <div className="mt-4 panel p-4 lg:hidden">
            <div className="flex gap-1 mb-4 bg-slate-800 rounded-lg p-1 overflow-x-auto">
              {panelTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActivePanel(tab.key)}
                  className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all whitespace-nowrap ${
                    activePanel === tab.key
                      ? 'bg-pixel-accent text-white shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  <span className="mr-1">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="max-h-[400px] overflow-y-auto">
              {activePanel === 'tools' && (
                <ColorPicker
                  selectedColor={selectedColor}
                  onColorSelect={setSelectedColor}
                  recentColors={recentColors}
                  onRecentColorsChange={setRecentColors}
                />
              )}
              {activePanel === 'layers' && canvasId && (
                <LayerPanel
                  canvasId={canvasId}
                  activeLayerId={activeLayerId}
                  visibleLayerIds={visibleLayerIds}
                  onActiveLayerChange={handleActiveLayerChange}
                  onToggleLayerVisibility={handleToggleLayerVisibility}
                  onLayersChange={handleLayersChange}
                />
              )}
              {activePanel === 'history' && (
                <HistoryPanel
                  canvasId={canvasId}
                  userId={user?.id}
                  selectedPixel={hoveredPixel}
                  onReplayStart={handleReplayStart}
                  onReplayProgress={handleReplayProgress}
                  onReplayEnd={handleReplayEnd}
                />
              )}
              {activePanel === 'nft' && canvasId && (
                <NftExportPanel canvasId={canvasId} />
              )}
              {activePanel === 'users' && (
                <OnlineUsers users={onlineUsers} currentUserId={user?.id} />
              )}
            </div>
          </div>
        </div>

        <aside className="hidden lg:flex flex-col w-80 flex-shrink-0 gap-4">
          <div className="panel p-4">
            <ColorPicker
              selectedColor={selectedColor}
              onColorSelect={setSelectedColor}
              recentColors={recentColors}
              onRecentColorsChange={setRecentColors}
            />
          </div>

          {canvasId && (
            <div className="panel p-4">
              <LayerPanel
                canvasId={canvasId}
                activeLayerId={activeLayerId}
                visibleLayerIds={visibleLayerIds}
                onActiveLayerChange={handleActiveLayerChange}
                onToggleLayerVisibility={handleToggleLayerVisibility}
                onLayersChange={handleLayersChange}
              />
            </div>
          )}

          <div className="panel p-4 flex-1 min-h-0 flex flex-col">
            <div className="flex gap-1 mb-4 bg-slate-800 rounded-lg p-1 flex-wrap">
              {[
                { key: 'history', label: '历史', icon: '📜' },
                { key: 'nft', label: '版权', icon: '💎' },
                { key: 'users', label: '用户', icon: '👥' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActivePanel(tab.key as PanelTab)}
                  className={`flex-1 py-2 px-1.5 rounded-md text-xs font-medium transition-all ${
                    activePanel === tab.key
                      ? 'bg-pixel-accent text-white shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  <span className="mr-0.5">{tab.icon}</span>
                  <span className="hidden xl:inline">{tab.label}</span>
                </button>
              ))}
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              {activePanel === 'history' && (
                <HistoryPanel
                  canvasId={canvasId}
                  userId={user?.id}
                  selectedPixel={hoveredPixel}
                  onReplayStart={handleReplayStart}
                  onReplayProgress={handleReplayProgress}
                  onReplayEnd={handleReplayEnd}
                />
              )}
              {activePanel === 'nft' && canvasId && (
                <div className="h-full overflow-y-auto pr-1 -mr-1">
                  <NftExportPanel canvasId={canvasId} />
                </div>
              )}
              {activePanel === 'users' && <OnlineUsers users={onlineUsers} currentUserId={user?.id} />}
            </div>
          </div>
        </aside>
      </main>

      <footer className="mt-auto border-t border-pixel-border py-4 px-4">
        <div className="max-w-[1920px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-4">
            <span>🎨 Pixel Art Platform v2.0.0</span>
            <span>•</span>
            <span>支持图层 · 防抄袭检测</span>
            <span>•</span>
            <span>
              {GRID_SIZE}x{GRID_SIZE} 画布
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span>
              按 <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-400">空格</kbd> 切换持续绘制模式
            </span>
            <span>•</span>
            <span>© 2024</span>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={showUnauthModal}
        onClose={() => setShowUnauthModal(false)}
      />

      <PlagiarismWarning
        result={plagiarismResult}
        onClose={() => setPlagiarismResult(null)}
        onCheckAgain={handleCheckPlagiarism}
      />

      {!isAuthenticated && !authLoading && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 panel px-5 py-3 flex items-center gap-3 shadow-2xl border-amber-500/30">
          <div className="text-2xl">🔐</div>
          <div>
            <div className="text-sm font-medium text-white">登录后开始绘制</div>
            <div className="text-xs text-slate-400">实时协作 · 图层管理 · 防抄袭检测 · 版权导出</div>
          </div>
          <button
            onClick={() => setShowUnauthModal(true)}
            className="btn-primary py-1.5 text-sm"
          >
            立即登录
          </button>
        </div>
      )}
    </div>
  );
};

export default App;
