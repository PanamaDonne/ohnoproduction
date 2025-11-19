# Frontend Production Bugs Reference

## 1. Null/Undefined Access Error
**Symptom:** `TypeError: Cannot read property 'x' of undefined/null`
**Common Error:** White screen, app crashes
```tsx
// ❌ BUG
const user = fetchUser(); // returns null if not found
return <div>{user.name}</div>; // Crash!

// ✅ FIX
const user = fetchUser();
if (!user) return <div>Loading...</div>;
return <div>{user.name}</div>;

// Or with optional chaining:
return <div>{user?.name ?? 'Guest'}</div>;
```

---

## 2. Missing Event Handler
**Symptom:** Button/clickable element does nothing, no error
**Common Error:** `onClick={undefined}` or missing handler
```tsx
// ❌ BUG
<button onClick={undefined}>Submit</button>

// ✅ FIX
const handleSubmit = () => { /* ... */ };
<button onClick={handleSubmit}>Submit</button>

// Or inline:
<button onClick={() => handleSubmit()}>Submit</button>
```

---

## 3. Missing Array Key Prop
**Symptom:** React warnings, unpredictable rendering behavior
**Common Error:** Console warnings, wrong items rendering
```tsx
// ❌ BUG
{items.map(item => <div>{item.name}</div>)}

// ✅ FIX
{items.map(item => <div key={item.id}>{item.name}</div>)}
```

---

## 4. Infinite Re-render Loop
**Symptom:** Browser freezes, 100% CPU usage, tab crashes
**Common Error:** useEffect without proper dependencies
```tsx
// ❌ BUG
useEffect(() => {
  setCount(count + 1); // Triggers re-render, which triggers effect again
}, [count]);

// ✅ FIX
useEffect(() => {
  const timer = setInterval(() => {
    setCount(prev => prev + 1);
  }, 1000);
  return () => clearInterval(timer);
}, []); // Empty deps = run once
```

---

## 5. Async/Await in useEffect Missing Error Handling
**Symptom:** Silent failures, loading states never resolve
**Common Error:** Unhandled promise rejection
```tsx
// ❌ BUG
useEffect(() => {
  fetchData(); // No await, no error handling
}, []);

// ✅ FIX
useEffect(() => {
  const loadData = async () => {
    try {
      const data = await fetchData();
      setData(data);
    } catch (error) {
      console.error(error);
      setError('Failed to load data');
    }
  };
  loadData();
}, []);
```

---

## 6. Missing Dependency in useEffect
**Symptom:** Stale data, state not updating when it should
**Common Error:** Using outdated values
```tsx
// ❌ BUG
useEffect(() => {
  fetchUserData(userId); // userId changes but effect doesn't re-run
}, []); // Missing userId dependency

// ✅ FIX
useEffect(() => {
  fetchUserData(userId);
}, [userId]); // Re-run when userId changes
```

---

## 7. Memory Leak - Event Listeners Not Cleaned
**Symptom:** Performance degradation over time, memory usage grows
**Common Error:** Event listeners attached but never removed
```tsx
// ❌ BUG
useEffect(() => {
  window.addEventListener('resize', handleResize);
  // Missing cleanup - listener stays attached forever
}, []);

// ✅ FIX
useEffect(() => {
  window.addEventListener('resize', handleResize);
  return () => {
    window.removeEventListener('resize', handleResize);
  };
}, []);
```

---

## 8. State Update After Component Unmount
**Symptom:** React warnings: "Can't perform a React state update on an unmounted component"
**Common Error:** Setting state in async callback after unmount
```tsx
// ❌ BUG
useEffect(() => {
  fetchData().then(data => {
    setData(data); // Component might be unmounted by now
  });
}, []);

// ✅ FIX
useEffect(() => {
  let isMounted = true;
  fetchData().then(data => {
    if (isMounted) {
      setData(data);
    }
  });
  return () => { isMounted = false; };
}, []);
```

---

## 9. Conditional Rendering - Falsy Value Bug
**Symptom:** Component doesn't render when value is 0 or empty string
**Common Error:** Using `&&` with falsy values
```tsx
// ❌ BUG
{count && <div>Count: {count}</div>} // Doesn't show if count is 0

// ✅ FIX
{count !== null && <div>Count: {count}</div>}
// Or:
{count > 0 && <div>Count: {count}</div>}
// Or:
{Boolean(count) && <div>Count: {count}</div>}
```

---

## 10. Missing Default Props/Null Check Before Destructuring
**Symptom:** `TypeError: Cannot destructure property 'x' of undefined`
**Common Error:** Destructuring without null check
```tsx
// ❌ BUG
function UserProfile({ user }) {
  const { name, email } = user; // Crash if user is null/undefined
  return <div>{name}</div>;
}

// ✅ FIX
function UserProfile({ user }) {
  if (!user) return <div>Loading...</div>;
  const { name, email } = user;
  return <div>{name}</div>;
}

// Or with default props:
function UserProfile({ user = {} }) {
  const { name, email } = user;
  return <div>{name || 'Guest'}</div>;
}
```

---

## 11. Incorrect Type in Props
**Symptom:** Runtime errors, unexpected behavior
**Common Error:** Passing wrong type (e.g., string instead of function)
```tsx
// ❌ BUG
<Button onClick="handleClick" /> // String instead of function

// ✅ FIX
<Button onClick={handleClick} /> // Function reference
```

---

