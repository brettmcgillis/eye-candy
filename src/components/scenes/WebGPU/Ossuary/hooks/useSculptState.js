import { useCallback, useEffect, useRef, useState } from 'react';

import { buildBoneLayout } from '../utils/boneLayout';
import { createBoneMotionState, syncBoneMotion } from '../utils/boneMotion';
import { SCULPT_SEEDS, cloneStrokes } from '../utils/defaultSculpts';
import { BRUSH_IDS, createSdfField, evaluateSdfField } from '../utils/sdfField';
import { SCULPT_HALF_X, SCULPT_HALF_Z } from '../utils/trayGeometry';
import useBoneAudio from './useBoneAudio';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export default function useSculptState({
  density,
  mutation,
  sculptPreset,
  seed: configSeed,
}) {
  const [tool, setTool] = useState('draw');
  const [brush, setBrush] = useState('spine');
  const [mirror, setMirror] = useState(true);
  const [brushSize, setBrushSize] = useState(0.46);
  const [playing, setPlaying] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [seedOffset, setSeedOffset] = useState(0);
  const [historyMeta, setHistoryMeta] = useState({
    canUndo: false,
    canRedo: false,
  });

  const strokesRef = useRef([]);
  const undoStackRef = useRef([]);
  const redoStackRef = useRef([]);
  const fieldRef = useRef(createSdfField());
  const motionStateRef = useRef(createBoneMotionState());
  const needsFlushRef = useRef(true);
  const slideOffsetRef = useRef({ x: 0, z: 0 });
  const slideAccumRef = useRef(0);

  // Live pointer state kept in refs to avoid React re-renders while dragging.
  const draggingRef = useRef(false);
  const activeStrokeRef = useRef(null);
  const slideStartRef = useRef(null);
  const cursorRef = useRef({ visible: false, x: 0, z: 0 });

  const activeSeed = configSeed + seedOffset;
  const { playClack, playTrayTouch } = useBoneAudio(soundEnabled);

  const syncHistoryMeta = useCallback(() => {
    setHistoryMeta({
      canUndo: undoStackRef.current.length > 0,
      canRedo: redoStackRef.current.length > 0,
    });
  }, []);

  // Rebuilds only the bone layout (fast path for Slide/Play & parameter tweaks).
  const rebuildBonesOnly = useCallback(
    (instant = false, allowAudio = true) => {
      const items = buildBoneLayout({
        density,
        field: fieldRef.current,
        mutation,
        seed: activeSeed,
        slideOffset: slideOffsetRef.current,
        strokes: strokesRef.current,
      });
      const { entered } = syncBoneMotion(
        motionStateRef.current,
        items,
        instant
      );
      needsFlushRef.current = true;
      if (allowAudio && !instant && entered > 0) {
        playClack(Math.min(1, entered / 12));
      }
    },
    [activeSeed, density, mutation, playClack]
  );

  // Re-evaluates the 2D painted SDF + bone layout.
  const rebuildAll = useCallback(
    (instant = false, allowAudio = true) => {
      evaluateSdfField(fieldRef.current, strokesRef.current);
      rebuildBonesOnly(instant, allowAudio);
    },
    [rebuildBonesOnly]
  );

  // Load starter strokes whenever the Leva sculpt preset changes.
  const lastPresetRef = useRef(null);
  useEffect(() => {
    if (lastPresetRef.current === sculptPreset) return;
    lastPresetRef.current = sculptPreset;
    const starter =
      SCULPT_SEEDS[sculptPreset] ?? SCULPT_SEEDS['Bone Reliquary'];
    strokesRef.current = cloneStrokes(starter);
    undoStackRef.current = [];
    redoStackRef.current = [];
    slideOffsetRef.current = { x: 0, z: 0 };
    syncHistoryMeta();
    rebuildAll(true, false);
  }, [rebuildAll, sculptPreset, syncHistoryMeta]);

  // Re-pack bones when seed, density, or mutation sliders change.
  useEffect(() => {
    rebuildBonesOnly(false, false);
  }, [rebuildBonesOnly]);

  const pushUndoSnapshot = useCallback(() => {
    undoStackRef.current.push(cloneStrokes(strokesRef.current));
    if (undoStackRef.current.length > 40) undoStackRef.current.shift();
    redoStackRef.current = [];
    syncHistoryMeta();
  }, [syncHistoryMeta]);

  const undo = useCallback(() => {
    if (!undoStackRef.current.length) return;
    redoStackRef.current.push(cloneStrokes(strokesRef.current));
    strokesRef.current = undoStackRef.current.pop();
    syncHistoryMeta();
    rebuildAll(false, true);
  }, [rebuildAll, syncHistoryMeta]);

  const redo = useCallback(() => {
    if (!redoStackRef.current.length) return;
    undoStackRef.current.push(cloneStrokes(strokesRef.current));
    strokesRef.current = redoStackRef.current.pop();
    syncHistoryMeta();
    rebuildAll(false, true);
  }, [rebuildAll, syncHistoryMeta]);

  const clearTray = useCallback(() => {
    if (strokesRef.current.length === 0) return;
    pushUndoSnapshot();
    strokesRef.current = [];
    slideOffsetRef.current = { x: 0, z: 0 };
    rebuildAll(false, true);
  }, [pushUndoSnapshot, rebuildAll]);

  const shuffle = useCallback(() => {
    setSeedOffset((s) => s + 137);
    playClack(0.9);
  }, [playClack]);

  // Called inside BoneField's useFrame when Play is active.
  const onPlaySlideTick = useCallback(
    (delta, speed) => {
      const step = Math.min(0.05, delta) * speed;
      slideOffsetRef.current.x += step * 0.48;
      slideOffsetRef.current.z += step * 0.16;
      slideAccumRef.current += step;
      if (slideAccumRef.current >= 0.045) {
        slideAccumRef.current = 0;
        rebuildBonesOnly(false, true);
      }
    },
    [rebuildBonesOnly]
  );

  const clampToTray = (pt) => [
    clamp(pt.x, -SCULPT_HALF_X, SCULPT_HALF_X),
    clamp(pt.z, -SCULPT_HALF_Z, SCULPT_HALF_Z),
  ];

  const onPointerDown = useCallback(
    (e) => {
      // Allow right-click or Space-held or Orbit tool to pass through to CameraRig.
      if (tool === 'orbit' || spaceHeld || e.button !== 0) return;
      e.stopPropagation();

      const [wx, wz] = clampToTray(e.point);
      cursorRef.current.visible = true;
      cursorRef.current.x = wx;
      cursorRef.current.z = wz;

      // Modifier shortcuts: Shift = temporary Raise, Alt = temporary Erase.
      let effectiveTool = tool;
      if (e.nativeEvent?.altKey) effectiveTool = 'erase';
      else if (e.nativeEvent?.shiftKey) effectiveTool = 'raise';

      draggingRef.current = true;
      if (effectiveTool === 'slide') {
        slideStartRef.current = {
          wx,
          wz,
          ox: slideOffsetRef.current.x,
          oz: slideOffsetRef.current.z,
        };
        activeStrokeRef.current = null;
        return;
      }

      pushUndoSnapshot();
      playTrayTouch();
      const stroke = {
        id: `u_${Date.now()}_${Math.floor(Math.random() * 1e5)}`,
        tool: effectiveTool,
        brush,
        radius: brushSize,
        mirror,
        seed: Math.trunc(activeSeed + strokesRef.current.length * 73),
        points: [[wx, wz]],
      };
      strokesRef.current.push(stroke);
      activeStrokeRef.current = stroke;
      rebuildAll(false, true);
    },
    [
      activeSeed,
      brush,
      brushSize,
      mirror,
      playTrayTouch,
      pushUndoSnapshot,
      rebuildAll,
      spaceHeld,
      tool,
    ]
  );

  const onPointerMove = useCallback(
    (e) => {
      const [wx, wz] = clampToTray(e.point);
      cursorRef.current.visible = tool !== 'orbit' && !spaceHeld;
      cursorRef.current.x = wx;
      cursorRef.current.z = wz;

      if (!draggingRef.current) return;
      e.stopPropagation();

      if (slideStartRef.current) {
        const st = slideStartRef.current;
        slideOffsetRef.current.x = st.ox + (wx - st.wx);
        slideOffsetRef.current.z = st.oz + (wz - st.wz);
        rebuildBonesOnly(false, true);
        return;
      }

      const stroke = activeStrokeRef.current;
      if (!stroke) return;
      const last = stroke.points[stroke.points.length - 1];
      const dist = Math.hypot(wx - last[0], wz - last[1]);
      if (dist >= 0.09) {
        stroke.points.push([wx, wz]);
        rebuildAll(false, true);
      }
    },
    [rebuildAll, rebuildBonesOnly, spaceHeld, tool]
  );

  const endDrag = useCallback(() => {
    draggingRef.current = false;
    activeStrokeRef.current = null;
    slideStartRef.current = null;
  }, []);

  const onPointerUp = useCallback(() => {
    endDrag();
  }, [endDrag]);

  const onPointerLeave = useCallback(() => {
    cursorRef.current.visible = false;
    endDrag();
  }, [endDrag]);

  // Global pointerup safety net + keyboard shortcuts (1-4, X, [, ], P, R, Space, Undo).
  useEffect(() => {
    const onWindowUp = () => endDrag();
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        setSpaceHeld(true);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.metaKey || e.ctrlKey) return;

      const k = e.key.toLowerCase();
      if (k >= '1' && k <= '4') {
        setBrush(BRUSH_IDS[Number(k) - 1]);
        if (tool === 'orbit') setTool('draw');
      } else if (k === 'x') {
        setMirror((m) => !m);
      } else if (k === '[') {
        setBrushSize((s) => clamp(Number((s - 0.06).toFixed(2)), 0.22, 0.95));
      } else if (k === ']') {
        setBrushSize((s) => clamp(Number((s + 0.06).toFixed(2)), 0.22, 0.95));
      } else if (k === 'p') {
        setPlaying((p) => !p);
      } else if (k === 'r') {
        shuffle();
      } else if (k === 'o') {
        setTool((t) => (t === 'orbit' ? 'draw' : 'orbit'));
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') setSpaceHeld(false);
    };

    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [endDrag, redo, shuffle, tool, undo]);

  return {
    brush,
    brushSize,
    canRedo: historyMeta.canRedo,
    canUndo: historyMeta.canUndo,
    clearTray,
    cursorRef,
    fieldRef,
    mirror,
    motionStateRef,
    needsFlushRef,
    onPlaySlideTick,
    onPointerDown,
    onPointerLeave,
    onPointerMove,
    onPointerUp,
    orbitInteractionEnabled: tool === 'orbit' || spaceHeld,
    playing,
    redo,
    setBrush,
    setBrushSize,
    setMirror,
    setPlaying,
    setSoundEnabled,
    setTool,
    shuffle,
    soundEnabled,
    tool,
    undo,
  };
}
