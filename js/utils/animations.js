// ============================================================================
// Animations & Microinteractions for SpeakUp
// ============================================================================

const Animations = {
    // Inicializar todas las animaciones
    init() {
        this.setupCardAnimations();
        this.setupButtonAnimations();
        this.setupScrollAnimations();
        this.setupConfetti();
    },

    // Animaciones para las cards
    setupCardAnimations() {
        const cards = document.querySelectorAll('.card');
        
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry, index) => {
                if (entry.isIntersecting) {
                    setTimeout(() => {
                        entry.target.style.opacity = '0';
                        entry.target.style.transform = 'translateY(20px)';
                        
                        requestAnimationFrame(() => {
                            entry.target.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
                            entry.target.style.opacity = '1';
                            entry.target.style.transform = 'translateY(0)';
                        });
                    }, index * 100);
                }
            });
        }, {
            threshold: 0.1
        });

        cards.forEach(card => observer.observe(card));
    },

    // Animaciones para botones
    setupButtonAnimations() {
        document.addEventListener('click', (e) => {
            const button = e.target.closest('.btn, .nav-btn, .emoji-btn');
            if (!button) return;

            // Efecto ripple
            const ripple = document.createElement('span');
            const rect = button.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height);
            const x = e.clientX - rect.left - size / 2;
            const y = e.clientY - rect.top - size / 2;

            ripple.style.cssText = `
                position: absolute;
                width: ${size}px;
                height: ${size}px;
                border-radius: 50%;
                background: rgba(255, 255, 255, 0.5);
                left: ${x}px;
                top: ${y}px;
                pointer-events: none;
                transform: scale(0);
                animation: ripple 0.6s ease-out;
            `;

            button.style.position = 'relative';
            button.style.overflow = 'hidden';
            button.appendChild(ripple);

            setTimeout(() => ripple.remove(), 600);
        });

        // Agregar estilos de animación ripple
        if (!document.getElementById('ripple-styles')) {
            const style = document.createElement('style');
            style.id = 'ripple-styles';
            style.textContent = `
                @keyframes ripple {
                    to {
                        transform: scale(4);
                        opacity: 0;
                    }
                }
            `;
            document.head.appendChild(style);
        }
    },

    // Animaciones al hacer scroll
    setupScrollAnimations() {
        const observerOptions = {
            threshold: 0.2,
            rootMargin: '0px 0px -50px 0px'
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('animate-in');
                }
            });
        }, observerOptions);

        // Observar elementos con clase .stat-card, .badge, etc.
        const animatedElements = document.querySelectorAll('.stat-card, .badge, .recording-item');
        animatedElements.forEach(el => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(20px)';
            observer.observe(el);
        });

        // Agregar estilos
        if (!document.getElementById('scroll-animation-styles')) {
            const style = document.createElement('style');
            style.id = 'scroll-animation-styles';
            style.textContent = `
                .animate-in {
                    animation: slideInUp 0.6s ease forwards;
                }
                
                @keyframes slideInUp {
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
            `;
            document.head.appendChild(style);
        }
    },

    // Confetti para celebraciones
    setupConfetti() {
        window.showConfetti = () => {
            const duration = 3000;
            const end = Date.now() + duration;

            const colors = ['#58cc02', '#1cb0f6', '#ff9600', '#ce82ff', '#ff6b9d'];

            (function frame() {
                confetti({
                    particleCount: 3,
                    angle: 60,
                    spread: 55,
                    origin: { x: 0 },
                    colors: colors
                });
                confetti({
                    particleCount: 3,
                    angle: 120,
                    spread: 55,
                    origin: { x: 1 },
                    colors: colors
                });

                if (Date.now() < end) {
                    requestAnimationFrame(frame);
                }
            }());
        };

        // Librería confetti simple
        window.confetti = window.confetti || function(options) {
            const defaults = {
                particleCount: 50,
                angle: 90,
                spread: 45,
                origin: { x: 0.5, y: 0.5 },
                colors: ['#58cc02', '#1cb0f6', '#ff9600']
            };
            
            const opts = { ...defaults, ...options };
            
            for (let i = 0; i < opts.particleCount; i++) {
                createParticle(opts);
            }
        };

        function createParticle(opts) {
            const particle = document.createElement('div');
            const angle = opts.angle + (Math.random() - 0.5) * opts.spread;
            const velocity = 5 + Math.random() * 5;
            const vx = Math.cos(angle * Math.PI / 180) * velocity;
            const vy = Math.sin(angle * Math.PI / 180) * velocity;
            
            particle.style.cssText = `
                position: fixed;
                width: 10px;
                height: 10px;
                background: ${opts.colors[Math.floor(Math.random() * opts.colors.length)]};
                left: ${opts.origin.x * 100}%;
                top: ${opts.origin.y * 100}%;
                border-radius: 50%;
                pointer-events: none;
                z-index: 10000;
            `;
            
            document.body.appendChild(particle);
            
            let x = 0, y = 0, rotation = 0;
            let vys = vy;
            
            function animate() {
                x += vx;
                y += vys;
                vys += 0.3; // gravedad
                rotation += 5;
                
                particle.style.transform = `translate(${x}px, ${y}px) rotate(${rotation}deg)`;
                particle.style.opacity = Math.max(0, 1 - y / 500);
                
                if (y < 500 && particle.style.opacity > 0) {
                    requestAnimationFrame(animate);
                } else {
                    particle.remove();
                }
            }
            
            requestAnimationFrame(animate);
        }
    },

    // Shake animation para errores
    shakeElement(element) {
        element.style.animation = 'shake 0.5s ease';
        setTimeout(() => {
            element.style.animation = '';
        }, 500);

        if (!document.getElementById('shake-styles')) {
            const style = document.createElement('style');
            style.id = 'shake-styles';
            style.textContent = `
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    10%, 30%, 50%, 70%, 90% { transform: translateX(-10px); }
                    20%, 40%, 60%, 80% { transform: translateX(10px); }
                }
            `;
            document.head.appendChild(style);
        }
    },

    // Bounce animation para elementos exitosos
    bounceElement(element) {
        element.style.animation = 'bounce 0.8s ease';
        setTimeout(() => {
            element.style.animation = '';
        }, 800);
    },

    // Pulsar un elemento
    pulseElement(element) {
        element.style.animation = 'pulse 1s ease infinite';
    },

    // Detener animación
    stopAnimation(element) {
        element.style.animation = '';
    }
};

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Animations.init());
} else {
    Animations.init();
}

// Exportar para uso en otros módulos
window.Animations = Animations;
