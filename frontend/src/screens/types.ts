export type WorkspaceTab = 'home' | 'new' | 'history' | 'analysis';

export type SessionForm = {
  distance: number;
  targetSize: string;
  targetType: string;
  bowDivision: string;
  sessionType: string;
  arrowsPerEnd: number;
  ends: number;
  notes: string;
  weatherInfo: string;
  equipmentConfig: string;
};
