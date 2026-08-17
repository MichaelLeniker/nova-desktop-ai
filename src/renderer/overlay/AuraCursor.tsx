import type { OrbState } from '../../shared/types';

interface Props {
  x: number;
  y: number;
  orbState: OrbState;
}

const getGlow = (orbState: OrbState): string => {
  if (orbState === 'listening') return '#52c87a';
  if (orbState === 'processing') return '#a78bfa';
  if (orbState === 'working') return '#f5a623';
  return '#7b5fff';
};

const getAnimation = (orbState: OrbState): string => {
  if (orbState === 'listening') return 'aura-pulse-fast 0.5s ease-in-out infinite';
  if (orbState === 'processing') return 'aura-spin 1.5s linear infinite';
  if (orbState === 'active-window') return 'aura-pulse-gentle 2s ease-in-out infinite';
  return 'none';
};

export const AuraCursor = ({ x, y, orbState }: Props): JSX.Element => {
  const color = getGlow(orbState);

  return (
    <>
      <style>{`
        @keyframes aura-pulse-fast {
          0%, 100% { transform: scale(1); opacity: 0.9; }
          50% { transform: scale(1.25); opacity: 1; }
        }
        @keyframes aura-pulse-gentle {
          0%, 100% { opacity: 0.7; }
          50% { opacity: 1; }
        }
        @keyframes aura-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div
        style={{
          position: 'fixed',
          left: x,
          top: y,
          width: 12,
          height: 12,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(220,200,255,0.95) 0%, ${color} 60%, rgba(90,60,220,0.6) 100%)`,
          boxShadow: `0 0 6px ${color}, 0 0 14px ${color}66, 0 0 24px ${color}33`,
          pointerEvents: 'none',
          transform: 'translate(-50%, -50%)',
          animation: getAnimation(orbState),
          transition: 'background 0.3s ease, box-shadow 0.3s ease',
          zIndex: 9999,
        }}
      />
    </>
  );
};