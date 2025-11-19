import { Scenario } from '../types/game';
import bugsData from './bugs.json';

// Function to generate file content from bug example
function generateFileContent(bug: any): { content: string; language: 'tsx' | 'jsx' | 'typescript' | 'javascript' | 'css' | 'html'; bugLine?: number } {
  const { example, bugType } = bug;
  
  // Find the bug line by looking for the problematic code
  let bugLine = 1;
  let content = '';
  
  switch (bugType) {
    case 'undefined-variable':
      if (example.includes('for (const item of items)')) {
        content = `import React, { useState, useEffect } from 'react';

interface Product {
  id: number;
  name: string;
  price: number;
}

export function ProductList() {
  const [products, setProducts] = useState<Product[]>([]);
  
  useEffect(() => {
    fetch('/api/products')
      .then(res => res.json())
      .then(response => {
        const items = response.data.items;
        for (const item of items) {
          console.log(item.name);
        }
        setProducts(items);
      });
  }, []);
  
  return (
    <div>
      {products.map(product => (
        <div key={product.id}>{product.name}</div>
      ))}
    </div>
  );
}`;
        bugLine = 11; // Line with "for (const item of items)"
      } else if (example.includes('user.name')) {
        content = `import React, { useState, useEffect } from 'react';

interface User {
  name: string;
  email: string;
  avatar: string;
}

export function UserProfile({ userId }: { userId: string }) {
  const [user, setUser] = useState<User | null>(null);
  
  useEffect(() => {
    fetch(\`/api/users/\${userId}\`)
      .then(res => res.json())
      .then(userData => setUser(userData));
  }, [userId]);
  
  return (
    <div>
      <img src={user.avatar} alt={user.name} />
      <h1>{user.name}</h1>
      <p>{user.email}</p>
    </div>
  );
}`;
        bugLine = 15; // Line with "user.name"
      }
      break;
      
    case 'infinite-loop':
      content = `import React, { useState, useEffect } from 'react';

export function Counter() {
  const [count, setCount] = useState(0);
  
  useEffect(() => {
    setCount(count + 1);
  });
  
  return <div>Count: {count}</div>;
}`;
      bugLine = 7; // Line with useEffect missing dependency array
      break;
      
    case 'memory-leak':
      content = `import React, { useEffect } from 'react';

export function WindowResize() {
  useEffect(() => {
    const handleResize = () => {
      console.log(window.innerWidth);
    };
    window.addEventListener('resize', handleResize);
  }, []);
  
  return <div>Window width logged on resize</div>;
}`;
      bugLine = 7; // Line with addEventListener
      break;
      
    case 'async-error':
      content = `import React, { useState, useEffect } from 'react';

export function UserList() {
  const [users, setUsers] = useState([]);
  
  useEffect(() => {
    fetch('/api/users').then(handleUser);
  }, []);
  
  const handleUser = (response: Response) => {
    response.json().then(data => setUsers(data));
  };
  
  return <div>{users.length} users</div>;
}`;
      bugLine = 7; // Line with fetch without catch
      break;
      
    case 'runtime-error':
      if (example.includes('process.env')) {
        content = `import React from 'react';

export function ApiClient() {
  const apiUrl = process.env.API_URL;
  
  return <div>API: {apiUrl}</div>;
}`;
        bugLine = 4; // Line with process.env
      } else if (example.includes('window.innerWidth')) {
        content = `import React from 'react';

export function ScreenSize() {
  const width = window.innerWidth;
  
  return <div>Width: {width}px</div>;
}`;
        bugLine = 4; // Line with window.innerWidth
      } else if (example.includes('JSON.parse')) {
        content = `import React, { useState, useEffect } from 'react';

export function UserSettings() {
  const [settings, setSettings] = useState({});
  
  useEffect(() => {
    const data = JSON.parse(localStorage.getItem('user'));
    setSettings(data);
  }, []);
  
  return <div>Settings loaded</div>;
}`;
        bugLine = 6; // Line with JSON.parse
      }
      break;
      
    case 'missing-key':
      content = `import React from 'react';

export function TodoList({ todos }: { todos: Array<{ text: string }> }) {
  return (
    <ul>
      {todos.map((todo, index) => (
        <li key={Math.random()}>{todo.text}</li>
      ))}
    </ul>
  );
}`;
      bugLine = 6; // Line with key={Math.random()}
      break;
      
    case 'type':
      content = `import React, { useState, useEffect } from 'react';

interface User {
  id: number;
  name: string;
  age: number;
}

export function UserCard({ userId }: { userId: string }) {
  const [user, setUser] = useState<User | null>(null);
  
  useEffect(() => {
    fetch(\`/api/users/\${userId}\`)
      .then(res => res.json())
      .then(response => {
        const age: number = response.age;
        setUser({ id: response.id, name: response.name, age });
      });
  }, [userId]);
  
  return user ? <div>{user.name} is {user.age}</div> : null;
}`;
      bugLine = 14; // Line with type mismatch
      break;
      
    case 'missing-dependency':
      content = `import React, { useState, useEffect } from 'react';

export function ProductDetail({ productId }: { productId: string }) {
  const [product, setProduct] = useState(null);
  
  useEffect(() => {
    fetch(\`/api/products/\${productId}\`)
      .then(res => res.json())
      .then(data => setProduct(data));
  }, []);
  
  return product ? <div>{product.name}</div> : null;
}`;
      bugLine = 7; // Line with useEffect missing productId dependency
      break;
      
    case 'state-mutation':
      content = `import React, { useState } from 'react';

export function ShoppingCart() {
  const [items, setItems] = useState<string[]>([]);
  
  const addItem = (item: string) => {
    items.push(item);
    setItems(items);
  };
  
  return (
    <div>
      {items.map((item, i) => <div key={i}>{item}</div>)}
      <button onClick={() => addItem('New Item')}>Add</button>
    </div>
  );
}`;
      bugLine = 7; // Line with items.push
      break;
      
    case 'syntax':
      if (example.includes('import')) {
        content = `import React from 'react';
import Component from './Component';

export function App() {
  return <Component />;
}`;
        bugLine = 2; // Line with incorrect import
      } else if (example.includes('lodash')) {
        content = `import React from 'react';
import _ from 'lodash';

export function SearchBox({ onSearch }: { onSearch: (query: string) => void }) {
  const debounced = _.debounce(onSearch, 300);
  return <input onChange={(e) => debounced(e.target.value)} />;
}`;
        bugLine = 2; // Line with full lodash import
      }
      break;
      
    case 'unmount-state-update':
      content = `import React, { useState, useEffect } from 'react';

export function UserData({ userId }: { userId: string }) {
  const [data, setData] = useState(null);
  
  useEffect(() => {
    fetch(\`/api/users/\${userId}\`)
      .then(res => res.json())
      .then(userData => setData(userData));
  }, [userId]);
  
  return data ? <div>{data.name}</div> : null;
}`;
      bugLine = 7; // Line with setData without unmount check
      break;
      
    case 'logic':
      if (example.includes('.map')) {
        content = `import React from 'react';

export function NumberList({ numbers }: { numbers: number[] }) {
  return (
    <ul>
      {numbers.map(num => { num * 2 })}
    </ul>
  );
}`;
        bugLine = 5; // Line with map missing return
      } else if (example.includes('innerHTML')) {
        content = `import React, { useEffect } from 'react';

export function DynamicContent({ html }: { html: string }) {
  useEffect(() => {
    const element = document.getElementById('content');
    if (element) {
      element.innerHTML = html;
    }
  }, [html]);
  
  return <div id="content"></div>;
}`;
        bugLine = 6; // Line with innerHTML
      } else if (example.includes('Date.now()')) {
        content = `import React from 'react';

export function Timestamp() {
  const now = Date.now();
  return <div>Current time: {now}</div>;
}`;
        bugLine = 3; // Line with Date.now() in render
      }
      break;
      
    case 'race-condition':
      content = `import React, { useState, useEffect } from 'react';

export function DataLoader({ query }: { query: string }) {
  const [data, setData] = useState(null);
  
  useEffect(() => {
    fetch(\`/api/search?q=\${query}\`).then(r => r.json()).then(result => setData(result));
    fetch(\`/api/cache?q=\${query}\`).then(r => r.json()).then(result => setData(result));
  }, [query]);
  
  return data ? <div>{data.result}</div> : null;
}`;
      bugLine = 7; // Line with race condition
      break;
      
    case 'storage-quota':
      content = `import React, { useState, useEffect } from 'react';

export function Preferences() {
  const [theme, setTheme] = useState('light');
  
  useEffect(() => {
    localStorage.setItem('theme', theme);
  }, [theme]);
  
  const handleChange = (newTheme: string) => {
    localStorage.setItem('theme', newTheme);
    setTheme(newTheme);
  };
  
  return <button onClick={() => handleChange('dark')}>Toggle Theme</button>;
}`;
      bugLine = 6; // Line with localStorage without try/catch
      break;
      
    default:
      content = `import React from 'react';

export function Component() {
  // ${example}
  return <div>Fix the bug</div>;
}`;
  }
  
  const language: 'tsx' | 'jsx' | 'typescript' | 'javascript' = 
    content.includes('tsx') ? 'tsx' :
    content.includes('jsx') ? 'jsx' :
    content.includes('TypeScript') || content.includes('interface') || content.includes(': string') ? 'typescript' :
    'javascript';
  
  return { content, language, bugLine };
}

