export type WorkspaceTab = 'new' | 'history' | 'analysis' | 'screens';

export type PreviewableScreen = Exclude<WorkspaceTab, 'screens'> | 'session' | 'login';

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
