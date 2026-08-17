export type WindowRole = 'overlay' | 'panel' | 'firstrun';

export type AuraView = WindowRole;

export type OrbState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'responding'
  | 'pointing'
  | 'working'
  | 'active-window';

export type Corner = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';

export type SkillLevel = 'beginner' | 'comfortable' | 'expert';

export type UseIntent = 'work' | 'school' | 'creative' | 'personal' | 'mixed';

export interface UserProfile {
  name: string;
  useIntent: UseIntent;
  skillLevel: SkillLevel;
  primaryLanguage: 'English';
}

export interface SearchFolderPermission {
  path: string;
  label: string;
  allowed: boolean;
}

export interface AuraSettings {
  wakeWordEnabled: boolean;
  voiceEnabled: boolean;
  proactiveEnabled: boolean;
  agentModeEnabled: boolean;
  memoryEnabled: boolean;
  onboardingComplete: boolean;
  profile: UserProfile | null;
  searchFolders: SearchFolderPermission[];
  approvedSearchPaths: string[];
}

export interface OverlayState {
  visible: boolean;
  orbState: OrbState;
  cursorX: number;
  cursorY: number;
  panel: ResponsePanelState | null;
  micro: MicroResponseState | null;
  proactive: ProactiveHintState | null;
}

export interface ResponsePanelState {
  id: string;
  corner: Corner;
  title: string;
  summary: string;
  steps: string[];
  action: PendingAction | null;
  voiceActive: boolean;
}

export interface MicroResponseState {
  id: string;
  text: string;
  x: number;
  y: number;
}

export interface ProactiveHintState {
  id: string;
  text: string;
}

export type IntentMode = 'answer' | 'search' | 'agent' | 'repeat' | 'guide';

export type AgentActionType = 'click' | 'type' | 'hotkey' | 'open' | 'scroll';

export interface PendingAction {
  id: string;
  type: AgentActionType;
  description: string;
  payload: Record<string, unknown>;
  risk: ActionRisk;
  requiresTypedConfirmation: boolean;
  confirmationWord?: 'SEND' | 'DELETE' | 'OPEN' | 'CHANGE';
}

export type ActionRisk = 'low' | 'medium' | 'high' | 'blocked';

export interface ActionSafetyResult {
  allowed: boolean;
  risk: ActionRisk;
  reason: string;
  requiresTypedConfirmation: boolean;
  confirmationWord?: PendingAction['confirmationWord'];
}

export interface EphemeralScreenshot {
  displayId: string;
  width: number;
  height: number;
  base64Png: string;
}

export interface AuraApi {
  getSettings: () => Promise<AuraSettings>;
  updateSettings: (patch: Partial<AuraSettings>) => Promise<AuraSettings>;
  finishOnboarding: (profile: UserProfile) => Promise<AuraSettings>;
  startActivation: () => Promise<void>;
  cancelActivation: () => Promise<void>;
  showPanel: () => Promise<void>;
  quit: () => Promise<void>;
  confirmAction: (actionId: string, accepted: boolean, typedConfirmation?: string) => Promise<void>;
  setOverlayClickable: (clickable: boolean) => void;
  dismissResponsePanel: () => void;
  onOverlayState: (handler: (state: OverlayState) => void) => () => void;
  onSettingsChanged: (handler: (settings: AuraSettings) => void) => () => void;
  onResponsePanel: (handler: (event: unknown, panel: ResponsePanelState | null) => void) => void;
  stopSpeaking: () => void;
  moveResponseWindow: (x: number, y: number) => void;
  startWindowDrag: () => void;
  stopWindowDrag: () => void;
}