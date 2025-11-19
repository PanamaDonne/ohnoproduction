# Production Incident Game

A terminal/retro-styled web game where you play as a developer fixing production incidents. Make decisions using git commands, AWS console actions, and Slack messages. Each decision affects your time remaining, downtime, and reputation scores.

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser to the URL shown in the terminal (usually `http://localhost:5173`)

### Build for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## How to Play

1. **Select a Scenario**: Choose from one of three production incident scenarios
2. **Make Decisions**: Click on actions (git commands, AWS actions, Slack messages) to respond to the incident
3. **Watch Your Metrics**: Monitor your time remaining, downtime, and reputation
4. **Fix the Issue**: Try to resolve the incident before time runs out or your reputation drops too low
5. **Get Scored**: Your final score is based on time remaining, downtime, and reputation

## Game Features

- **Terminal/Retro Styling**: Authentic command-line aesthetic with green text on black background
- **Multiple Scenarios**: Three different production incident scenarios to solve
- **Consequence System**: Every decision has consequences - make the right choices or things get worse
- **Scoring System**: Final score calculated from time, downtime, and reputation metrics
- **Real-time Timer**: Watch the clock countdown as you work under pressure

## Technologies Used

- React 18
- TypeScript
- Vite
- CSS3 (for retro terminal styling)

## Project Structure

```
src/
  components/     # React components
  context/        # Game state management
  data/           # Scenario definitions
  hooks/          # Custom React hooks
  styles/         # CSS styling
  types/          # TypeScript type definitions
  utils/          # Utility functions
```
