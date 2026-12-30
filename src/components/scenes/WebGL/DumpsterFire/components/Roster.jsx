import React, { memo, useEffect, useRef, useState } from 'react';

const items = {
  'garbage-bag': ['Trash bag', 0],
  bucket: ['Bucket', 1],
  'beer-case-1': ['Beer case', 2],
  'cardboard-box-3': ['Box', 3],
  'garbage-bag-1': ['Trash bag', 4],
  brick: ['Brick', 5],
  'beer-bottle-1': ['Bottle', 6],
  'apple-core': ['Apple core', 7],
  'floppy-disk': ['Floppy disk', 8],
};

const itemKeys = Object.keys(items);

export const Portrait = memo(function Portrait({ item, spin = false }) {
  const [name, row] = items[item];
  return (
    <span
      className="df-item"
      role="img"
      aria-label={name}
      data-spin={spin}
      style={{ '--row': row }}
    />
  );
});

export default memo(function Roster({ lineup, shots }) {
  const current = lineup[shots];
  const [rollingItem, setRollingItem] = useState(null);
  const prevShotsRef = useRef(shots);

  useEffect(() => {
    if (shots === prevShotsRef.current || !current) {
      prevShotsRef.current = shots;
      return undefined;
    }
    prevShotsRef.current = shots;
    let step = 0;
    const totalSteps = 4;
    setRollingItem(itemKeys[(shots * 3) % itemKeys.length]);
    const id = window.setInterval(() => {
      step += 1;
      if (step >= totalSteps) {
        window.clearInterval(id);
        setRollingItem(null);
      } else {
        setRollingItem(itemKeys[(shots * 3 + step * 2) % itemKeys.length]);
      }
    }, 68);
    return () => window.clearInterval(id);
  }, [shots, current]);

  const shown = rollingItem ?? current ?? 'brick';

  return (
    <div className="df-item-box">
      <div className="df-slot" data-rolling={Boolean(rollingItem)}>
        <Portrait item={shown} spin={!!current && !rollingItem} />
      </div>
      <div className="df-roster">
        <strong aria-live="polite">
          {current ? items[current][0] : 'Settling…'}
        </strong>
        <ol aria-label="Throw order">
          {lineup.map((key, i) => (
            <li
              key={lineup.slice(0, i + 1).join('/')}
              aria-current={i === shots ? 'step' : undefined}
              data-used={i < shots}
            >
              <Portrait item={key} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
});
