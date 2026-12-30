import { Quaternion, Vector3 } from 'three';

function shapeUpdater(collider, rapier) {
  const type = collider.shapeType();
  const offset = new Vector3().copy(collider.translationWrtParent());
  const mass = collider.mass();
  let resize;
  if (type === rapier.ShapeType.Cuboid) {
    const half = new Vector3().copy(collider.halfExtents());
    resize = (scale) => collider.setHalfExtents(half.clone().multiply(scale));
  } else if (type === rapier.ShapeType.ConvexPolyhedron) {
    const original = collider.vertices().slice();
    const rotation = new Quaternion().copy(collider.rotationWrtParent());
    const inverse = rotation.clone().invert();
    const point = new Vector3();
    resize = (scale) => {
      const vertices = original.slice();
      for (let i = 0; i < vertices.length; i += 3) {
        point
          .fromArray(original, i)
          .applyQuaternion(rotation)
          .multiply(scale)
          .applyQuaternion(inverse)
          .toArray(vertices, i);
      }
      collider.setShape(new rapier.ConvexPolyhedron(vertices));
    };
  } else return null;
  return (scale) => {
    resize(scale);
    collider.setTranslationWrtParent(offset.clone().multiply(scale));
    collider.setMass(mass);
  };
}

function makePiece(state, rapier) {
  const body = state.rigidBody;
  const scale =
    state.meshType === 'instancedMesh'
      ? state.scale
      : state.object.children[0]?.scale;
  if (!scale) return null;
  const initial = scale.clone();
  const stretch = new Vector3(1, 1, 1);
  const updates = [];
  return {
    press(normal, depth, colliders) {
      const local = new Vector3()
        .copy(normal)
        .applyQuaternion(new Quaternion().copy(body.rotation()).invert());
      const axis = Math.abs(local.x) > Math.abs(local.y) ? 'x' : 'y';
      const short = Math.abs(local.z) > Math.abs(local[axis]) ? 'z' : axis;
      const factor = Math.max(0.54 / stretch[short], 1 - depth);
      const spread = 1 / Math.sqrt(factor);
      ['x', 'y', 'z'].forEach((key) => {
        stretch[key] = Math.min(
          1.46,
          stretch[key] * (key === short ? factor : spread)
        );
      });
      scale.copy(initial).multiply(stretch);
      if (colliders) {
        if (!updates.length) {
          for (let i = 0; i < body.numColliders(); i += 1) {
            const update = shapeUpdater(body.collider(i), rapier);
            if (update) updates.push(update);
          }
        }
        updates.forEach((update) => update(stretch));
      }
      body.wakeUp();
    },
    reset() {
      scale.copy(initial);
      if (!body.isValid()) return;
      stretch.setScalar(1);
      updates.forEach((update) => update(stretch));
      body.wakeUp();
    },
  };
}

export default function createClayPhysics(
  { rigidBodyStates, rapier },
  colliders
) {
  const pieces = new Map();
  const impacts = new Map();
  function press(body, normal, depth) {
    if (!body.isValid()) return;
    const state = rigidBodyStates.get(body.handle);
    if (!state) return;
    if (!pieces.has(body)) pieces.set(body, makePiece(state, rapier));
    pieces.get(body)?.press(normal, depth, colliders);
  }
  function reset(body) {
    impacts.delete(body);
    pieces.get(body)?.reset();
    pieces.delete(body);
  }
  return {
    reset,
    clear() {
      pieces.forEach((_, body) => reset(body));
      impacts.clear();
    },
    tap(session) {
      press(session.body, session.planeNormal, 0.24);
    },
    impact({ target, manifold }) {
      const body = target.rigidBody;
      if (
        !body?.isDynamic() ||
        !(body.userData?.isFlammableTrash || body.userData?.isActiveThrowable)
      )
        return;
      let impulse = 0;
      for (let i = 0; i < manifold.numContacts(); i += 1)
        impulse += manifold.contactImpulse(i);
      const speed = impulse / Math.max(0.001, body.mass());
      if (speed < 3.2 || speed <= (impacts.get(body)?.speed ?? 0)) return;
      impacts.set(body, { speed, normal: manifold.normal() });
    },
    // Changing a collider inside Rapier's contact enumeration can invalidate the manifold.
    flush() {
      if (!impacts.size) return;
      impacts.forEach(({ normal, speed }, body) =>
        press(body, normal, Math.min(0.38, speed * 0.03))
      );
      impacts.clear();
    },
  };
}
