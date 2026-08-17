import { useEffect, useRef, useState } from 'react';
import type { ResponsePanelState } from '../../shared/types';

export const ResponseWindowApp = (): JSX.Element => {
  const [panel, setPanel] = useState<ResponsePanelState | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [typed, setTyped] = useState('');
  const isDragging = useRef(false);

  useEffect(() => {
    const handler = (_event: unknown, data: ResponsePanelState | null): void => {
      setPanel(data);
      setDismissed(false);
      setTyped('');
    };
    window.aura.onResponsePanel(handler);
  }, []);

  if (!panel || dismissed) return <></>;

  const isAnalyzing =
    panel.summary === 'Analyzing your setup…' ||
    panel.summary === 'Looking at your screen…' ||
    panel.summary === '…' ||
    panel.summary === '';

  const isEmpty = !panel.summary && panel.steps.length === 0 && !panel.action;

  const handleHeaderMouseDown = (e: React.MouseEvent): void => {
    if ((e.target as HTMLElement).closest('button')) return;
    isDragging.current = true;
    window.aura.startWindowDrag?.();
  
    const onMove = (me: MouseEvent): void => {
      if (!isDragging.current) return;
      // Move continuously while dragging so user sees window follow cursor
      window.aura.moveResponseWindow?.(me.screenX, me.screenY);
    };
  
    const onUp = (): void => {
      if (isDragging.current) {
        window.aura.stopWindowDrag?.();
      }
      isDragging.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      style={{
        width: 300,
        background: 'rgba(11, 11, 17, 0.96)',
        backdropFilter: 'blur(32px) saturate(180%)',
        WebkitBackdropFilter: 'blur(32px) saturate(180%)',
        border: '1px solid rgba(255,255,255,0.09)',
        borderRadius: 16,
        padding: '13px 15px 14px',
        boxShadow: '0 0 0 0.5px rgba(255,255,255,0.04), 0 8px 32px rgba(0,0,0,0.6)',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        boxSizing: 'border-box' as const,
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      <style>{`
        @keyframes dot-pulse { 0%,100%{opacity:0.3} 50%{opacity:1} }
        @keyframes dot-bounce {
          0%,100%{transform:translateY(0)} 50%{transform:translateY(-4px)}
        }
        .nova-selectable {
          user-select: text !important;
          -webkit-user-select: text !important;
          cursor: text !important;
        }
        .nova-drag-handle { cursor: grab; }
        .nova-drag-handle:active { cursor: grabbing; }
      `}</style>

      {/* Header — only this is draggable */}
      <div
        className="nova-drag-handle"
        onMouseDown={handleHeaderMouseDown}
        style={{
          display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', marginBottom: 9,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, pointerEvents: 'none' }}>
          <div style={{
            width: 7, height: 7, borderRadius: '50%',
            background: 'radial-gradient(circle, #d4aaff 0%, #7b5fff 100%)',
            boxShadow: '0 0 5px rgba(123,95,255,0.6)',
          }} />
          <span style={{ fontSize: 10, fontWeight: 600, color: 'rgba(167,139,250,0.9)', letterSpacing: '0.06em' }}>
            NOVA
          </span>
        </div>
        <button
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => {
            setDismissed(true);
            window.aura.dismissResponsePanel?.();
            window.aura.stopSpeaking?.();
          }}
          style={{
            width: 18, height: 18, borderRadius: '50%',
            background: 'rgba(255,255,255,0.08)', border: 'none',
            color: 'rgba(255,255,255,0.4)', fontSize: 11,
            cursor: 'pointer', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            transition: 'background 0.15s', flexShrink: 0,
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.18)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
        >
          ✕
        </button>
      </div>

      {/* Animated bouncing dots while loading or analyzing */}
      {(isEmpty || isAnalyzing) && (
        <div style={{ padding: '4px 0' }}>
          {isAnalyzing && panel.summary && (
            <p style={{ fontSize: 12, color: 'rgba(167,139,250,0.7)', marginBottom: 8 }}>
              {panel.summary}
            </p>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {[0, 0.15, 0.3].map((delay, i) => (
              <div key={i} style={{
                width: 6, height: 6, borderRadius: '50%', background: '#7b5fff',
                animation: `dot-bounce 0.7s ease-in-out infinite ${delay}s`,
              }} />
            ))}
          </div>
        </div>
      )}

      {/* Summary — selectable, not draggable */}
      {panel.summary && !isAnalyzing && (
        <p
          className="nova-selectable"
          style={{
            fontSize: 13.5, lineHeight: 1.65,
            color: 'rgba(238,238,245,0.92)',
            marginBottom: panel.steps.length > 0 ? 8 : 0,
            whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            margin: 0, padding: 0,
          }}
        >
          {panel.summary}
        </p>
      )}

      {/* Steps */}
      {panel.steps.length > 0 && (
        <ol style={{ listStyle: 'none', display: 'grid', gap: 5, marginTop: 8, padding: 0 }}>
          {panel.steps.map((step, i) => (
            <li key={i} style={{ display: 'flex', gap: 7, alignItems: 'flex-start' }}>
              <span style={{
                width: 17, height: 17, borderRadius: '50%',
                background: 'rgba(123,95,255,0.18)',
                border: '1px solid rgba(123,95,255,0.38)',
                fontSize: 9, fontWeight: 600, color: '#a78bfa',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, marginTop: 1,
              }}>{i + 1}</span>
              <span className="nova-selectable" style={{
                fontSize: 12.5, color: 'rgba(220,220,235,0.88)', lineHeight: 1.5,
              }}>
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
          border: '1px solid rgba(123,95,255,0.22)', borderRadius: 10,
        }}>
          <p style={{ fontSize: 10, color: 'rgba(155,127,255,0.6)', marginBottom: 4 }}>
            Nova wants to:
          </p>
          <p className="nova-selectable" style={{
            fontSize: 12, color: 'rgba(220,220,235,0.85)', marginBottom: 9,
          }}>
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
                  fontFamily: '-apple-system, sans-serif',
                  boxSizing: 'border-box' as const, cursor: 'text',
                }}
              />
            </div>
          )}
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => {
                if (panel.action) {
                  window.aura.confirmAction(panel.action.id, true, typed || undefined);
                  setDismissed(true);
                  window.aura.dismissResponsePanel?.();
                }
              }}
              style={{
                fontSize: 11, padding: '5px 13px', borderRadius: 7,
                background: '#7b5fff', color: 'white',
                border: 'none', cursor: 'pointer', fontWeight: 500,
              }}
            >Go ahead</button>
            <button
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => {
                if (panel.action) {
                  window.aura.confirmAction(panel.action.id, false);
                  setDismissed(true);
                  window.aura.dismissResponsePanel?.();
                }
              }}
              style={{
                fontSize: 11, padding: '5px 13px', borderRadius: 7,
                background: 'transparent', color: 'rgba(210,210,230,0.6)',
                border: '1px solid rgba(255,255,255,0.14)', cursor: 'pointer',
              }}
            >Stop</button>
          </div>
        </div>
      )}
    </div>
  );
};