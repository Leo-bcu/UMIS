import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { AlertOctagon, AlertTriangle, ArrowRight, Info, MapPin, X } from 'lucide-react';
import { useSceneStore } from '../../store/useSceneStore';
import { localizeAlertCopy } from '../../lib/alertLocale';
import type { AlertLevel } from '../../types';

const LEVEL_META: Record<AlertLevel, { color: string; badge: string; Icon: typeof Info }> = {
  danger: { color: '#FF4D4F', badge: 'CRITICAL', Icon: AlertOctagon },
  warning: { color: '#FFAE33', badge: 'WARN', Icon: AlertTriangle },
  info: { color: '#00D4FF', badge: 'INFO', Icon: Info },
};

const CARD_WIDTH = 248;
const CARD_HEIGHT_ESTIMATE = 132;
const LEADER_GAP = 22;

/** 3D 锚点与屏幕投影桥接（挂载在 Canvas 内部） */
export function AlertPointAnchor3D() {
  const focusedAlert = useSceneStore((s) => s.focusedAlert);
  const ringRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame((state) => {
    if (!focusedAlert?.position || !ringRef.current || !matRef.current) return;
    const pulse = (state.clock.elapsedTime % 1.6) / 1.6;
    ringRef.current.scale.setScalar(1 + pulse * 1.4);
    matRef.current.opacity = (1 - pulse) * 0.7;
  });

  if (!focusedAlert?.position) return null;
  const color = LEVEL_META[focusedAlert.level].color;

  return (
    <>
      <group position={focusedAlert.position}>
        <mesh renderOrder={5}>
          <sphereGeometry args={[0.18, 12, 12]} />
          <meshBasicMaterial color={color} depthTest={false} depthWrite={false} />
        </mesh>
        <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]} renderOrder={5}>
          <ringGeometry args={[0.32, 0.48, 32]} />
          <meshBasicMaterial
            ref={matRef}
            color={color}
            transparent
            opacity={0.7}
            side={THREE.DoubleSide}
            depthTest={false}
            depthWrite={false}
          />
        </mesh>
      </group>
      <AlertPointProjectionBridge position={focusedAlert.position} />
    </>
  );
}

function AlertPointProjectionBridge({ position }: { position: [number, number, number] }) {
  const { camera, gl } = useThree();
  const setFocusedAlertScreen = useSceneStore((s) => s.setFocusedAlertScreen);
  const lastPayload = useRef('');
  const lastCommitAt = useRef(0);

  useFrame(() => {
    const rect = gl.domElement.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const v = new THREE.Vector3(...position).project(camera);
    const rawX = ((v.x + 1) / 2) * width;
    const rawY = ((-v.y + 1) / 2) * height;
    const visible = v.z >= -1 && v.z <= 1 && rawX >= 0 && rawX <= width && rawY >= 0 && rawY <= height;
    const x = Math.max(20, Math.min(width - 20, Math.round(rawX)));
    const y = Math.max(20, Math.min(height - 20, Math.round(rawY)));

    const payload = `${x},${y},${width},${height},${visible ? 1 : 0}`;
    const now = performance.now();
    if (payload !== lastPayload.current && now - lastCommitAt.current > 40) {
      lastPayload.current = payload;
      lastCommitAt.current = now;
      setFocusedAlertScreen({ x, y, width, height, visible });
    }
  });

  return null;
}

