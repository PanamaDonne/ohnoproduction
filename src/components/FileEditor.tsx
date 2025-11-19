import { useGame } from '../context/GameContext';
import { useEffect, useRef } from 'react';
import '../styles/terminal.css';

export function FileEditor() {
  const { state, closeEditor, updateEditorContent, saveFile } = useGame();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);

  const brokenFile = state.currentScenario?.brokenFile;
  if (!brokenFile) {
    return null;
  }
  
  // If editor is not open but we have a broken file, we can still show it
  // Or if editor is explicitly open, show it
  if (!state.editorOpen && brokenFile) {
    // Auto-open editor if we have a broken file but editor isn't open yet
    // This allows opening editor directly without viewing file first
    return null;
  }
  
  // Ensure we have content to edit
  const currentContent = state.editedFileContent !== undefined 
    ? state.editedFileContent 
    : brokenFile.content;

  const filePath = brokenFile.path;
  const editedContent = state.editedFileContent !== undefined ? state.editedFileContent : brokenFile.content;
  const isModified = editedContent !== brokenFile.content;

  const handleSave = () => {
    saveFile();
  };

  // Calculate line numbers
  const lines = currentContent.split('\n');
  const bugLine = brokenFile.bugLine ? brokenFile.bugLine - 1 : -1;

  // Sync scrolling between textarea and line numbers
  useEffect(() => {
    const textarea = textareaRef.current;
    const lineNumbers = lineNumbersRef.current;
    
    if (!textarea || !lineNumbers) return;

    const handleScroll = () => {
      lineNumbers.scrollTop = textarea.scrollTop;
    };

    textarea.addEventListener('scroll', handleScroll);
    return () => textarea.removeEventListener('scroll', handleScroll);
  }, [currentContent]);

  return (
    <div className="file-editor">
      <div className="file-editor-header">
        <div className="file-editor-path">
          ✏️ Editing: {filePath}
          {brokenFile.bugLine && (
            <span style={{ marginLeft: '15px', color: '#ff6666', fontSize: '12px' }}>
              🐛 Bug on line {brokenFile.bugLine}
            </span>
          )}
          {isModified && <span className="file-editor-modified">● Modified</span>}
        </div>
        <button className="file-editor-close" onClick={closeEditor}>
          ✕ Close
        </button>
      </div>
      
      {brokenFile.bugDescription && (
        <div className="file-editor-bug-info">
          <span style={{ color: '#ffaa00', fontWeight: 'bold' }}>Bug:</span> {brokenFile.bugDescription}
        </div>
      )}
      
      <div className="file-editor-content">
        <div className="file-editor-lines-wrapper">
          <div 
            ref={lineNumbersRef}
            className="file-editor-line-numbers"
          >
            {lines.map((_, index) => (
              <div
                key={index}
                className={`file-editor-line-number ${index === bugLine ? 'bug-line-number' : ''}`}
              >
                {index + 1}
              </div>
            ))}
          </div>
          <textarea
            ref={textareaRef}
            className="file-editor-textarea"
            value={currentContent}
            onChange={(e) => updateEditorContent(e.target.value)}
            spellCheck={false}
            placeholder="Edit the file content here..."
            style={{
              fontFamily: 'monospace',
              lineHeight: '1.6',
            }}
          />
        </div>
      </div>

      <div className="file-editor-actions">
        <div className="file-editor-buttons">
          <button
            className="editor-button editor-button-save"
            onClick={handleSave}
            disabled={!isModified}
            title="Save changes to the file"
          >
            💾 Save
          </button>
          
          <button
            className="editor-button editor-button-close"
            onClick={closeEditor}
            title="Close editor and continue in terminal"
          >
            ✕ Close
          </button>
        </div>

        <div className="file-editor-status" style={{ marginTop: '10px', fontSize: '12px', color: '#666' }}>
          {isModified && <span className="status-modified">● Modified</span>}
          {!isModified && <span style={{ color: '#666' }}>Ready to edit</span>}
          <div style={{ marginTop: '5px', fontSize: '11px', color: '#888' }}>
            💡 Tip: After saving, use terminal commands: git add → git commit -m "message" → git push
          </div>
        </div>
      </div>
    </div>
  );
}

