import React, { useState } from 'react';
import { useLazyQuery, useMutation } from '@apollo/client';
import { NftMetadata } from '../types';
import { EXPORT_NFT_METADATA, DOWNLOAD_NFT_JSON } from '../graphql/queries';
import { useAuth } from '../context/AuthContext';

interface NftExportPanelProps {
  canvasId: string;
}

const NftExportPanel: React.FC<NftExportPanelProps> = ({ canvasId }) => {
  const { user } = useAuth();
  const [authorName, setAuthorName] = useState(user?.username || '');
  const [authorWallet, setAuthorWallet] = useState('');
  const [description, setDescription] = useState('');
  const [metadata, setMetadata] = useState<NftMetadata | null>(null);
  const [showJson, setShowJson] = useState(false);

  const [exportMetadata, { loading: previewLoading }] = useLazyQuery(EXPORT_NFT_METADATA, {
    onCompleted: (data) => {
      setMetadata(data.exportNftMetadata);
    },
    onError: (err) => {
      alert(err.graphQLErrors?.[0]?.message || err.message);
    },
  });

  const [downloadJson, { loading: downloadLoading }] = useMutation(DOWNLOAD_NFT_JSON, {
    onCompleted: (data) => {
      const jsonStr = data.downloadNftJson;
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pixel-art-nft-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },
    onError: (err) => {
      alert(err.graphQLErrors?.[0]?.message || err.message);
    },
  });

  const handlePreview = () => {
    if (!authorName.trim() === '') {
      alert('请输入作者名称');
      return;
    }
    exportMetadata({
      variables: {
        canvasId,
        authorName: authorName.trim(),
        authorWallet: authorWallet.trim() || undefined,
        description: description.trim() || undefined,
      },
    });
  };

  const handleDownload = () => {
    if (!authorName.trim()) {
      alert('请输入作者名称');
      return;
    }
    downloadJson({
      variables: {
        canvasId,
        authorName: authorName.trim(),
        authorWallet: authorWallet.trim() || undefined,
        description: description.trim() || undefined,
      },
    });
  };

  const handleDownloadSvg = () => {
    if (!metadata?.image) return;
    const base64 = metadata.image.split(',')[1];
    const binary = atob(base64);
    const blob = new Blob([binary], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${metadata.name}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 rounded-xl p-4 border border-purple-500/20">
        <div className="flex items-start gap-3">
          <div className="text-3xl">💎</div>
          <div>
            <h3 className="font-bold text-white text-lg">NFT 版权导出</h3>
            <p className="text-sm text-slate-400 mt-0.5">
              将您的像素作品导出为符合 ERC-721 标准的元数据
            </p>
          </div>
        </div>
      </div>

      {!user && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 text-sm text-amber-300">
          ⚠️ 请先登录后再导出您的作品版权
        </div>
      )}

      <div className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">
            作者名称 *
          </label>
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            className="input-field"
            placeholder="您的艺名或真实姓名"
            disabled={!user}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-sm font-medium text-slate-300">
              钱包地址
            </label>
            <span className="text-xs text-slate-500">可选</span>
          </div>
          <input
            type="text"
            value={authorWallet}
            onChange={(e) => setAuthorWallet(e.target.value)}
            className="input-field font-mono text-sm"
            placeholder="0x... (以太坊/Polygon 等地址)"
            disabled={!user}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-sm font-medium text-slate-300">
              作品描述
            </label>
            <span className="text-xs text-slate-500">可选</span>
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input-field resize-none"
            rows={3}
            placeholder="描述您的创作灵感、寓意..."
            disabled={!user}
          />
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={handlePreview}
          disabled={!user || previewLoading}
          className="flex-1 btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {previewLoading ? '生成中...' : '👁️ 预览元数据'}
        </button>
        <button
          onClick={handleDownload}
          disabled={!user || downloadLoading}
          className="flex-1 btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {downloadLoading ? '导出中...' : '💾 下载 JSON'}
        </button>
      </div>

      {metadata && (
        <div className="border border-pixel-border rounded-xl overflow-hidden bg-slate-800/50">
          <div className="p-4 border-b border-pixel-border">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-bold text-white">
              🎨 预览
            </h4>
            <button
              onClick={handleDownloadSvg}
              className="text-xs text-pixel-accent hover:text-indigo-400 transition-colors"
            >
              📥 下载图片
            </button>
          </div>
          <div className="flex gap-4">
            <div className="flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden bg-white flex items-center justify-center border border-slate-600">
              <img
                src={metadata.image}
                alt="作品预览"
                className="max-w-full max-h-full pixel-canvas-container"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold text-white truncate">
                {metadata.name}
              </div>
              <div className="text-xs text-slate-400 mt-1 line-clamp-2">
                {metadata.description.split('\n')[0]}
              </div>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className="px-2 py-0.5 bg-pixel-accent/20 text-pixel-accent text-xs rounded-full">
                  {metadata.pixelCount} 像素
                </span>
                <span className="px-2 py-0.5 bg-green-500/20 text-green-400 text-xs rounded-full">
                  {metadata.uniqueColors} 颜色
                </span>
                <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 text-xs rounded-full">
                  👤 {metadata.author.name}
                </span>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-pixel-border">
            <h5 className="text-xs text-slate-400 mb-2">属性 (Attributes)</h5>
            <div className="grid grid-cols-2 gap-2">
              {metadata.attributes.slice(0, 6).map((attr, i) => (
                <div
                  key={i}
                  className="bg-slate-900/50 rounded-lg px-2 py-1.5"
                >
                  <div className="text-[10px] text-slate-500 truncate">{attr.trait_type}</div>
                  <div className="text-xs text-white truncate font-medium">{attr.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div>
          <button
            onClick={() => setShowJson(!showJson)}
            className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors border-t border-pixel-border"
          >
            {showJson ? '▲ 隐藏原始 JSON' : '▼ 查看原始 JSON'}
          </button>
          {showJson && (
            <pre className="p-4 bg-slate-900 text-xs text-slate-300 overflow-x-auto max-h-64 overflow-y-auto font-mono border-t border-pixel-border">
              {JSON.stringify(metadata, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};

export default NftExportPanel;
