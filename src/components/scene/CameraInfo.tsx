import { useThree, useFrame } from '@react-three/fiber';
import { useSceneStore } from '../../store/useSceneStore';

/**
 * Pure HTML overlay (outside Canvas) that reads camera position from store.
 */
export function CameraInfo() {
  const cam = useSceneStore((s) => s.cameraInfo);
  const activeNav = useSceneStore((s) => s.activeNav);

  // 仅在 AI 巡检视图左下角展示精简相机参数，避免与总览右侧面板或清除标记按钮重叠
  if (activeNav !== 'ai') return null;

  return (
    <div
      className="glass-panel px-2.5 py-1.5 text-[10px] font-mono text-[#8EB7DC] pointer-events-none flex items-center gap-3"
      style={{ position: 'absolute', bottom: '14px', left: '14px', zIndex: 25 }}
    >
      <span className="text-[#00D4FF] font-semibold tracking-wider">CAM</span>
      <span>X <strong className="text-[#EBF6FF]">{cam.x.toFixed(1)}</strong></span>
      <span>Y <strong className="text-[#EBF6FF]">{cam.y.toFixed(1)}</strong></span>
      <span>Z <strong className="text-[#EBF6FF]">{cam.z.toFixed(1)}</strong></span>
      <span className="pl-2 border-l border-[#6EC8FF]/20">
        ZOOM <strong className="text-[#00D4FF]">{(100 / Math.max(1, cam.dist) * 30).toFixed(0)}%</strong>
      </span>
    </div>
  );
}

/**
 * Inside-Canvas component that pushes camera position into store every ~100ms.
 */
export function CameraTracker() {
  const setCameraInfo = useSceneStore((s) => s.setCameraInfo);
  const { camera } = useThree();
  let lastUpdate = 0;

  useFrame(() => {
    const now = performance.now();
    if (now - lastUpdate > 100) {
      lastUpdate = now;
      setCameraInfo({
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        dist: camera.position.length(),
      });
    }
  });

  return null;
}
