/* eslint-disable no-bitwise, no-continue */
// Three-free volumetric multi-layer ossuary bone-packing solver.
// ZERO brown slime/mud: builds dense, stacked, interlocking architectural
// skeletal masses directly on the stainless-steel surgical tray floor.
import { extractContourPoints, sampleField } from './sdfField';
import { SCULPT_HALF_X, SCULPT_HALF_Z, TRAY_FLOOR_Y } from './trayGeometry';

export const BONE_KINDS = [
  'femur',
  'tibia',
  'humerus',
  'ribL',
  'ribR',
  'vertebra',
  'pelvis',
  'sacrum',
  'skull',
  'jaw',
  'skeletalHand',
  'molar',
  'toothRow',
];

function hash2(a, b, seed) {
  let h =
    Math.imul(a | 0, 374761393) +
    Math.imul(b | 0, 668265263) +
    Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function hash3(a, b, c, seed) {
  let h =
    Math.imul(a | 0, 374761393) +
    Math.imul(b | 0, 668265263) +
    Math.imul(c | 0, 1274126177) +
    Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function resamplePolyline(pts, step) {
  if (pts.length < 2) return pts.map(([x, z]) => ({ x, z, tx: 1, tz: 0 }));
  const out = [];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 1e-5) continue;
    const tx = dx / len;
    const tz = dz / len;
    let d = carry;
    while (d <= len) {
      out.push({ x: ax + tx * d, z: az + tz * d, tx, tz });
      d += step;
    }
    carry = d - len;
  }
  return out;
}

