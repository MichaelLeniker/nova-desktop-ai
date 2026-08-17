import { useEffect, useState } from 'react';

interface Props {
  text: string;
}

export const ProactiveHint = ({ text }: Props): JSX.Element => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 10000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 20,
        left: '50%',
        transform: visible
          ? 'translateX(-50%) translateY(0)'
          : 'translateX(-50%) translateY(12px)',
        opacity: visible ? 1 : 0,
        transition: 'opacity 300ms ease, transform 300ms cubic-bezier(0.34,1.56,0.64,1)',
        background: 'rgba(11,11,17,0.94)',
        border: '1px solid rgba(123,95,255,0.28)',
        borderRadius: 14,
        padding: '10px 14px',
        maxWidth: 300,
        zIndex: 9996,
        pointerEvents: 'all',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        cursor: 'pointer',
      }}
    >
      <p style={{ fontSize: 9, color: 'rgba(123,95,255,0.6)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>
        ✦ Aura noticed
      </p>
      <p style={{ fontSize: 12, color: 'rgba(220,220,235,0.85)', lineHeight: 1.5 }}>
        {text}
      </p>
    </div>
  );
};