import React from 'react';

interface SparklineProps {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
}

const Sparkline: React.FC<SparklineProps> = ({ 
  data, 
  color = "#10B981", 
  width = 60, 
  height = 20 
}) => {
  if (!data || data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1; // Avoid division by zero

  // Create points for SVG polyline
  const points = data.map((val, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((val - min) / range) * height; // Invert Y because SVG origin is top-left
    return `${x},${y}`;
  }).join(' ');

  // Determine trend for color if default is used
  const trendColor = data[data.length - 1] >= data[0] ? '#10B981' : '#F43F5E';
  const finalColor = color === "#10B981" ? trendColor : color;

  return (
    <svg width={width} height={height} className="overflow-visible opacity-80">
      <polyline
        points={points}
        fill="none"
        stroke={finalColor}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* End dot */}
      <circle 
        cx={width} 
        cy={height - ((data[data.length - 1] - min) / range) * height} 
        r="2" 
        fill={finalColor} 
      />
    </svg>
  );
};

export default Sparkline;