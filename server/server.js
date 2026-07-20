const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Store active sessions and interpreters
const activeSessions = new Map(); // sessionId -> session data
const interpretersByLanguage = new Map(); // language -> Set of interpreter socket ids
const interpreterSocketMap = new Map(); // socket id -> interpreter info
const hospitalSocketMap = new Map(); // socket id -> hospital info

// Available languages
const availableLanguages = [
  'Spanish',
  'French',
  'Mandarin',
  'Arabic',
  'Persian',
  'Russian',
  'German',
  'Italian',
  'Portuguese',
  'Japanese',
  'Korean',
  'Vietnamese',
  'Hindi',
  'Urdu'
];

// REST API Routes
app.get('/api/languages', (req, res) => {
  res.json({ languages: availableLanguages });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Socket.IO Connection Handling
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Hospital registers
  socket.on('hospital:register', (data) => {
    const { hospitalName, department } = data;
    hospitalSocketMap.set(socket.id, { hospitalName, department });
    console.log(`Hospital registered: ${hospitalName} (${department})`);
  });

  // Interpreter registers with their languages
  socket.on('interpreter:register', (data) => {
    const { interpreterName, languages, status = 'available' } = data;
    
    interpreterSocketMap.set(socket.id, {
      interpreterName,
      languages,
      status,
      socketId: socket.id
    });

    // Add interpreter to each language group
    languages.forEach(lang => {
      if (!interpretersByLanguage.has(lang)) {
        interpretersByLanguage.set(lang, new Set());
      }
      interpretersByLanguage.get(lang).add(socket.id);
    });

    console.log(`Interpreter registered: ${interpreterName} for languages: ${languages.join(', ')}`);
    
    // Notify admin/dashboard that interpreter is online
    io.emit('interpreter:online', {
      interpreterName,
      languages,
      status
    });
  });

  // Hospital requests an interpreter
  socket.on('hospital:requestInterpreter', async (data) => {
    const { language, callType, hospitalName } = data;
    const sessionId = uuidv4();
    
    console.log(`Interpreter request: Language=${language}, Type=${callType}, Hospital=${hospitalName}`);

    // Create session
    const sessionData = {
      sessionId,
      language,
      callType,
      hospitalName,
      hospitalSocketId: socket.id,
      interpreterSocketId: null,
      status: 'waiting',
      createdAt: new Date().toISOString()
    };

    activeSessions.set(sessionId, sessionData);

    // Send session ID back to hospital
    socket.emit('hospital:sessionCreated', { sessionId, language, callType });

    // Find available interpreters for this language
    const interpreterIds = interpretersByLanguage.get(language);
    
    if (!interpreterIds || interpreterIds.size === 0) {
      socket.emit('hospital:noInterpreters', { 
        message: `No interpreters available for ${language} at this time.` 
      });
      return;
    }

    // Ring all interpreters for this language
    const interpreterPromises = [];
    
    interpreterIds.forEach(interpreterId => {
      const interpreterInfo = interpreterSocketMap.get(interpreterId);
      if (interpreterInfo && interpreterInfo.status === 'available') {
        // Send incoming call notification to interpreter
        io.to(interpreterId).emit('interpreter:incomingCall', {
          sessionId,
          language,
          callType,
          hospitalName,
          timestamp: new Date().toISOString()
        });
        
        interpreterPromises.push({
          interpreterId,
          promise: new Promise((resolve) => {
            // Wait for interpreter response (with timeout)
            const timeout = setTimeout(() => {
              resolve({ interpreterId, accepted: false, reason: 'timeout' });
            }, 30000); // 30 second timeout

            // Listen for interpreter response
            socket.once(`interpreter:response:${sessionId}:${interpreterId}`, (response) => {
              clearTimeout(timeout);
              resolve({ interpreterId, ...response });
            });
          })
        });
      }
    });

    // Wait for first interpreter to accept
    if (interpreterPromises.length > 0) {
      const racePromise = Promise.race(interpreterPromises.map(p => p.promise));
      
      try {
        const result = await racePromise;
        
        if (result.accepted) {
          // Connect hospital and interpreter
          const interpreterInfo = interpreterSocketMap.get(result.interpreterId);
          
          sessionData.interpreterSocketId = result.interpreterId;
          sessionData.interpreterName = interpreterInfo?.interpreterName;
          sessionData.status = 'connected';
          activeSessions.set(sessionId, sessionData);

          // Generate WebRTC offer will be handled by the first peer
          io.to(socket.id).emit('hospital:interpreterFound', {
            sessionId,
            interpreterName: interpreterInfo?.interpreterName,
            callType
          });

          io.to(result.interpreterId).emit('interpreter:callAccepted', {
            sessionId,
            hospitalName,
            callType
          });

          console.log(`Call connected: Session ${sessionId}, Hospital: ${hospitalName}, Interpreter: ${interpreterInfo?.interpreterName}`);
        } else {
          // Try next interpreter or notify hospital
          socket.emit('hospital:interpreterUnavailable', {
            message: 'No interpreter available at this moment. Please try again.'
          });
        }
      } catch (error) {
        console.error('Error connecting interpreter:', error);
        socket.emit('hospital:error', { message: 'Failed to connect interpreter' });
      }
    }
  });

  // Interpreter responds to incoming call
  socket.on('interpreter:respondToCall', (data) => {
    const { sessionId, accepted, interpreterId } = data;
    const hospitalSocket = io.sockets.sockets.get(data.hospitalSocketId);
    
    if (hospitalSocket) {
      hospitalSocket.emit(`interpreter:response:${sessionId}:${interpreterId}`, {
        accepted,
        interpreterId
      });
    }
  });

  // WebRTC Signaling - Offer
  socket.on('webrtc:offer', (data) => {
    const { sessionId, offer, from } = data;
    const targetSocketId = from === 'hospital' ? 
      activeSessions.get(sessionId)?.interpreterSocketId :
      activeSessions.get(sessionId)?.hospitalSocketId;
    
    if (targetSocketId) {
      io.to(targetSocketId).emit('webrtc:offer', { sessionId, offer, from });
    }
  });

  // WebRTC Signaling - Answer
  socket.on('webrtc:answer', (data) => {
    const { sessionId, answer, from } = data;
    const targetSocketId = from === 'hospital' ? 
      activeSessions.get(sessionId)?.interpreterSocketId :
      activeSessions.get(sessionId)?.hospitalSocketId;
    
    if (targetSocketId) {
      io.to(targetSocketId).emit('webrtc:answer', { sessionId, answer, from });
    }
  });

  // WebRTC Signaling - ICE Candidate
  socket.on('webrtc:ice-candidate', (data) => {
    const { sessionId, candidate, from } = data;
    const targetSocketId = from === 'hospital' ? 
      activeSessions.get(sessionId)?.interpreterSocketId :
      activeSessions.get(sessionId)?.hospitalSocketId;
    
    if (targetSocketId) {
      io.to(targetSocketId).emit('webrtc:ice-candidate', { sessionId, candidate, from });
    }
  });

  // End call
  socket.on('call:end', (data) => {
    const { sessionId, endedBy } = data;
    const session = activeSessions.get(sessionId);
    
    if (session) {
      // Notify other party
      const otherPartySocketId = endedBy === 'hospital' ? 
        session.interpreterSocketId : session.hospitalSocketId;
      
      if (otherPartySocketId) {
        io.to(otherPartySocketId).emit('call:ended', { sessionId, endedBy });
      }

      // Clean up session
      activeSessions.delete(sessionId);
      console.log(`Call ended: Session ${sessionId}`);
    }
  });

  // Interpreter sets status
  socket.on('interpreter:setStatus', (data) => {
    const { status } = data;
    const interpreterInfo = interpreterSocketMap.get(socket.id);
    
    if (interpreterInfo) {
      interpreterInfo.status = status;
      interpreterSocketMap.set(socket.id, interpreterInfo);
      
      io.emit('interpreter:statusUpdate', {
        interpreterId: socket.id,
        interpreterName: interpreterInfo.interpreterName,
        status
      });
    }
  });

  // Disconnect handling
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);

    // Remove from hospital map
    hospitalSocketMap.delete(socket.id);

    // Remove from interpreter maps
    const interpreterInfo = interpreterSocketMap.get(socket.id);
    if (interpreterInfo) {
      interpreterInfo.languages.forEach(lang => {
        const interpreters = interpretersByLanguage.get(lang);
        if (interpreters) {
          interpreters.delete(socket.id);
        }
      });
      interpreterSocketMap.delete(socket.id);
      
      io.emit('interpreter:offline', {
        interpreterId: socket.id,
        interpreterName: interpreterInfo.interpreterName
      });
    }

    // Clean up any active sessions
    activeSessions.forEach((session, sessionId) => {
      if (session.hospitalSocketId === socket.id || session.interpreterSocketId === socket.id) {
        const otherPartySocketId = session.hospitalSocketId === socket.id ?
          session.interpreterSocketId : session.hospitalSocketId;
        
        if (otherPartySocketId) {
          io.to(otherPartySocketId).emit('call:ended', { 
            sessionId, 
            endedBy: 'disconnected' 
          });
        }
        activeSessions.delete(sessionId);
      }
    });
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Available languages: ${availableLanguages.join(', ')}`);
});
