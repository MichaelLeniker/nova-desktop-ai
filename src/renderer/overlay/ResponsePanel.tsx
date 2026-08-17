import { useEffect, useState } from 'react';
import type { ResponsePanelState } from '../../shared/types';

interface Props {
  panel: ResponsePanelState;
}

const PANEL_WIDTH = 300;
const PANEL_MARGIN = 16;

const cornerStyle = (corner: ResponsePanelState['corner']): React.CSSProperties => {
  if (corner === 'top-right') return { top: PANEL_MARGIN, right: PANEL_MARGIN };
  if (corner === 'top-left') return { top: PANEL_MARGIN, left: PANEL_MARGIN };
  if (corner === 'bottom-right') return { bottom: PANEL_MARGIN, right: PANEL_MARGIN };
  return { bottom: PANEL_MARGIN, left: PANEL_MARGIN };
};

export const ResponsePanel = ({ panel }: Props): JSX.Element => {
  const [dismissed, setDismissed] = useState(false);
  const [typed, setTyped] = useState('');


  const dismiss = (): void => {
    setDismissed(true);
  };

  if (dismissed) return <></>;

  const isEmpty = !panel.summary && panel.steps.length === 0 && !panel.action;

  return (
    <div
      style={{
        position: 'fixed',
        ...cornerStyle(panel.corner),
        width: PANEL_WIDTH,
        maxWidth: `calc(100vw - ${PANEL_MARGIN * 2}px)`,
        maxHeight: `calc(100vh - ${PANEL_MARGIN * 2}px)`,
        background: 'rgba(11, 11, 17, 0.94)',
        backdropFilter: 'blur(32px) saturate(180%)',
        WebkitBackdropFilter: 'blur(32px) saturate(180%)',
        border: '1px solid rgba(255,255,255,0.09)',
        borderRadius: 16,
        padding: '13px 15px 14px',
        boxShadow: '0 0 0 0.5px rgba(255,255,255,0.04), 0 8px 32px rgba(0,0,0,0.5)',
        overflowY: 'auto',
        zIndex: 9997,
        pointerEvents: 'all',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        animation: 'panel-enter 220ms cubic-bezier(0.34,1.56,0.64,1) forwards',
        boxSizing: 'border-box',
        cursor: 'default',
      }}
    >
      <style>{`
        @keyframes panel-enter {
          from { opacity: 0; transform: translateY(-4px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes dot-pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 1; }
        }
        .aura-panel-text {
          user-select: text;
          -webkit-user-select: text;
          cursor: text;
        }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <div style={{
            width: 7, height: 7, borderRadius: '50%',
            background: 'radial-gradient(circle, #d4aaff 0%, #7b5fff 100%)',
            boxShadow: '0 0 5px rgba(123,95,255,0.6)',
          }} />
          <span style={{ fontSize: 10, fontWeight: 500, color: 'rgba(167,139,250,0.8)', letterSpacing: '0.04em' }}>
            Aura
          </span>
        </div>
        <button
          onClick={dismiss}
          style={{
            width: 18, height: 18, borderRadius: '50%',
            background: 'rgba(255,255,255,0.07)', border: 'none',
            color: 'rgba(255,255,255,0.3)', fontSize: 10,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          ✕
        </button>
      </div>

      {/* Loading dots */}
      {isEmpty && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0' }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#7b5fff', animation: 'dot-pulse 1s ease-in-out infinite' }} />
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#7b5fff', animation: 'dot-pulse 1s ease-in-out infinite 0.2s' }} />
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#7b5fff', animation: 'dot-pulse 1s ease-in-out infinite 0.4s' }} />
        </div>
      )}

      {/* Summary — fully selectable */}
      {panel.summary && (
        <p
          className="aura-panel-text"
          style={{
            fontSize: 13.5,
            lineHeight: 1.65,
            color: 'rgba(238,238,245,0.92)',
            marginBottom: panel.steps.length > 0 ? 8 : 0,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {panel.summary}
        </p>
      )}

      {/* Steps */}
      {panel.steps.length > 0 && (
        <ol style={{ listStyle: 'none', display: 'grid', gap: 5, marginTop: 6 }}>
          {panel.steps.map((step, i) => (
            <li key={i} style={{ display: 'flex', gap: 7, alignItems: 'flex-start' }}>
              <span style={{
                width: 17, height: 17, borderRadius: '50%',
                background: 'rgba(123,95,255,0.18)',
                border: '1px solid rgba(123,95,255,0.38)',
                fontSize: 9, fontWeight: 600, color: '#a78bfa',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, marginTop: 1,
              }}>
                {i + 1}
              </span>
              <span className="aura-panel-text" style={{ fontSize: 12.5, color: 'rgba(220,220,235,0.88)', lineHeight: 1.5 }}>
                {step}
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* Action confirmation */}
      {panel.action && (
        <div style={{
          marginTop: 9, padding: '9px 11px',
          background: 'rgba(123,95,255,0.08)',
          border: '1px solid rgba(123,95,255,0.22)',
          borderRadius: 10,
        }}>
          <p style={{ fontSize: 10, color: 'rgba(155,127,255,0.6)', marginBottom: 4 }}>
            Aura wants to:
          </p>
          <p className="aura-panel-text" style={{ fontSize: 12, color: 'rgba(220,220,235,0.85)', marginBottom: 9 }}>
            {panel.action.description}
          </p>

          {panel.action.requiresTypedConfirmation && (
            <div style={{ marginBottom: 8 }}>
              <p style={{ fontSize: 11, color: 'rgba(220,220,235,0.6)', marginBottom: 5 }}>
                Type <strong style={{ color: '#a78bfa' }}>{panel.action.confirmationWord}</strong> to confirm
              </p>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={panel.action.confirmationWord}
                style={{
                  width: '100%', padding: '5px 8px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: 6, color: 'rgba(238,238,245,0.9)',
                  fontSize: 12, outline: 'none',
                  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={() => {
                if (panel.action) {
                  window.aura.confirmAction(panel.action.id, true, typed || undefined);
                  dismiss();
                }
              }}
              style={{
                fontSize: 11, padding: '5px 13px', borderRadius: 7,
                background: '#7b5fff', color: 'white', border: 'none',
                cursor: 'pointer', fontWeight: 500,
              }}
            >
              Go ahead
            </button>
            <button
              onClick={() => {
                if (panel.action) {
                  window.aura.confirmAction(panel.action.id, false);
                  dismiss();
                }
              }}
              style={{
                fontSize: 11, padding: '5px 13px', borderRadius: 7,
                background: 'transparent', color: 'rgba(210,210,230,0.6)',
                border: '1px solid rgba(255,255,255,0.14)', cursor: 'pointer',
              }}
            >
              Stop
            </button>
          </div>
        </div>
      )}

      {panel.voiceActive && (
        <div style={{
          marginTop: 9, paddingTop: 9,
          borderTop: '1px solid rgba(255,255,255,0.06)',
          display: 'flex', alignItems: 'center', gap: 5,
        }}>
          <span style={{ fontSize: 10, color: 'rgba(123,95,255,0.6)' }}>🔊</span>
          <span style={{ fontSize: 10, color: 'rgba(150,130,200,0.6)' }}>Speaking</span>
        </div>
      )}
    </div>
  );
};