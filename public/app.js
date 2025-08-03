// app.js

class VoiceInterface {
    constructor() {
        this.websocket = null;
        this.mediaRecorder = null;
        this.audioStream = null;
        this.audioContext = null;
        this.processor = null; // Keep a reference to the processor
        this.isRecording = false;
        this.isConnected = false;
        this.initializeElements();
        this.setupEventListeners();
        this.lastResponseTime = Date.now();
        this.noResponseTimeout = null;
    }

    initializeElements() {
        this.startButton = document.getElementById('startButton');
        this.stopButton = document.getElementById('stopButton');
        this.statusIndicator = document.getElementById('statusIndicator');
        this.statusText = document.getElementById('statusText');
        this.conversationArea = document.getElementById('conversationArea');
        this.audioVisualizer = document.getElementById('audioVisualizer');
        this.statusDot = this.statusIndicator.querySelector('.status-dot');
    }

    setupEventListeners() {
        this.startButton.addEventListener('click', () => this.startConversation());
        this.stopButton.addEventListener('click', () => this.stopConversation());
    }

    async startConversation() {
        try {
            await this.requestMicrophonePermission();
            await this.connectWebSocket();
            // Audio capture will now be started by the 'session_started' message
        } catch (error) {
            console.error('Error starting conversation:', error);
            this.showMessage('Error: ' + error.message, 'system');
            this.updateUI('disconnected');
        }
    }

