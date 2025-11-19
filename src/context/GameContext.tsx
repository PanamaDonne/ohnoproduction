import { createContext, useContext, useReducer, ReactNode } from 'react';
import { GameState, GamePhase, Scenario, Decision, FlowChatMessage, GitCommit, Deployment, PersonalInterruption } from '../types/game';
import { validateBugFix } from '../utils/bugValidator';

interface GameContextType {
  state: GameState;
  startScenario: (scenario: Scenario) => void;
  makeDecision: (decision: Decision, commitMessage?: string) => void;
  resetGame: () => void;
  updateTime: (time: number) => void;
  sendFlowChatMessage: (message: string) => void;
  addFlowChatMessage: (message: FlowChatMessage) => void;
  checkPendingMessages: () => void;
  checkPendingPersonalInterruptions: () => void;
  respondToPersonal: (interruptionId: string, message?: string) => void;
  ignorePersonal: (interruptionId: string) => void;
  startCall: (interruptionId: string) => void;
  updateCallDuration: (seconds: number) => void;
  endCall: () => void;
  viewFile: (filePath: string) => void;
  closeFile: () => void;
  openEditor: () => void;
  closeEditor: () => void;
  updateEditorContent: (content: string) => void;
  saveFile: () => void;
  stageFile: (filePath: string) => void;
  commitFile: (message: string, filePath: string) => void;
  pushToProduction: () => void;
  handleCommand: (command: string) => void;
  completeDeployment: () => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

type GameAction =
  | { type: 'START_SCENARIO'; payload: Scenario }
  | { type: 'MAKE_DECISION'; payload: { decision: Decision; commitMessage?: string } }
  | { type: 'UPDATE_TIME'; payload: number }
  | { type: 'SEND_FLOWCHAT_MESSAGE'; payload: string }
  | { type: 'ADD_FLOWCHAT_MESSAGE'; payload: FlowChatMessage }
  | { type: 'CHECK_PENDING_MESSAGES' }
  | { type: 'CHECK_PENDING_PERSONAL_INTERRUPTIONS' }
  | { type: 'RESPOND_TO_PERSONAL'; payload: { id: string; message?: string } } // interruption id and optional message
  | { type: 'IGNORE_PERSONAL'; payload: string } // interruption id
  | { type: 'START_CALL'; payload: string } // interruption id
  | { type: 'UPDATE_CALL_DURATION'; payload: number } // remaining seconds
  | { type: 'END_CALL' }
  | { type: 'ADD_PERSONAL_INTERRUPTION'; payload: PersonalInterruption }
  | { type: 'VIEW_FILE'; payload: string } // file path to view
  | { type: 'CLOSE_FILE' }
  | { type: 'OPEN_EDITOR' }
  | { type: 'CLOSE_EDITOR' }
  | { type: 'UPDATE_EDITOR_CONTENT'; payload: string } // updated file content
  | { type: 'SAVE_FILE' } // Save edited file
  | { type: 'STAGE_FILE'; payload: string } // file path to stage
  | { type: 'COMMIT_FILE'; payload: { message: string; filePath: string } } // commit with message
  | { type: 'PUSH_TO_PRODUCTION' } // push and deploy
  | { type: 'ADD_COMMIT'; payload: GitCommit }
  | { type: 'SET_PENDING_COMMIT'; payload: { message: string; files: string[] } | null }
  | { type: 'START_DEPLOYMENT'; payload: Deployment }
  | { type: 'COMPLETE_DEPLOYMENT' }
  | { type: 'RESET' };

const initialState: GameState = {
  phase: 'menu',
  currentScenario: null,
  timeRemaining: 0,
  downtime: 0,
  reputation: 100,
  commandHistory: [],
  messages: [],
  flowChatMessages: [],
  pendingFlowChatMessages: [],
  lastFlowChatCheck: 0,
  commits: [],
  stagedFiles: [],
  modifiedFiles: [],
  pendingCommit: null,
  deployment: null,
  viewingFile: undefined,
  editorOpen: false,
  editedFileContent: undefined,
  savedFileContent: undefined,
  personalInterruptions: [],
  pendingPersonalInterruptions: [],
  ignoredCallsCount: 0,
  gameOverReason: undefined,
  activeCallDuration: undefined,
  playerChatMessages: [],
};

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'START_SCENARIO': {
      const scenario = action.payload;
      const now = Date.now();
      
      // Recalculate responseDeadline for initial messages based on current time
      const initialFlowChatMessages = (scenario.initialFlowChatMessages || []).map(msg => {
        // If message has responseDeadlineDuration, calculate deadline from now
        const deadlineDuration = (msg as any).responseDeadlineDuration;
        if (deadlineDuration && msg.requiresResponse) {
          return {
            ...msg,
            responseDeadline: now + deadlineDuration,
            timestamp: now, // Also update timestamp to now
          };
        }
        // If message already has responseDeadline, recalculate it relative to now
        // The original deadline was calculated when module loaded, so we need to recalculate
        if (msg.responseDeadline && msg.requiresResponse) {
          const originalTimestamp = msg.timestamp || 0;
          const originalDeadline = msg.responseDeadline;
          // Calculate the duration from original timestamp to deadline
          const duration = originalDeadline - originalTimestamp;
          
          // If duration is reasonable (between 5 seconds and 5 minutes), use it
          // Otherwise, default to 20 seconds
          const deadlineDuration = (duration > 5000 && duration < 300000) ? duration : 20000;
          
          return {
            ...msg,
            responseDeadline: now + deadlineDuration,
            timestamp: now,
          };
        }
        return {
          ...msg,
          timestamp: now,
        };
      });
      
      return {
        phase: 'playing',
        currentScenario: scenario,
        timeRemaining: scenario.initialTime,
        downtime: 0, // Start at 0, will be calculated from gameStartTime
        reputation: scenario.initialReputation,
        commandHistory: [],
        messages: [`🚨 ${scenario.title}`, scenario.description],
        flowChatMessages: initialFlowChatMessages,
        pendingFlowChatMessages: scenario.pendingFlowChatMessages || [],
        lastFlowChatCheck: now,
        commits: [],
        stagedFiles: [],
        modifiedFiles: [],
        pendingCommit: null,
        deployment: null,
        viewingFile: undefined,
        editorOpen: false,
        editedFileContent: undefined,
        savedFileContent: undefined,
        personalInterruptions: [],
        pendingPersonalInterruptions: scenario.pendingPersonalInterruptions || [],
        ignoredCallsCount: 0,
        gameOverReason: undefined,
        activeCallDuration: undefined,
        playerChatMessages: [],
        gameStartTime: now, // Record when game started
      };
    }
    case 'MAKE_DECISION': {
      const { decision, commitMessage } = action.payload;
      const consequence = decision.consequences;
      const command = decision.command.toLowerCase();
      
      // Handle file viewing commands (cat, code, vim)
      if (command.startsWith('cat ') || command.startsWith('code ') || command.startsWith('vim ') || command.startsWith('view ')) {
        const fileMatch = decision.command.match(/(cat|code|vim|view)\s+(.+?)(?:\s|$)/i);
        if (fileMatch && fileMatch[2]) {
          const filePath = fileMatch[2].trim();
          // Check if this is the broken file from the scenario
          const brokenFile = state.currentScenario?.brokenFile;
          if (brokenFile && brokenFile.path === filePath) {
            return {
              ...state,
              viewingFile: filePath,
              messages: [...state.messages, decision.command],
              commandHistory: [...state.commandHistory, decision.command],
            };
          } else {
            // File doesn't exist or not the broken file
            return {
              ...state,
              messages: [...state.messages, decision.command, `cat: ${filePath}: No such file or directory`],
              commandHistory: [...state.commandHistory, decision.command],
            };
          }
        }
      }
      
      // Handle file editing commands - mark files as modified
      // This needs to happen before other git commands so files are tracked
      // But we need to still apply the consequences
      let fileToMarkAsModified: string | null = null;
      
      if (command.includes('nano ') || command.includes('sed ') || command.includes('vim ') || command.includes('edit ')) {
        // Extract filename from command
        if (command.includes('sed ')) {
          // For sed: sed -i "s/pattern/replacement/g" filename
          // Extract filename after the last quote or pattern
          const sedMatch = decision.command.match(/sed\s+-i\s+["'][^"']*["']\s+(.+?)(?:\s|$)/i);
          if (sedMatch && sedMatch[1]) {
            fileToMarkAsModified = sedMatch[1].trim();
          }
        } else {
          // For nano, vim, edit: command filename
          const fileMatch = decision.command.match(/(nano|vim|edit)\s+(.+?)(?:\s|$)/i);
          if (fileMatch && fileMatch[2]) {
            fileToMarkAsModified = fileMatch[2].trim();
          }
        }
      }
      
      // Apply file modification tracking and consequences
      if (fileToMarkAsModified && !state.modifiedFiles.includes(fileToMarkAsModified)) {
        return {
          ...state,
          modifiedFiles: [...state.modifiedFiles, fileToMarkAsModified],
          timeRemaining: Math.max(0, state.timeRemaining - (decision.requiresTime || 0) + consequence.timeChange),
          downtime: state.downtime, // Downtime is calculated from gameStartTime, not changed here
          reputation: Math.max(0, Math.min(100, state.reputation + consequence.reputationChange)),
          commandHistory: [...state.commandHistory, decision.command],
          messages: [...state.messages, decision.command, consequence.message],
        };
      }
      
      // Handle git add - stage files
      if (command.startsWith('git add')) {
        if (command.includes('-a') || command.includes('--all')) {
          // git add -A or git add --all - stage all modified files
          const filesToStage = state.modifiedFiles.length > 0 ? state.modifiedFiles : ['all files'];
          return {
            ...state,
            stagedFiles: filesToStage,
            messages: [...state.messages, decision.command, `All files staged for commit.`],
            commandHistory: [...state.commandHistory, decision.command],
          };
        } else {
          // git add <file>
          const fileMatch = decision.command.match(/git add\s+(.+)/i);
          if (fileMatch && fileMatch[1]) {
            const files = fileMatch[1].trim().split(/\s+/);
            const newStagedFiles = [...state.stagedFiles, ...files].filter((f, i, arr) => arr.indexOf(f) === i); // Remove duplicates
            return {
              ...state,
              stagedFiles: newStagedFiles,
              messages: [...state.messages, decision.command, `Staged ${files.length} file(s) for commit.`],
              commandHistory: [...state.commandHistory, decision.command],
            };
          }
        }
      }
      
      // Handle git commit - create commit with message
      if (command.startsWith('git commit')) {
        // Check if files are staged
        if (state.stagedFiles.length === 0) {
          return {
            ...state,
            messages: [...state.messages, decision.command, '⚠️ Nothing to commit. Use "git add <file>" or "git add -A" to stage files first.'],
          };
        }
        
        let message = commitMessage || '';
        
        // Extract message from -m flag if present
        // Try to match quoted strings first (handles spaces): -m "message" or -m 'message'
        let match = decision.command.match(/-m\s+(["'])(.*?)\1/);
        if (match && match[2]) {
          message = match[2].trim();
        } else {
          // Try unquoted message (single word): -m message
          match = decision.command.match(/-m\s+(\S+)/);
          if (match && match[1]) {
            message = match[1].trim();
          }
        }
        
        if (!message || message.trim() === '') {
          // Commit without message - set as pending
          return {
            ...state,
            messages: [...state.messages, decision.command, '⚠️ Aborting commit due to empty commit message.'],
          };
        }
        
        // Create commit
        const hash = Math.random().toString(36).substring(2, 9);
        const commit: GitCommit = {
          hash,
          message,
          timestamp: Date.now(),
          author: 'You',
        };
        
        const fileCount = state.stagedFiles.includes('all files') 
          ? Math.floor(Math.random() * 10) + 1 
          : state.stagedFiles.length;
        
        // Remove committed files from modifiedFiles
        const filesToRemove = state.stagedFiles.includes('all files') 
          ? state.modifiedFiles 
          : state.stagedFiles;
        const remainingModifiedFiles = state.modifiedFiles.filter(f => !filesToRemove.includes(f));
        
        return {
          ...state,
          commits: [commit, ...state.commits],
          stagedFiles: [], // Clear staged files after commit
          modifiedFiles: remainingModifiedFiles, // Remove committed files from modified
          messages: [...state.messages, decision.command, `[main ${hash}] ${message}`, `${fileCount} file(s) changed, ${Math.floor(Math.random() * 50) + 10} insertions(+)`],
          commandHistory: [...state.commandHistory, decision.command],
          pendingCommit: null,
        };
      }
      
      // Handle git status - show modified files, staged files, and commit status
      if (command.startsWith('git status')) {
        let statusMessage = 'On branch main\n';
        
        // Show branch status
        if (state.commits.length > 0) {
          statusMessage += `Your branch is ahead of 'origin/main' by ${state.commits.length} commit(s).\n`;
        } else {
          statusMessage += `Your branch is up to date with 'origin/main'.\n`;
        }
        statusMessage += '\n';
        
        // Show staged files (if any)
        if (state.stagedFiles.length > 0) {
          statusMessage += 'Changes to be committed:\n  (use "git restore --staged <file>..." to unstage)\n';
          state.stagedFiles.forEach(file => {
            if (file === 'all files') {
              statusMessage += `\tnew file:   (multiple files)\n`;
            } else {
              statusMessage += `\tmodified:   ${file}\n`;
            }
          });
          statusMessage += '\n';
        }
        
        // Show unstaged changes (modified files not staged)
        const unstagedFiles = state.modifiedFiles.filter(file => !state.stagedFiles.includes(file));
        if (unstagedFiles.length > 0) {
          statusMessage += 'Changes not staged for commit:\n  (use "git add <file>..." to update what will be committed)\n  (use "git restore <file>..." to discard changes in working directory)\n';
          unstagedFiles.forEach(file => {
            statusMessage += `\tmodified:   ${file}\n`;
          });
          statusMessage += '\n';
          
          // Show diff for modified files
          const brokenFile = state.currentScenario?.brokenFile;
          if (brokenFile && unstagedFiles.includes(brokenFile.path) && state.editedFileContent) {
            statusMessage += '\nDiff:\n';
            const originalLines = brokenFile.content.split('\n');
            const editedLines = state.editedFileContent.split('\n');
            
            // Simple diff: show lines that changed
            const maxLines = Math.max(originalLines.length, editedLines.length);
            for (let i = 0; i < maxLines; i++) {
              const original = originalLines[i];
              const edited = editedLines[i];
              if (original !== edited) {
                if (original !== undefined) {
                  statusMessage += `-${i + 1}: ${original.substring(0, 60)}\n`;
                }
                if (edited !== undefined) {
                  statusMessage += `+${i + 1}: ${edited.substring(0, 60)}\n`;
                }
              }
            }
          }
        }
        
        // Summary
        if (state.stagedFiles.length === 0 && unstagedFiles.length === 0) {
          statusMessage += 'nothing to commit, working tree clean';
        } else if (state.stagedFiles.length > 0 && unstagedFiles.length === 0) {
          statusMessage += `ready to commit (use "git commit" to commit your changes)`;
        } else if (unstagedFiles.length > 0 && state.stagedFiles.length === 0) {
          statusMessage += `no changes added to commit (use "git add <file>..." or "git add -A" to stage files)`;
        } else {
          statusMessage += `(some changes are staged, some are not)`;
        }
        
        return {
          ...state,
          messages: [...state.messages, decision.command, statusMessage],
          commandHistory: [...state.commandHistory, decision.command],
        };
      }
      
      // Handle git log - show commit history
      if (command.startsWith('git log')) {
        let commitList: string;
        let additionalInfo = '';
        
        if (state.commits.length > 0) {
          if (command.includes('--oneline')) {
            // Oneline format
            commitList = state.commits.slice(0, 10).map(c => {
              const shortHash = c.hash.substring(0, 7);
              const timeAgo = Math.floor((Date.now() - c.timestamp) / 1000);
              const timeAgoStr = timeAgo < 60 ? `${timeAgo}s ago` : timeAgo < 3600 ? `${Math.floor(timeAgo / 60)}m ago` : `${Math.floor(timeAgo / 3600)}h ago`;
              return `${shortHash} ${c.message} (${timeAgoStr})`;
            }).join('\n');
          } else {
            // Detailed format
            commitList = state.commits.slice(0, 10).map(c => {
              const date = new Date(c.timestamp);
              const timeAgo = Math.floor((Date.now() - c.timestamp) / 1000);
              const timeAgoStr = timeAgo < 60 ? `${timeAgo} seconds ago` : timeAgo < 3600 ? `${Math.floor(timeAgo / 60)} minutes ago` : `${Math.floor(timeAgo / 3600)} hours ago`;
              return `commit ${c.hash}\nAuthor: ${c.author}\nDate: ${date.toLocaleString()} (${timeAgoStr})\n\n    ${c.message}`;
            }).join('\n\n');
          }
        } else {
          commitList = 'No commits found in current session.';
          // Show some example commits for context based on scenario
          if (state.currentScenario?.id === 'database-pool-exhausted') {
            commitList = 'Previous commits (from history):\nabc123f Remove connection pool cleanup (2 hours ago)\ndef456a Add connection pooling (3 days ago)';
            additionalInfo = '\n\n⚠️ The commit abc123f removed connection pool cleanup logic. This is likely the cause.';
          } else if (state.currentScenario?.id === 'failed-deployment') {
            commitList = 'Previous commits (from history):\nxyz789a Add authentication improvements (3 minutes ago)\nabc123f Update user validation (1 day ago)';
            additionalInfo = '\n\n⚠️ Recent commit xyz789a introduced changes to authentication. Check for typos.';
          } else if (state.currentScenario?.id === 'memory-leak') {
            commitList = 'Previous commits (from history):\nmno456b Add caching layer (1 week ago)\npqr789c Optimize database queries (2 weeks ago)';
            additionalInfo = '\n\n⚠️ Caching layer was added recently. Check cache expiration logic.';
          }
        }
        
        return {
          ...state,
          messages: [...state.messages, decision.command, commitList + additionalInfo],
          commandHistory: [...state.commandHistory, decision.command],
        };
      }
      
      // Handle git push - like real git, just push and then validate bug
      if (command.startsWith('git push')) {
        const lastCommit = state.commits[0];
        if (!lastCommit) {
          return {
            ...state,
            messages: [...state.messages, decision.command, '❌ Nothing to push. No commits to deploy.'],
            commandHistory: [...state.commandHistory, decision.command],
          };
        }
        
        // Git push output (like real git)
        const pushMessages = [
          decision.command,
          `Enumerating objects: ${state.commits.length}, done.`,
          `Counting objects: 100% (${state.commits.length}/${state.commits.length}), done.`,
          `Writing objects: 100% (${state.commits.length}/${state.commits.length}), done.`,
          `To github.com:company/repo.git`,
          `   ${lastCommit.hash.substring(0, 7)}..${lastCommit.hash.substring(0, 7)}  main -> main`,
          ``,
          `✅ Pushed to origin/main successfully`,
        ];
        
        // Validate if bug was actually fixed
        const brokenFile = state.currentScenario?.brokenFile;
        let isBugFixed = false;
        let validationMessage = '';
        
        // Use savedFileContent if available, otherwise fall back to editedFileContent
        const fileContentToValidate = state.savedFileContent || state.editedFileContent;
        
        if (brokenFile && fileContentToValidate !== undefined) {
          const validation = validateBugFix(brokenFile, fileContentToValidate);
          isBugFixed = validation.isFixed;
          validationMessage = validation.message;
        } else if (!brokenFile) {
          // No broken file scenario - use original logic
          isBugFixed = consequence.isFixed || false;
        } else {
          // No edited content found - bug not fixed
          isBugFixed = false;
          validationMessage = '❌ No changes detected. The file has not been edited.';
        }
        
        let newPhase: GamePhase = state.phase;
        let finalMessages = [...state.messages, ...pushMessages];
        
        if (validationMessage) {
          finalMessages.push(validationMessage);
        }
        
        if (brokenFile) {
          if (isBugFixed) {
            // Bug is fixed - game won!
            newPhase = 'won';
            finalMessages.push('🎉 Bug fixed! Production is stable again.');
            finalMessages.push('✅ Incident resolved successfully!');
          } else {
            // Bug not fixed - show error and continue
            finalMessages.push('⚠️ The bug has not been fixed correctly. Users are still experiencing issues.');
            finalMessages.push('💡 Try again. Review the error and fix the code.');
            
            // Apply penalties for deploying broken code
            const reputationPenalty = 20;
            const newReputation = Math.max(0, Math.min(100, state.reputation - reputationPenalty));
            const newTime = Math.max(0, state.timeRemaining - 30); // Lose 30 seconds
            // Downtime continues to accumulate from gameStartTime
            
            if (newTime <= 0) {
              newPhase = 'lost';
              finalMessages.push('⏰ Time ran out after failed push! Production incident unresolved.');
              const finalDowntime = state.gameStartTime 
                ? (Date.now() - state.gameStartTime) / 1000 / 60
                : state.downtime;
              
              return {
                ...state,
                messages: finalMessages,
                commandHistory: [...state.commandHistory, decision.command],
                timeRemaining: newTime,
                downtime: finalDowntime,
                reputation: newReputation,
                phase: newPhase,
                gameOverReason: '⏰ Time ran out after failed push! Production incident unresolved.',
              };
            }
            
            return {
              ...state,
              messages: finalMessages,
              commandHistory: [...state.commandHistory, decision.command],
              timeRemaining: newTime,
              reputation: newReputation,
              phase: newPhase,
            };
          }
        } else if (consequence.isFixed) {
          // No broken file scenario - use original logic
          newPhase = 'won';
          finalMessages.push(consequence.message || '✅ Deployment successful!');
          const finalDowntime = state.gameStartTime 
            ? (Date.now() - state.gameStartTime) / 1000 / 60
            : state.downtime;
          
          return {
            ...state,
            messages: finalMessages,
            commandHistory: [...state.commandHistory, decision.command],
            downtime: finalDowntime,
            phase: newPhase,
          };
        }
        
        return {
          ...state,
          messages: finalMessages,
          commandHistory: [...state.commandHistory, decision.command],
          phase: newPhase,
        };
      }
      
      // Regular decision handling
      const newTimeRemaining = Math.max(0, state.timeRemaining - (decision.requiresTime || 0) + consequence.timeChange);
      // Downtime is calculated from gameStartTime, not changed by consequences
      const newReputation = Math.max(0, Math.min(100, state.reputation + consequence.reputationChange));
      
      const newMessages = [...state.messages, decision.command, consequence.message];
      
      let newPhase: GamePhase = state.phase;
      
      // Check win condition (only if not deploying, deployment handles this)
      if (consequence.isFixed && !command.startsWith('git push')) {
        newPhase = 'won';
      }
      // Check lose conditions
      else if (newTimeRemaining <= 0) {
        newPhase = 'lost';
        const reason = '⏰ Time ran out! Production incident unresolved.';
        newMessages.push(reason);
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        return {
          ...state,
          timeRemaining: newTimeRemaining,
          downtime: finalDowntime,
          reputation: newReputation,
          messages: newMessages,
          commandHistory: [...state.commandHistory, decision.command],
          phase: newPhase,
          gameOverReason: reason,
        };
      } else if (newReputation <= 0) {
        newPhase = 'lost';
        const reason = '💔 Reputation too low. You\'ve lost the trust of your team.';
        newMessages.push(reason);
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        return {
          ...state,
          timeRemaining: newTimeRemaining,
          downtime: finalDowntime,
          reputation: newReputation,
          messages: newMessages,
          commandHistory: [...state.commandHistory, decision.command],
          phase: newPhase,
          gameOverReason: reason,
        };
      } else if (state.currentScenario?.loseCondition?.downtimeTooHigh) {
        const currentDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        if (currentDowntime >= (state.currentScenario.loseCondition.downtimeTooHigh)) {
          newPhase = 'lost';
          const reason = '📉 Too much downtime. The business has been severely impacted.';
          newMessages.push(reason);
          return {
            ...state,
            timeRemaining: newTimeRemaining,
            downtime: currentDowntime,
            reputation: newReputation,
            messages: newMessages,
            commandHistory: [...state.commandHistory, decision.command],
            phase: newPhase,
            gameOverReason: reason,
          };
        }
      }
      
      // Check win condition - calculate final downtime
      if (consequence.isFixed && !command.startsWith('git push')) {
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        return {
          ...state,
          timeRemaining: newTimeRemaining,
          downtime: finalDowntime,
          reputation: newReputation,
          commandHistory: [...state.commandHistory, decision.command],
          messages: newMessages,
          phase: newPhase,
        };
      }
      
      return {
        ...state,
        timeRemaining: newTimeRemaining,
        reputation: newReputation,
        commandHistory: [...state.commandHistory, decision.command],
        messages: newMessages,
        phase: newPhase,
      };
    }
    case 'SEND_FLOWCHAT_MESSAGE': {
      const messageText = action.payload.trim();
      
      // Track player message
      const playerMessages = state.playerChatMessages || [];
      const updatedPlayerMessages = [...playerMessages, messageText.toLowerCase()];
      
      const message: FlowChatMessage = {
        id: `flowchat-${Date.now()}`,
        user: 'You',
        message: messageText,
        timestamp: Date.now(),
        isPlayer: true,
      };
      // Mark any pending unanswered messages as answered (player responded)
      const updatedMessages = state.flowChatMessages.map(msg => ({
        ...msg,
        requiresResponse: msg.requiresResponse && false,
      }));
      return {
        ...state,
        flowChatMessages: [...updatedMessages, message],
        playerChatMessages: updatedPlayerMessages,
      };
    }
    case 'CHECK_PENDING_MESSAGES': {
      const now = Date.now();
      const initialTime = state.currentScenario?.initialTime || 600;
      const timeElapsed = initialTime - state.timeRemaining;
      
      // Check for messages that should appear now
      const messagesToAdd: FlowChatMessage[] = [];
      const remainingPending = state.pendingFlowChatMessages.filter(pending => {
        if (timeElapsed >= pending.triggerTime) {
          // Calculate deadline relative to now (when message appears)
          const deadlineDuration = (pending.message as any).responseDeadlineDuration || 0;
          
          const message: FlowChatMessage = {
            id: `flowchat-${now}-${Math.random()}`,
            user: pending.message.user,
            message: pending.message.message,
            timestamp: now,
            isPlayer: pending.message.isPlayer,
            requiresResponse: pending.message.requiresResponse,
            isCritical: pending.message.isCritical,
            responseDeadline: deadlineDuration > 0 ? now + deadlineDuration : undefined,
            unansweredConsequence: pending.message.unansweredConsequence,
          };
          messagesToAdd.push(message);
          return false; // Remove from pending
        }
        return true; // Keep in pending
      });

      // Check for unanswered messages that passed deadline
      let reputationPenalty = 0;
      const penaltyMessages: string[] = [];
      let gameOver = false;
      let gameOverMessage = '';
      const updatedMessages = state.flowChatMessages.map(msg => {
        if (msg.requiresResponse && msg.responseDeadline && now > msg.responseDeadline && msg.requiresResponse) {
          // Only apply penalty once
          if (msg.unansweredConsequence && msg.requiresResponse) {
            reputationPenalty += msg.unansweredConsequence.reputationChange;
            penaltyMessages.push(msg.unansweredConsequence.message);
            
            // ALL messages that require response cause game over if missed
            gameOver = true;
            gameOverMessage = `📞 ${msg.user} is calling you. You didn't respond in time. Game over.`;
            
            // Add a "calling" message to the chat
            const callingMessage: FlowChatMessage = {
              id: `flowchat-calling-${now}`,
              user: msg.user,
              message: `📞📞📞 CALLING... You didn't respond. This is unacceptable.`,
              timestamp: now,
              isPlayer: false,
            };
            messagesToAdd.push(callingMessage);
          }
          return { ...msg, requiresResponse: false }; // Mark as expired
        }
        return msg;
      });

      const newReputation = Math.max(0, Math.min(100, state.reputation + reputationPenalty));
      const newMessages = penaltyMessages.length > 0 
        ? [...state.messages, ...penaltyMessages]
        : state.messages;

      // If message was missed, end the game
      if (gameOver) {
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        
        return {
          ...state,
          flowChatMessages: [...updatedMessages, ...messagesToAdd],
          pendingFlowChatMessages: remainingPending,
          lastFlowChatCheck: now,
          reputation: newReputation,
          messages: [...newMessages, gameOverMessage],
          downtime: finalDowntime,
          phase: 'lost',
          gameOverReason: gameOverMessage,
        };
      }

      return {
        ...state,
        flowChatMessages: [...updatedMessages, ...messagesToAdd],
        pendingFlowChatMessages: remainingPending,
        lastFlowChatCheck: now,
        reputation: newReputation,
        messages: newMessages,
      };
    }
    case 'CHECK_PENDING_PERSONAL_INTERRUPTIONS': {
      const now = Date.now();
      const initialTime = state.currentScenario?.initialTime || 600;
      const timeElapsed = initialTime - state.timeRemaining;
      
      // Check for personal interruptions that should appear now
      const interruptionsToAdd: PersonalInterruption[] = [];
      const remainingPending = state.pendingPersonalInterruptions?.filter(pending => {
        if (timeElapsed >= pending.triggerTime) {
          // Calculate response deadline duration from scenario config
          const responseDeadlineDuration = (pending.interruption as any).responseDeadlineDuration;
          const endTimeDuration = (pending.interruption as any).endTime;
          
          const interruption: PersonalInterruption = {
            id: `personal-${now}-${Math.random()}`,
            type: pending.interruption.type,
            from: pending.interruption.from,
            message: pending.interruption.message,
            timestamp: now,
            status: 'active',
            endTime: endTimeDuration ? now + endTimeDuration : undefined,
            requiresResponse: pending.interruption.requiresResponse,
            responseDeadline: responseDeadlineDuration ? now + responseDeadlineDuration : undefined,
            consequence: pending.interruption.consequence,
          };
          interruptionsToAdd.push(interruption);
          return false; // Remove from pending
        }
        return true; // Keep in pending
      }) || [];

      // Check for expired messages that need responses
      let reputationPenalty = 0;
      const penaltyMessages: string[] = [];
      let gameOver = false;
      let gameOverReason = '';
      const updatedInterruptions = (state.personalInterruptions || []).map(interruption => {
        // Check if message needs response and deadline has passed
        if (interruption.requiresResponse && 
            interruption.responseDeadline && 
            now > interruption.responseDeadline &&
            interruption.status === 'active') {
          
          // Personal SMS messages require response - game over if missed
          if (interruption.type === 'message') {
            gameOver = true;
            gameOverReason = `You missed an important SMS from ${interruption.from}. You must respond to all personal messages.`;
          }
          
          // Apply consequence for missed response
          if (interruption.consequence) {
            reputationPenalty += interruption.consequence.reputationChange || 0;
            if (interruption.consequence.message) {
              penaltyMessages.push(`📱 ${interruption.from} is upset you didn't respond: ${interruption.consequence.message}`);
            }
          } else {
            // Default penalty
            reputationPenalty -= 2;
            penaltyMessages.push(`📱 ${interruption.from} is waiting for your response...`);
          }
          
          return { ...interruption, status: 'missed' as const };
        }
        
        // Check if call has expired
        if (interruption.type === 'call' && 
            interruption.endTime && 
            now > interruption.endTime &&
            interruption.status === 'active') {
          // Apply consequence for missed call
          if (interruption.consequence) {
            reputationPenalty += interruption.consequence.reputationChange || 0;
            if (interruption.consequence.message) {
              penaltyMessages.push(`📱 Missed call from ${interruption.from}: ${interruption.consequence.message}`);
            }
          } else {
            reputationPenalty -= 3;
            penaltyMessages.push(`📱 Missed call from ${interruption.from}`);
          }
          
          return { ...interruption, status: 'missed' as const };
        }
        
        return interruption;
      });

      const newReputation = Math.max(0, Math.min(100, state.reputation + reputationPenalty));
      // Don't add personal phone notifications to terminal - they're visible on phone screen
      // Only show game over message in terminal
      const newMessages = state.messages;

      // Game over if missed personal SMS
      if (gameOver) {
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        
        return {
          ...state,
          personalInterruptions: [...updatedInterruptions, ...interruptionsToAdd],
          pendingPersonalInterruptions: remainingPending,
          reputation: newReputation,
          messages: [...newMessages, '❌ Game over.'],
          downtime: finalDowntime,
          phase: 'lost',
          gameOverReason,
        };
      }

      return {
        ...state,
        personalInterruptions: [...updatedInterruptions, ...interruptionsToAdd],
        pendingPersonalInterruptions: remainingPending,
        reputation: newReputation,
        messages: newMessages,
      };
    }
    case 'RESPOND_TO_PERSONAL': {
      const { id, message: responseMessage } = action.payload;
      const interruption = state.personalInterruptions?.find(i => i.id === id);
      if (!interruption) return state;

      const updatedInterruptions = (state.personalInterruptions || []).map(i => {
        if (i.id === id) {
          return { ...i, status: 'answered' as const };
        }
        return i;
      });

      // Track player message if it's a text response
      const playerMessages = state.playerChatMessages || [];
      let updatedPlayerMessages = playerMessages;
      if (responseMessage && interruption.type === 'message') {
        const messageText = responseMessage.trim().toLowerCase();
        updatedPlayerMessages = [...playerMessages, messageText];
      }

      // Check if responded in time
      const now = Date.now();
      const respondedInTime = !interruption.responseDeadline || now <= interruption.responseDeadline;
      const reputationBonus = respondedInTime ? 1 : 0;

      // Don't add personal phone messages to terminal - they're visible on phone screen
      // Only update state silently
      return {
        ...state,
        personalInterruptions: updatedInterruptions,
        reputation: Math.max(0, Math.min(100, state.reputation + reputationBonus)),
        messages: state.messages, // Don't add personal phone notifications to terminal
        playerChatMessages: updatedPlayerMessages,
      };
    }
    case 'IGNORE_PERSONAL': {
      const interruption = state.personalInterruptions?.find(i => i.id === action.payload);
      if (!interruption) return state;

      // Count ignored calls
      const newIgnoredCallsCount = interruption.type === 'call' 
        ? (state.ignoredCallsCount || 0) + 1 
        : (state.ignoredCallsCount || 0);

      const updatedInterruptions = (state.personalInterruptions || []).map(i => {
        if (i.id === action.payload) {
          return { ...i, status: 'ignored' as const };
        }
        return i;
      });

      // Small reputation penalty for ignoring
      const reputationPenalty = -1;

      // Game over after 3 ignored calls (can ignore 3 times, then 4th triggers game over)
      if (newIgnoredCallsCount > 3) {
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        
        return {
          ...state,
          personalInterruptions: updatedInterruptions,
          reputation: Math.max(0, Math.min(100, state.reputation + reputationPenalty)),
          messages: [...state.messages, '❌ You ignored too many calls. Game over.'], // Only show game over, not personal phone details
          downtime: finalDowntime,
          phase: 'lost',
          ignoredCallsCount: newIgnoredCallsCount,
          gameOverReason: 'You ignored 3 phone calls. This is unacceptable.',
        };
      }

      return {
        ...state,
        personalInterruptions: updatedInterruptions,
        reputation: Math.max(0, Math.min(100, state.reputation + reputationPenalty)),
        messages: state.messages, // Don't add personal phone notifications to terminal
        ignoredCallsCount: newIgnoredCallsCount,
      };
    }
    case 'START_CALL': {
      return {
        ...state,
        activeCallDuration: 3, // 3 seconds call duration
      };
    }
    case 'UPDATE_CALL_DURATION': {
      return {
        ...state,
        activeCallDuration: action.payload,
      };
    }
    case 'END_CALL': {
      return {
        ...state,
        activeCallDuration: undefined,
      };
    }
    case 'ADD_PERSONAL_INTERRUPTION': {
      return {
        ...state,
        personalInterruptions: [...(state.personalInterruptions || []), action.payload],
      };
    }
    case 'ADD_FLOWCHAT_MESSAGE': {
      return {
        ...state,
        flowChatMessages: [...state.flowChatMessages, action.payload],
      };
    }
    case 'ADD_COMMIT': {
      return {
        ...state,
        commits: [action.payload, ...state.commits],
      };
    }
    case 'SET_PENDING_COMMIT': {
      return {
        ...state,
        pendingCommit: action.payload,
      };
    }
    case 'START_DEPLOYMENT': {
      return {
        ...state,
        deployment: action.payload,
      };
    }
    case 'COMPLETE_DEPLOYMENT': {
      if (!state.deployment || state.deployment.status !== 'deploying') {
        return state;
      }
      
      const deployment = state.deployment;
      const consequence = deployment.consequence;
      if (!consequence) {
        return {
          ...state,
          deployment: { ...deployment, status: 'completed' },
        };
      }
      
      // Validate if bug was actually fixed
      const brokenFile = state.currentScenario?.brokenFile;
      let isBugFixed = consequence.isFixed || false;
      let validationMessage = '';
      
      if (brokenFile && state.editedFileContent !== undefined) {
        const validation = validateBugFix(brokenFile, state.editedFileContent);
        isBugFixed = validation.isFixed;
        validationMessage = validation.message;
      }
      
      const newTimeRemaining = Math.max(0, state.timeRemaining + consequence.timeChange);
      // Downtime is calculated from gameStartTime, not changed by consequences
      
      // If bug is not fixed, apply penalty
      let reputationChange = consequence.reputationChange;
      if (!isBugFixed && brokenFile) {
        reputationChange -= 20; // Penalty for deploying broken code
      }
      
      const newReputation = Math.max(0, Math.min(100, state.reputation + reputationChange));
      
      let newPhase: GamePhase = state.phase;
      const newMessages = [...state.messages, `✅ Deployment completed!`];
      
      if (validationMessage) {
        newMessages.push(validationMessage);
      }
      
      if (isBugFixed) {
        newPhase = 'won';
        newMessages.push(consequence.message || '🎉 Bug fixed! Production is stable again.');
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        return {
          ...state,
          deployment: { ...deployment, status: 'completed' },
          timeRemaining: newTimeRemaining,
          downtime: finalDowntime,
          reputation: newReputation,
          messages: newMessages,
          phase: newPhase,
        };
      } else if (brokenFile) {
        // Bug not fixed - show error but continue game
        newMessages.push('⚠️ The bug has not been fixed correctly. Users are still experiencing issues.');
        newMessages.push('💡 Review the error and fix the code again.');
        // Don't end game immediately, but add time pressure
        const newTime = Math.max(0, newTimeRemaining - 30); // Lose 30 seconds
        if (newTime <= 0) {
          const finalDowntime = state.gameStartTime 
            ? (Date.now() - state.gameStartTime) / 1000 / 60
            : state.downtime;
          return {
            ...state,
            deployment: { ...deployment, status: 'completed' },
            timeRemaining: newTime,
            downtime: finalDowntime,
            reputation: newReputation,
            messages: newMessages,
            phase: 'lost',
            gameOverReason: '⏰ Time ran out after failed deployment! Production incident unresolved.',
          };
        }
        return {
          ...state,
          deployment: { ...deployment, status: 'completed' },
          timeRemaining: newTime,
          reputation: newReputation,
          messages: newMessages,
          phase: state.phase,
        };
      } else if (consequence.isFixed) {
        // No broken file scenario, use original logic
        newPhase = 'won';
        newMessages.push(consequence.message);
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        return {
          ...state,
          deployment: { ...deployment, status: 'completed' },
          timeRemaining: newTimeRemaining,
          downtime: finalDowntime,
          reputation: newReputation,
          messages: newMessages,
          phase: newPhase,
        };
      } else if (newTimeRemaining <= 0) {
        newPhase = 'lost';
        newMessages.push('⏰ Time ran out! Production incident unresolved.');
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        return {
          ...state,
          deployment: { ...deployment, status: 'completed' },
          timeRemaining: newTimeRemaining,
          downtime: finalDowntime,
          reputation: newReputation,
          messages: newMessages,
          phase: newPhase,
        };
      } else if (newReputation <= 0) {
        newPhase = 'lost';
        newMessages.push('💔 Reputation too low. You\'ve lost the trust of your team.');
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        return {
          ...state,
          deployment: { ...deployment, status: 'completed' },
          timeRemaining: newTimeRemaining,
          downtime: finalDowntime,
          reputation: newReputation,
          messages: newMessages,
          phase: newPhase,
        };
      } else if (state.currentScenario?.loseCondition?.downtimeTooHigh) {
        const currentDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        if (currentDowntime >= (state.currentScenario.loseCondition.downtimeTooHigh)) {
          newPhase = 'lost';
          newMessages.push('📉 Too much downtime. The business has been severely impacted.');
          return {
            ...state,
            deployment: { ...deployment, status: 'completed' },
            timeRemaining: newTimeRemaining,
            downtime: currentDowntime,
            reputation: newReputation,
            messages: newMessages,
            phase: newPhase,
          };
        }
      }
      
      return {
        ...state,
        deployment: { ...deployment, status: 'completed' },
        timeRemaining: newTimeRemaining,
        reputation: newReputation,
        messages: newMessages,
        phase: newPhase,
      };
    }
    case 'UPDATE_TIME': {
      const newTimeRemaining = Math.max(0, action.payload);
      let newPhase: GamePhase = state.phase;
      
      if (newTimeRemaining <= 0 && state.phase === 'playing') {
        newPhase = 'lost';
        const finalDowntime = state.gameStartTime 
          ? (Date.now() - state.gameStartTime) / 1000 / 60
          : state.downtime;
        
        return {
          ...state,
          timeRemaining: 0,
          downtime: finalDowntime,
          phase: newPhase,
          messages: [...state.messages, '⏰ Time ran out! Production incident unresolved.'],
          gameOverReason: '⏰ Time ran out! Production incident unresolved.',
        };
      }
      
      return {
        ...state,
        timeRemaining: newTimeRemaining,
        phase: newPhase,
      };
    }
    case 'VIEW_FILE': {
      return {
        ...state,
        viewingFile: action.payload,
      };
    }
    case 'CLOSE_FILE': {
      return {
        ...state,
        viewingFile: undefined,
        editorOpen: false,
        editedFileContent: undefined,
      };
    }
    case 'OPEN_EDITOR': {
      const brokenFile = state.currentScenario?.brokenFile;
      return {
        ...state,
        editorOpen: true,
        viewingFile: brokenFile?.path, // Also set viewing file when opening editor
        editedFileContent: brokenFile?.content || '',
      };
    }
    case 'CLOSE_EDITOR': {
      // Don't clear editedFileContent if there are saved changes - keep it for validation
      return {
        ...state,
        editorOpen: false,
        viewingFile: undefined, // Close file viewer when closing editor
        // Keep editedFileContent so validation can still work after closing editor
      };
    }
    case 'UPDATE_EDITOR_CONTENT': {
      return {
        ...state,
        editedFileContent: action.payload,
      };
    }
    case 'SAVE_FILE': {
      const brokenFile = state.currentScenario?.brokenFile;
      if (!brokenFile || !state.editedFileContent) {
        return state;
      }
      const filePath = brokenFile.path;
      const isModified = state.editedFileContent !== brokenFile.content;
      
      return {
        ...state,
        savedFileContent: state.editedFileContent, // Persist the saved content
        modifiedFiles: isModified && !state.modifiedFiles.includes(filePath)
          ? [...state.modifiedFiles, filePath]
          : state.modifiedFiles,
        messages: [...state.messages, `💾 File saved: ${filePath}`, isModified ? '✅ Changes saved successfully.' : 'No changes to save.'],
      };
    }
    case 'STAGE_FILE': {
      const filePath = action.payload;
      if (!state.modifiedFiles.includes(filePath)) {
        return {
          ...state,
          messages: [...state.messages, `⚠️ File ${filePath} has no changes to stage.`],
        };
      }
      return {
        ...state,
        stagedFiles: state.stagedFiles.includes(filePath)
          ? state.stagedFiles
          : [...state.stagedFiles, filePath],
        messages: [...state.messages, `📦 Staged: ${filePath}`],
      };
    }
    case 'COMMIT_FILE': {
      const { message, filePath } = action.payload;
      if (!message || message.trim() === '') {
        return {
          ...state,
          messages: [...state.messages, '⚠️ Commit message cannot be empty.'],
        };
      }
      if (!state.stagedFiles.includes(filePath)) {
        return {
          ...state,
          messages: [...state.messages, `⚠️ File ${filePath} must be staged before committing.`],
        };
      }
      
      const hash = Math.random().toString(36).substring(2, 9);
      const commit: GitCommit = {
        hash,
        message,
        timestamp: Date.now(),
        author: 'You',
      };
      
      return {
        ...state,
        commits: [commit, ...state.commits],
        stagedFiles: state.stagedFiles.filter(f => f !== filePath),
        modifiedFiles: state.modifiedFiles.filter(f => f !== filePath),
        messages: [...state.messages, `✅ Commit ${hash.substring(0, 7)}: ${message}`],
      };
    }
    case 'PUSH_TO_PRODUCTION': {
      const lastCommit = state.commits[0];
      if (!lastCommit) {
        return {
          ...state,
          messages: [...state.messages, '❌ Nothing to push. No commits to deploy.'],
        };
      }
      
      // Git push output (like real git)
      const pushMessages = [
        `git push`,
        `Enumerating objects: ${state.commits.length}, done.`,
        `Counting objects: 100% (${state.commits.length}/${state.commits.length}), done.`,
        `Writing objects: 100% (${state.commits.length}/${state.commits.length}), done.`,
        `To github.com:company/repo.git`,
        `   ${lastCommit.hash.substring(0, 7)}..${lastCommit.hash.substring(0, 7)}  main -> main`,
        ``,
        `✅ Pushed to origin/main successfully`,
      ];
      
      // Validate if bug was actually fixed
      const brokenFile = state.currentScenario?.brokenFile;
      let isBugFixed = false;
      let validationMessage = '';
      
      // Use savedFileContent if available, otherwise fall back to editedFileContent
      const fileContentToValidate = state.savedFileContent || state.editedFileContent;
      
      if (brokenFile && fileContentToValidate !== undefined) {
        const validation = validateBugFix(brokenFile, fileContentToValidate);
        isBugFixed = validation.isFixed;
        validationMessage = validation.message;
      } else if (brokenFile) {
        // No edited content found - bug not fixed
        isBugFixed = false;
        validationMessage = '❌ No changes detected. The file has not been edited.';
      }
      
      let newPhase: GamePhase = state.phase;
      let finalMessages = [...state.messages, ...pushMessages];
      
      if (validationMessage) {
        finalMessages.push(validationMessage);
      }
      
      if (brokenFile) {
        if (isBugFixed) {
          // Bug is fixed - game won! Calculate final downtime
          const finalDowntime = state.gameStartTime 
            ? (Date.now() - state.gameStartTime) / 1000 / 60  // Convert ms to minutes
            : state.downtime;
          
          newPhase = 'won';
          finalMessages.push('🎉 Bug fixed! Production is stable again.');
          finalMessages.push('✅ Incident resolved successfully!');
          
          return {
            ...state,
            messages: finalMessages,
            downtime: finalDowntime, // Set final downtime
            phase: newPhase,
          };
        } else {
          // Bug not fixed - show error and continue
          finalMessages.push('⚠️ The bug has not been fixed correctly. Users are still experiencing issues.');
          finalMessages.push('💡 Try again. Review the error and fix the code.');
          
          // Apply penalties for deploying broken code
          const reputationPenalty = 20;
          const newReputation = Math.max(0, Math.min(100, state.reputation - reputationPenalty));
          const newTime = Math.max(0, state.timeRemaining - 30); // Lose 30 seconds
          // Downtime continues to accumulate, calculated from gameStartTime
          
          if (newTime <= 0) {
            newPhase = 'lost';
            finalMessages.push('⏰ Time ran out after failed push! Production incident unresolved.');
            const finalDowntime = state.gameStartTime 
              ? (Date.now() - state.gameStartTime) / 1000 / 60
              : state.downtime;
            
            return {
              ...state,
              messages: finalMessages,
              timeRemaining: newTime,
              downtime: finalDowntime,
              reputation: newReputation,
              phase: newPhase,
              gameOverReason: '⏰ Time ran out after failed push! Production incident unresolved.',
            };
          }
          
          return {
            ...state,
            messages: finalMessages,
            timeRemaining: newTime,
            reputation: newReputation,
            phase: newPhase,
          };
        }
      } else {
        // No broken file scenario - default success
        finalMessages.push('✅ Deployment successful!');
      }
      
      return {
        ...state,
        messages: finalMessages,
        phase: newPhase,
      };
    }
    case 'RESET':
      return initialState;
    default:
      return state;
  }
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  const startScenario = (scenario: Scenario) => {
    dispatch({ type: 'START_SCENARIO', payload: scenario });
  };

  const makeDecision = (decision: Decision, commitMessage?: string) => {
    // Extract commit message from command if it has -m flag
    let extractedMessage = commitMessage;
    if (!extractedMessage && decision.command.includes('-m')) {
      const match = decision.command.match(/-m\s+["']?([^"']+)["']?/);
      if (match) {
        extractedMessage = match[1];
      }
    }
    dispatch({ type: 'MAKE_DECISION', payload: { decision, commitMessage: extractedMessage } });
  };

  const handleCommand = (_command: string) => {
    // This will be implemented in DecisionPanel to handle complex git commands
    // For now, it's a placeholder
  };
 
  const resetGame = () => {
    dispatch({ type: 'RESET' });
  };

  const updateTime = (time: number) => {
    dispatch({ type: 'UPDATE_TIME', payload: time });
  };

  const sendFlowChatMessage = (message: string) => {
    dispatch({ type: 'SEND_FLOWCHAT_MESSAGE', payload: message });
  };

  const addFlowChatMessage = (message: FlowChatMessage) => {
    dispatch({ type: 'ADD_FLOWCHAT_MESSAGE', payload: message });
  };

  const checkPendingMessages = () => {
    dispatch({ type: 'CHECK_PENDING_MESSAGES' });
  };

  const checkPendingPersonalInterruptions = () => {
    dispatch({ type: 'CHECK_PENDING_PERSONAL_INTERRUPTIONS' });
  };

  const respondToPersonal = (interruptionId: string, message?: string) => {
    dispatch({ type: 'RESPOND_TO_PERSONAL', payload: { id: interruptionId, message } });
  };

  const ignorePersonal = (interruptionId: string) => {
    dispatch({ type: 'IGNORE_PERSONAL', payload: interruptionId });
  };

  const startCall = (interruptionId: string) => {
    dispatch({ type: 'START_CALL', payload: interruptionId });
  };

  const updateCallDuration = (seconds: number) => {
    dispatch({ type: 'UPDATE_CALL_DURATION', payload: seconds });
  };

  const endCall = () => {
    dispatch({ type: 'END_CALL' });
  };

  const viewFile = (filePath: string) => {
    dispatch({ type: 'VIEW_FILE', payload: filePath });
  };

  const closeFile = () => {
    dispatch({ type: 'CLOSE_FILE' });
  };

  const openEditor = () => {
    dispatch({ type: 'OPEN_EDITOR' });
  };

  const closeEditor = () => {
    dispatch({ type: 'CLOSE_EDITOR' });
  };

  const updateEditorContent = (content: string) => {
    dispatch({ type: 'UPDATE_EDITOR_CONTENT', payload: content });
  };

  const saveFile = () => {
    dispatch({ type: 'SAVE_FILE' });
  };

  const stageFile = (filePath: string) => {
    dispatch({ type: 'STAGE_FILE', payload: filePath });
  };

  const commitFile = (message: string, filePath: string) => {
    dispatch({ type: 'COMMIT_FILE', payload: { message, filePath } });
  };

  const pushToProduction = () => {
    dispatch({ type: 'PUSH_TO_PRODUCTION' });
  };

  const completeDeployment = () => {
    dispatch({ type: 'COMPLETE_DEPLOYMENT' });
  };


  return (
    <GameContext.Provider value={{ state, startScenario, makeDecision, resetGame, updateTime, sendFlowChatMessage, addFlowChatMessage, checkPendingMessages, checkPendingPersonalInterruptions, respondToPersonal, ignorePersonal, startCall, updateCallDuration, endCall, viewFile, closeFile, openEditor, closeEditor, updateEditorContent, saveFile, stageFile, commitFile, pushToProduction, handleCommand, completeDeployment }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
