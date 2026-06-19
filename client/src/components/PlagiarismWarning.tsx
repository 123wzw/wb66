import React from 'react';
import { PlagiarismCheckResult } from '../types';

interface PlagiarismWarningProps {
  result: PlagiarismCheckResult | null;
  onClose: () => void;
  onCheckAgain?: () => void;
}

const PlagiarismWarning: React.FC<PlagiarismWarningProps> = ({
  result,
  onClose,
  onCheckAgain,
}) => {
  if (!result) return null;

  const severityColor = result.isWarning ? 'bg-red-500' : 'bg-green-500';
  const severityBg = result.isWarning ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200';
  const severityText = result.isWarning ? 'text-red-700' : 'text-green-700';

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-pulse">
        <div className={`p-6 ${result.isWarning ? 'bg-gradient-to-r from-red-500 to-orange-500' : 'bg-gradient-to-r from-green-500 to-emerald-500'}`}>
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              {result.isWarning ? (
                <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
              ) : (
                <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              )}
              <div>
                <h3 className="text-xl font-bold text-white">
                  {result.isWarning ? '⚠️ 抄袭检测警告' : '✅ 原创性检测通过'}
                </h3>
                <p className="text-white/80 text-sm mt-1">
                  已检测 {result.checkedPixels} 个像素
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-white/20 transition-colors"
            >
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className={`p-4 rounded-xl border ${severityBg}`}>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-sm font-medium ${severityText}`}>
                最高相似度
              </span>
              <span className={`text-2xl font-bold ${severityText}`}>
                {(result.maxSimilarity * 100).toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className={`h-3 rounded-full transition-all duration-500 ${severityColor}`}
                style={{ width: `${Math.min(result.maxSimilarity * 100, 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>0%</span>
              <span className="font-medium text-amber-600">阈值: 90%</span>
              <span>100%</span>
            </div>
          </div>

          {result.matches.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-3">
                匹配到的经典作品：
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {result.matches.map((match, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200"
                  >
                    <div className="flex-1">
                      <div className="font-medium text-gray-800">
                        {match.artworkName}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        哈希距离: {match.hashDistance} 位
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-lg font-bold ${
                        match.similarity >= 0.9 ? 'text-red-600' :
                        match.similarity >= 0.7 ? 'text-amber-600' : 'text-gray-600'
                      }`}>
                        {(match.similarity * 100).toFixed(1)}%
                      </div>
                      <div className="text-xs text-gray-400">相似度</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.isWarning && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
              <p className="text-sm text-red-700">
                <strong>警告：</strong>您的作品与经典名画的相似度超过了 90%。
                请确保您的创作具有足够的原创性，或适当修改后重新检测。
                抄袭他人作品可能导致版权纠纷。
              </p>
            </div>
          )}

          {!result.isWarning && result.matches.length === 0 && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
              <p className="text-sm text-green-700">
                <strong>好消息：</strong>未检测到与经典作品的明显相似性。
                您的作品具有良好的原创性，可以继续创作或发布。
              </p>
            </div>
          )}
        </div>

        <div className="p-4 bg-gray-50 border-t border-gray-200 flex gap-3 justify-end">
          {onCheckAgain && (
            <button
              onClick={onCheckAgain}
              className="px-5 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-100 transition-colors"
            >
              重新检测
            </button>
          )}
          <button
            onClick={onClose}
            className={`px-6 py-2.5 text-white rounded-lg font-medium transition-colors ${
              result.isWarning
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {result.isWarning ? '我知道了' : '继续创作'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PlagiarismWarning;
