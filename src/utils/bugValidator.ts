import { BrokenFile } from '../types/game';
import bugsData from '../data/bugs.json';

interface BugDefinition {
  id: number;
  title: string;
  example: string;
  cause: string;
  bugType: string;
  fixes: string[];
  validation?: {
    mustContain?: string[];
    mustNotContain?: string[];
    optionalChaining?: boolean;
    nullCheck?: boolean;
    dependencyArray?: boolean;
    cleanupFunction?: boolean;
    errorHandling?: boolean;
    immutable?: boolean;
    stableKey?: boolean;
    typeConversion?: boolean;
    ssrSafe?: boolean;
    unmountProtection?: boolean;
    returnStatement?: boolean;
    reactState?: boolean;
    treeShakable?: boolean;
    hydrationSafe?: boolean;
    raceConditionHandling?: boolean;
    storageHandling?: boolean;
    fallback?: boolean;
    caseSensitive?: boolean;
  };
}

/**
 * Validates fix based on bug definition from JSON
 */
function validateUsingBugDefinition(
  bugDefinition: BugDefinition | undefined,
  fixedContent: string,
  originalContent: string
): { isValid: boolean; message: string } | null {
  if (!bugDefinition) {
    return null; // No JSON bug definition, use specific handlers
  }

  // If no validation rules, still check fixes array
  if (!bugDefinition.validation) {
    // Basic check: if content changed, might be fixed
    // Compare original and fixed content to ensure meaningful change
    if (fixedContent !== originalContent && fixedContent.trim() !== originalContent.trim()) {
      // Try to detect which fix was applied by checking the fixes descriptions
      let appliedFix: string | null = null;
      for (const fix of bugDefinition.fixes) {
        const fixLower = fix.toLowerCase();
        // Simple heuristics to detect applied fixes
        if ((fixLower.includes('optional') || fixLower.includes('chaining')) && (/\?\./.test(fixedContent) || /\?\s*\?/.test(fixedContent))) {
          appliedFix = fix;
          break;
        }
        if ((fixLower.includes('try') || fixLower.includes('catch')) && /try\s*\{/.test(fixedContent)) {
          appliedFix = fix;
          break;
        }
        if (fixLower.includes('array.isarray') && /Array\.isArray/i.test(fixedContent)) {
          appliedFix = fix;
          break;
        }
      }
      
      return {
        isValid: true,
        message: appliedFix 
          ? `✅ Bug fixed! Applied: ${appliedFix}`
          : `✅ Code changed. One of these fixes was applied: ${bugDefinition.fixes.join(' | ')}`,
      };
    }
    return {
      isValid: false,
      message: `❌ No changes detected. Try one of these fixes: ${bugDefinition.fixes.join(' | ')}`,
    };
  }

  const validation = bugDefinition.validation;
  const fixedLower = fixedContent.toLowerCase();

  // Check mustContain patterns
  if (validation.mustContain) {
    const missingPatterns = validation.mustContain.filter(pattern => {
      // Check both case-sensitive and insensitive
      const patternLower = pattern.toLowerCase();
      return !fixedContent.includes(pattern) && !fixedLower.includes(patternLower);
    });

    if (missingPatterns.length > 0) {
      const fixesList = bugDefinition.fixes.length > 0 ? ` Available fixes: ${bugDefinition.fixes.join(' | ')}` : '';
      return {
        isValid: false,
        message: `❌ Fix is incomplete. Code should include: ${missingPatterns.join(', ')}.${fixesList}`,
      };
    }
  }

  // Check mustNotContain patterns (buggy patterns should be removed)
  if (validation.mustNotContain) {
    const stillHasBuggyPatterns = validation.mustNotContain.some(pattern => {
      const patternLower = pattern.toLowerCase();
      return fixedContent.includes(pattern) || fixedLower.includes(patternLower);
    });

    if (stillHasBuggyPatterns) {
      const fixesList = bugDefinition.fixes.length > 0 ? ` Available fixes: ${bugDefinition.fixes.join(' | ')}` : '';
      return {
        isValid: false,
        message: `❌ Buggy patterns still present. Remove or fix: ${validation.mustNotContain.join(', ')}.${fixesList}`,
      };
    }
  }

  // Additional validation checks based on flags
  const fixesList = bugDefinition.fixes.length > 0 ? ` Available fixes: ${bugDefinition.fixes.join(' | ')}` : '';
  
  if (validation.optionalChaining && !/\?\./.test(fixedContent) && !/\?\s*\?/.test(fixedContent)) {
    if (!validation.nullCheck || !/if\s*\([^)]*!/.test(fixedContent)) {
      return {
        isValid: false,
        message: `❌ Missing null/undefined check. Use optional chaining (?.) or null check.${fixesList}`,
      };
    }
  }

  if (validation.nullCheck && !/if\s*\([^)]*!/.test(fixedContent) && !/\?\./.test(fixedContent) && !/\?\s*\?/.test(fixedContent)) {
    return {
      isValid: false,
      message: `❌ Missing null/undefined check. Add: if (!value) return null; or use optional chaining.${fixesList}`,
    };
  }

  if (validation.dependencyArray && /useEffect\s*\(/.test(fixedContent)) {
    if (!/},\s*\[/.test(fixedContent)) {
      return {
        isValid: false,
        message: `❌ Missing dependency array in useEffect. Add: }, [dependencies].${fixesList}`,
      };
    }
  }

  if (validation.cleanupFunction && (/addEventListener/.test(fixedContent) || /setInterval/.test(fixedContent) || /setTimeout/.test(fixedContent))) {
    if (!/return\s+\([^)]*\)\s*=>/.test(fixedContent) && !/removeEventListener/.test(fixedContent)) {
      return {
        isValid: false,
        message: `❌ Missing cleanup function. Add: return () => { cleanup }; in useEffect.${fixesList}`,
      };
    }
  }

  if (validation.errorHandling && (/fetch\(/.test(fixedContent) || /async/.test(fixedContent) || /await/.test(fixedContent) || /\.then\(/.test(fixedContent))) {
    if (!/try\s*\{/.test(fixedContent) && !/\.catch\(/.test(fixedContent)) {
      return {
        isValid: false,
        message: `❌ Missing error handling. Wrap in try/catch or add .catch().${fixesList}`,
      };
    }
  }

  if (validation.immutable && (/\.push\(/.test(fixedContent) || /\.pop\(/.test(fixedContent) || /\.splice\(/.test(fixedContent))) {
    if (!/\.\.\./.test(fixedContent) && !/setState\(\[\.\.\./.test(fixedContent)) {
      return {
        isValid: false,
        message: `❌ State mutation detected. Use immutable updates with spread operator (...).${fixesList}`,
      };
    }
  }

  if (validation.stableKey && /key\s*=\{/.test(fixedContent)) {
    if (/Math\.random\(\)/.test(fixedContent) || /Date\.now\(\)/.test(fixedContent)) {
      return {
        isValid: false,
        message: `❌ Unstable key detected. Use stable IDs like item.id instead of Math.random() or Date.now().${fixesList}`,
      };
    }
  }

  if (validation.unmountProtection && (/fetch\(/.test(fixedContent) || /async/.test(fixedContent))) {
    if (!/AbortController/.test(fixedContent) && !/isMounted/.test(fixedContent) && !/mounted/.test(fixedContent)) {
      return {
        isValid: false,
        message: `❌ Missing unmount protection. Add AbortController or isMounted check.${fixesList}`,
      };
    }
  }

  if (validation.returnStatement && /\.map\s*\(/.test(fixedContent)) {
    const mapMatches = fixedContent.match(/\.map\s*\([^)]*\)/g) || [];
    for (const match of mapMatches) {
      const context = fixedContent.substring(fixedContent.indexOf(match), fixedContent.indexOf(match) + 200);
      if (/=>\s*\{[^}]*\}/.test(context) && !/return/.test(context)) {
        return {
          isValid: false,
          message: `❌ Missing return in map(). Add explicit return or use implicit return by removing braces.${fixesList}`,
        };
      }
    }
  }

  if (validation.storageHandling && (/localStorage/.test(fixedContent) || /sessionStorage/.test(fixedContent))) {
    if (!/try\s*\{/.test(fixedContent)) {
      return {
        isValid: false,
        message: `❌ Missing error handling for storage. Wrap in try/catch. Available fixes: ${bugDefinition.fixes.join(' | ')}`,
      };
    }
  }

  // Check if any of the suggested fixes from JSON are present in the code
  let appliedFix: string | null = null;
  if (bugDefinition.fixes && bugDefinition.fixes.length > 0) {
    // Extract key patterns from fixes descriptions
    for (const fix of bugDefinition.fixes) {
      const fixLower = fix.toLowerCase();
      
      // Check for common fix patterns
      if (fixLower.includes('optional chaining') && (/\?\./.test(fixedContent) || /\?\s*\?/.test(fixedContent))) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('try/catch') && /try\s*\{/.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('catch') && /\.catch\(/.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('dependency array') && /},\s*\[/.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('cleanup') && /return\s+\([^)]*\)\s*=>/.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('spread') && /\.\.\./.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('abortcontroller') && /AbortController/i.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('useeffect') && /useEffect/.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('array.isarray') && /Array\.isArray/i.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('fallback') && (/\?\s*\?/.test(fixedContent) || /\|\|/.test(fixedContent))) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('number') && /Number\(/.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
      if (fixLower.includes('parseint') && /parseInt/.test(fixedContent)) {
        appliedFix = fix;
        break;
      }
    }
  }

  // If all validations pass
  if (appliedFix) {
    return {
      isValid: true,
      message: `✅ Bug fixed! Applied: ${appliedFix}`,
    };
  }

  return {
    isValid: true,
    message: `✅ Bug fixed! ${bugDefinition.title} has been resolved. Available fixes were: ${bugDefinition.fixes.join(' | ')}`,
  };
}

/**
 * Analyzes if a bug has been fixed correctly by comparing the original broken code
 * with the edited code.
 */
export function validateBugFix(brokenFile: BrokenFile, fixedContent: string): {
  isFixed: boolean;
  message: string;
} {
  const originalContent = brokenFile.content;
  const bugType = brokenFile.bugType;
  const bugLine = brokenFile.bugLine;
  
  // Find bug definition from JSON
  const bugDefinition = (bugsData.bugs as BugDefinition[]).find(
    bug => bug.bugType === bugType
  );
  
  // If content hasn't changed, bug is not fixed
  if (originalContent === fixedContent) {
    return {
      isFixed: false,
      message: '❌ No changes detected. The bug has not been fixed.',
    };
  }
  
  // Try JSON-based validation first (if available)
  let jsonValidationResult: { isValid: boolean; message: string } | null = null;
  if (bugDefinition) {
    jsonValidationResult = validateUsingBugDefinition(bugDefinition, fixedContent, originalContent);
    if (jsonValidationResult !== null && jsonValidationResult.isValid) {
      return {
        isFixed: true,
        message: jsonValidationResult.message,
      };
    }
    // If JSON validation says invalid, we'll check specific handlers below
    // (specific handlers can override JSON for complex cases like CheckoutButton)
  }

  // Analyze based on bug type (specific handlers for complex cases)
  // These take precedence over JSON validation
  switch (bugType) {
    case 'undefined-variable': {
      // Check for CheckoutButton bug: onClick={undefined}
      if (brokenFile.path.includes('CheckoutButton')) {
        const fixedLines = fixedContent.split('\n');
        
        // Find the CheckoutButton onClick line
        let onClickLineIndex = -1;
        let onClickLine = '';
        
        for (let i = 0; i < fixedLines.length; i++) {
          const line = fixedLines[i];
          // Look for CheckoutButton usage with onClick prop
          if ((line.includes('CheckoutButton') || line.includes('CheckoutPage')) && line.includes('onClick=')) {
            onClickLineIndex = i;
            onClickLine = line;
            break;
          }
        }
        
        // Also check a few lines after CheckoutButton tag (in case onClick is on next line)
        if (onClickLineIndex === -1) {
          for (let i = 0; i < fixedLines.length; i++) {
            if (fixedLines[i].includes('CheckoutButton')) {
              // Check next 3 lines for onClick
              for (let j = i; j < Math.min(i + 4, fixedLines.length); j++) {
                if (fixedLines[j].includes('onClick=')) {
                  onClickLineIndex = j;
                  onClickLine = fixedLines[j];
                  break;
                }
              }
              if (onClickLineIndex !== -1) break;
            }
          }
        }
        
        if (onClickLineIndex === -1) {
          return {
            isFixed: false,
            message: '❌ Could not find onClick prop in CheckoutButton. Make sure the onClick prop is present.',
          };
        }
        
        // Check for invalid values: undefined, null, empty string, undef, etc.
        const invalidPatterns = [
          /onClick\s*=\s*\{?\s*undefined\s*\}?/i,
          /onClick\s*=\s*\{?\s*null\s*\}?/i,
          /onClick\s*=\s*["']\s*["']/,  // Empty string
          /onClick\s*=\s*\{?\s*undef\s*\}?/i,
          /onClick\s*=\s*\{?\s*false\s*\}?/i,
          /onClick\s*=\s*\{?\s*true\s*\}?/i,
          /onClick\s*=\s*\{?\s*\d+\s*\}?/,  // Numbers
          /onClick\s*=\s*["'][^"']*["']/,  // String literals like "handleClick"
        ];
        
        const hasInvalidValue = invalidPatterns.some(pattern => pattern.test(onClickLine));
        
        if (hasInvalidValue) {
          return {
            isFixed: false,
            message: '❌ onClick still has an invalid value. It must be a function reference like onClick={handleClick} or an arrow function with actual logic like onClick={() => handleClick()}.',
          };
        }
        
        // Check for valid function patterns
        // 1. Function references: onClick={handleClick}
        const functionRefPattern = /onClick\s*=\s*\{[a-zA-Z_$][a-zA-Z0-9_$]*\}/;
        const methodRefPattern = /onClick\s*=\s*\{[a-zA-Z_$][a-zA-Z0-9_$]*\s*\.\s*[a-zA-Z_$][a-zA-Z0-9_$]*\}/;
        const bindPattern = /onClick\s*=\s*\{[a-zA-Z_$][a-zA-Z0-9_$]*\s*\.\s*bind\s*\(/i;
        
        const hasFunctionReference = functionRefPattern.test(onClickLine) || 
                                     methodRefPattern.test(onClickLine) || 
                                     bindPattern.test(onClickLine);
        
        // 2. Arrow functions: onClick={() => handleClick()} or onClick={(e) => { handleClick(e); }}
        // But reject empty arrow functions: onClick={() => {}} or onClick={() => }
        const arrowFunctionPattern = /onClick\s*=\s*\([^)]*\)\s*=>/;
        const hasArrowFunction = arrowFunctionPattern.test(onClickLine);
        
        if (hasArrowFunction) {
          // Check if arrow function has actual content (not empty)
          // Look for content between => and }
          const arrowMatch = onClickLine.match(/=>\s*\{([^}]*)\}/) || onClickLine.match(/=>\s*([^{;]+)/);
          
          if (arrowMatch) {
            const arrowContent = arrowMatch[1] || arrowMatch[0];
            // Check if content is empty or just whitespace
            if (!arrowContent || arrowContent.trim().length === 0) {
              return {
                isFixed: false,
                message: '❌ Empty arrow functions are not valid. Use onClick={handleClick} or onClick={() => handleClick()} with actual logic inside.',
              };
            }
          } else {
            // Couldn't parse arrow function properly - might be malformed
            return {
              isFixed: false,
              message: '❌ Arrow function seems invalid. Use onClick={handleClick} or a properly formatted arrow function like onClick={() => handleClick()}.',
            };
          }
        }
        
        const hasValidFunction = hasFunctionReference || hasArrowFunction;
        
        if (!hasValidFunction) {
          return {
            isFixed: false,
            message: '❌ onClick must be a valid function. Use onClick={handleClick} or onClick={() => handleClick()} with actual logic. Empty arrow functions are not accepted.',
          };
        }
        
        return {
          isFixed: true,
          message: '✅ Bug fixed! onClick is now properly set to a function.',
        };
      }
      
      // Check for UserCard null access bug
      if (brokenFile.path.includes('UserCard')) {
        const fixedLines = fixedContent.split('\n');
        
        // Check if user is accessed without null check
        const nullAccessPattern = /user\.(avatar|name|email)/;
        const hasNullCheck = /if\s*\(\s*!user\s*\)|if\s*\(\s*user\s*===\s*null|if\s*\(\s*user\s*===\s*undefined|user\s*\?\.|user\s*\|\|/;
        
        // Find lines that access user properties
        let hasUnsafeAccess = false;
        for (const line of fixedLines) {
          if (nullAccessPattern.test(line)) {
            // Check if there's a null check before this line
            const lineIndex = fixedLines.indexOf(line);
            const contextBefore = fixedLines.slice(Math.max(0, lineIndex - 10), lineIndex).join('\n');
            
            if (!hasNullCheck.test(contextBefore) && !hasNullCheck.test(line)) {
              hasUnsafeAccess = true;
              break;
            }
          }
        }
        
        if (hasUnsafeAccess) {
          return {
            isFixed: false,
            message: '❌ Bug still present: User properties are accessed without null check. Add: if (!user) return null; or use optional chaining user?.name',
          };
        }
        
        // Check if null check was added
        const hasNullCheckInFixed = hasNullCheck.test(fixedContent);
        const hasOptionalChaining = fixedContent.includes('user?.') || fixedContent.includes('user ||');
        
        if (hasNullCheckInFixed || hasOptionalChaining) {
          return {
            isFixed: true,
            message: '✅ Bug fixed! Null check or optional chaining has been added before accessing user properties.',
          };
        }
      }
      
      // Generic undefined-variable check
      if (bugLine) {
        const originalLines = originalContent.split('\n');
        const fixedLines = fixedContent.split('\n');
        const bugLineIndex = bugLine - 1;
        
        if (bugLineIndex < originalLines.length && bugLineIndex < fixedLines.length) {
          const originalLine = originalLines[bugLineIndex].trim();
          const fixedLine = fixedLines[bugLineIndex].trim();
          
          // If the buggy line is unchanged, bug is not fixed
          if (originalLine === fixedLine && originalLine.includes('undefined')) {
            return {
              isFixed: false,
              message: `❌ Bug still present on line ${bugLine}: ${originalLine}`,
            };
          }
        }
      }
      
      // Check if undefined references are removed
      const hasUndefinedBug = /\bundefined\b/.test(fixedContent) && 
        (fixedContent.match(/onClick\s*=\s*\{?\s*undefined\s*\}?/) || 
         fixedContent.match(/=\s*undefined\b/));
      
      if (hasUndefinedBug) {
        return {
          isFixed: false,
          message: '❌ Bug still present: Code still contains undefined values that should be replaced.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify null/undefined checks are added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'missing-property': {
      // Check for UserProfile bug: missing null check before destructuring
      if (brokenFile.path.includes('UserProfile')) {
        const fixedLines = fixedContent.split('\n');
        
        // Find the line with destructuring (around bugLine 23)
        const bugPattern = /const\s*\{\s*\w+.*\}\s*=\s*user\s*;?/;
        
        // Check if bug pattern exists and has null check in fixed version
        let bugLineFound = -1;
        for (let i = 0; i < fixedLines.length; i++) {
          if (bugPattern.test(fixedLines[i])) {
            bugLineFound = i;
            break;
          }
        }
        
        if (bugLineFound === -1) {
          // Destructuring line was removed/changed - might be fixed
          // Check if null check was added somewhere before
          const hasNullCheck = fixedContent.match(/if\s*\(\s*!user\s*\)|if\s*\(\s*user\s*===\s*null|if\s*\(\s*user\s*===\s*undefined|user\s*\?\s*\.|user\s*\|\|/);
          
          if (hasNullCheck) {
            return {
              isFixed: true,
              message: '✅ Bug fixed! Null check has been added before accessing user properties.',
            };
          }
          
          return {
            isFixed: false,
            message: '⚠️ Could not verify fix. Please ensure you added a null check before destructuring user properties.',
          };
        }
        
        // Check if there's a null check before the destructuring
        let hasNullCheckBefore = false;
        for (let i = Math.max(0, bugLineFound - 5); i < bugLineFound; i++) {
          if (/if\s*\(\s*!user\s*\)|if\s*\(\s*user\s*===\s*null|if\s*\(\s*user\s*===\s*undefined/.test(fixedLines[i])) {
            hasNullCheckBefore = true;
            break;
          }
        }
        
        if (!hasNullCheckBefore) {
          return {
            isFixed: false,
            message: `❌ Bug still present: No null check found before destructuring user properties on line ${bugLineFound + 1}. Add a check like: if (!user) return null;`,
          };
        }
        
        return {
          isFixed: true,
          message: '✅ Bug fixed! Null check has been added before destructuring user properties.',
        };
      }
      
      // Generic missing-property check
      return {
        isFixed: fixedContent !== originalContent,
        message: fixedContent !== originalContent 
          ? '✅ Code has been changed. Verifying fix...' 
          : '❌ No changes detected.',
      };
    }
    
    case 'infinite-loop': {
      // Check for infinite re-render loops in useEffect
      const fixedLines = fixedContent.split('\n');
      
      // Look for useEffect with problematic state updates
      const problematicPattern = /useEffect\s*\(\s*\(\s*\)\s*=>\s*\{[^}]*setState\(/;
      
      // Check if the problematic pattern is fixed
      let stillHasBug = false;
      for (let i = 0; i < fixedLines.length; i++) {
        if (problematicPattern.test(fixedLines[i])) {
          // Check if dependencies are properly set
          const nextLines = fixedLines.slice(i, Math.min(i + 10, fixedLines.length)).join('\n');
          // Should have dependency array or proper cleanup
          if (!nextLines.includes('}, [') && !nextLines.includes('return ()')) {
            stillHasBug = true;
            break;
          }
        }
      }
      
      if (stillHasBug) {
        return {
          isFixed: false,
          message: '❌ Infinite loop still present. useEffect should have proper dependencies or cleanup function.',
        };
      }
      
      // Check if dependencies are added
      const hasDependencies = fixedContent.match(/useEffect\s*\([^}]+\},\s*\[[^\]]+\]\)/);
      const hasCleanup = fixedContent.match(/return\s+\([^)]*\)\s*=>/);
      
      if ((hasDependencies || hasCleanup) && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! useEffect now has proper dependencies or cleanup.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify infinite loop is fixed.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'missing-key': {
      // Check for missing React key props in map functions
      const keyPattern = /\bkey\s*=\s*\{[^}]+\}/;
      
      // Find all map calls that render elements
      const mapMatches = Array.from(fixedContent.matchAll(/\.map\s*\([^)]*\)/g));
      let hasMissingKey = false;
      
      for (const match of mapMatches) {
        const matchIndex = match.index || 0;
        const contextAfter = fixedContent.substring(matchIndex, matchIndex + 200);
        const hasElement = /<[A-Z]\w+/.test(contextAfter) || /<div/.test(contextAfter) || /<span/.test(contextAfter);
        
        if (hasElement && !keyPattern.test(contextAfter)) {
          hasMissingKey = true;
          break;
        }
      }
      
      if (hasMissingKey) {
        return {
          isFixed: false,
          message: '❌ Missing key prop in map function. Add key={item.id} or similar to mapped elements.',
        };
      }
      
      // Check if original had missing key and now has it
      const originalHasMissingKey = originalContent.match(/\.map\s*\([^)]*\)/);
      const fixedHasKeys = keyPattern.test(fixedContent);
      
      if (originalHasMissingKey && fixedHasKeys && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Key props have been added to mapped elements.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify keys are added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'async-error': {
      // Check for missing error handling in async/await or promises
      const asyncPattern = /async\s+function|await\s+\w+\(|\.then\(|fetch\(/;
      const tryCatchPattern = /try\s*\{|catch\s*\(/;
      
      // Find async operations
      const hasAsyncOps = asyncPattern.test(fixedContent);
      const hasErrorHandling = tryCatchPattern.test(fixedContent) || 
                               fixedContent.includes('.catch(') ||
                               fixedContent.includes('?.catch');
      
      if (hasAsyncOps && !hasErrorHandling) {
        return {
          isFixed: false,
          message: '❌ Async operations need error handling. Wrap in try/catch or add .catch() handler.',
        };
      }
      
      // Check if error handling was added
      const originalHasAsync = asyncPattern.test(originalContent);
      const originalHasErrorHandling = tryCatchPattern.test(originalContent) || originalContent.includes('.catch(');
      
      if (originalHasAsync && !originalHasErrorHandling && hasErrorHandling && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Error handling has been added to async operations.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && hasErrorHandling,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify error handling is added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'state-mutation': {
      // Check for direct state mutation vs immutable updates
      const mutationPatterns = [
        /(state|user|data|item|list|array)\[.*\]\s*=/,  // array[0] = ...
        /(state|user|data|item)\.\w+\s*=/,             // state.name = ...
        /\.push\(/,                                     // array.push(...)
        /\.pop\(/,                                      // array.pop()
        /\.shift\(/,                                    // array.shift()
        /\.unshift\(/,                                  // array.unshift()
        /\.splice\(/,                                   // array.splice()
      ];
      
      // Check if mutations still exist (outside of immutable patterns)
      let stillHasMutations = false;
      for (const pattern of mutationPatterns) {
        const matches = fixedContent.match(pattern);
        if (!matches) continue;
        
        // Allow if it's in a setState callback or creating new object
        const matchIndex = fixedContent.indexOf(matches[0]);
        const context = fixedContent.substring(Math.max(0, matchIndex - 50), matchIndex + 50);
        
        // Allow mutations if they're creating a copy first (spread operator, etc.)
        if (!context.includes('...') && 
            !context.includes('setState') && 
            !context.includes('setUser') &&
            !context.includes('setData') &&
            !context.includes('Object.assign')) {
          stillHasMutations = true;
          break;
        }
      }
      
      if (stillHasMutations) {
        return {
          isFixed: false,
          message: '❌ State mutation detected. Use immutable updates like setState({ ...state, name: "new" }) or setArray([...array, item]).',
        };
      }
      
      // Check if spread operators or immutable patterns were added
      const hasImmutablePatterns = fixedContent.includes('...') || 
                                   fixedContent.includes('Object.assign') ||
                                   fixedContent.match(/setState\s*\(\s*\([^)]+\)\s*=>/);
      
      const originalHasMutations = mutationPatterns.some(p => p.test(originalContent));
      
      if (originalHasMutations && hasImmutablePatterns && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! State is now updated immutably using spread operators or setState callbacks.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && !stillHasMutations,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify mutations are removed.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'missing-dependency': {
      // Check for missing dependencies in useEffect
      // Accept multiple valid solutions: adding dependencies OR removing useEffect OR using refs
      const useEffectPattern = /useEffect\s*\(/;
      const hasUseEffect = useEffectPattern.test(fixedContent);
      
      if (!hasUseEffect) {
        // If useEffect was removed entirely, might be a valid fix
        return {
          isFixed: fixedContent !== originalContent,
          message: fixedContent !== originalContent 
            ? '✅ Code changed. Verify the fix is correct.' 
            : '❌ No changes detected.',
        };
      }
      
      // Check if dependency array is properly filled
      const dependencyArrayPattern = /useEffect\s*\([^}]+},\s*\[([^\]]*)\]\)/;
      const match = fixedContent.match(dependencyArrayPattern);
      
      if (!match) {
        // No dependency array found - might still be buggy
        return {
          isFixed: false,
          message: '❌ useEffect should have a dependency array. Add dependencies or use [] if none needed.',
        };
      }
      
      const deps = match[1].trim();
      const originalMatch = originalContent.match(dependencyArrayPattern);
      const originalDeps = originalMatch ? originalMatch[1].trim() : '';
      
      // If dependencies were added and they weren't empty before, likely fixed
      if (deps.length > 0 && deps !== originalDeps && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! useEffect now has proper dependencies.',
        };
      }
      
      // Empty deps [] might be correct if effect should only run once
      if (deps === '' && originalDeps === '' && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! useEffect dependency array is properly configured.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && deps.length > originalDeps.length,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify dependencies are added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'memory-leak': {
      // Check for memory leaks - event listeners, subscriptions, timers not cleaned up
      // Accept multiple solutions: cleanup functions, useRef for cleanup, or removing listeners
      const addEventListenerPattern = /addEventListener|subscribe|setInterval|setTimeout/;
      const removeEventListenerPattern = /removeEventListener|unsubscribe|clearInterval|clearTimeout/;
      const cleanupPattern = /return\s+\([^)]*\)\s*=>|return\s+\(\)\s*=>|return\s+\{[^}]*\}|return\s+function/;
      
      const hasListeners = addEventListenerPattern.test(fixedContent);
      const hasCleanup = cleanupPattern.test(fixedContent) || removeEventListenerPattern.test(fixedContent);
      const originalHasListeners = addEventListenerPattern.test(originalContent);
      const originalHasCleanup = cleanupPattern.test(originalContent) || removeEventListenerPattern.test(originalContent);
      
      // If listeners were added but cleanup wasn't, it's a bug
      if (hasListeners && !hasCleanup && originalHasListeners && !originalHasCleanup) {
        return {
          isFixed: false,
          message: '❌ Memory leak: Event listeners/timers need cleanup. Add return () => { cleanup } in useEffect.',
        };
      }
      
      // If cleanup was added, likely fixed
      if (hasListeners && hasCleanup && !originalHasCleanup && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Cleanup function added to prevent memory leaks.',
        };
      }
      
      // If listeners were removed entirely, might be a valid fix
      if (!hasListeners && originalHasListeners && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Memory leak sources removed.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && (hasCleanup || !hasListeners),
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify cleanup is added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'unmount-state-update': {
      // Check for state updates after component unmount
      // Accept multiple solutions: isMounted flag, cleanup in useEffect, or AbortController
      const asyncPattern = /async|await|\.then\(|fetch\(/;
      const isMountedPattern = /isMounted|mounted|aborted|abort/i;
      const cleanupPattern = /return\s+\([^)]*\)\s*=>|return\s+\(\)\s*=>|AbortController/i;
      
      const hasAsync = asyncPattern.test(fixedContent);
      const hasMountedCheck = isMountedPattern.test(fixedContent);
      const hasCleanup = cleanupPattern.test(fixedContent);
      const originalHasAsync = asyncPattern.test(originalContent);
      const originalHasMountedCheck = isMountedPattern.test(originalContent);
      
      // If async ops exist but no mount check, might be buggy
      if (hasAsync && !hasMountedCheck && !hasCleanup && originalHasAsync && !originalHasMountedCheck) {
        return {
          isFixed: false,
          message: '❌ Prevent state updates after unmount. Add isMounted check or cleanup in useEffect.',
        };
      }
      
      // If mount check or cleanup was added, likely fixed
      if (hasAsync && (hasMountedCheck || hasCleanup) && !originalHasMountedCheck && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! State updates are now guarded against unmounted components.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && (hasMountedCheck || hasCleanup),
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify unmount protection is added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'falsy-rendering': {
      // Check for falsy value rendering bug (using && with 0, '', false)
      // Accept multiple solutions: !== null check, Boolean(), > 0 check, or ?? operator
      const falsyAndPattern = /\w+\s*&&\s*<|count\s*&&|length\s*&&|value\s*&&/;
      const properCheckPattern = /!==\s*null|!==\s*undefined|>\s*0|Boolean\(|!= null|\?\?/;
      
      const hasFalsyPattern = falsyAndPattern.test(fixedContent);
      const hasProperCheck = properCheckPattern.test(fixedContent);
      const originalHasFalsy = falsyAndPattern.test(originalContent);
      
      // If falsy pattern exists without proper check, might be buggy
      if (hasFalsyPattern && !hasProperCheck && originalHasFalsy) {
        return {
          isFixed: false,
          message: '❌ Falsy value bug: Use !== null, > 0, Boolean(), or ?? to handle 0/empty string correctly.',
        };
      }
      
      // If proper check was added, likely fixed
      if (hasProperCheck && originalHasFalsy && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Proper null/undefined checks added to prevent falsy value rendering issues.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && hasProperCheck,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify falsy checks are added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'incorrect-prop-type': {
      // Check for incorrect prop types (e.g., string instead of function)
      // Accept multiple solutions: fix prop type, use proper function reference, or wrap in arrow function
      const stringPropPattern = /onClick\s*=\s*["']|onChange\s*=\s*["']|onSubmit\s*=\s*["']/;
      const functionPropPattern = /onClick\s*=\s*\{|onChange\s*=\s*\{|onSubmit\s*=\s*\{/;
      
      const hasStringProp = stringPropPattern.test(fixedContent);
      const hasFunctionProp = functionPropPattern.test(fixedContent);
      const originalHasStringProp = stringPropPattern.test(originalContent);
      
      // If string prop still exists, bug not fixed
      if (hasStringProp && originalHasStringProp) {
        return {
          isFixed: false,
          message: '❌ Incorrect prop type: Use function reference like onClick={handleClick} not onClick="handleClick".',
        };
      }
      
      // If function prop was added, likely fixed
      if (hasFunctionProp && originalHasStringProp && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Props now use correct function types.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && !hasStringProp,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify prop types are correct.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'race-condition': {
      // Check for race conditions in API calls
      // Accept multiple solutions: cancelled flag, AbortController, or request ID tracking
      const fetchPattern = /fetch\(|\.then\(|async|await/;
      const cancellationPattern = /cancelled|aborted|AbortController|requestId|latestRequest/i;
      const cleanupPattern = /return\s+\([^)]*\)\s*=>|return\s+\(\)\s*=>/;
      
      const hasFetch = fetchPattern.test(fixedContent);
      const hasCancellation = cancellationPattern.test(fixedContent);
      const hasCleanup = cleanupPattern.test(fixedContent);
      const originalHasFetch = fetchPattern.test(originalContent);
      const originalHasCancellation = cancellationPattern.test(originalContent);
      
      // If multiple fetches but no cancellation, might be buggy
      if (hasFetch && !hasCancellation && !hasCleanup && originalHasFetch && !originalHasCancellation) {
        const fetchCount = (fixedContent.match(/fetch\(/g) || []).length;
        if (fetchCount > 1) {
          return {
            isFixed: false,
            message: '❌ Race condition: Multiple API calls need cancellation. Add cancelled flag or AbortController.',
          };
        }
      }
      
      // If cancellation was added, likely fixed
      if (hasCancellation && originalHasFetch && !originalHasCancellation && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Race condition handled with cancellation logic.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && (hasCancellation || hasCleanup),
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify race condition handling is added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'missing-loading-state': {
      // Check for missing loading states
      // Accept multiple solutions: loading state variable, Suspense, or skeleton component
      const asyncPattern = /fetch\(|async|await|\.then\(/;
      const loadingPattern = /loading|isLoading|isPending|Suspense|skeleton/i;
      const nullCheckPattern = /if\s*\([^)]*null|if\s*\([^)]*undefined|if\s*\([^)]*!data|if\s*\([^)]*!response/;
      
      const hasAsync = asyncPattern.test(fixedContent);
      const hasLoading = loadingPattern.test(fixedContent) || nullCheckPattern.test(fixedContent);
      const originalHasAsync = asyncPattern.test(originalContent);
      const originalHasLoading = loadingPattern.test(originalContent) || nullCheckPattern.test(originalContent);
      
      // If async ops exist but no loading state, might be buggy
      if (hasAsync && !hasLoading && originalHasAsync && !originalHasLoading) {
        return {
          isFixed: false,
          message: '❌ Missing loading state: Add loading indicator or null check before rendering data.',
        };
      }
      
      // If loading state was added, likely fixed
      if (hasLoading && originalHasAsync && !originalHasLoading && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Loading state added to prevent rendering undefined data.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && hasLoading,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify loading state is added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'missing-validation': {
      // Check for missing input validation
      // Accept multiple solutions: validation functions, regex checks, or form libraries
      const submitPattern = /handleSubmit|onSubmit|submit\(/;
      const validationPattern = /validate|check|if\s*\([^)]*empty|if\s*\([^)]*!value|if\s*\([^)]*\.length|if\s*\([^)]*includes\(|regex|pattern/i;
      const errorPattern = /setError|error|Error\(/;
      
      const hasSubmit = submitPattern.test(fixedContent);
      const hasValidation = validationPattern.test(fixedContent) || errorPattern.test(fixedContent);
      const originalHasSubmit = submitPattern.test(originalContent);
      const originalHasValidation = validationPattern.test(originalContent) || errorPattern.test(originalContent);
      
      // If submit exists but no validation, might be buggy
      if (hasSubmit && !hasValidation && originalHasSubmit && !originalHasValidation) {
        return {
          isFixed: false,
          message: '❌ Missing validation: Add input validation before submit (check empty, format, length, etc.).',
        };
      }
      
      // If validation was added, likely fixed
      if (hasValidation && originalHasSubmit && !originalHasValidation && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Input validation added before form submission.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && hasValidation,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify validation is added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'missing-context-provider': {
      // Check for missing context provider or wrong context usage
      // Accept multiple solutions: add provider, add default value, or conditional check
      const useContextPattern = /useContext\(|context\./;
      const providerPattern = /\.Provider|Provider\s+value=/;
      const defaultCheckPattern = /if\s*\([^)]*!value|if\s*\([^)]*undefined|value\s*\?|defaultValue/i;
      
      const hasUseContext = useContextPattern.test(fixedContent);
      const hasProvider = providerPattern.test(fixedContent);
      const hasDefaultCheck = defaultCheckPattern.test(fixedContent);
      const originalHasUseContext = useContextPattern.test(originalContent);
      const originalHasProvider = providerPattern.test(originalContent);
      const originalHasDefaultCheck = defaultCheckPattern.test(originalContent);
      
      // If context used but no provider/check, might be buggy
      if (hasUseContext && !hasProvider && !hasDefaultCheck && originalHasUseContext && !originalHasProvider && !originalHasDefaultCheck) {
        return {
          isFixed: false,
          message: '❌ Missing context provider: Add <Context.Provider> or check if context value exists.',
        };
      }
      
      // If provider or check was added, likely fixed
      if ((hasProvider || hasDefaultCheck) && originalHasUseContext && !originalHasProvider && !originalHasDefaultCheck && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Context provider added or default value check implemented.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && (hasProvider || hasDefaultCheck),
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify context provider is added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'storage-quota': {
      // Check for localStorage/sessionStorage quota exceeded handling
      // Accept multiple solutions: try/catch, check quota, or use alternative storage
      const storagePattern = /localStorage|sessionStorage/;
      const tryCatchPattern = /try\s*\{|catch\s*\(/;
      const quotaCheckPattern = /QuotaExceeded|quota|catch.*quota/i;
      
      const hasStorage = storagePattern.test(fixedContent);
      const hasErrorHandling = tryCatchPattern.test(fixedContent) || quotaCheckPattern.test(fixedContent);
      const originalHasStorage = storagePattern.test(originalContent);
      const originalHasErrorHandling = tryCatchPattern.test(originalContent);
      
      // If storage used but no error handling, might be buggy
      if (hasStorage && !hasErrorHandling && originalHasStorage && !originalHasErrorHandling) {
        return {
          isFixed: false,
          message: '❌ Missing storage error handling: Wrap localStorage.setItem in try/catch to handle quota exceeded.',
        };
      }
      
      // If error handling was added, likely fixed
      if (hasErrorHandling && originalHasStorage && !originalHasErrorHandling && fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Bug fixed! Storage operations now handle quota exceeded errors.',
        };
      }
      
      return {
        isFixed: fixedContent !== originalContent && hasErrorHandling,
        message: fixedContent !== originalContent 
          ? '✅ Code changed. Verify error handling is added.' 
          : '❌ No changes detected.',
      };
    }
    
    case 'syntax':
    case 'logic':
    case 'type':
    case 'runtime-error': {
      // For these types, we check if the code has been meaningfully changed
      // and doesn't contain the bug description keywords
      const bugKeywords = brokenFile.bugDescription.toLowerCase().split(/\s+/);
      const fixedLower = fixedContent.toLowerCase();
      
      // Check if bug-indicating keywords are still present
      const stillHasBugKeywords = bugKeywords.some(keyword => {
        if (keyword.length < 4) return false; // Skip short words
        return fixedLower.includes(keyword) && (
          keyword.includes('undefined') ||
          keyword.includes('null') ||
          keyword.includes('error')
        );
      });
      
      if (stillHasBugKeywords && fixedContent === originalContent) {
        return {
          isFixed: false,
          message: '❌ Code unchanged. The bug has not been fixed.',
        };
      }
      
      // Basic check: if code changed and doesn't match exactly, assume fixed
      // (This is a fallback - specific bug types above are more reliable)
      if (fixedContent !== originalContent) {
        return {
          isFixed: true,
          message: '✅ Code has been modified. Deployment will verify if the fix works.',
        };
      }
      
      return {
        isFixed: false,
        message: '❌ No changes detected. The bug has not been fixed.',
      };
    }
    
    default: {
      // Default: use JSON validation if available, otherwise check if content changed
      if (jsonValidationResult !== null) {
        return {
          isFixed: jsonValidationResult.isValid,
          message: jsonValidationResult.message,
        };
      }
      
      // Fallback: check if content changed
      return {
        isFixed: fixedContent !== originalContent,
        message: fixedContent !== originalContent 
          ? '✅ Code has been changed. Verifying fix...' 
          : '❌ No changes detected.',
      };
    }
  }
}

