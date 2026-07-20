// Interpreter Client JavaScript
class InterpreterClient {
  constructor() {
    this.socket = null;
    this.localStream = null;
    this.remoteStream = null;
    this.peerConnection = null;
    this.sessionId = null;
    this.callType = 'video';
    this.interpreterName = '';
    this.languages = [];
    this.status = 'available';
    this.incomingCallData = null;
    this.hospitalSocketId = null;
    this.callStartTime = null;
    this.timerInterval = null;
    this.callsToday = 0;
    this.totalMinutes = 0;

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
      this.registerInterpreter();
    });

    this.socket.on('interpreter:incomingCall', (data) => {
      console.log('Incoming call:', data);
      this.handleIncomingCall(data);
    });

    this.socket.on('interpreter:callAccepted', async (data) => {
      console.log('Call accepted, connecting:', data);
      this.hideIncomingCallOverlay();
      this.showCallOverlay();
      document.getElementById('callDetails').textContent = `Hospital: ${data.hospitalName}`;
      this.callType = data.callType;
      
      // Start local media
      await this.startLocalMedia();
      
      // Create WebRTC offer
      await this.createOffer();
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
    });

    this.socket.on('disconnect', () => {
      console.log('Disconnected from server');
    });
  }

  setupEventListeners() {
    // Login form
    document.getElementById('interpreterLoginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleLogin();
    });

    // Logout button
    document.getElementById('logoutBtn').addEventListener('click', () => {
      this.handleLogout();
    });

    // Toggle status button
    document.getElementById('toggleStatusBtn').addEventListener('click', () => {
      this.toggleStatus();
    });

    // Accept call button
    document.getElementById('acceptCallBtn').addEventListener('click', () => {
      this.acceptCall();
    });

    // Decline call button
    document.getElementById('declineCallBtn').addEventListener('click', () => {
      this.declineCall();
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
    this.interpreterName = document.getElementById('interpreterName').value;
    
    // Get selected languages
    const select = document.getElementById('languages');
    this.languages = Array.from(select.selectedOptions).map(opt => opt.value);

    if (this.languages.length === 0) {
      alert('Please select at least one language');
      return;
    }

    document.getElementById('displayInterpreterName').textContent = this.interpreterName;
    document.getElementById('languageCount').textContent = this.languages.length;

    // Switch to dashboard
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('dashboardScreen').classList.add('active');

    this.registerInterpreter();
  }

  handleLogout() {
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
    }
    
    document.getElementById('dashboardScreen').classList.remove('active');
    document.getElementById('loginScreen').classList.add('active');
    
    // Reset form
    document.getElementById('interpreterLoginForm').reset();
  }

  registerInterpreter() {
    if (this.interpreterName && this.languages.length > 0) {
      this.socket.emit('interpreter:register', {
        interpreterName: this.interpreterName,
        languages: this.languages,
        status: this.status
      });
    }
  }

  toggleStatus() {
    this.status = this.status === 'available' ? 'busy' : 'available';
    document.getElementById('statusBadge').textContent = this.status === 'available' ? 'Available' : 'Busy';
    document.getElementById('statusBadge').className = `status-badge ${this.status}`;
    document.getElementById('toggleStatusBtn').textContent = this.status === 'available' ? 'Set Busy' : 'Set Available';

    this.socket.emit('interpreter:setStatus', { status: this.status });
  }

  handleIncomingCall(data) {
    this.incomingCallData = data;
    this.hospitalSocketId = data.hospitalSocketId;

    // Update incoming call UI
    document.getElementById('incomingHospitalName').textContent = data.hospitalName;
    document.getElementById('incomingLanguage').textContent = data.language;
    document.getElementById('incomingCallType').textContent = data.callType === 'video' ? 'Video Call' : 'Audio Only';
    document.getElementById('incomingTimestamp').textContent = new Date(data.timestamp).toLocaleTimeString();

    // Show incoming call overlay
    this.showIncomingCallOverlay();

    // Play ringtone (simulated with visual for now)
    this.playRingtone();
  }

  showIncomingCallOverlay() {
    document.getElementById('incomingCallOverlay').classList.add('active');
  }

  hideIncomingCallOverlay() {
    document.getElementById('incomingCallOverlay').classList.remove('active');
    this.stopRingtone();
  }

  playRingtone() {
    // Visual ringing animation is handled by CSS
    // In production, you would add actual audio
    console.log('🔔 Ringing...');
  }

  stopRingtone() {
    console.log('🔕 Ring stopped');
  }

  acceptCall() {
    if (!this.incomingCallData) return;

    this.sessionId = this.incomingCallData.sessionId;
    this.callType = this.incomingCallData.callType;

    // Notify server that we accept the call
    this.socket.emit('interpreter:respondToCall', {
      sessionId: this.sessionId,
      accepted: true,
      interpreterId: this.socket.id,
      hospitalSocketId: this.hospitalSocketId
    });

    this.incomingCallData = null;
    this.hospitalSocketId = null;

    // Update stats
    this.callsToday++;
    document.getElementById('callsToday').textContent = this.callsToday;
  }

  declineCall() {
    if (!this.incomingCallData) return;

    // Notify server that we decline the call
    this.socket.emit('interpreter:respondToCall', {
      sessionId: this.incomingCallData.sessionId,
      accepted: false,
      interpreterId: this.socket.id,
      hospitalSocketId: this.hospitalSocketId
    });

    this.incomingCallData = null;
    this.hospitalSocketId = null;
    this.hideIncomingCallOverlay();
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
      alert('Failed to access camera/microphone. Please check permissions.');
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
          from: 'interpreter'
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
      from: 'interpreter'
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
      from: 'interpreter'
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
        endedBy: 'interpreter'
      });
    }

    // Calculate call duration
    if (this.callStartTime) {
      const duration = Math.floor((Date.now() - this.callStartTime) / 60000);
      this.totalMinutes += duration;
      document.getElementById('totalMinutes').textContent = this.totalMinutes;
      
      // Add to recent calls
      this.addToRecentCalls(duration);
    }

    this.cleanupCall();
    this.hideCallOverlay();
  }

  addToRecentCalls(duration) {
    const list = document.getElementById('recentCallsList');
    if (list.querySelector('.empty-state')) {
      list.innerHTML = '';
    }

    const callItem = document.createElement('div');
    callItem.className = 'recent-call-item';
    callItem.innerHTML = `
      <span>${this.incomingCallData?.hospitalName || 'Hospital'}</span>
      <span>${duration} min</span>
    `;
    list.insertBefore(callItem, list.firstChild);

    // Keep only last 10 calls
    while (list.children.length > 10) {
      list.removeChild(list.lastChild);
    }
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
    // Could implement toast notifications here
    console.log(`[${type}] ${message}`);
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.interpreterClient = new InterpreterClient();
});