## 12. Race Condition in Multiple API Calls
**Symptom:** Wrong data displayed, state inconsistent
**Common Error:** Later responses overwrite earlier ones
```tsx
// ❌ BUG
useEffect(() => {
  fetchUser(1).then(setUser);
  fetchUser(2).then(setUser); // Might overwrite user 1
}, []);

// ✅ FIX
useEffect(() => {
  let cancelled = false;
  fetchUser(userId).then(data => {
    if (!cancelled) {
      setUser(data);
    }
  });
  return () => { cancelled = true; };
}, [userId]);
```

---

## 13. Missing Error Boundary
**Symptom:** Entire app crashes from single component error
**Common Error:** No error handling at component tree level
```tsx
// ❌ BUG
// No error boundary - any error crashes entire app

// ✅ FIX
class ErrorBoundary extends React.Component {
  state = { hasError: false };
  
  static getDerivedStateFromError(error) {
    return { hasError: true };
  }
  
  render() {
    if (this.state.hasError) {
      return <div>Something went wrong</div>;
    }
    return this.props.children;
  }
}

<ErrorBoundary>
  <App />
</ErrorBoundary>
```

---

## 14. Incorrect State Update - Object Mutation
**Symptom:** UI doesn't update, React doesn't detect changes
**Common Error:** Mutating state directly
```tsx
// ❌ BUG
const [user, setUser] = useState({ name: 'John' });
user.name = 'Jane'; // Mutation doesn't trigger re-render
setUser(user);

// ✅ FIX
setUser({ ...user, name: 'Jane' }); // New object reference
// Or:
setUser(prev => ({ ...prev, name: 'Jane' }));
```

---

## 15. Missing Loading State
**Symptom:** White screen, users think app is broken
**Common Error:** No loading indicator during async operations
```tsx
// ❌ BUG
const [data, setData] = useState(null);
useEffect(() => {
  fetchData().then(setData);
}, []);

return <div>{data.name}</div>; // Crash if data is null

// ✅ FIX
const [data, setData] = useState(null);
const [loading, setLoading] = useState(true);

useEffect(() => {
  fetchData().then(data => {
    setData(data);
    setLoading(false);
  });
}, []);

if (loading) return <div>Loading...</div>;
if (!data) return <div>No data</div>;
return <div>{data.name}</div>;
```

---

## 16. Infinite Loop in State Updates
**Symptom:** Browser freezes, React stack overflow
**Common Error:** Setting state in render
```tsx
// ❌ BUG
function Component() {
  const [count, setCount] = useState(0);
  setCount(count + 1); // Called during render - infinite loop!
  return <div>{count}</div>;
}

// ✅ FIX
function Component() {
  const [count, setCount] = useState(0);
  
  useEffect(() => {
    setCount(count + 1); // In effect, not render
  }, []); // Only once
  
  return <div>{count}</div>;
}
```

---

## 17. Missing Input Validation
**Symptom:** Form submits invalid data, API errors
**Common Error:** No validation before submit
```tsx
// ❌ BUG
const handleSubmit = () => {
  submitForm(email); // email might be empty/invalid
};

// ✅ FIX
const handleSubmit = () => {
  if (!email || !email.includes('@')) {
    setError('Invalid email');
    return;
  }
  submitForm(email);
};
```

---

## 18. CORS/API Endpoint Error Not Handled
**Symptom:** Network errors crash app, no user feedback
**Common Error:** No try/catch for API calls
```tsx
// ❌ BUG
const data = await fetch('/api/users'); // Might fail with CORS/404/etc
setUsers(data);

// ✅ FIX
try {
  const response = await fetch('/api/users');
  if (!response.ok) throw new Error('API error');
  const data = await response.json();
  setUsers(data);
} catch (error) {
  setError('Failed to load users');
  console.error(error);
}
```

---

## 19. Context Provider Missing/Wrong Scope
**Symptom:** `undefined` context values, components crash
**Common Error:** Using context outside provider or wrong provider
```tsx
// ❌ BUG
function Child() {
  const value = useContext(MyContext); // Undefined if provider missing
  return <div>{value.name}</div>; // Crash
}

// ✅ FIX
// Ensure provider exists:
<MyContext.Provider value={contextValue}>
  <Child />
</MyContext.Provider>

// And add default in Child:
const value = useContext(MyContext);
if (!value) return <div>Context not available</div>;
return <div>{value.name}</div>;
```

---

## 20. localStorage/sessionStorage Quota Exceeded
**Symptom:** Storage operations fail silently, data not saved
**Common Error:** Storing too much data
```tsx
// ❌ BUG
localStorage.setItem('hugeData', JSON.stringify(massiveObject)); // Might fail

// ✅ FIX
try {
  localStorage.setItem('hugeData', JSON.stringify(massiveObject));
} catch (error) {
  if (error.name === 'QuotaExceededError') {
    console.error('Storage quota exceeded');
    // Fallback: use indexedDB or clear old data
  }
}
```

---

## Summary Patterns:

1. **Null/Undefined Checks** - Always check before accessing properties
2. **Error Handling** - Wrap async operations in try/catch
3. **useEffect Cleanup** - Always return cleanup functions
4. **State Immutability** - Never mutate state directly
5. **Loading States** - Show feedback during async operations
6. **Dependency Arrays** - Include all dependencies in useEffect
7. **Event Handlers** - Ensure they're functions, not undefined
8. **Conditional Rendering** - Watch out for falsy values (0, '', false)
9. **Type Safety** - Verify prop types match expectations
10. **Memory Management** - Clean up listeners, timers, subscriptions

