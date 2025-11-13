// Audio Visualizer Component (adaptado a clase)
class AudioVisualizer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
        this.analyser = null;
        this.dataArray = null;
        this.animationFrame = null;
        this.isRunning = false;
    }

    initialize(analyser) {
        this.analyser = analyser;
        if (!this.canvas || !this.ctx) return;
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
        this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        window.addEventListener('resize', () => {
            const r = this.canvas.getBoundingClientRect();
            this.canvas.width = r.width;
            this.canvas.height = r.height;
        });
    }

    start() {
        if (!this.analyser || !this.ctx || this.isRunning) return;
        this.isRunning = true;
        this.draw();
    }

    stop() {
        this.isRunning = false;
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
        if (this.ctx && this.canvas) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }

    draw() {
        if (!this.isRunning) return;
        this.animationFrame = requestAnimationFrame(() => this.draw());
        this.analyser.getByteFrequencyData(this.dataArray);

        const w = this.canvas.width;
        const h = this.canvas.height;

        this.ctx.fillStyle = 'rgb(249, 250, 251)';
        this.ctx.fillRect(0, 0, w, h);

        const bufferLength = this.dataArray.length;
        const barWidth = (w / bufferLength) * 2.5;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            const barHeight = (this.dataArray[i] / 255) * h;
            const hue = (i / bufferLength) * 220 + 180;
            this.ctx.fillStyle = `hsla(${hue}, 70%, 60%, 0.8)`;
            this.ctx.fillRect(x, h - barHeight, barWidth, barHeight);
            x += barWidth + 1;
        }

        const average = this.dataArray.reduce((a, b) => a + b, 0) / bufferLength;
        const levelBar = document.querySelector('.level-bar');
        if (levelBar) levelBar.style.width = `${(average / 255) * 100}%`;
    }
}

// Exponer la clase globalmente para compatibilidad con app.js
window.AudioVisualizer = AudioVisualizer;