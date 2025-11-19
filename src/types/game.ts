export interface Consequence {
  timeChange: number; // seconds (can be negative)
  downtimeChange: number; // minutes (can be negative)
  reputationChange: number; // -100 to 100
  message: string; // Feedback message about what happened
  isFixed?: boolean; // If true, incident is resolved
  isWorsened?: boolean; // If true, situation got worse
}

export interface Decision {
  id: string;
  label: string;
  command: string; // The command/action text (e.g., "git revert HEAD", "Check AWS CloudWatch")
  type: 'git' | 'aws' | 'flowchat' | 'other';
  consequences: Consequence;
  requiresTime?: number; // Optional time cost in seconds
}

export interface Scenario {
  id: string;
  title: string;
  description: string;
  brokenFile?: BrokenFile; // The broken production file causing the issue
  initialTime: number; // seconds
  initialDowntime: number; // minutes
  initialReputation: number; // 0-100
  decisions: Decision[];
  initialFlowChatMessages?: FlowChatMessage[]; // Initial messages on the line when scenario starts
  pendingFlowChatMessages?: Array<{
    message: Omit<FlowChatMessage, 'timestamp' | 'id' | 'responseDeadline'> & {
      responseDeadlineDuration?: number; // Duration in milliseconds from when message appears
    };
    triggerTime: number; // Relative time in seconds from scenario start
  }>; // Messages that appear over time
  winCondition?: {
    reputationMin?: number;
    downtimeMax?: number;
  };
  loseCondition?: {
    timeExhausted?: boolean;
    reputationTooLow?: number;
    downtimeTooHigh?: number;
  };
  pendingPersonalInterruptions?: Array<{
    interruption: Omit<PersonalInterruption, 'timestamp' | 'id' | 'status'> & {
      responseDeadlineDuration?: number; // Duration in milliseconds from when message appears
      endTime?: number; // Duration in milliseconds from when call appears
    };
    triggerTime: number; // Relative time in seconds from scenario start
  }>; // Personal interruptions that appear over time
}

export type GamePhase = 'menu' | 'playing' | 'won' | 'lost';

export interface FlowChatMessage {
  id: string;
  user: string;
  message: string;
  timestamp: number;
  isPlayer?: boolean;
  requiresResponse?: boolean; // If true, needs player response within time limit
  responseDeadline?: number; // Timestamp when response is due
  isCritical?: boolean; // If true, missing response ends the game
  unansweredConsequence?: {
    reputationChange: number;
    message: string;
  };
}

export interface GitCommit {
  hash: string;
  message: string;
  timestamp: number;
  author: string;
}

export interface Deployment {
  commitHash: string;
  startTime: number;
  duration: number; // seconds
  status: 'deploying' | 'completed' | 'failed';
  consequence?: Consequence;
}

export interface BrokenFile {
  path: string;
  content: string; // The broken code content
  language: 'typescript' | 'javascript' | 'tsx' | 'jsx' | 'css' | 'html';
  bugDescription: string; // Description of what's wrong
  bugLine?: number; // Optional line number where the bug is
  bugType: 'syntax' | 'logic' | 'type' | 'undefined-variable' | 'missing-property' | 'runtime-error' | 'infinite-loop' | 'missing-key' | 'async-error' | 'state-mutation' | 'missing-dependency' | 'memory-leak' | 'unmount-state-update' | 'falsy-rendering' | 'incorrect-prop-type' | 'race-condition' | 'missing-error-boundary' | 'missing-loading-state' | 'missing-validation' | 'missing-context-provider' | 'storage-quota';
}

export interface PersonalInterruption {
  id: string;
  type: 'call' | 'message';
  from: string; // Friend, Wife, Kid, etc.
  message?: string;
  timestamp: number;
  status: 'active' | 'answered' | 'ignored' | 'missed';
  endTime?: number; // When interruption ends
  requiresResponse?: boolean;
  responseDeadline?: number;
  consequence?: {
    timeChange?: number;
    reputationChange?: number;
    message: string;
  };
}

export interface GameState {
  phase: GamePhase;
  currentScenario: Scenario | null;
  timeRemaining: number; // seconds
  downtime: number; // minutes
  reputation: number; // 0-100
  commandHistory: string[];
  messages: string[]; // Feedback messages from decisions
  flowChatMessages: FlowChatMessage[]; // Messages on the line
  pendingFlowChatMessages: Array<{
    message: Omit<FlowChatMessage, 'timestamp' | 'id' | 'responseDeadline'> & {
      responseDeadlineDuration?: number; // Duration in milliseconds from when message appears
    };
    triggerTime: number; // Relative time in seconds from scenario start
  }>; // Messages that appear over time
  lastFlowChatCheck: number; // Timestamp of last check for pending messages
  commits: GitCommit[]; // Git commit history
  stagedFiles: string[]; // Files staged for commit
  modifiedFiles: string[]; // Files that have been modified but not staged
  pendingCommit: {
    message: string;
    files: string[];
  } | null; // Commit waiting for message
  deployment: Deployment | null; // Active deployment after push
  viewingFile?: string; // Path of file currently being viewed
  editorOpen?: boolean; // Whether file editor is open
  editedFileContent?: string; // Current content of file being edited
  savedFileContent?: string; // Persisted saved content of file (for validation)
  personalInterruptions?: PersonalInterruption[]; // Personal calls/messages
  pendingPersonalInterruptions?: Array<{
    interruption: Omit<PersonalInterruption, 'timestamp' | 'id' | 'status'> & {
      responseDeadlineDuration?: number; // Duration in milliseconds from when message appears
      endTime?: number; // Duration in milliseconds from when call appears
    };
    triggerTime: number; // Relative time in seconds from scenario start
  }>; // Interruptions that appear over time
  ignoredCallsCount?: number; // Number of ignored phone calls
  gameOverReason?: string; // Reason why game ended
  activeCallDuration?: number; // Remaining seconds for active call (3 seconds)
  playerChatMessages?: string[]; // History of all player messages (for duplicate detection)
  gameStartTime?: number; // Timestamp when game started (for downtime calculation)
}

export interface ScoreResult {
  timeRemaining: number;
  downtime: number;
  reputation: number;
  finalScore: number;
  timeScore: number;
  downtimeScore: number;
  reputationScore: number;
}
