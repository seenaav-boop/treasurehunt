import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { FloatingDamageEvent } from '@/src/types/game';
import { runtimeState } from '@/src/game/store/useGameStore';

interface WorldHealthBarProps {
  yOffset?: number;
  width?: number;
  maxHealth: number;
  getHealth: () => number;
  getProtected?: () => boolean;
  getDead?: () => boolean;
  barColor?: string;
}

/**
 * Pure Three.js billboarded floating 3D health bar above characters & bosses.
 * Updates smoothly in useFrame without causing React re-renders.
 */
export const WorldHealthBar: React.FC<WorldHealthBarProps> = ({
  yOffset = 2.25,
  width = 1.32,
  maxHealth,
  getHealth,
  getProtected,
  getDead,
  barColor = '#22c55e',
}) => {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const fillRef = useRef<THREE.Mesh>(null);
  const shieldRingRef = useRef<THREE.Mesh>(null);
  const fillMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const barH = 0.16;

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const dead = getDead ? getDead() : false;
    group.visible = !dead;
    if (dead) return;

    group.quaternion.copy(camera.quaternion);

    const hp = Math.max(0, Math.min(maxHealth, getHealth()));
    const pct = Math.max(0.001, hp / Math.max(1, maxHealth));

    if (fillRef.current) {
      fillRef.current.scale.x = pct;
      fillRef.current.position.x = -((1 - pct) * (width - 0.04)) / 2;
    }

    if (fillMatRef.current) {
      if (pct <= 0.18) fillMatRef.current.color.set('#ef4444');
      else if (pct <= 0.35) fillMatRef.current.color.set('#f97316');
      else if (pct <= 0.55) fillMatRef.current.color.set('#facc15');
      else fillMatRef.current.color.set('#22c55e');
    }

    if (shieldRingRef.current) {
      shieldRingRef.current.visible = Boolean(getProtected && getProtected());
    }
  });

  return (
    <group ref={groupRef} position={[0, yOffset, 0]}>
      {/* Dark Border Backing */}
      <mesh position={[0, 0, -0.01]} renderOrder={10}>
        <planeGeometry args={[width + 0.06, barH + 0.06]} />
        <meshBasicMaterial color="#090d16" transparent opacity={0.88} depthWrite={false} />
      </mesh>
      {/* Empty Track */}
      <mesh position={[0, 0, 0]} renderOrder={11}>
        <planeGeometry args={[width - 0.04, barH]} />
        <meshBasicMaterial color="#1e293b" transparent opacity={0.92} depthWrite={false} />
      </mesh>
      {/* Dynamic Health Fill */}
      <mesh ref={fillRef} position={[0, 0, 0.01]} renderOrder={12}>
        <planeGeometry args={[width - 0.04, barH]} />
        <meshBasicMaterial ref={fillMatRef} color={barColor} transparent opacity={0.98} depthWrite={false} />
      </mesh>
      {/* Spawn Protection Golden Badge Indicator */}
      <mesh ref={shieldRingRef} position={[0, 0.18, 0.01]} visible={false} renderOrder={13}>
        <ringGeometry args={[0.07, 0.12, 16]} />
        <meshBasicMaterial color="#fbbf24" side={THREE.DoubleSide} transparent opacity={0.95} depthWrite={false} />
      </mesh>
    </group>
  );
};

interface PopupSpriteItem {
  id: number;
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  material: THREE.SpriteMaterial;
  basePos: [number, number, number];
  createdAt: number;
}

/**
 * Renders floating damage numbers in 3D space using CanvasTexture sprites.
 */
export const FloatingDamagePopups: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const activeRef = useRef<Map<number, PopupSpriteItem>>(new Map());

  const makeLabelTexture = useMemo(
    () => (amount: number, target: FloatingDamageEvent['target']) => {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 72;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 160, 72);
        ctx.font = 'bold 42px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        const text = `-${amount}`;
        ctx.strokeText(text, 80, 36);
        ctx.fillStyle =
          target === 'player'
            ? '#f87171'
            : target === 'guardian'
              ? '#c084fc'
              : target === 'wildlife'
                ? '#fb923c'
                : '#fde047';
        ctx.fillText(text, 80, 36);
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return tex;
    },
    []
  );

  useEffect(() => {
    return () => {
      activeRef.current.forEach((item) => {
        item.material.dispose();
        item.texture.dispose();
      });
      activeRef.current.clear();
    };
  }, []);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const now = performance.now();

    // Add newly pushed damage popups
    for (const evt of runtimeState.damagePopups) {
      if (!activeRef.current.has(evt.id) && now - evt.createdAt < 950) {
        const texture = makeLabelTexture(evt.amount, evt.target);
        const material = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          depthWrite: false,
          depthTest: false,
        });
        const sprite = new THREE.Sprite(material);
        sprite.position.set(evt.position[0], evt.position[1], evt.position[2]);
        sprite.scale.set(1.25, 0.56, 1);
        group.add(sprite);
        activeRef.current.set(evt.id, {
          id: evt.id,
          sprite,
          texture,
          material,
          basePos: [...evt.position],
          createdAt: evt.createdAt,
        });
      }
    }

    // Animate & expire
    for (const [id, item] of activeRef.current.entries()) {
      const age = (now - item.createdAt) / 1000;
      if (age >= 0.95) {
        group.remove(item.sprite);
        item.material.dispose();
        item.texture.dispose();
        activeRef.current.delete(id);
      } else {
        item.sprite.position.y = item.basePos[1] + age * 1.45;
        item.material.opacity = Math.max(0, 1 - Math.pow(age / 0.95, 1.5));
      }
    }
  });

  return <group ref={groupRef} name="floating-damage-popups" />;
};
