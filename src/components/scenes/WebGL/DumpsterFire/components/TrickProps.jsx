import React, { memo, useLayoutEffect, useRef } from 'react';

import { useFrame } from '@react-three/fiber';
import { BallCollider, CuboidCollider, RigidBody } from '@react-three/rapier';

import { Matrix4 } from 'three';

import { GarbageBag } from '@elements/GarbageBags/GarbageBags';
import { useCinderblocks } from '@modules/dumpsterFireRender';
import { createTrashAsset } from '@modules/trashCatalog';

const { Component: Case } = createTrashAsset('beer-case-1');

const BankWall = memo(function BankWall({ side, block, flashRef }) {
  const mesh = useRef();
  const targetRef = useRef();
  const outerMatRef = useRef();
  const innerMatRef = useRef();

  useLayoutEffect(() => {
    const transform = new Matrix4().makeRotationY(Math.PI / 2);
    for (let i = 0; i < 45; i += 1) {
      transform.setPosition(0, Math.floor(i / 5) * 0.5 - 2, (i % 5) - 2);
      mesh.current.setMatrixAt(i, transform);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame((state, delta) => {
    const target = targetRef.current;
    if (!target) return;
    const flash = flashRef?.current?.[side] ?? 0;
    if (flash > 0) {
      // eslint-disable-next-line no-param-reassign
      flashRef.current[side] = Math.max(0, flash - delta * 2.6);
    }
    const pulse =
      1 + Math.sin(state.clock.elapsedTime * 4.5) * 0.04 + flash * 0.28;
    target.scale.set(pulse, pulse, 1);
    if (outerMatRef.current) {
      outerMatRef.current.color.set(flash > 0.15 ? '#ffffff' : '#63f2fc');
    }
    if (innerMatRef.current) {
      innerMatRef.current.color.set(flash > 0.15 ? '#ffda39' : '#ff5935');
    }
  });

  return (
    <RigidBody
      type="fixed"
      position={[side * 3.25, 2.25, 3]}
      colliders={false}
      userData={{ bank: side }}
    >
      <CuboidCollider args={[0.24, 2.25, 2.5]} restitution={1} friction={0} />
      <instancedMesh
        ref={mesh}
        args={[block.geometry, block.material, 45]}
        castShadow
      />
      <group
        ref={targetRef}
        position={[-side * 0.27, 0.2, 0]}
        rotation={[0, -side * (Math.PI / 2), 0]}
      >
        <mesh renderOrder={3}>
          <ringGeometry args={[0.68, 0.88, 20]} />
          <meshBasicMaterial
            ref={outerMatRef}
            color="#63f2fc"
            transparent
            opacity={0.92}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0, 0.005]} renderOrder={4}>
          <ringGeometry args={[0.36, 0.54, 20]} />
          <meshBasicMaterial
            color="#ffda39"
            transparent
            opacity={0.95}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0, 0.01]} renderOrder={5}>
          <circleGeometry args={[0.22, 16]} />
          <meshBasicMaterial
            ref={innerMatRef}
            color="#ff5935"
            transparent
            opacity={0.95}
            toneMapped={false}
          />
        </mesh>
      </group>
    </RigidBody>
  );
});

const SweepCue = memo(function SweepCue() {
  const arrowsRef = useRef();
  useFrame((state) => {
    if (!arrowsRef.current) return;
    arrowsRef.current.position.z =
      -2.85 - Math.abs(Math.sin(state.clock.elapsedTime * 3.8)) * 0.35;
  });
  return (
    <group position={[3.75, 0.04, 0]}>
      {/* Glowing hazard strip along the sidewalk drop-off edge */}
      <mesh position={[0, 0, -2.42]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 0.24]} />
        <meshBasicMaterial
          color="#ffda39"
          transparent
          opacity={0.9}
          toneMapped={false}
        />
      </mesh>
      {/* Pulsing arrows pointing backward off the ledge */}
      <group ref={arrowsRef} position={[0, 0.06, -2.85]}>
        {[-0.9, 0, 0.9].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.24, 0.52, 3]} />
            <meshBasicMaterial
              color="#ff5935"
              transparent
              opacity={0.92}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
});

const ChainTargetCue = memo(function ChainTargetCue() {
  const ringRef = useRef();
  useFrame((state) => {
    if (!ringRef.current) return;
    const t = state.clock.elapsedTime;
    ringRef.current.position.y = 3.58 + Math.sin(t * 4.5) * 0.07;
    ringRef.current.rotation.y = t * 2.2;
  });
  return (
    <mesh ref={ringRef} position={[0, 3.58, 0.78]} rotation={[Math.PI, 0, 0]}>
      <coneGeometry args={[0.14, 0.28, 5]} />
      <meshBasicMaterial color="#ffda39" toneMapped={false} />
    </mesh>
  );
});

export default memo(function TrickProps({ stage, targets, bankFlashRef }) {
  const bodies = targets.current;
  const [block] = useCinderblocks('#bc5434');
  const count = stage.chain || stage.sweep ? 3 : Number(!!stage.brick);
  return (
    <>
      {stage.banks && (
        <BankWall side={-1} block={block} flashRef={bankFlashRef} />
      )}
      {stage.banks === 2 && (
        <BankWall side={1} block={block} flashRef={bankFlashRef} />
      )}
      {stage.sweep && <SweepCue />}
      {stage.chain && <ChainTargetCue />}
      {(stage.chain || stage.brick) && (
        <RigidBody type="fixed" colliders={false} position={[0, 2.93, 0.89]}>
          <CuboidCollider args={[0.92, 0.08, stage.chain ? 0.14 : 0.21]} />
          <mesh>
            <boxGeometry args={[1.84, 0.16, stage.chain ? 0.28 : 0.42]} />
            <meshStandardMaterial color="#f9ac34" />
          </mesh>
        </RigidBody>
      )}
      {Array.from({ length: count }, (_, i) => {
        const x = i - 1;
        const rim = stage.chain ? [x * 0.26, 3.16, 0.78] : [0, 3.28, 0.89];
        const position = stage.sweep ? [3.75 + x * 0.85, 0.23, -2.15] : rim;
        let targetDamping = 1.4;
        if (stage.sweep) targetDamping = 0.25;
        else if (stage.chain) targetDamping = 0.3;
        return (
          <RigidBody
            key={position[0]}
            ref={(body) => {
              bodies[i] = body;
            }}
            position={position}
            colliders={false}
            ccd
            linearDamping={targetDamping}
          >
            {stage.chain ? (
              <>
                <BallCollider
                  args={[0.175]}
                  mass={0.18}
                  friction={0.08}
                  restitution={0.55}
                />
                <GarbageBag scale={0.38} position={[0, -0.17, 0]} />
              </>
            ) : (
              <>
                <CuboidCollider
                  args={stage.sweep ? [0.36, 0.22, 0.23] : [0.48, 0.24, 0.24]}
                  mass={stage.sweep ? 0.26 : 0.34}
                  friction={stage.sweep ? 0.12 : 0.2}
                  restitution={stage.sweep ? 0.35 : 0.15}
                />
                {stage.sweep ? (
                  <Case scale={1.6} position={[0, -0.22, 0]} />
                ) : (
                  <mesh geometry={block.geometry} material={block.material} />
                )}
              </>
            )}
          </RigidBody>
        );
      })}
    </>
  );
});
