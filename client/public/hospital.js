// Hospital Client JavaScript
class HospitalClient {
  constructor() {
    this.socket = null;
    this.localStream = null;
    this.remoteStream = null;
    this.peerConnection = null;
    this.sessionId = null;
    this.callType = 'video';
    this.hospitalName = '';
    this.department = '';
    this.callStartTime = null;
    this.timerInterval = null;

    // WebRTC configuration
    this.rtcConfig = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };

    this.init();
  }

  init() {
    this.setupEventListeners();
    this.connectToServer();
  }

  connectToServer() {
    const serverUrl = window.location.hostname === 'localhost' 
      ? 'http://localhost:3001' 
      : window.location.origin;
    
    this.socket = io(serverUrl);

    this.socket.on('connect', () => {
      console.log('Connected to server');
      this.registerHospital();
    });

    this.socket.on('hospital:sessionCreated', (data) => {
      console.log('Session created:', data);
      this.sessionId = data.sessionId;
      this.showStatus(`Requesting ${data.language} interpreter...`, 'info');
    });

    this.socket.on('hospital:interpreterFound', async (data) => {
      console.log('Interpreter found:', data);
      this.showStatus('Interpreter found! Connecting...', 'success');
      document.getElementById('callDetails').textContent = `Interpreter: ${data.interpreterName}`;
      this.callType = data.callType;
      
      // Start local media
      await this.startLocalMedia();
      
      // Create WebRTC offer
      await this.createOffer();
      
      // Show call overlay
      this.showCallOverlay();
    });

    this.socket.on('hospital:noInterpreters', (data) => {
      console.log('No interpreters available');
      this.showStatus(data.message, 'error');
      this.hideCallOverlay();
    });

    this.socket.on('hospital:interpreterUnavailable', (data) => {
      console.log('Interpreter unavailable');
      this.showStatus(data.message, 'error');
      this.hideCallOverlay();
    });

    this.socket.on('webrtc:offer', async (data) => {
      console.log('Received WebRTC offer');
      await this.handleOffer(data.offer);
    });

    this.socket.on('webrtc:answer', async (data) => {
      console.log('Received WebRTC answer');
      await this.handleAnswer(data.answer);
    });

    this.socket.on('webrtc:ice-candidate', async (data) => {
      console.log('Received ICE candidate');
      await this.handleIceCandidate(data.candidate);
    });

    this.socket.on('call:ended', (data) => {
      console.log('Call ended');
      this.endCall();
      this.showStatus('Call ended by other party', 'info');
    });

    this.socket.on('disconnect', () => {
      console.log('Disconnected from server');
      this.showStatus('Connection lost. Please refresh the page.', 'error');
    });
  }

  setupEventListeners() {
    // Login form
    document.getElementById('hospitalLoginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleLogin();
    });

    // Interpreter request form
    document.getElementById('interpreterRequestForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.requestInterpreter();
    });

    // Logout button
    document.getElementById('logoutBtn').addEventListener('click', () => {
      this.handleLogout();
    });

    // End call button
    document.getElementById('endCallBtn').addEventListener('click', () => {
      this.endCall();
    });

    // Toggle video
    document.getElementById('toggleVideoBtn').addEventListener('click', () => {
      this.toggleVideo();
    });

    // Toggle audio
    document.getElementById('toggleAudioBtn').addEventListener('click', () => {
      this.toggleAudio();
    });
  }

  handleLogin() {
    this.hospitalName = document.getElementById('hospitalName').value;
    this.department = document.getElementById('department').value;

    document.getElementById('displayHospitalName').textContent = this.hospitalName;
    document.getElementById('displayDepartment').textContent = this.department;

    // Switch to dashboard
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('dashboardScreen').classList.add('active');

    // Load languages
    this.loadLanguages();
  }

  handleLogout() {
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
    }
    
    document.getElementById('dashboardScreen').classList.remove('active');
    document.getElementById('loginScreen').classList.add('active');
    
    // Reset form
    document.getElementById('hospitalLoginForm').reset();
  }

  async loadLanguages() {
    try {
      const response = await fetch('/api/languages');
      const data = await response.json();
      
      const select = document.getElementById('languageSelect');
      data.languages.forEach(lang => {
        const option = document.createElement('option');
        option.value = lang;
        option.textContent = lang;
        select.appendChild(option);
      });
    } catch (error) {
      console.error('Failed to load languages:', error);
      this.showStatus('Failed to load languages', 'error');
    }
  }

  registerHospital() {
    if (this.hospitalName && this.department) {
      this.socket.emit('hospital:register', {
        hospitalName: this.hospitalName,
        department: this.department
      });
    }
  }

  requestInterpreter() {
    const language = document.getElementById('languageSelect').value;
    const callType = document.querySelector('input[name="callType"]:checked').value;

    if (!language) {
      this.showStatus('Please select a language', 'error');
      return;
    }

    this.callType = callType;
    this.showStatus('Searching for interpreter...', 'info');

    this.socket.emit('hospital:requestInterpreter', {
      language,
      callType,
      hospitalName: this.hospitalName
    });
  }

  async startLocalMedia() {
    try {
      const constraints = {
        audio: true,
        video: this.callType === 'video'
      };

      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
      document.getElementById('localVideo').srcObject = this.localStream;
    } catch (error) {
      console.error('Failed to get local media:', error);
      this.showStatus('Failed to access camera/microphone', 'error');
    }
  }

  async createPeerConnection() {
    this.peerConnection = new RTCPeerConnection(this.rtcConfig);

    // Add local tracks
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        this.peerConnection.addTrack(track, this.localStream);
      });
    }

    // Handle remote stream
    this.peerConnection.ontrack = (event) => {
      console.log('Received remote track');
      this.remoteStream = event.streams[0];
      document.getElementById('remoteVideo').srcObject = this.remoteStream;
      document.getElementById('waitingIndicator').style.display = 'none';
      this.startCallTimer();
    };

    // Handle ICE candidates
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('webrtc:ice-candidate', {
          sessionId: this.sessionId,
          candidate: event.candidate,
          from: 'hospital'
        });
      }
    };

    this.peerConnection.onconnectionstatechange = () => {
      console.log('Connection state:', this.peerConnection.connectionState);
      if (this.peerConnection.connectionState === 'connected') {
        this.showStatus('Call connected!', 'success');
      } else if (this.peerConnection.connectionState === 'failed') {
        this.showStatus('Connection failed', 'error');
      }
    };
  }

  async createOffer() {
    await this.createPeerConnection();

    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);

    this.socket.emit('webrtc:offer', {
      sessionId: this.sessionId,
      offer: this.peerConnection.localDescription,
      from: 'hospital'
    });
  }

  async handleOffer(offer) {
    if (!this.peerConnection) {
      await this.createPeerConnection();
    }

    await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await this.peerConnection.createAnswer();
    await this.peerConnection.setLocalDescription(answer);

    this.socket.emit('webrtc:answer', {
      sessionId: this.sessionId,
      answer: this.peerConnection.localDescription,
      from: 'hospital'
    });
  }

  async handleAnswer(answer) {
    await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
  }

  async handleIceCandidate(candidate) {
    try {
      await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
      console.error('Error adding ICE candidate:', error);
    }
  }

  showCallOverlay() {
    document.getElementById('callOverlay').classList.add('active');
    
    // Hide video if audio-only call
    if (this.callType === 'audio') {
      document.getElementById('videoGrid').style.display = 'none';
    } else {
      document.getElementById('videoGrid').style.display = 'grid';
    }
  }

  hideCallOverlay() {
    document.getElementById('callOverlay').classList.remove('active');
  }

  endCall() {
    if (this.sessionId) {
      this.socket.emit('call:end', {
        sessionId: this.sessionId,
        endedBy: 'hospital'
      });
    }

    this.cleanupCall();
    this.hideCallOverlay();
    this.showStatus('Call ended', 'info');
  }

  cleanupCall() {
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    this.remoteStream = null;
    this.sessionId = null;
    this.stopCallTimer();

    // Reset UI
    document.getElementById('remoteVideo').srcObject = null;
    document.getElementById('localVideo').srcObject = null;
    document.getElementById('waitingIndicator').style.display = 'flex';
  }

  toggleVideo() {
    if (this.localStream) {
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        const btn = document.getElementById('toggleVideoBtn');
        btn.textContent = videoTrack.enabled ? '📹' : '📹❌';
      }
    }
  }

  toggleAudio() {
    if (this.localStream) {
      const audioTrack = this.localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        const btn = document.getElementById('toggleAudioBtn');
        btn.textContent = audioTrack.enabled ? '🎤' : '🎤❌';
      }
    }
  }

  startCallTimer() {
    this.callStartTime = Date.now();
    this.timerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - this.callStartTime) / 1000);
      const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
      const seconds = (elapsed % 60).toString().padStart(2, '0');
      document.getElementById('callTimer').textContent = `${minutes}:${seconds}`;
    }, 1000);
  }

  stopCallTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    document.getElementById('callTimer').textContent = '00:00';
  }

  showStatus(message, type = 'info') {
    const statusEl = document.getElementById('statusMessage');
    statusEl.textContent = message;
    statusEl.className = `status-message ${type}`;
    statusEl.style.display = 'block';

    setTimeout(() => {
      statusEl.style.display = 'none';
    }, 5000);
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.hospitalClient = new HospitalClient();
});
