import { BrokenFile } from '../types/game';
import { useGame } from '../context/GameContext';
import '../styles/terminal.css';

interface FileViewerProps {
  file: BrokenFile;
  onClose?: () => void;
}

export function FileViewer({ file, onClose }: FileViewerProps) {
  const { openEditor } = useGame();
  const lines = file.content.split('\n');
  const bugLineIndex = file.bugLine !== undefined ? file.bugLine - 1 : -1;

  const highlightBug = (line: string, index: number): React.ReactNode => {
    if (bugLineIndex === index) {
      // Highlight the buggy line
      return (
        <div key={index} className="file-line file-line-bug">
          <span className="file-line-number">{index + 1}</span>
          <span className="file-line-content">{line}</span>
          <span className="file-line-bug-indicator">🐛 BUG</span>
        </div>
      );
    }
    return (
      <div key={index} className="file-line">
        <span className="file-line-number">{index + 1}</span>
        <span className="file-line-content">{line}</span>
      </div>
    );
  };

  return (
    <div className="file-viewer">
      <div className="file-viewer-header">
        <div className="file-viewer-path">
          📄 {file.path}
          <span className="file-viewer-language">({file.language})</span>
        </div>
        <div className="file-viewer-actions">
          <button className="file-viewer-open-editor" onClick={openEditor}>
            ✏️ Open Editor
          </button>
          {onClose && (
            <button className="file-viewer-close" onClick={onClose}>
              ✕ Close
            </button>
          )}
        </div>
      </div>
      <div className="file-viewer-description">
        <strong>🐛 Issue:</strong> {file.bugDescription}
        {file.bugLine && (
          <span className="file-viewer-bug-line">Bug on line {file.bugLine}</span>
        )}
      </div>
      <div className="file-viewer-content">
        <div className="file-viewer-lines">
          {lines.map((line, index) => highlightBug(line, index))}
        </div>
      </div>
    </div>
  );
}

