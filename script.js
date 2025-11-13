// Funciones de inicialización
window.addEventListener('DOMContentLoaded', () => {
    loadUserData();
    renderTasks();
    setupNavigation();
    setupPracticeHandlers();
    setupHabitHandlers();
    setupFilterHandlers();
    setupSearchSuggestions();
    renderRecordingsHistory();
    initAudioVisualizer();
    
    // Verificar permisos de micrófono al inicio
    checkMicrophonePermissions();
});

function checkMicrophonePermissions() {
    navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
            stream.getTracks().forEach(track => track.stop());
            document.getElementById('recordBtn').disabled = false;
            document.getElementById('recordingStatus').textContent = 'Presiona el botón para comenzar a grabar';
        })
        .catch(err => {
            console.error('Error al verificar permisos de micrófono:', err);
            document.getElementById('recordingStatus').textContent = 'No se puede acceder al micrófono. Verifica los permisos.';
        });
}

// Event handlers para la grabación
function setupPracticeHandlers() {
    const recordBtn = document.getElementById('recordBtn');
    const playBtn = document.getElementById('playBtn');
    const retakeBtn = document.getElementById('retakeBtn');
    
    if (recordBtn) {
        recordBtn.addEventListener('click', toggleRecording);
    }
    if (playBtn) {
        playBtn.addEventListener('click', playRecording);
    }
    if (retakeBtn) {
        retakeBtn.addEventListener('click', retakeRecording);
    }
}

// Variables globales para la grabación
let mediaRecorder = null;
let recordingTimer = null;
let recordingSeconds = 0;
let recording = null;
let audioContext = null;
let audioStream = null;
let audioAnalyser = null;
let visualizerCanvas = null;
let visualizerContext = null;
let animationFrame = null;

// Funciones de grabación de audio
async function toggleRecording() {
    const recordBtn = document.getElementById('recordBtn');
    const statusText = document.getElementById('recordingStatus');
    const recordingControls = recordBtn.closest('.recording-controls');

    if (mediaRecorder && mediaRecorder.state === 'recording') {
        try {
            mediaRecorder.stop();
            recordBtn.classList.remove('recording');
            recordBtn.classList.remove('stop');
            recordBtn.textContent = '🎙';
            statusText.textContent = 'Grabación completada';
            recordingControls.classList.remove('recording-active');
            clearInterval(recordingTimer);
            
            if (animationFrame) {
                cancelAnimationFrame(animationFrame);
                animationFrame = null;
            }
            if (audioContext) {
                await audioContext.close();
                audioContext = null;
            }
            if (visualizerContext) {
                visualizerContext.clearRect(0, 0, visualizerCanvas.width, visualizerCanvas.height);
            }
        } catch (err) {
            console.error('Error al detener la grabación:', err);
            showToast('❌ Error al detener la grabación');
        }
    } else {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });

            await setupAudioContext(stream);
            
            const chunks = [];
            mediaRecorder = new MediaRecorder(stream, {
                mimeType: 'audio/webm'
            });

            mediaRecorder.ondataavailable = e => chunks.push(e.data);
            
            mediaRecorder.onstop = () => {
                recording = new Blob(chunks, { type: 'audio/webm' });
                document.getElementById('playbackSection').style.display = 'block';
                stream.getTracks().forEach(track => track.stop());
                showToast('✅ Grabación guardada');
            };

            mediaRecorder.start();
            recordBtn.classList.add('recording');
            recordBtn.classList.add('stop');
            recordBtn.textContent = '⏹';
            statusText.textContent = 'Grabando... Presiona para detener';
            recordingControls.classList.add('recording-active');

            recordingSeconds = 0;
            updateRecordingTimer();
            recordingTimer = setInterval(updateRecordingTimer, 1000);
        } catch (err) {
            console.error('Error al acceder al micrófono:', err);
            showToast('❌ No se puede acceder al micrófono. Verifica los permisos.');
            statusText.textContent = 'Error al acceder al micrófono. Verifica los permisos.';
        }
    }
}

function updateRecordingTimer() {
    recordingSeconds++;
    const minutes = Math.floor(recordingSeconds / 60);
    const seconds = recordingSeconds % 60;
    document.getElementById('recordingTimer').textContent = 
        `${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
}

function playRecording() {
    if (!recording) {
        showToast('❌ No hay grabación para reproducir');
        return;
    }
    const audio = new Audio(URL.createObjectURL(recording));
    audio.play();
    showToast('▶ Reproduciendo grabación');
}

function retakeRecording() {
    recording = null;
    document.getElementById('playbackSection').style.display = 'none';
    document.getElementById('recordingTimer').textContent = '00:00';
    document.getElementById('recordingStatus').textContent = 'Presiona el botón para comenzar a grabar';
    recordingSeconds = 0;
    showToast('🔄 Listo para una nueva grabación');
}

async function setupAudioContext(stream) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    audioStream = audioContext.createMediaStreamSource(stream);
    audioAnalyser = audioContext.createAnalyser();
    
    audioAnalyser.fftSize = 256;
    audioAnalyser.smoothingTimeConstant = 0.7;
    
    audioStream.connect(audioAnalyser);
    drawAudioVisualizer();
}

function initAudioVisualizer() {
    visualizerCanvas = document.getElementById('audioVisualizer');
    if (visualizerCanvas) {
        visualizerContext = visualizerCanvas.getContext('2d');
        const rect = visualizerCanvas.getBoundingClientRect();
        visualizerCanvas.width = rect.width;
        visualizerCanvas.height = rect.height;
    }
}

function drawAudioVisualizer() {
    if (!audioAnalyser || !visualizerCanvas || !visualizerContext) return;

    const bufferLength = audioAnalyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    audioAnalyser.getByteFrequencyData(dataArray);

    visualizerContext.fillStyle = 'rgb(249, 250, 251)';
    visualizerContext.fillRect(0, 0, visualizerCanvas.width, visualizerCanvas.height);

    const barWidth = (visualizerCanvas.width / bufferLength) * 2.5;
    let barHeight;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
        barHeight = (dataArray[i] / 255) * visualizerCanvas.height;
        const hue = (i / bufferLength) * 220 + 180;
        visualizerContext.fillStyle = `hsla(${hue}, 70%, 60%, 0.8)`;

        visualizerContext.fillRect(
            x,
            visualizerCanvas.height - barHeight,
            barWidth,
            barHeight
        );

        x += barWidth + 1;
    }

    const levelBar = document.querySelector('.level-bar');
    if (levelBar) {
        const average = dataArray.reduce((a, b) => a + b) / bufferLength;
        levelBar.style.width = `${(average / 255) * 100}%`;
    }

    animationFrame = requestAnimationFrame(drawAudioVisualizer);
}