// Volumetric stepped bone-packing layout:
// - Layer 1: Tightly woven multi-tier interior bone masonry (femurs, tibias,
//   humeri, pelvis wings, sacrums, vertebrae) filling every elevation slice
//   solidly from the steel tray floor upward (no hollow gaps, no mud core!).
// - Layer 2: Stepped architectural perimeter courses along contour iso-levels:
//   log-cabin femur cribbing, inward-curving ribcage palisades, razor-tight
//   contiguous tooth-row cornices, and fanned skeletal hands.
// - Layer 3: Articulated stroke-as-spine vertebral chains + curving rib cages.
// - Layer 4: Sculptural crown layer (nested anatomical skulls, mandibles,
//   pelvic buttresses, and clutching skeletal hands on top of every tier).
export function buildBoneLayout({
  density = 1.05,
  field,
  mutation = 0.6,
  seed = 1337,
  slideOffset = { x: 0, z: 0 },
  strokes = [],
}) {
  if (!field.hasContent) return [];
  const items = [];
  const maxItems = Math.round(980 + density * 460);
  const mut = Math.max(0, Math.min(1.5, mutation));
  const pushBone = (item) => {
    if (items.length < maxItems) items.push(item);
  };

  // =========================================================================
  // PASS 1: Volumetric Solid Interior Bone Masonry (Multiple Stacked Layers!)
  // Packs crisscrossed femurs, tibias, humeri, pelvis wings, sacrums, jaws,
  // and vertebrae tightly on every horizontal elevation slice from y=0 up.
  // =========================================================================
  const cell = 0.34 / Math.sqrt(Math.max(0.6, density));
  const minGx = Math.floor((-SCULPT_HALF_X - slideOffset.x) / cell);
  const maxGx = Math.ceil((SCULPT_HALF_X - slideOffset.x) / cell);
  const minGz = Math.floor((-SCULPT_HALF_Z - slideOffset.z) / cell);
  const maxGz = Math.ceil((SCULPT_HALF_Z - slideOffset.z) / cell);

  for (let gz = minGz; gz <= maxGz; gz += 1) {
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const rJitterX = (hash2(gx, gz, seed + 3) - 0.5) * cell * 0.42;
      const rJitterZ = (hash2(gx, gz, seed + 11) - 0.5) * cell * 0.42;
      const wx = gx * cell + rJitterX + slideOffset.x;
      const wz = gz * cell + rJitterZ + slideOffset.z;
      if (Math.abs(wx) > SCULPT_HALF_X || Math.abs(wz) > SCULPT_HALF_Z) {
        continue;
      }

      const info = sampleField(field, wx, wz);
      if (info.sdf > -0.02) continue;

      // Height of solid stacked bone mass at this point (0.18 .. 1.35 world units).
      const colHeight = Math.min(1.42, Math.max(0.18, info.tier * 0.62));
      const layerStep = 0.21;
      const layers = Math.max(1, Math.min(5, Math.ceil(colHeight / layerStep)));

      for (let ly = 0; ly < layers; ly += 1) {
        const y = TRAY_FLOOR_Y + 0.065 + ly * layerStep;
        // Shrink footprint slightly per ascending tier -> authentic stepped bone pyramid!
        const tierInset = -0.03 - ly * 0.14;
        if (info.sdf > tierInset) continue;

        const isTop = ly === layers - 1 || info.sdf > tierInset - 0.14;
        const r0 = hash3(gx, gz, ly, seed + 19);
        const r1 = hash3(gx, gz, ly, seed + 47);
        const r2 = hash3(gx, gz, ly, seed + 89);

        // Alternate log-cabin orientation on even/odd layers for real woven interlocking!
        const weaveYaw =
          (ly % 2 === 0 ? 0 : Math.PI * 0.5) + (r0 - 0.5) * (0.55 + mut * 0.55);

        if (!isTop) {
          // Dense structural interior cribbing (femurs, tibias, humeri, pelvis, sacrum).
          let kind = 'femur';
          if (r1 < 0.34) kind = 'femur';
          else if (r1 < 0.58) kind = 'tibia';
          else if (r1 < 0.74) kind = 'humerus';
          else if (r1 < 0.88) kind = 'pelvis';
          else kind = 'sacrum';

          const isLong =
            kind === 'femur' || kind === 'tibia' || kind === 'humerus';
          const sc = isLong ? 0.72 + r2 * 0.3 : 0.46 + r2 * 0.2;
          pushBone({
            id: `vol_${gx}_${gz}_${ly}`,
            kind,
            x: wx,
            y,
            z: wz,
            rx: (r1 - 0.5) * 0.24 * (0.4 + mut),
            ry: weaveYaw,
            rz: (r2 - 0.5) * 0.22 * (0.4 + mut),
            sx: sc,
            sy: sc,
            sz: sc,
            age: 0.2 + r0 * 0.5,
            grime: 0.35 + (1 - ly / layers) * 0.35,
            seed: r0,
          });
        } else if (info.brush === 'marrow') {
          // Top crown of Marrow: Sedlec Ossuary masonry — skulls nestled in
          // crossed femurs, pelvis buttresses, jaws, and vertebrae!
          const heroCell =
            (gx + gz * 3) % 4 === 0 && r0 < 0.62 && info.sdf < -0.22;
          if (heroCell) {
            const sc = 0.48 + r1 * 0.22;
            // Bias skulls toward the front/side viewing arc so eye sockets & teeth
            // read dramatically rather than showing blank rear craniums.
            const frontYaw = (r0 - 0.5) * 1.9 + info.nx * 0.55;
            pushBone({
              id: `top_sk_${gx}_${gz}_${ly}`,
              kind: r2 < 0.76 ? 'skull' : 'jaw',
              x: wx,
              y: y - 0.05,
              z: wz,
              rx: -0.18 + (r1 - 0.5) * 0.26 * (0.5 + mut),
              ry: frontYaw,
              rz: (r2 - 0.5) * 0.24 * (0.5 + mut),
              sx: sc,
              sy: sc,
              sz: sc,
              age: 0.14 + r0 * 0.42,
              grime: 0.2 + r1 * 0.35,
              seed: r0,
            });
          } else {
            let kind = 'femur';
            if (r1 < 0.32) kind = 'femur';
            else if (r1 < 0.52) kind = 'tibia';
            else if (r1 < 0.68) kind = 'vertebra';
            else if (r1 < 0.82) kind = 'pelvis';
            else if (r1 < 0.92) kind = 'jaw';
            else kind = 'sacrum';

            const isLong = kind === 'femur' || kind === 'tibia';
            const sc = isLong ? 0.68 + r2 * 0.26 : 0.36 + r2 * 0.18;
            pushBone({
              id: `top_m_${gx}_${gz}_${ly}`,
              kind,
              x: wx,
              y: kind === 'jaw' ? y - 0.03 : y,
              z: wz,
              rx: (r1 - 0.5) * 0.36 * (0.5 + mut),
              ry: weaveYaw,
              rz: (r2 - 0.5) * 0.34 * (0.5 + mut),
              sx: sc,
              sy: sc,
              sz: sc,
              age: 0.18 + r0 * 0.45,
              grime: 0.22 + r1 * 0.35,
              seed: r0,
            });
          }
        } else if (info.brush === 'dentition') {
          // Top crown of Dentition: dense cobblestone of real human teeth,
          // curved dental arcades, and stacked mandibles!
          if (r0 < 0.42) {
            const sc = 0.34 + r1 * 0.16;
            pushBone({
              id: `top_dj_${gx}_${gz}_${ly}`,
              kind: r2 < 0.55 ? 'toothRow' : 'jaw',
              x: wx,
              y: y - 0.03,
              z: wz,
              rx: (r1 - 0.5) * 0.35 * mut,
              ry: Math.atan2(info.nx, info.nz) + (r0 - 0.5) * 1.2,
              rz: (r2 - 0.5) * 0.3 * mut,
              sx: sc,
              sy: sc * 1.12,
              sz: sc,
              age: 0.08 + r0 * 0.28,
              grime: 0.14 + r1 * 0.25,
              seed: r0,
            });
          } else {
            // Pair of tightly packed real molars erupting from bone bed.
            for (let m = 0; m < 2; m += 1) {
              const rm = hash3(gx + m * 7, gz, ly, seed + 131);
              const sc = 0.15 + rm * 0.08;
              pushBone({
                id: `top_dm_${gx}_${gz}_${ly}_${m}`,
                kind: 'molar',
                x: wx + (m === 0 ? -0.07 : 0.07),
                y: y - 0.02,
                z: wz + (rm - 0.5) * 0.1,
                rx: (rm - 0.5) * 0.35 * mut,
                ry: rm * Math.PI * 2,
                rz: (r2 - 0.5) * 0.3 * mut,
                sx: sc,
                sy: sc * 1.15,
                sz: sc,
                age: 0.05 + rm * 0.22,
                grime: 0.12 + r1 * 0.22,
                seed: rm,
              });
            }
          }
        } else if (info.brush === 'phalanges') {
          // Top crown of Phalanges: tightly interlocked real bony skeletal hands
          // and crossed forearm/humerus bones!
          const isHand = r0 < 0.65;
          const sc = isHand ? 0.44 + r1 * 0.18 : 0.54 + r1 * 0.22;
          pushBone({
            id: `top_ph_${gx}_${gz}_${ly}`,
            kind: isHand ? 'skeletalHand' : 'humerus',
            x: wx,
            y: isHand ? y - 0.04 : y,
            z: wz,
            rx: isHand ? 0.22 + (r1 - 0.5) * 0.55 * mut : (r1 - 0.5) * 0.35,
            ry: Math.atan2(info.nx, info.nz) + (r0 - 0.5) * 1.4,
            rz: (r2 - 0.5) * 0.48 * mut,
            sx: sc,
            sy: sc,
            sz: sc,
            age: 0.16 + r0 * 0.44,
            grime: 0.22 + r1 * 0.36,
            seed: r0,
          });
        } else {
          // Spine interior foundation: compact vertebrae, sacrums, & crossed long bones.
          let kind = 'vertebra';
          if (r1 < 0.42) kind = 'vertebra';
          else if (r1 < 0.72) kind = 'femur';
          else kind = 'sacrum';
          const sc = kind === 'femur' ? 0.52 + r2 * 0.2 : 0.24 + r2 * 0.12;
          pushBone({
            id: `top_sp_${gx}_${gz}_${ly}`,
            kind,
            x: wx,
            y,
            z: wz,
            rx: (r1 - 0.5) * 0.35,
            ry: weaveYaw,
            rz: (r2 - 0.5) * 0.35,
            sx: sc,
            sy: sc,
            sz: sc,
            age: 0.18 + r0 * 0.44,
            grime: 0.22 + r1 * 0.35,
            seed: r0,
          });
        }
      }
    }
  }

  // =========================================================================
  // PASS 2: Stepped Architectural Perimeter Courses (Zero frizzy edges!)
  // - Tier 0 base wall: tangent stacked femur/tibia logs hugging the contour
  // - Tier 1..2 walls: inward-curving real ribcage palisades & tight molar/
  //   tooth-row cornices lining every stepped terrace!
  // =========================================================================
  const isoLevels = [-0.04, -0.26, -0.52];
  for (let lv = 0; lv < isoLevels.length; lv += 1) {
    const rimPts = extractContourPoints(field, isoLevels[lv]);
    const binSize = lv === 0 ? 0.24 : 0.22;
    const seen = new Set();

    for (let i = 0; i < rimPts.length; i += 1) {
      const p = rimPts[i];
      if (lv > 0 && p.tier < lv * 0.44) continue;

      const sx = p.x - slideOffset.x;
      const sz = p.z - slideOffset.z;
      const bx = Math.round(sx / binSize);
      const bz = Math.round(sz / binSize);
      const bKey = `${lv}_${bx}_${bz}`;
      if (seen.has(bKey)) continue;
      seen.add(bKey);

      const r0 = hash2(bx, bz, seed + lv * 137);
      const r1 = hash2(bx + 13, bz - 7, seed + 53);
      const outYaw = Math.atan2(p.nx, p.nz);
      const tanYaw = Math.atan2(p.tx, p.tz);
      const rimY = TRAY_FLOOR_Y + 0.08 + lv * 0.23;

      if (
        p.brush === 'dentition' ||
        (lv === 1 && p.brush === 'marrow' && r0 < 0.42)
      ) {
        // Razor-tight contiguous dental cornice molding along the stepped rim!
        const useRow = r1 < 0.65;
        const sc = useRow ? 0.34 + r0 * 0.08 : 0.16 + r0 * 0.05;
        pushBone({
          id: `rim_tooth_${lv}_${bx}_${bz}`,
          kind: useRow ? 'toothRow' : 'molar',
          x: p.x - p.nx * 0.05,
          y: rimY + 0.02,
          z: p.z - p.nz * 0.05,
          rx: 0.08 + (r0 - 0.5) * 0.16 * mut,
          ry: outYaw,
          rz: (r1 - 0.5) * 0.14 * mut,
          sx: sc,
          sy: sc * 1.1,
          sz: sc,
          age: 0.06 + r0 * 0.24,
          grime: 0.12 + r1 * 0.2,
          seed: r0,
        });
      } else if (lv === 0) {
        // Solid Paris-Catacombs base masonry: long-bone logs laid tangent to
        // the silhouette edge directly on the brushed steel tray!
        const kind = r0 < 0.58 ? 'femur' : 'tibia';
        const sc = 0.7 + r1 * 0.22;
        pushBone({
          id: `rim_log_${bx}_${bz}`,
          kind,
          x: p.x - p.nx * 0.08,
          y: TRAY_FLOOR_Y + 0.065 + r0 * 0.03,
          z: p.z - p.nz * 0.08,
          rx: (r1 - 0.5) * 0.15,
          ry: tanYaw + Math.PI * 0.5 + (r0 - 0.5) * 0.2,
          rz: (r0 - 0.5) * 0.14,
          sx: sc,
          sy: sc,
          sz: sc,
          age: 0.22 + r0 * 0.45,
          grime: 0.34 + r1 * 0.36,
          seed: r0,
        });
      } else if (p.brush === 'phalanges') {
        // Fanning skeletal hands gripping over the stepped terrace rim.
        const sc = 0.42 + r1 * 0.14;
        pushBone({
          id: `rim_hand_${lv}_${bx}_${bz}`,
          kind: 'skeletalHand',
          x: p.x - p.nx * 0.06,
          y: rimY,
          z: p.z - p.nz * 0.06,
          rx: 0.38 + (r0 - 0.5) * 0.28 * mut,
          ry: outYaw + (r1 - 0.5) * 0.4,
          rz: (r1 - 0.5) * 0.25,
          sx: sc,
          sy: sc,
          sz: sc,
          age: 0.16 + r0 * 0.42,
          grime: 0.22 + r1 * 0.32,
          seed: r0,
        });
      } else {
        // Tightly spaced parallel real rib palisade curling UP & INWARD along
        // the stepped ossuary wall (barrel-vaulted ribcage masonry!).
        const sc = 0.46 + r1 * 0.14;
        pushBone({
          id: `rim_rib_${lv}_${bx}_${bz}`,
          kind: r0 < 0.5 ? 'ribL' : 'ribR',
          x: p.x - p.nx * 0.1,
          y: rimY + 0.06,
          z: p.z - p.nz * 0.1,
          rx: 0.32 + (r0 - 0.5) * 0.2 * mut,
          ry: outYaw + Math.PI + (r1 - 0.5) * 0.22,
          rz: (r1 - 0.5) * 0.22,
          sx: sc,
          sy: sc,
          sz: sc,
          age: 0.18 + r0 * 0.44,
          grime: 0.24 + r1 * 0.34,
          seed: r0,
        });
      }
    }
  }

  // =========================================================================
  // PASS 3: Articulated Stroke-as-Spine (Touching Real Vertebrae + Paired Ribs)
  // =========================================================================
  const vertStep = 0.135;
  for (let sIdx = 0; sIdx < strokes.length; sIdx += 1) {
    const st = strokes[sIdx];
    if (st.tool === 'erase' || st.brush !== 'spine') continue;
    const passes = st.mirror ? [false, true] : [false];

    for (let m = 0; m < passes.length; m += 1) {
      const flip = passes[m];
      const pts = flip ? st.points.map(([x, z]) => [-x, z]) : st.points;
      const samples = resamplePolyline(pts, vertStep);
      const stSeed = (st.seed ?? sIdx * 97) + (flip ? 511 : 0);

      for (let i = 0; i < samples.length; i += 1) {
        const pt = samples[i];
        const info = sampleField(field, pt.x, pt.z);
        if (info.sdf > -0.02) continue;

        const r0 = hash2(i, stSeed, seed);
        const r1 = hash2(i + 19, stSeed, seed + 7);
        const yaw = Math.atan2(pt.tx, pt.tz);
        const spineY = TRAY_FLOOR_Y + Math.max(0.24, info.tier * 0.56);
        const vScale = 0.25 + Math.min(0.14, st.radius * 0.16);

        // Real articulated lumbar vertebra locked snugly along the spine ridge.
        pushBone({
          id: `sp_${st.id ?? sIdx}_${flip ? 'm' : 'n'}_v_${i}`,
          kind: 'vertebra',
          x: pt.x,
          y: spineY + 0.08,
          z: pt.z,
          rx: Math.PI * 0.5 + (r0 - 0.5) * 0.16 * mut,
          ry: yaw + (r1 - 0.5) * 0.14 * mut,
          rz: (r1 - 0.5) * 0.18 * mut,
          sx: vScale,
          sy: vScale,
          sz: vScale,
          age: 0.15 + r0 * 0.4,
          grime: 0.2 + r1 * 0.34,
          seed: r0,
        });

        // Paired real anatomical left & right ribs curving cleanly around the
        // body like a true arched thoracic ribcage!
        const ribScale = Math.min(0.62, Math.max(0.36, st.radius * 0.85));
        pushBone({
          id: `sp_${st.id ?? sIdx}_${flip ? 'm' : 'n'}_rl_${i}`,
          kind: 'ribL',
          x: pt.x - pt.tz * 0.18,
          y: spineY - 0.04,
          z: pt.z + pt.tx * 0.18,
          rx: 0.24 + (r0 - 0.5) * 0.18 * mut,
          ry: yaw + Math.PI * 0.5 + (r1 - 0.5) * 0.15 * mut,
          rz: -0.22 + (r0 - 0.5) * 0.15,
          sx: ribScale,
          sy: ribScale,
          sz: ribScale,
          age: 0.16 + r0 * 0.4,
          grime: 0.2 + r1 * 0.32,
          seed: r0,
        });
        pushBone({
          id: `sp_${st.id ?? sIdx}_${flip ? 'm' : 'n'}_rr_${i}`,
          kind: 'ribR',
          x: pt.x + pt.tz * 0.18,
          y: spineY - 0.04,
          z: pt.z - pt.tx * 0.18,
          rx: 0.24 + (r1 - 0.5) * 0.18 * mut,
          ry: yaw - Math.PI * 0.5 + (r0 - 0.5) * 0.15 * mut,
          rz: 0.22 + (r1 - 0.5) * 0.15,
          sx: ribScale,
          sy: ribScale,
          sz: ribScale,
          age: 0.16 + r1 * 0.4,
          grime: 0.2 + r0 * 0.32,
          seed: r1,
        });
      }
    }
  }

  return items;
}
