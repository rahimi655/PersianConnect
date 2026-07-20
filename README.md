# PersianConnect - Enterprise Interpreting Platform

A complete WebRTC-based interpreting platform connecting hospitals with interpreters for real-time audio/video calls.

## Features

### Hospital Portal
- **Login**: Hospital staff log in with their hospital name and department
- **Language Selection**: Choose from 15+ supported languages
- **Call Type**: Select either Video or Audio-only interpretation
- **Find Interpreter**: One-click request that immediately opens the call overlay
- **Self View**: See yourself in the self-view window while waiting for interpreter
- **Call Controls**: Toggle audio/video during calls, end call anytime
- **Call Timer**: Track call duration

### Interpreter Portal
- **Login**: Interpreters register with their name and languages
- **Multi-language Support**: Select multiple languages you interpret
- **Status Management**: Set yourself as Available or Busy
- **Incoming Call Alerts**: Immediate ring notification when a call comes in
- **Accept/Decline**: Choose to accept or decline incoming calls
- **Call Dashboard**: View statistics (calls today, total minutes, recent calls)
- **Video/Audio Controls**: Full control during calls

## Technology Stack

- **Backend**: Node.js with Express and Socket.IO
- **Frontend**: Vanilla JavaScript with WebRTC
- **Real-time Communication**: Socket.IO for signaling
- **Video/Audio**: WebRTC for peer-to-peer media streaming
- **STUN Servers**: Google's public STUN servers for NAT traversal

## Project Structure

```
/workspace
├── server/                 # Backend server
│   ├── package.json
│   └── server.js          # Socket.IO + Express server
├── client/                # Frontend application
│   ├── package.json
│   ├── server.js          # Static file server
│   ├── public/
│   │   ├── hospital.html      # Hospital portal
│   │   ├── interpreter.html   # Interpreter portal
│   │   └── styles.css         # Shared styles
│   └── src/
│       ├── hospital.js        # Hospital client logic
│       └── interpreter.js     # Interpreter client logic
└── README.md
```

## Installation & Setup

### 1. Install Backend Dependencies

```bash
cd /workspace/server
npm install
```

### 2. Install Frontend Dependencies

```bash
cd /workspace/client
npm install
```

### 3. Start the Servers

**Terminal 1 - Backend Server:**
```bash
cd /workspace/server
npm start
# Server runs on http://localhost:3001
```

**Terminal 2 - Frontend Server:**
```bash
cd /workspace/client
npm start
# Frontend runs on http://localhost:3000
```

## Usage

### For Hospitals

1. Open http://localhost:3000/hospital.html
2. Enter your hospital name and select department
3. Click "Login"
4. Select the language you need
5. Choose Video or Audio call type
6. Click "Find Interpreter"
7. The call overlay opens automatically showing your self-view
8. Wait for an interpreter to accept the call
9. Once connected, you can see and hear the interpreter
10. Use controls to toggle audio/video or end the call

### For Interpreters

1. Open http://localhost:3000/interpreter.html
2. Enter your name
3. Select all languages you interpret (hold Ctrl/Cmd for multiple)
4. Click "Login & Go Online"
5. When a call comes in, you'll see a ringing overlay
6. Click "Accept Call" or "Decline"
7. If accepted, the call overlay opens with video feeds
8. Interpret the conversation
9. End the call when finished
10. View your statistics on the dashboard

## API Endpoints

### REST API
- `GET /api/languages` - List available languages
- `GET /api/health` - Health check

### Socket.IO Events

#### Hospital Events
- `hospital:register` - Register hospital session
- `hospital:requestInterpreter` - Request an interpreter
- `hospital:sessionCreated` - Session created confirmation
- `hospital:interpreterFound` - Interpreter found and connecting
- `hospital:noInterpreters` - No interpreters available
- `hospital:interpreterUnavailable` - Interpreter unavailable

#### Interpreter Events
- `interpreter:register` - Register interpreter with languages
- `interpreter:incomingCall` - Incoming call notification (rings!)
- `interpreter:respondToCall` - Accept or decline call
- `interpreter:callAccepted` - Call accepted, connect now
- `interpreter:setStatus` - Update availability status

#### WebRTC Signaling
- `webrtc:offer` - Send WebRTC offer
- `webrtc:answer` - Send WebRTC answer
- `webrtc:ice-candidate` - Exchange ICE candidates

#### Call Management
- `call:end` - End the call
- `call:ended` - Call ended notification

## Supported Languages

- Spanish
- French
- Mandarin
- Arabic
- Persian
- Russian
- German
- Italian
- Portuguese
- Japanese
- Korean
- Vietnamese
- Hindi
- Urdu

## Browser Requirements

- Chrome (recommended)
- Firefox
- Safari
- Edge

**Note**: WebRTC requires HTTPS in production. For local development, localhost works fine.

## Production Deployment

For production deployment:

1. Use a proper STUN/TURN server (e.g., coturn)
2. Enable HTTPS with valid SSL certificate
3. Configure CORS properly
4. Add authentication/authorization
5. Use environment variables for configuration
6. Consider using a managed WebSocket service for scaling

## License

MIT License
