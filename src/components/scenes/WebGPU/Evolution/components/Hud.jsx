import React, { memo } from 'react';

import OverlayPortal from '@app/scaffold/overlay/components/OverlayPortal';

const panel = {
  background: 'rgba(255,255,255,0.82)',
  border: '1px solid rgba(0,0,0,0.08)',
  borderRadius: 10,
  bottom: 16,
  color: '#1b1b1f',
  font: '12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace',
  left: 16,
  maxWidth: 280,
  padding: '10px 12px',
  pointerEvents: 'none',
  position: 'absolute',
};

function Sparkline({ values, color }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values
    .map(
      (v, i) =>
        `${(i / (values.length - 1)) * 240},${40 - ((v - min) / span) * 36}`
    )
    .join(' ');
  return (
    <svg height="42" style={{ display: 'block', marginTop: 6 }} width="240">
      <polyline fill="none" points={points} stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

const sum = (values = []) => values.reduce((s, v) => s + v, 0);

function Hud({ mode, brainLabel, hud, progress, colors }) {
  const soccer = mode === 'soccer';
  return (
    <OverlayPortal datasetKey="evolutionHudPortal">
      <div style={panel}>
        <div style={{ fontWeight: 700, letterSpacing: 0.4 }}>
          {mode.toUpperCase()} · {brainLabel}
        </div>
        {hud ? <div>t {hud.time.toFixed(1)}s</div> : null}
        {soccer && hud?.score ? (
          <div style={{ fontSize: 18, fontWeight: 700 }}>
            <span style={{ color: colors.home }}>{hud.score[0]}</span>
            {' – '}
            <span style={{ color: colors.away }}>{hud.score[1]}</span>
          </div>
        ) : null}
        {!soccer && hud ? <div>goals reached {sum(hud.reached)}</div> : null}
        {mode === 'evolve' ? (
          <div>
            {progress
              ? `generation ${progress.generation} · ${progress.seconds.toFixed(1)}s/gen`
              : 'spawning workers…'}
            {progress ? (
              <Sparkline color={colors.home} values={progress.history} />
            ) : null}
          </div>
        ) : null}
        {!soccer ? (
          <div style={{ opacity: 0.6 }}>click the floor to move the goal</div>
        ) : null}
      </div>
    </OverlayPortal>
  );
}

export default memo(Hud);
