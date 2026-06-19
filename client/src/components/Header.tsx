import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import AuthModal from './AuthModal';

interface HeaderProps {
  canvasName?: string;
  onlineCount?: number;
  totalPixels?: number;
}

const Header: React.FC<HeaderProps> = ({ canvasName, onlineCount, totalPixels }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
      setShowUserMenu(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-pixel-bg/80 backdrop-blur-md border-b border-pixel-border">
        <div className="max-w-[1920px] mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 flex-shrink-0">
              <div className="w-8 h-8 grid grid-cols-2 grid-rows-2 rounded-md overflow-hidden shadow-lg">
                <div className="bg-red-500" />
                <div className="bg-yellow-400" />
                <div className="bg-green-500" />
                <div className="bg-indigo-500" />
              </div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                Pixel Art
              </h1>
            </div>

            <div className="hidden sm:flex items-center gap-4 ml-4 pl-4 border-l border-pixel-border">
              {canvasName && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-slate-400">🖼️</span>
                  <span className="text-white font-medium truncate max-w-[120px]">
                    {canvasName}
                  </span>
                </div>
              )}
              {totalPixels !== undefined && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-slate-400">🎨</span>
                  <span className="text-slate-300">
                    <span className="font-mono text-pixel-accent font-bold">
                      {totalPixels.toLocaleString()}
                    </span>{' '}
                    像素
                  </span>
                </div>
              )}
              {onlineCount !== undefined && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                  <span className="text-green-400 font-medium">{onlineCount} 在线</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-pixel-panel hover:bg-slate-700 rounded-lg border border-pixel-border transition-all"
                >
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.username}
                      className="w-7 h-7 rounded-full object-cover border-2 border-pixel-accent"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white text-xs font-bold border-2 border-pixel-accent">
                      {user?.username.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="hidden sm:block text-sm font-medium text-white">
                    {user?.username}
                  </span>
                  <svg
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      showUserMenu ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showUserMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowUserMenu(false)}
                    />
                    <div className="absolute right-0 mt-2 w-56 panel py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                      <div className="px-4 py-3 border-b border-pixel-border">
                        <div className="flex items-center gap-3">
                          {user?.avatar ? (
                            <img
                              src={user.avatar}
                              alt={user.username}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold">
                              {user?.username.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-white truncate">
                              {user?.username}
                            </div>
                            {user?.bio && (
                              <div className="text-xs text-slate-400 truncate">
                                {user.bio}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="py-1">
                        <button
                          onClick={handleLogout}
                          disabled={isLoggingOut}
                          className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors flex items-center gap-2 disabled:opacity-50"
                        >
                          {isLoggingOut ? '退出中...' : '🚪 退出登录'}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="btn-primary text-sm py-1.5"
                >
                  <span className="hidden sm:inline">🚀 </span>登录
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </>
  );
};

export default Header;
