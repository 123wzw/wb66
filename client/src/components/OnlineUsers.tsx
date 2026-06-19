import React from 'react';
import { User } from '../types';

interface OnlineUsersProps {
  users: User[];
  currentUserId?: string;
}

const OnlineUsers: React.FC<OnlineUsersProps> = ({ users, currentUserId }) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-3">
      <h3 className="text-sm font-bold text-slate-200">👥 在线用户</h3>
      <span className="flex items-center gap-1.5">
        <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
        <span className="text-xs text-green-400 font-bold">{users.length}</span>
      </span>
    </div>

    {users.length === 0 && (
      <div className="text-center py-6 text-slate-500 text-xs">
        <div className="text-2xl mb-1">🤔</div>
        暂无其他在线用户
      </div>
    )}

    <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1">
      {users.map((user) => (
        <div
          key={user.id}
          className={`flex items-center gap-2.5 p-2 rounded-lg transition-colors ${
            user.id === currentUserId
              ? 'bg-pixel-accent/20 border border-pixel-accent/30'
              : 'bg-slate-800/30 hover:bg-slate-800'
          }`}
        >
          <div className="relative flex-shrink-0">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.username}
                className="w-8 h-8 rounded-full border border-slate-600 object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white text-xs font-bold border border-slate-600">
                {user.username.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-slate-800" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-white truncate">
              {user.username}
              {user.id === currentUserId && (
                <span className="ml-1.5 text-[10px] text-pixel-accent">(我)</span>
              )}
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {user.bio || 'Pixel Artist'}
            </div>
          </div>
        </div>
      ))}
    </div>
    </div>
  );
};

export default OnlineUsers;
