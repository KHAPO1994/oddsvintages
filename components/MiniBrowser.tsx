import React, { useState, useRef, useEffect } from 'react';
import { BrowserWindow } from '../types';

interface MiniBrowserProps {
  windowData: BrowserWindow;
  isActive: boolean;
  onClose: (id: string) => void;
  onFocus: (id: string) => void;
  onMinimize: (id: string, minimized: boolean) => void;
  onMove: (id: string, x: number, y: number) => void;
}

const MiniBrowser: React.FC<MiniBrowserProps> = ({ 
  windowData, 
  isActive, 
  onClose, 
  onFocus, 
  onMinimize,
  onMove 
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  
  // Use a ref for local position to update UI instantly during drag without re-rendering parent too often if we wanted to
  // But for this implementation, we will sync with parent state or just keep local visual state if simpler?
  // Let's use the props for position to allow parent to control layout (cascading), but dragging updates parent.
  
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging || !dragStart.current) return;
      
      const newX = e.clientX - dragStart.current.x;
      const newY = e.clientY - dragStart.current.y;
      
      onMove(windowData.id, newX, newY);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      dragStart.current = null;
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, windowData.id, onMove]);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent focusing if we had other click logic
    onFocus(windowData.id); // Bring to front
    
    // Only start drag if not clicking buttons
    if ((e.target as HTMLElement).tagName === 'BUTTON') return;

    setIsDragging(true);
    dragStart.current = {
      x: e.clientX - windowData.position.x,
      y: e.clientY - windowData.position.y
    };
  };

  const { x, y } = windowData.position;

  return (
    <div
      style={{
        transform: `translate(${x}px, ${y}px)`,
        zIndex: windowData.zIndex,
      }}
      className={`
        fixed top-0 left-0 flex flex-col bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden transition-shadow duration-200
        ${isActive ? 'ring-2 ring-emerald-500/50 shadow-emerald-900/30' : 'opacity-90'}
        ${windowData.isMinimized ? 'h-auto w-64' : 'w-[400px] h-[500px] md:w-[500px] md:h-[600px]'}
      `}
      onMouseDown={() => onFocus(windowData.id)}
    >
      {/* Header Bar */}
      <div 
        className={`
            bg-slate-800 p-3 flex items-center justify-between border-b border-slate-700 select-none
            ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}
        `}
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center space-x-3 overflow-hidden">
           <div className="flex space-x-1.5 flex-shrink-0">
             <button 
                onClick={(e) => { e.stopPropagation(); onClose(windowData.id); }} 
                className="w-3 h-3 rounded-full bg-red-500 hover:bg-red-400 shadow-sm transition-colors"
                title="Close"
            ></button>
             <button 
                onClick={(e) => { e.stopPropagation(); onMinimize(windowData.id, !windowData.isMinimized); }} 
                className={`w-3 h-3 rounded-full shadow-sm transition-colors ${windowData.isMinimized ? 'bg-green-500 hover:bg-green-400' : 'bg-yellow-500 hover:bg-yellow-400'}`}
                title={windowData.isMinimized ? "Expand" : "Minimize"}
            ></button>
           </div>
           <span className="text-xs text-slate-300 font-medium ml-2 truncate">{windowData.title}</span>
        </div>
        {!windowData.isMinimized && (
            <div className="flex items-center space-x-2 flex-shrink-0">
                <a 
                    href={windowData.url} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-indigo-400 hover:text-white transition-colors"
                    title="Open in new tab"
                >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                </a>
            </div>
        )}
      </div>
      
      {/* Browser Content */}
      {!windowData.isMinimized && (
        <div className="flex-1 bg-white relative">
            {/* 
                Overlay to catch mouse events during drag so the iframe doesn't swallow them. 
                Visible only when dragging.
            */}
            {isDragging && <div className="absolute inset-0 z-50 bg-transparent"></div>}
            
            <iframe 
                src={windowData.url} 
                className="w-full h-full"
                title={windowData.title}
                sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
            />
        </div>
      )}
    </div>
  );
};

export default MiniBrowser;