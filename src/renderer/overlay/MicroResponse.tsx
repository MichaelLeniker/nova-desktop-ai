import { useEffect, useState } from 'react';

interface Props {
  text: string;
  x: number;
  y: number;
}

export const MicroResponse = ({ text, x, y }: Props): JSX.Element => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        left: x,
        top: y - 36,
        background: 'rgba(11, 11, 17, 0.94)',
        border: '1px solid rgba(255,255,255,0.09)',
        borderRadius: 10,
        padding: '5px 11px',
        fontSize: 12.5,
        color: 'rgba(238,238,245,0.92)',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
        boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(4px)',
        transition: 'opacity 120ms ease-out, transform 120ms ease-out',
        zIndex: 9998,
      }}
    >
      {text}
    </div>
  );
};