import React, { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client';
import { Layer } from '../types';
import {
  GET_LAYERS,
  CREATE_LAYER,
  UPDATE_LAYER,
  DELETE_LAYER,
  MERGE_LAYERS,
} from '../graphql/queries';
import { useAuth } from '../context/AuthContext';

interface LayerPanelProps {
  canvasId: string;
  activeLayerId: string | null;
  visibleLayerIds: Set<string>;
  onActiveLayerChange: (layerId: string) => void;
  onToggleLayerVisibility: (layerId: string) => void;
  onLayersChange?: (layers: Layer[]) => void;
}

const LayerPanel: React.FC<LayerPanelProps> = ({
  canvasId,
  activeLayerId,
  visibleLayerIds,
  onActiveLayerChange,
  onToggleLayerVisibility,
  onLayersChange,
}) => {
  const { user } = useAuth();
  const [newLayerName, setNewLayerName] = useState('');
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [selectedLayerIds, setSelectedLayerIds] = useState<Set<string>>(new Set());
  const [targetLayerId, setTargetLayerId] = useState<string | null>(null);

  const { data, refetch } = useQuery(GET_LAYERS, {
    variables: { canvasId },
    skip: !canvasId,
    fetchPolicy: 'cache-and-network',
    onCompleted: (data) => {
      if (data?.getLayers && onLayersChange) {
        onLayersChange(data.getLayers);
      }
    },
  });

  const layers: Layer[] = data?.getLayers || [];
  const sortedLayers = [...layers].sort((a, b) => b.zIndex - a.zIndex);

  const [createLayer, { loading: creating }] = useMutation(CREATE_LAYER, {
    onCompleted: () => {
      setNewLayerName('');
      refetch();
    },
    onError: (err) => {
      alert(err.graphQLErrors?.[0]?.message || err.message);
    },
  });

  const [updateLayer, { loading: updating }] = useMutation(UPDATE_LAYER, {
    onCompleted: () => refetch(),
    onError: (err) => {
      alert(err.graphQLErrors?.[0]?.message || err.message);
    },
  });

  const [deleteLayer, { loading: deleting }] = useMutation(DELETE_LAYER, {
    onCompleted: () => {
      refetch();
      if (onLayersChange) {
        const newLayers = layers.filter(l => l.id !== activeLayerId);
        if (newLayers.length > 0) {
          onActiveLayerChange(newLayers[newLayers.length - 1].id);
        }
      }
    },
    onError: (err) => {
      alert(err.graphQLErrors?.[0]?.message || err.message);
    },
  });

  const [mergeLayers, { loading: merging }] = useMutation(MERGE_LAYERS, {
    onCompleted: () => {
      setShowMergeModal(false);
      setSelectedLayerIds(new Set());
      setTargetLayerId(null);
      refetch();
    },
    onError: (err) => {
      alert(err.graphQLErrors?.[0]?.message || err.message);
    },
  });

  const handleCreateLayer = () => {
    if (!newLayerName.trim()) {
      alert('请输入图层名称');
      return;
    }
    createLayer({
      variables: {
        canvasId,
        name: newLayerName.trim(),
      },
    });
  };

  const handleToggleVisibility = (layerId: string) => {
    const layer = layers.find(l => l.id === layerId);
    if (!layer) return;
    updateLayer({
      variables: {
        id: layerId,
        isVisible: !layer.isVisible,
      },
    });
    onToggleLayerVisibility(layerId);
  };

  const handleToggleLock = (layerId: string) => {
    const layer = layers.find(l => l.id === layerId);
    if (!layer) return;
    updateLayer({
      variables: {
        id: layerId,
        isLocked: !layer.isLocked,
      },
    });
  };

  const handleDeleteLayer = (layerId: string) => {
    if (!confirm('确定要删除这个图层吗？图层上的所有像素将会消失。')) {
      return;
    }
    deleteLayer({
      variables: { id: layerId },
    });
  };

  const handleOpacityChange = (layerId: string, value: number) => {
    updateLayer({
      variables: {
        id: layerId,
        opacity: value,
      },
    });
  };

  const handleRename = (layerId: string) => {
    const layer = layers.find(l => l.id === layerId);
    if (!layer) return;
    const newName = prompt('输入新的图层名称：', layer.name);
    if (newName && newName.trim() && newName !== layer.name) {
      updateLayer({
        variables: {
          id: layerId,
          name: newName.trim(),
        },
      });
    }
  };

  const handleMoveUp = (index: number) => {
    const layer = sortedLayers[index];
    const aboveLayer = sortedLayers[index - 1];
    if (!layer || !aboveLayer) return;
    const newZIndex = aboveLayer.zIndex + 1;
    updateLayer({
      variables: {
        id: layer.id,
        zIndex: newZIndex,
      },
    });
  };

  const handleMoveDown = (index: number) => {
    const layer = sortedLayers[index];
    const belowLayer = sortedLayers[index + 1];
    if (!layer || !belowLayer) return;
    const newZIndex = belowLayer.zIndex - 1;
    updateLayer({
      variables: {
        id: layer.id,
        zIndex: newZIndex,
      },
    });
  };

  const handleMergeSelected = () => {
    if (selectedLayerIds.size < 2) {
      alert('请至少选择2个图层进行合并');
      return;
    }
    if (!targetLayerId) {
      alert('请选择目标图层');
      return;
    }
    if (selectedLayerIds.has(targetLayerId)) {
      alert('目标图层不能在源图层列表中');
      return;
    }
    if (!confirm(`确定要将选中的图层合并到「${layers.find(l => l.id === targetLayerId)?.name}」吗？`)) {
      return;
    }
    mergeLayers({
      variables: {
        sourceLayerIds: Array.from(selectedLayerIds),
        targetLayerId,
      },
    });
  };

  const toggleLayerSelection = (layerId: string) => {
    const newSet = new Set(selectedLayerIds);
    if (newSet.has(layerId)) {
      newSet.delete(layerId);
    } else {
      newSet.add(layerId);
    }
    setSelectedLayerIds(newSet);
  };

  const loading = creating || updating || deleting || merging;

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-purple-50 to-blue-50">
        <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
          <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          图层管理
        </h3>
      </div>

      <div className="p-4 space-y-3 max-h-96 overflow-y-auto">
        {sortedLayers.length === 0 && (
          <div className="text-center text-gray-400 py-8">
            暂无图层，创建一个开始创作吧
          </div>
        )}

        {sortedLayers.map((layer, index) => (
          <div
            key={layer.id}
            className={`p-3 rounded-lg border-2 transition-all ${
              activeLayerId === layer.id
                ? 'border-purple-400 bg-purple-50 shadow-sm'
                : 'border-gray-200 bg-gray-50 hover:border-gray-300'
            } ${
              layer.isLocked ? 'opacity-60' : ''
            }`}
          >
            <div className="flex items-center gap-2 mb-2">
              <button
                onClick={() => onActiveLayerChange(layer.id)}
                disabled={layer.isLocked}
                className={`flex-1 text-left font-medium truncate ${
                  layer.isLocked ? 'cursor-not-allowed text-gray-400' : 'cursor-pointer text-gray-700 hover:text-purple-600'
                }`}
                title={layer.name}
              >
                {layer.name}
              </button>

              <button
                onClick={() => handleToggleVisibility(layer.id)}
                className="p-1.5 rounded hover:bg-white transition-colors"
                title={layer.isVisible ? '隐藏图层' : '显示图层'}
              >
                {layer.isVisible ? (
                  <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  </svg>
                )}
              </button>

              <button
                onClick={() => handleToggleLock(layer.id)}
                className="p-1.5 rounded hover:bg-white transition-colors"
                title={layer.isLocked ? '解锁图层' : '锁定图层'}
              >
                {layer.isLocked ? (
                  <svg className="w-4 h-4 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
                  </svg>
                )}
              </button>

              <div className="relative group">
                <button className="p-1.5 rounded hover:bg-white transition-colors">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                  </svg>
                </button>
                <div className="absolute right-0 top-full mt-1 w-36 bg-white rounded-lg shadow-lg border border-gray-200 py-1 hidden group-hover:block z-10">
                  <button
                    onClick={() => handleRename(layer.id)}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100"
                  >
                    重命名
                  </button>
                  <button
                    onClick={() => handleMoveUp(index)}
                    disabled={index === 0}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    上移一层
                  </button>
                  <button
                    onClick={() => handleMoveDown(index)}
                    disabled={index === sortedLayers.length - 1}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    下移一层
                  </button>
                  <div className="border-t border-gray-100 my-1" />
                  <button
                    onClick={() => handleDeleteLayer(layer.id)}
                    disabled={layers.length <= 1}
                    className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    删除图层
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-gray-500">不透明度:</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={layer.opacity}
                onChange={(e) => handleOpacityChange(layer.id, parseFloat(e.target.value))}
                className="flex-1 h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-purple-500"
                disabled={updating || deleting}
              />
              <span className="text-gray-600 w-10 text-right">{Math.round(layer.opacity * 100)}%</span>
            </div>

            {layer.user && (
              <div className="mt-1 text-xs text-gray-400">
                由 {layer.user.username} 创建
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="p-4 border-t border-gray-200 bg-gray-50 space-y-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={newLayerName}
            onChange={(e) => setNewLayerName(e.target.value)}
            placeholder="新图层名称"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent"
            onKeyDown={(e) => e.key === 'Enter' && handleCreateLayer()}
          />
          <button
            onClick={handleCreateLayer}
            disabled={loading || !user}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {creating ? '创建中...' : '+ 新建'}
          </button>
        </div>

        <button
          onClick={() => setShowMergeModal(true)}
          disabled={layers.length < 2 || !user}
          className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          合并图层...
        </button>
      </div>

      {showMergeModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-purple-50 to-blue-50">
              <h3 className="text-lg font-bold text-gray-800">合并图层</h3>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  选择要合并的源图层（至少2个）：
                </label>
                <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-200 rounded-lg p-2">
                  {sortedLayers.map((layer) => (
                    <label
                      key={layer.id}
                      className="flex items-center gap-3 p-2 rounded hover:bg-gray-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedLayerIds.has(layer.id)}
                        onChange={() => toggleLayerSelection(layer.id)}
                        className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500"
                      />
                      <span className="text-sm text-gray-700">{layer.name}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  合并到目标图层：
                </label>
                <select
                  value={targetLayerId || ''}
                  onChange={(e) => setTargetLayerId(e.target.value || null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
                >
                  <option value="">请选择目标图层...</option>
                  {sortedLayers
                    .filter(l => !selectedLayerIds.has(l.id))
                    .map((layer) => (
                      <option key={layer.id} value={layer.id}>
                        {layer.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div className="p-4 border-t border-gray-200 bg-gray-50 flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowMergeModal(false);
                  setSelectedLayerIds(new Set());
                  setTargetLayerId(null);
                }}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-100 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleMergeSelected}
                disabled={selectedLayerIds.size < 2 || !targetLayerId || merging}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {merging ? '合并中...' : '确认合并'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LayerPanel;
