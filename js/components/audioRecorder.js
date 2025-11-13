class AudioRecorder {
    constructor() {
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.isRecording = false;
        this.isPaused = false;
        this.stream = null;
        this.audioContext = null;
        this.analyser = null;
        this.microphone = null;
        this.recordingStartTime = null;
        this.timerInterval = null;
    }

    async requestPermissions() {
        try {
            this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            return true;
        } catch (error) {
            console.error('Error al solicitar permisos de audio:', error);
            throw new Error('No se pudo acceder al micrófono. Por favor, verifica los permisos.');
        }
    }

    setupAudioContext() {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.analyser = this.audioContext.createAnalyser();
        this.microphone = this.audioContext.createMediaStreamSource(this.stream);
        this.microphone.connect(this.analyser);
        this.analyser.fftSize = 256;
    }

    async startRecording() {
        if (this.isRecording) return;
        
        try {
            if (!this.stream) {
                await this.requestPermissions();
            }

            this.audioChunks = [];
            this.mediaRecorder = new MediaRecorder(this.stream);
            
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            // Iniciar con timeslice para mejor compatibilidad con pause/resume
            this.mediaRecorder.start(100);
            this.isRecording = true;
            this.isPaused = false;
            this.recordingStartTime = Date.now();
            this.setupAudioContext();

            return true;
        } catch (error) {
            console.error('Error al iniciar la grabación:', error);
            throw error;
        }
    }

    pauseRecording() {
        if (!this.isRecording || !this.mediaRecorder) {
            console.warn('No hay grabación activa para pausar');
            return false;
        }
        
        try {
            if (this.mediaRecorder.state === 'recording') {
                this.mediaRecorder.pause();
                
                // Suspender AudioContext también
                if (this.audioContext && this.audioContext.state === 'running') {
                    this.audioContext.suspend().catch(err => console.warn('Error al suspender audioContext:', err));
                }
                
                this.isPaused = true;
                console.log('✅ Grabación pausada - Estado:', this.mediaRecorder.state);
                return true;
            } else {
                console.warn('MediaRecorder no está en estado "recording":', this.mediaRecorder.state);
                return false;
            }
        } catch (error) {
            console.error('Error al pausar:', error);
            return false;
        }
    }

    resumeRecording() {
        if (!this.isRecording || !this.mediaRecorder) {
            console.warn('No hay grabación activa para reanudar');
            return false;
        }
        
        try {
            if (this.mediaRecorder.state === 'paused') {
                this.mediaRecorder.resume();
                
                // Reanudar AudioContext también
                if (this.audioContext && this.audioContext.state === 'suspended') {
                    this.audioContext.resume().catch(err => console.warn('Error al reanudar audioContext:', err));
                }
                
                this.isPaused = false;
                console.log('✅ Grabación reanudada - Estado:', this.mediaRecorder.state);
                return true;
            } else {
                console.warn('MediaRecorder no está en estado "paused":', this.mediaRecorder.state);
                return false;
            }
        } catch (error) {
            console.error('Error al reanudar:', error);
            return false;
        }
    }
    
    isPausedState() {
        return this.isPaused;
    }
    
    getRecorderState() {
        return this.mediaRecorder ? this.mediaRecorder.state : 'inactive';
    }

    stopRecording() {
        return new Promise((resolve, reject) => {
            if (!this.isRecording || !this.mediaRecorder) {
                reject(new Error('No hay grabación activa'));
                return;
            }

            this.mediaRecorder.onstop = () => {
                const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
                const audioUrl = URL.createObjectURL(audioBlob);
                this.isRecording = false;
                this.isPaused = false;
                this.cleanupAudioContext();
                resolve({ audioBlob, audioUrl });
            };

            this.mediaRecorder.stop();
        });
    }

    cleanupAudioContext() {
        if (this.microphone) {
            this.microphone.disconnect();
            this.microphone = null;
        }
        if (this.analyser) {
            this.analyser.disconnect();
            this.analyser = null;
        }
        if (this.audioContext && this.audioContext.state !== 'closed') {
            this.audioContext.close();
            this.audioContext = null;
        }
    }

    getAnalyser() {
        return this.analyser;
    }

    isActive() {
        return this.isRecording;
    }

    cleanup() {
        this.cleanupAudioContext();
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }
    }
}

// Exportar la clase para su uso en otros archivos
window.AudioRecorder = AudioRecorder;