    stopConversation() {
        this.stopAudioCapture();
        if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
            this.websocket.send(JSON.stringify({ type: 'end_session' }));
        }
        this.closeWebSocket();
        this.updateUI('disconnected');
        this.showMessage('Conversation ended', 'system');
    }

    async requestMicrophonePermission() {
        try {
            this.audioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: 16000,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
        } catch (error) {
            throw new Error('Microphone access denied. Please allow microphone access and try again.');
        }
    }

    async connectWebSocket() {
        return new Promise((resolve, reject) => {
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const wsUrl = `${protocol}//${window.location.host}`;

            this.websocket = new WebSocket(wsUrl);
            this.updateUI('connecting');

            this.websocket.onopen = () => {
                console.log('WebSocket connected');
                this.isConnected = true;
                this.websocket.send(JSON.stringify({ type: 'start_session' }));
                resolve();
            };

            this.websocket.onmessage = (event) => {
                this.handleWebSocketMessage(JSON.parse(event.data));
            };

            this.websocket.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.updateUI('disconnected');
                reject(new Error('Failed to connect to server'));
            };

            this.websocket.onclose = () => {
                console.log('WebSocket disconnected');
                this.isConnected = false;
                this.stopAudioCapture();
                this.updateUI('disconnected');
            };
        });
    }

    handleWebSocketMessage(data) {
        this.lastResponseTime = Date.now(); // Reset timeout on any message
        switch (data.type) {
            case 'session_started':
                this.showMessage('Connected! Start speaking...', 'system');
                this.startAudioCapture(); // Start capturing audio *after* session is confirmed
                this.updateUI('listening');
                break;
            case 'audio_response':
                this.playAudioResponse(data.audio);
                break;
            case 'transcript':
                this.updateUI('processing'); // Show that AI is thinking/responding
                this.showMessage(data.text, 'ai');
                break;
            case 'turn_complete':
                this.updateUI('listening'); // Go back to listening for the next turn
                this.showMessage('Your turn...', 'system');
                break;
            case 'error':
                console.error('Server error:', data.message);
                this.showMessage('Error: ' + data.message, 'system');
                this.updateUI('connected'); // Go back to a stable state
                break;
            case 'session_ended':
                this.updateUI('disconnected');
                break;
        }
    }

    async startAudioCapture() {
        if (!this.audioStream || this.audioContext) return;

        this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
            sampleRate: 16000
        });

        const source = this.audioContext.createMediaStreamSource(this.audioStream);
        this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

        this.processor.onaudioprocess = (event) => {
            if (!this.isRecording) return; // Controlled by UI states now

            const inputData = event.inputBuffer.getChannelData(0);

            // --- FIXED: Use RMS for robust silence detection ---
            let sum = 0.0;
            for (let i = 0; i < inputData.length; i++) {
                sum += inputData[i] * inputData[i];
            }
            const rms = Math.sqrt(sum / inputData.length);
            console.log(`Current RMS: ${rms.toFixed(4)}`);
            const silenceThreshold = 0.02; // Adjust if necessary

            if (rms > silenceThreshold) {
                
                const pcmData = new Int16Array(inputData.length);
                for (let i = 0; i < inputData.length; i++) {
                    const sample = Math.max(-1, Math.min(1, inputData[i]));
                    pcmData[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
                }
                const base64Data = btoa(String.fromCharCode(...new Uint8Array(pcmData.buffer)));

                if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
                    this.websocket.send(JSON.stringify({
                        type: 'audio_data',
                        audio: base64Data
                    }));
                }
            }
        };

        source.connect(this.processor);
        this.processor.connect(this.audioContext.destination);

        this.setupAudioVisualization(source);
    }

    setupAudioVisualization(source) {
        const analyser = this.audioContext.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        const bars = this.audioVisualizer.querySelectorAll('.bar');

        const animate = () => {
            if (!this.isConnected) {
                bars.forEach(bar => bar.style.height = '8px'); // Reset visualizer
                return;
            };

            analyser.getByteFrequencyData(dataArray);
            bars.forEach((bar, index) => {
                const barHeight = (dataArray[index * 8] / 255) * 32 + 8;
                bar.style.height = `${barHeight}px`;
            });

            requestAnimationFrame(animate);
        };
        animate();
    }

    stopAudioCapture() {
        this.isRecording = false;

        if (this.processor) {
            this.processor.disconnect();
            this.processor = null;
        }

        if (this.audioContext) {
            this.audioContext.close().catch(console.error);
            this.audioContext = null;
        }

        if (this.audioStream) {
            this.audioStream.getTracks().forEach(track => track.stop());
            this.audioStream = null;
        }

        if (this.noResponseTimeout) {
            clearInterval(this.noResponseTimeout);
            this.noResponseTimeout = null;
        }
    }

    closeWebSocket() {
        if (this.websocket) {
            this.websocket.close();
            this.websocket = null;
        }
        this.isConnected = false;
    }

    updateUI(state) {
        // Manage button visibility and state
        this.startButton.style.display = (state === 'disconnected') ? 'block' : 'none';
        this.stopButton.style.display = (state !== 'disconnected') ? 'block' : 'none';

        this.isRecording = (state === 'listening' || state === 'processing');

        switch (state) {
            case 'disconnected':
                this.statusDot.className = 'status-dot disconnected';
                this.statusText.textContent = 'Disconnected';
                break;
            case 'connecting':
                this.statusDot.className = 'status-dot connecting';
                this.statusText.textContent = 'Connecting...';
                break;
            case 'connected': // A state for connected but not actively listening
                this.statusDot.className = 'status-dot connected';
                this.statusText.textContent = 'Connected';
                break;
            case 'listening':
                this.statusDot.className = 'status-dot listening';
                this.statusText.textContent = 'Listening...';
                break;
            case 'processing':
                this.statusDot.className = 'status-dot processing';
                this.statusText.textContent = 'Processing...';
                break;
        }
    }

    showMessage(text, type) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}-message`;
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        messageDiv.appendChild(paragraph);
        this.conversationArea.appendChild(messageDiv);
        this.conversationArea.scrollTop = this.conversationArea.scrollHeight;
    }

    // playAudioResponse remains the same
    async playAudioResponse(base64Audio) {
        try {
            const audioData = atob(base64Audio);
            const audioBuffer = new ArrayBuffer(audioData.length);
            const audioArray = new Uint8Array(audioBuffer);

            for (let i = 0; i < audioData.length; i++) {
                audioArray[i] = audioData.charCodeAt(i);
            }

            const blob = new Blob([audioBuffer], { type: 'audio/wav' });
            const audioUrl = URL.createObjectURL(blob);
            const audio = new Audio(audioUrl);

            audio.onended = () => {
                URL.revokeObjectURL(audioUrl);
            };

            await audio.play();
        } catch (error) {
            console.error('Error playing audio response:', error);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new VoiceInterface();
});