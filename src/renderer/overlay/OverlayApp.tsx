import { useEffect, useState } from 'react';
import type { OverlayState } from '../../shared/types';
import { AuraCursor } from './AuraCursor';
import { MicroResponse } from './MicroResponse';
import { ResponsePanel } from './ResponsePanel';
import { ProactiveHint } from './ProactiveHint';

const initialState: OverlayState = {
  visible: false,
  orbState: 'idle',
  cursorX: 0,
  cursorY: 0,
  panel: null,
  micro: null,
  proactive: null,
};

export const OverlayApp = (): JSX.Element => {
  const [state, setState] = useState<OverlayState>(initialState);

  useEffect(() => {
    const unsub = window.aura.onOverlayState((s: OverlayState) => setState(s));
        return unsub;
  }, []);

  if (!state.visible) return <></>;

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9999 }}>
      <AuraCursor x={state.cursorX} y={state.cursorY} orbState={state.orbState} />

      {state.micro && (
        <MicroResponse
          key={state.micro.id}
          text={state.micro.text}
          x={state.micro.x}
          y={state.micro.y}
        />
      )}

      {state.panel && (
        <div style={{ pointerEvents: 'all' }}>
          <ResponsePanel key={state.panel.id} panel={state.panel} />
        </div>
      )}

      {state.proactive && (
        <div style={{ pointerEvents: 'all' }}>
          <ProactiveHint key={state.proactive.id} text={state.proactive.text} />
        </div>
      )}
    </div>
  );
};