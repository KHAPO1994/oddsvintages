import React from 'react';

const LiveBadge: React.FC = () => {
  return (
    <div className="flex items-center space-x-2 bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded-full">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
      </span>
      <span className="text-xs font-bold text-red-500 uppercase tracking-wider">Live</span>
    </div>
  );
};

export default LiveBadge;