// Generate scenarios from bugs.json
function generateScenariosFromBugs(): Scenario[] {
  return bugsData.bugs.map((bug: any) => {
    const { content, language, bugLine } = generateFileContent(bug);
    const fileName = bug.bugType === 'undefined-variable' && bug.example.includes('items')
      ? 'ProductList.tsx'
      : bug.bugType === 'undefined-variable' && bug.example.includes('user')
      ? 'UserProfile.tsx'
      : bug.bugType === 'infinite-loop'
      ? 'Counter.tsx'
      : bug.bugType === 'memory-leak'
      ? 'WindowResize.tsx'
      : bug.bugType === 'async-error'
      ? 'UserList.tsx'
      : bug.bugType === 'runtime-error' && bug.example.includes('process.env')
      ? 'ApiClient.tsx'
      : bug.bugType === 'runtime-error' && bug.example.includes('window')
      ? 'ScreenSize.tsx'
      : bug.bugType === 'runtime-error' && bug.example.includes('JSON.parse')
      ? 'UserSettings.tsx'
      : bug.bugType === 'missing-key'
      ? 'TodoList.tsx'
      : bug.bugType === 'type'
      ? 'UserCard.tsx'
      : bug.bugType === 'missing-dependency'
      ? 'ProductDetail.tsx'
      : bug.bugType === 'state-mutation'
      ? 'ShoppingCart.tsx'
      : bug.bugType === 'syntax' && bug.example.includes('import')
      ? 'App.tsx'
      : bug.bugType === 'syntax' && bug.example.includes('lodash')
      ? 'SearchBox.tsx'
      : bug.bugType === 'unmount-state-update'
      ? 'UserData.tsx'
      : bug.bugType === 'logic' && bug.example.includes('.map')
      ? 'NumberList.tsx'
      : bug.bugType === 'logic' && bug.example.includes('innerHTML')
      ? 'DynamicContent.tsx'
      : bug.bugType === 'logic' && bug.example.includes('Date.now()')
      ? 'Timestamp.tsx'
      : bug.bugType === 'race-condition'
      ? 'DataLoader.tsx'
      : bug.bugType === 'storage-quota'
      ? 'Preferences.tsx'
      : 'Component.tsx';
    
    return {
      id: `bug-${bug.id}`,
      title: bug.title,
      description: `🚨 Bug in production! ${bug.cause}

Error: ${bug.title}
Your team is panicking. The CTO is asking what's wrong.
Find the bug, fix it, and deploy to production!`,
      brokenFile: {
        path: `src/components/${fileName}`,
        language: language as 'tsx' | 'jsx' | 'typescript' | 'javascript' | 'css' | 'html',
        content,
        bugDescription: bug.cause,
        bugLine,
        bugType: bug.bugType as any,
      },
      initialTime: 180, // 3 minutes
      initialDowntime: 3,
      initialReputation: 90,
      initialFlowChatMessages: [
        {
          id: `flowchat-init-${bug.id}`,
          user: 'QA Team',
          message: `🚨 Production error detected! ${bug.title}. Users are experiencing crashes.`,
          timestamp: Date.now(),
          requiresResponse: true,
          responseDeadline: Date.now() + 20000,
          unansweredConsequence: {
            reputationChange: -10,
            message: '⚠️ Team is waiting for an update.',
          },
        },
      ],
      pendingFlowChatMessages: [
        {
          triggerTime: 10,
          message: {
            user: 'QA Team',
            message: 'We\'re getting reports from users. Can you check the logs?',
            requiresResponse: true,
            responseDeadlineDuration: 15000,
            isCritical: true,
            unansweredConsequence: {
              reputationChange: -10,
              message: '⚠️ QA team needs a response.',
            },
          },
        },
        {
          triggerTime: 20,
          message: {
            user: 'CTO',
            message: `@here What's the status on the production error? Users are seeing: "${bug.title}". This is costing us money!`,
            requiresResponse: true,
            responseDeadlineDuration: 12000,
            isCritical: true,
            unansweredConsequence: {
              reputationChange: -20,
              message: '📞 CTO is calling you. You didn\'t respond in time.',
            },
          },
        },
        {
          triggerTime: 35,
          message: {
            user: 'Product Manager',
            message: 'Any updates? Users are still reporting issues.',
            requiresResponse: true,
            responseDeadlineDuration: 15000,
            isCritical: true,
            unansweredConsequence: {
              reputationChange: -8,
              message: '⚠️ Product Manager needs an update.',
            },
          },
        },
        {
          triggerTime: 50,
          message: {
            user: 'DevOps',
            message: 'Monitoring shows high error rates. Need an ETA on the fix.',
            requiresResponse: true,
            responseDeadlineDuration: 18000,
            isCritical: true,
            unansweredConsequence: {
              reputationChange: -12,
              message: '⚠️ DevOps team is waiting.',
            },
          },
        },
        {
          triggerTime: 70,
          message: {
            user: 'CTO',
            message: 'Status update NOW! This is urgent!',
            requiresResponse: true,
            responseDeadlineDuration: 10000,
            isCritical: true,
            unansweredConsequence: {
              reputationChange: -30,
              message: '📞 CTO is calling immediately.',
            },
          },
        },
        {
          triggerTime: 90,
          message: {
            user: 'Support Team',
            message: 'Customer complaints are increasing. What\'s the fix timeline?',
            requiresResponse: true,
            responseDeadlineDuration: 14000,
            isCritical: true,
            unansweredConsequence: {
              reputationChange: -10,
              message: '⚠️ Support team needs information.',
            },
          },
        },
        {
          triggerTime: 110,
          message: {
            user: 'QA Team',
            message: 'Still seeing errors in production. What\'s the ETA?',
            requiresResponse: true,
            responseDeadlineDuration: 12000,
            isCritical: true,
            unansweredConsequence: {
              reputationChange: -10,
              message: '⚠️ QA team needs updates.',
            },
          },
        },
        {
          triggerTime: 130,
          message: {
            user: 'Product Manager',
            message: 'We need a status update ASAP. This is affecting revenue.',
            requiresResponse: true,
            responseDeadlineDuration: 11000,
            isCritical: true,
            unansweredConsequence: {
              reputationChange: -15,
              message: '⚠️ Product Manager is escalating.',
            },
          },
        },
      ],
      pendingPersonalInterruptions: [
        {
          triggerTime: 8,
          interruption: {
            type: 'message',
            from: 'Friend',
            message: 'Hey, are you free tonight?',
            requiresResponse: true,
            responseDeadlineDuration: 40000,
            unansweredConsequence: {
              reputationChange: -3,
              message: '💬 Friend sent another message.',
            },
          },
        },
        {
          triggerTime: 18,
          interruption: {
            type: 'call',
            from: 'Mom',
            message: 'Can you call me back when you have a minute?',
            responseDeadlineDuration: 30000,
            endTime: 3000,
            unansweredConsequence: {
              reputationChange: -5,
              message: '📞 Mom left a voicemail.',
            },
          },
        },
        {
          triggerTime: 30,
          interruption: {
            type: 'message',
            from: 'Spouse',
            message: 'Can you pick up groceries on your way home?',
            requiresResponse: true,
            responseDeadlineDuration: 35000,
            unansweredConsequence: {
              reputationChange: -5,
              message: '💬 Spouse is waiting for a response.',
            },
          },
        },
        {
          triggerTime: 45,
          interruption: {
            type: 'call',
            from: 'Friend',
            message: 'Are you coming to the party tonight?',
            responseDeadlineDuration: 30000,
            endTime: 3000,
            unansweredConsequence: {
              reputationChange: -3,
              message: '📞 Friend left a voicemail.',
            },
          },
        },
        {
          triggerTime: 60,
          interruption: {
            type: 'message',
            from: 'Sibling',
            message: 'Can you help me with something? It\'s urgent.',
            requiresResponse: true,
            responseDeadlineDuration: 38000,
            unansweredConsequence: {
              reputationChange: -4,
              message: '💬 Sibling needs help.',
            },
          },
        },
        {
          triggerTime: 75,
          interruption: {
            type: 'call',
            from: 'Spouse',
            message: 'Where are you? I need to talk to you.',
            responseDeadlineDuration: 30000,
            endTime: 3000,
            unansweredConsequence: {
              reputationChange: -5,
              message: '📞 Spouse left a voicemail.',
            },
          },
        },
        {
          triggerTime: 90,
          interruption: {
            type: 'message',
            from: 'Mom',
            message: 'Did you remember to call grandma?',
            requiresResponse: true,
            responseDeadlineDuration: 42000,
            unansweredConsequence: {
              reputationChange: -3,
              message: '💬 Mom is waiting.',
            },
          },
        },
        {
          triggerTime: 105,
          interruption: {
            type: 'call',
            from: 'Spouse',
            message: 'This is important. Please answer.',
            responseDeadlineDuration: 30000,
            endTime: 3000,
            unansweredConsequence: {
              reputationChange: -5,
              message: '📞 Spouse left an urgent voicemail.',
            },
          },
        },
      ],
      decisions: [
        {
          id: `view-file-${bug.id}`,
          label: 'View the broken file',
          command: 'cat src/components/' + fileName,
          type: 'other',
          consequences: {
            timeChange: -5,
            downtimeChange: 0,
            reputationChange: 0,
            message: '',
          },
        },
        {
          id: `git-status-${bug.id}`,
          label: 'Check git status',
          command: 'git status',
          type: 'git',
          consequences: {
            timeChange: -2,
            downtimeChange: 0,
            reputationChange: 0,
            message: '',
          },
        },
        {
          id: `git-log-${bug.id}`,
          label: 'View git history',
          command: 'git log',
          type: 'git',
          consequences: {
            timeChange: -2,
            downtimeChange: 0,
            reputationChange: 0,
            message: '',
          },
        },
        {
          id: `git-add-${bug.id}`,
          label: 'Stage the fix',
          command: 'git add',
          type: 'git',
          consequences: {
            timeChange: -2,
            downtimeChange: 0,
            reputationChange: 0,
            message: '',
          },
        },
        {
          id: `git-commit-${bug.id}`,
          label: 'Commit the fix',
          command: 'git commit -m',
          type: 'git',
          consequences: {
            timeChange: -3,
            downtimeChange: 0,
            reputationChange: 0,
            message: '',
          },
        },
        {
          id: `git-push-${bug.id}`,
          label: 'Push to production',
          command: 'git push',
          type: 'git',
          consequences: {
            timeChange: 0,
            downtimeChange: 0,
            reputationChange: 0,
            message: '',
            isFixed: true,
          },
        },
      ],
    };
  });
}

export const scenarios: Scenario[] = [
  // Scenarios generated from bugs.json
  ...generateScenariosFromBugs(),
];
