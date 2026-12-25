'use client';

import { MouseEvent, ReactNode, useState } from 'react';

interface Tilt3DCardProps {
  children: ReactNode;
  className?: string;
  intensity?: number;
}

/**
 * Interactive 3D perspective card with smooth mouse-tracking tilt,
 * Z-axis lift, and dynamic specular glare.
 */
export function Tilt3DCard({ children, className = '', intensity = 10 }: Tilt3DCardProps) {
  const [style, setStyle] = useState({
    rx: 0,
    ry: 0,
    glareX: 50,
    glareY: 50,
    hovering: false,
  });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setStyle({
      rx: (0.5 - py) * intensity * 2,
      ry: (px - 0.5) * intensity * 2,
      glareX: Math.round(px * 100),
      glareY: Math.round(py * 100),
      hovering: true,
    });
  };

  const handleLeave = () => {
    setStyle({ rx: 0, ry: 0, glareX: 50, glareY: 50, hovering: false });
  };

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ perspective: '950px' }}
      className="h-full"
    >
      <div
        style={{
          transform: style.hovering
            ? `rotateX(${style.rx}deg) rotateY(${style.ry}deg) translateZ(14px) scale(1.015)`
            : 'rotateX(0deg) rotateY(0deg) translateZ(0px) scale(1)',
          transformStyle: 'preserve-3d',
          transition: style.hovering
            ? 'transform 0.12s ease-out, box-shadow 0.25s ease'
            : 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease',
        }}
        className={`relative h-full overflow-hidden ${className}`}
      >
        {/* Dynamic specular highlight following cursor */}
        {style.hovering && (
          <div
            className="pointer-events-none absolute inset-0 z-10 opacity-30 transition-opacity"
            style={{
              background: `radial-gradient(circle 180px at ${style.glareX}% ${style.glareY}%, rgba(255,255,255,0.22), transparent 70%)`,
            }}
          />
        )}
        <div className="relative z-20 h-full" style={{ transform: 'translateZ(8px)' }}>
          {children}
        </div>
      </div>
    </div>
  );
}