/** 3D 点位就近展示的简洁告警详情卡（挂载在 Canvas 外部覆盖层） */
export function AlertPointOverlay() {
  const focusedAlert = useSceneStore((s) => s.focusedAlert);
  const screen = useSceneStore((s) => s.focusedAlertScreen);
  const locale = useSceneStore((s) => s.locale);
  const scenario = useSceneStore((s) => s.scenario);
  const setFocusedAlert = useSceneStore((s) => s.setFocusedAlert);
  const setSelectedAlertId = useSceneStore((s) => s.setSelectedAlertId);
  const setActiveNav = useSceneStore((s) => s.setActiveNav);

  if (!focusedAlert?.position || !screen) return null;

  const { color, badge, Icon } = LEVEL_META[focusedAlert.level];
  const display = localizeAlertCopy(focusedAlert, locale, scenario);

  // 总览界面避开左右 HUD 面板，尽量就近放在目标点右侧或左侧
  const safeLeft = screen.width > 900 ? 290 : 20;
  const safeRight = screen.width > 900 ? screen.width - 300 : screen.width - 20;
  const placeOnRight = screen.x + LEADER_GAP + CARD_WIDTH <= safeRight || screen.x < screen.width / 2;

  const rawCardX = placeOnRight
    ? screen.x + LEADER_GAP
    : screen.x - LEADER_GAP - CARD_WIDTH;
  const cardX = Math.max(safeLeft, Math.min(safeRight - CARD_WIDTH, rawCardX));
  const cardY = Math.max(60, Math.min(screen.height - CARD_HEIGHT_ESTIMATE - 68, screen.y - 44));

  const lineTargetX = placeOnRight ? cardX : cardX + CARD_WIDTH;
  const lineTargetY = cardY + 26;

  const handleOpenDetail = () => {
    setSelectedAlertId(focusedAlert.id);
    setFocusedAlert(null);
    setActiveNav('safety');
  };

  return (
    <div className="absolute inset-0 z-30 pointer-events-none">
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        <line
          x1={screen.x}
          y1={screen.y}
          x2={lineTargetX}
          y2={lineTargetY}
          stroke={color}
          strokeWidth="1.2"
          strokeOpacity={screen.visible ? 0.8 : 0.35}
          strokeDasharray={screen.visible ? '0' : '4 4'}
        />
        <circle
          cx={screen.x}
          cy={screen.y}
          r="4"
          fill={color}
          fillOpacity={screen.visible ? 0.95 : 0.45}
        />
      </svg>

      <div
        data-testid="alert-point-card"
        className="absolute pointer-events-auto rounded-lg bg-[#061A35]/94 backdrop-blur-md shadow-[0_14px_36px_rgba(0,0,0,0.6)] border p-2.5"
        style={{
          left: cardX,
          top: cardY,
          width: CARD_WIDTH,
          borderColor: `${color}66`,
          borderLeft: `3px solid ${color}`,
        }}
      >
        <div className="flex items-start gap-1.5">
          <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color }} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11.5px] font-semibold text-[#F0F9FF] truncate flex-1">
                {display.title}
              </span>
              <span
                className="text-[9px] font-mono px-1 py-0.5 rounded shrink-0"
                style={{ color, backgroundColor: `${color}22` }}
              >
                {badge}
              </span>
              <button
                type="button"
                onClick={() => setFocusedAlert(null)}
                className="p-0.5 rounded text-[#8EB7DC] hover:text-white hover:bg-white/10 shrink-0"
                title={locale === 'zh-CN' ? '关闭' : 'Close'}
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <p className="mt-1 text-[10.5px] text-[#B8D7F4] leading-snug line-clamp-2">
              {display.description}
            </p>

            <div className="mt-2 pt-1.5 border-t border-[#6EC8FF]/15 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[9.5px] font-mono text-[#7DA9CF] truncate">
                <MapPin className="w-2.5 h-2.5 shrink-0" />
                {focusedAlert.monitorId || focusedAlert.robotId || `[${focusedAlert.position.map((v) => v.toFixed(0)).join(', ')}]`}
              </span>
              <button
                type="button"
                data-testid="alert-point-detail-btn"
                onClick={handleOpenDetail}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0074D9] hover:bg-[#0088FF] text-white text-[10px] font-medium shrink-0 transition-colors"
              >
                {locale === 'zh-CN' ? '查看详情' : 'Details'}
                <ArrowRight className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
