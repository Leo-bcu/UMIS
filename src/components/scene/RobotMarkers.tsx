import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { useAllRobots } from '../../hooks/useRobots';
import { useSceneStore } from '../../store/useSceneStore';
import type { Robot, RobotStatus } from '../../types';
import { ROBOT_STATUS } from '../../lib/sceneColors';
import { computePlaybackState } from '../../lib/playbackEngine';

const STATUS_COLORS: Record<RobotStatus, string> = ROBOT_STATUS;

/** 机器人标记大小 */
function getMarkerScale(): number {
  return 0.78;
}

function StandardRobotMarker({ robot, isFocused, markerScale }: { robot: Robot; isFocused: boolean; markerScale: number }) {
  const [hovered, setHovered] = useState(false);
  const color = STATUS_COLORS[robot.status];
  const pointRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!pointRef.current) return;
    const t = state.clock.elapsedTime;
    const mat = pointRef.current.material as THREE.MeshBasicMaterial;
    if (isFocused) {
      pointRef.current.scale.setScalar(1 + Math.sin(t * 5) * 0.18);
      mat.opacity = robot.status === 'offline' ? 0.55 : 0.78 + Math.sin(t * 5) * 0.2;
    } else {
      pointRef.current.scale.setScalar(1);
      mat.opacity = robot.status === 'offline' ? 0.35 : 0.98;
    }
  });

  const baseSize = (isFocused ? 0.24 : (hovered ? 0.18 : 0.1)) * markerScale;
  const visibleRadius = Math.max(0.08, baseSize);
  const haloRadius = Math.max(0.22, baseSize * 2.2);
  const pickRadius = Math.max(0.8, baseSize * 2.9);

  return (
    <group position={robot.position}>
      {/* 小光点 */}
      <mesh
        ref={pointRef}
        userData={{ selectableKind: 'robot', robotId: robot.id }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = 'auto'; }}
      >
        <sphereGeometry args={[visibleRadius, 12, 12]} />
        <meshBasicMaterial color={isFocused ? '#FFE600' : color} transparent opacity={robot.status === 'offline' ? 0.35 : 0.98} depthWrite={false} />
      </mesh>

      <mesh
        userData={{ selectableKind: 'robot', robotId: robot.id }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = 'auto'; }}
      >
        <sphereGeometry args={[haloRadius, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <mesh userData={{ selectableKind: 'robot', robotId: robot.id }}>
        <sphereGeometry args={[pickRadius, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {(hovered || isFocused) && (
        <Html distanceFactor={30} style={{ pointerEvents: 'none' }}>
          <div style={{
            background: 'rgba(10,10,18,0.95)',
            border: `1px solid ${isFocused ? '#FFE600' : color}40`,
            borderRadius: '6px',
            padding: '4px 8px',
            whiteSpace: 'nowrap',
            fontSize: '10px',
            color: isFocused ? '#FFE600' : '#E0E0E8',
            fontFamily: 'monospace',
          }}>
            {robot.id}
          </div>
        </Html>
      )}
    </group>
  );
}

function RobotMarker({ robot, isFocused, markerScale }: { robot: Robot; isFocused: boolean; markerScale: number }) {
  return <StandardRobotMarker robot={robot} isFocused={isFocused} markerScale={markerScale} />;
}

export function RobotMarkers() {
  const dataSource = useSceneStore((s) => s.dataSource);
  const scenario = useSceneStore((s) => s.scenario);
  const { data: allRobots, loading } = useAllRobots(dataSource, scenario);
  const focusedRobotId = useSceneStore((s) => s.focusedRobotId);
  const playbackProgress = useSceneStore((s) => s.playbackProgress);
  const playbackActive = useSceneStore((s) => s.playbackActive);
  const fractures = useSceneStore((s) => s.fractures);

  // 回放模式：用动画位置替代静态位置
  // 仅根据 playbackActive 判断（而非 progress >= 1），使播放结束后的最终帧保持一致（无突然弹出）
  const playbackRobots = useMemo(() => {
    if (!playbackActive || !allRobots || allRobots.length === 0) return null;
    return computePlaybackState(allRobots, fractures, playbackProgress).robots;
  }, [allRobots, fractures, playbackProgress, playbackActive]);

  if (loading || !allRobots) return null;

  const markerScale = getMarkerScale();
  const effectiveRobots = playbackRobots ?? allRobots;

  return (
    <group>
      {effectiveRobots.map((robot) => (
        <RobotMarker
          key={robot.id}
          robot={robot}
          isFocused={focusedRobotId === robot.id}
          markerScale={markerScale}
        />
      ))}
    </group>
  );
}
