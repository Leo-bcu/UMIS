import type { ScenarioType } from '../types';

export interface RobotTelemetryCopy {
  primary: { label: string; unit: string; threshold: number };
  temperature: { label: string; unit: string };
  aux: { label: string; unit: string };
  depthLabel: string;
}

const ROBOT_TELEMETRY_COPY: Record<ScenarioType, RobotTelemetryCopy> = {
  coal: {
    primary: { label: 'CH₄', unit: '%', threshold: 1.5 },
    temperature: { label: '温度', unit: '°C' },
    aux: { label: '湿度', unit: '%' },
    depthLabel: '深度',
  },
};

export function getRobotTelemetryCopy(scenario: ScenarioType): RobotTelemetryCopy {
  return ROBOT_TELEMETRY_COPY[scenario];
}
