const app = {
    state: {
        userData: {
            tasksCompleted: 0,
            streak: 0,
            totalTime: 0, // minutos acumulados
            recordings: [],
            habit: null,
            lastActivity: null,
            // Preferencias y tareas generadas dinámicamente
            preferences: {
                categories: { introduccion: true, profesional: true, viajes: true, debate: true }
            },
            generatedTasks: [] // tareas generadas y persistidas
        },
        currentView: 'tasks',
        currentTask: null,
        // Audio
        recording: null, // { audioBlob, audioUrl }
        audioUrl: null,
        audioRecorder: null,
        audioVisualizer: null,
        audioPlayer: null, // Para controlar la reproducción
        // Pause state
        isPaused: false,
        elapsedMs: 0,
        // Timer
        startTime: null,
        timerInterval: null,
        // STT (Speech-to-Text)
        recognition: null,
        recognizing: false,
        recognitionSupported: false,
        recognitionSegments: [], // { text, confidence }
        transcript: '',
        // UI State
        rating: null,
        // PWA
        deferredPrompt: null,
        // Progression state
        progress: {
            completedTaskIds: [], // numbers
            queue: [],            // task ids shown en "inicio"
            difficultyIndex: 0    // pointer in difficulty ramp
        }
    },

    init() {
        const start = () => {
            // Register Service Worker for offline support
            if ('serviceWorker' in navigator) {
                try {
                    navigator.serviceWorker.register('./service-worker.js');
                } catch (e) {
                    console.warn('SW registration failed:', e);
                }
            }

            this.state.audioRecorder = new AudioRecorder();
            this.state.audioVisualizer = new AudioVisualizer('audioVisualizer');

            // STT support
            this.state.recognitionSupported = ('webkitSpeechRecognition' in window) || ('SpeechRecognition' in window);

            this.utils.loadUserData();
            this.views.tasks.render();
            this.utils.setupNavigation();
            this.utils.setupFilterHandlers();
            this.utils.setupSearchHandlers();
            this.utilsSetupOnce();
            this.views.history.render();

            this.utils.checkMicrophonePermissions();

            // A2HS (Add to Home Screen) prompt UX
            window.addEventListener('beforeinstallprompt', (e) => {
                e.preventDefault();
                app.state.deferredPrompt = e;
                app.utils.showInstallButton();
            });
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', start);
        } else {
            start();
        }
    },

    utils: {
        showInstallButton() {
            if (document.getElementById('installBtn')) return;
            const btn = document.createElement('button');
            btn.id = 'installBtn';
            btn.textContent = '📲 Instalar app';
            btn.setAttribute('aria-label', 'Instalar aplicación');
            Object.assign(btn.style, {
                position: 'fixed',
                right: '1rem',
                bottom: '1rem',
                zIndex: 1001,
                background: 'linear-gradient(135deg, #1cb0f6 0%, #1899d6 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '9999px',
                padding: '0.75rem 1.1rem',
                fontWeight: '800',
                boxShadow: '0 8px 20px rgba(28,176,246,0.35)'
            });
            btn.addEventListener('click', async () => {
                const prompt = app.state.deferredPrompt;
                if (!prompt) return;
                prompt.prompt();
                const { outcome } = await prompt.userChoice;
                if (outcome === 'accepted') {
                    app.utils.showToast('¡Gracias por instalar SpeakUp! 🎉', 'success');
                } else {
                    app.utils.showToast('Instalación cancelada', 'info');
                }
                app.state.deferredPrompt = null;
                btn.remove();
            });
            document.body.appendChild(btn);
        },
        // Storage
        loadUserData() {
            const saved = localStorage.getItem('speakUpData');
            if (saved) {
                app.state.userData = JSON.parse(saved);
                // Backfill progression defaults if missing
                if (!app.state.userData.progress) {
                    app.state.userData.progress = {
                        completedTaskIds: [],
                        queue: [],
                        difficultyIndex: 0
                    };
                }
                // Mirror to app.state for quick access
                app.state.progress = app.state.userData.progress;
                // Backfill preferences
                if (!app.state.userData.preferences) {
                    app.state.userData.preferences = { categories: { introduccion: true, profesional: true, viajes: true, debate: true } };
                }
                if (!Array.isArray(app.state.userData.generatedTasks)) {
                    app.state.userData.generatedTasks = [];
                }
                // Reinyectar tareas generadas al catálogo
                if (Array.isArray(app.state.userData.generatedTasks) && app.state.userData.generatedTasks.length) {
                    (app.state.userData.generatedTasks).forEach(t => {
                        if (!window.tasks.find(x => x.id === t.id)) window.tasks.push(t);
                    });
                }
                // Ensure queue initialized
                app.utils.ensureProgressQueue();
                app.utils.updateUI();
            } else {
                // Initialize defaults on first run
                app.state.userData.progress = {
                    completedTaskIds: [],
                    queue: [],
                    difficultyIndex: 0
                };
                app.state.userData.preferences = { categories: { introduccion: true, profesional: true, viajes: true, debate: true } };
                app.state.userData.generatedTasks = [];
                app.state.progress = app.state.userData.progress;
                app.utils.ensureProgressQueue();
                app.utils.saveUserData();
            }
        },
        saveUserData() {
            localStorage.setItem('speakUpData', JSON.stringify(app.state.userData));
            app.utils.updateUI();
        },
        // Progressive tasks logic
        difficultyRamp() {
            // Sequence to gently increase difficulty
            return ['easy', 'easy', 'medium', 'medium', 'hard', 'hard'];
        },
        currentTargetDifficulty() {
            const ramp = this.difficultyRamp();
            const idx = Math.min(app.state.progress.difficultyIndex || 0, ramp.length - 1);
            return ramp[idx];
        },
        ensureProgressQueue() {
            // Fill queue up to target size with uncompleted tasks, focusing on current difficulty
            const targetSize = 4;
            const completed = new Set(app.state.progress.completedTaskIds || []);
            const inQueue = new Set(app.state.progress.queue || []);
            let queue = Array.isArray(app.state.progress.queue) ? [...app.state.progress.queue] : [];

            // Remove tasks that no longer exist in data
            const validIds = new Set(window.tasks.map(t => t.id));
            queue = queue.filter(id => validIds.has(id) && !completed.has(id));

            const byDifficulty = (diff) => window.tasks.filter(t => t.difficulty === diff && !completed.has(t.id) && !queue.includes(t.id));
            const targetDiff = this.currentTargetDifficulty();
            const order = ['easy','medium','hard'];

            const tryFill = (diff) => {
                const pool = byDifficulty(diff);
                while (queue.length < targetSize && pool.length) {
                    const pick = pool.splice(Math.floor(Math.random()*pool.length), 1)[0];
                    queue.push(pick.id);
                }
            };

            // Prefer target difficulty, then adjacent ones
            tryFill(targetDiff);
            order.filter(d => d!==targetDiff).forEach(d => tryFill(d));

            // If still not enough, generate new tasks based on preferences
            while (queue.length < targetSize) {
                const gen = this.generateTask(this.currentTargetDifficulty());
                if (!gen) break;
                if (!window.tasks.find(t => t.id === gen.id)) window.tasks.push(gen);
                if (!app.state.userData.generatedTasks.find(t => t.id === gen.id)) app.state.userData.generatedTasks.push(gen);
                queue.push(gen.id);
            }

            app.state.progress.queue = queue.slice(0, targetSize);
            app.state.userData.progress = app.state.progress;
        },
                // Preferences UI and task generation
                getPreferredCategories() {
                    const cats = app.state.userData.preferences?.categories || { introduccion:true, profesional:true, viajes:true, debate:true };
                    return Object.entries(cats).filter(([,v]) => !!v).map(([k]) => k);
                },
                setupPreferencesHandlers() {
                    const chips = document.querySelectorAll('#prefChips .pref-chip');
                    const saveBtn = document.getElementById('savePrefBtn');
                    const genBtn = document.getElementById('generateNowBtn');
                    if (!chips.length || !saveBtn || !genBtn) return;

                    // Initialize chip states from saved prefs
                    const prefs = app.state.userData.preferences?.categories || {};
                    chips.forEach(ch => {
                        const key = ch.dataset.cat;
                        const on = prefs[key] !== false; // default true
                        ch.classList.toggle('active', !!on);
                    });

                    chips.forEach(ch => ch.addEventListener('click', () => {
                        ch.classList.toggle('active');
                    }));

                    saveBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        const selected = {};
                        document.querySelectorAll('#prefChips .pref-chip').forEach(ch => {
                            selected[ch.dataset.cat] = ch.classList.contains('active');
                        });
                        app.state.userData.preferences = { categories: selected };
                        // Rebuild queue according to new prefs
                        app.utils.ensureProgressQueue();
                        app.utils.saveUserData();
                        app.utils.showToast('Preferencias guardadas ✅','success');
                        // Refresh tasks view if visible
                        if (app.state.currentView === 'tasks') app.views.tasks.render();
                    });

                    genBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        // Generate a few new tasks now
                        for (let i=0; i<2; i++) {
                            const gen = app.utils.generateTask(app.utils.currentTargetDifficulty());
                            if (gen) {
                                if (!window.tasks.find(t => t.id === gen.id)) window.tasks.push(gen);
                                app.state.userData.generatedTasks.push(gen);
                            }
                        }
                        app.utils.ensureProgressQueue();
                        app.utils.saveUserData();
                        app.utils.showToast('Nuevas tareas generadas ✨','info');
                        if (app.state.currentView === 'tasks') app.views.tasks.render();
                    });
                },
                // Very lightweight task generator using templates
                generateTask(difficulty) {
                    const cats = this.getPreferredCategories();
                    if (!cats.length) return null;
                    const pick = (arr) => arr[Math.floor(Math.random()*arr.length)];
                    const cat = pick(cats);
                    const id = Number(String(Date.now()) + Math.floor(Math.random()*1000));
                    const level = difficulty === 'easy' ? 'A1-A2' : difficulty === 'medium' ? 'B1-B2' : 'C1-C2';

                    // Templates per category
                    const templates = {
                        introduccion: () => {
                            const topics = [
                                { title:'Presentación temática: Pasatiempos', desc:'Habla de tus pasatiempos y por qué te gustan.' },
                                { title:'Mi ciudad y cultura', desc:'Describe tu ciudad, costumbres y lugares favoritos.' },
                                { title:'Mi rutina diaria', desc:'Cuenta tu rutina y qué mejorarías para practicar inglés.' }
                            ];
                            const t = pick(topics);
                            return {
                                id, title: t.title, description: t.desc,
                                expressions: [
                                    { phrase: "I usually [activity] after [time]", example:"I usually read after dinner.", context:"Rutina" },
                                    { phrase: "One thing I really enjoy is [activity]", example:"One thing I really enjoy is hiking.", context:"Gustos" },
                                    { phrase: "I started [activity] because [reason]", example:"I started running because it helps me relax.", context:"Motivo" }
                                ],
                                questions: ["¿Qué haces en tu tiempo libre?","¿Qué te motiva a seguir practicando?"],
                                vocabulary: { hobbies:["reading","traveling","cooking","sports","music"] },
                                difficulty, level, category: "Introducción"
                            };
                        },
                        profesional: () => {
                            const topics = [
                                { title:'Elevator Pitch', desc:'Presenta quién eres y tu propuesta de valor en 60-90s.' },
                                { title:'Proyecto reciente', desc:'Explica un proyecto reciente y tu impacto.' },
                                { title:'Reunión con cliente', desc:'Simula explicar un plan a un cliente.' }
                            ];
                            const t = pick(topics);
                            return {
                                id, title: t.title, description: t.desc,
                                expressions: [
                                    { phrase: "My role involved [responsibility]", example:"My role involved coordinating the team.", context:"Responsabilidades" },
                                    { phrase: "The outcome was [result]", example:"The outcome was a 20% increase in efficiency.", context:"Resultados" },
                                    { phrase: "I collaborated with [team/stakeholders]", example:"I collaborated with designers and QA.", context:"Colaboración" }
                                ],
                                questions: ["¿Cuál fue tu mayor reto?","¿Cómo medirías el éxito?"],
                                vocabulary: { skills:["leadership","communication","teamwork","innovative","efficient"] },
                                difficulty, level, category: "Profesional"
                            };
                        },
                        viajes: () => {
                            const topics = [
                                { title:'Reservar hotel', desc:'Practica preguntas y solicitudes para reservar un hotel.' },
                                { title:'Pedir direcciones', desc:'Pregunta y da direcciones claras en la calle.' },
                                { title:'Aeropuerto y equipaje', desc:'Resuelve situaciones en el aeropuerto.' }
                            ];
                            const t = pick(topics);
                            return {
                                id, title: t.title, description: t.desc,
                                expressions: [
                                    { phrase: "Could I book a room for [n] nights?", example:"Could I book a room for two nights?", context:"Reserva" },
                                    { phrase: "How do I get to [place]?", example:"How do I get to the museum?", context:"Direcciones" },
                                    { phrase: "Is there a bus/train to [destination]?", example:"Is there a bus to downtown?", context:"Transporte" }
                                ],
                                questions: ["¿Qué pedirías si algo sale mal?","¿Cómo confirmarías detalles?"],
                                vocabulary: { travel:["ticket","platform","luggage","reservation","map"] },
                                difficulty, level, category: "Viajes"
                            };
                        },
                        debate: () => {
                            const topics = [
                                { title:'Redes sociales', desc:'Discute beneficios y riesgos de las redes sociales.' },
                                { title:'Trabajo remoto', desc:'Argumenta a favor o en contra del trabajo remoto.' },
                                { title:'Tecnología y educación', desc:'Opina sobre el impacto de la tecnología en la educación.' }
                            ];
                            const t = pick(topics);
                            return {
                                id, title: t.title, description: t.desc,
                                expressions: [
                                    { phrase: "On the one hand, [point]", example:"On the one hand, it improves access.", context:"Contraste" },
                                    { phrase: "Nevertheless, we should consider [risk]", example:"Nevertheless, we should consider privacy.", context:"Riesgos" },
                                    { phrase: "In the long run, [prediction]", example:"In the long run, it could reduce costs.", context:"Proyección" }
                                ],
                                questions: ["¿Qué evidencia usarías?","¿Qué contraargumento anticipas?"],
                                vocabulary: { debate:["however","therefore","furthermore","consequently","nevertheless"] },
                                difficulty, level, category: "Debate"
                            };
                        }
                    };

                    const maker = templates[cat] || templates.introduccion;
                    return maker();
                },
        onTaskCompletedProgress(taskId) {
            const progress = app.state.progress;
            if (!progress.completedTaskIds.includes(taskId)) {
                progress.completedTaskIds.push(taskId);
            }
            // Remove from queue if present
            progress.queue = (progress.queue || []).filter(id => id !== taskId);

            // Increase difficulty every 2 completions until ramp end
            const ramp = this.difficultyRamp();
            const compCount = (progress.completedTaskIds || []).length;
            if (compCount % 2 === 0 && progress.difficultyIndex < ramp.length - 1) {
                progress.difficultyIndex += 1;
            }

            // Add a replacement task
            this.ensureProgressQueue();

            // Persist
            app.state.userData.progress = progress;
            app.state.progress = progress;
            this.saveUserData();
        },
        updateUI() {
            document.getElementById('streakCount').textContent = app.state.userData.streak;
            document.getElementById('totalTasks').textContent = app.state.userData.tasksCompleted;
            document.getElementById('totalStreak').textContent = app.state.userData.streak;
            document.getElementById('totalTime').textContent = app.state.userData.totalTime;
            document.getElementById('totalRecordings').textContent = app.state.userData.recordings.length;

            const streakProgress = (app.state.userData.streak / 7) * 100;
            document.getElementById('streakGoal').textContent = `${app.state.userData.streak}/7`;
            document.getElementById('streakProgress').style.width = `${streakProgress}%`;
        },

        // Nav
        setupNavigation() {
            if (this.navigationSetup) return; // Evitar duplicados
            this.navigationSetup = true;
            
            let isNavigating = false;
            
            document.querySelectorAll('.nav-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    
                    // Prevenir clics múltiples
                    if (isNavigating) return;
                    isNavigating = true;
                    
                    const view = btn.dataset.view;
                    
                    // No hacer nada si ya está activo
                    if (btn.classList.contains('active')) {
                        isNavigating = false;
                        return;
                    }
                    
                    document.querySelectorAll('.nav-btn').forEach(b => {
                        b.classList.remove('active');
                        b.removeAttribute('aria-current');
                    });
                    btn.classList.add('active');
                    btn.setAttribute('aria-current', 'page');
                    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
                    document.getElementById(`${view}-view`).classList.add('active');
                    if (view === 'history') app.views.history.render();
                    if (view === 'tasks') app.views.tasks.render();
                    app.state.currentView = view;
                    
                    // Resetear flag después de un breve delay
                    setTimeout(() => {
                        isNavigating = false;
                    }, 300);
                });
            });
        },

        // Filters
        setupFilterHandlers() {
            if (this.filterHandlersSetup) return; // Evitar duplicados
            this.filterHandlersSetup = true;
            
            document.querySelectorAll('.filter-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    window.currentFilter = btn.dataset.filter;
                    app.views.tasks.render();
                }, { passive: false });
            });
        },

        // Search with suggestions
        setupSearchHandlers() {
            if (this.searchHandlersSetup) return; // Evitar duplicados
            this.searchHandlersSetup = true;
            
            const searchInput = document.getElementById('searchInput');
            const suggestions = document.getElementById('searchSuggestions');

            const renderSuggestions = (items) => {
                if (!items.length) {
                    suggestions.innerHTML = '';
                    suggestions.classList.remove('active');
                    return;
                }
                suggestions.innerHTML = items.slice(0, 5).map(task => `
                    <div class="suggestion-item" data-task-id="${task.id}">
                        <span class="suggestion-icon">🔍</span>
                        <div class="suggestion-content">
                            <div class="suggestion-title">${app.utils.highlight(task.title, searchInput.value)}</div>
                            <div class="suggestion-subtitle">${app.utils.highlight(task.category, searchInput.value)}</div>
                        </div>
                        <span class="suggestion-category">${task.level}</span>
                    </div>
                `).join('');
                suggestions.classList.add('active');
            };

            const update = () => {
                const term = searchInput.value.trim().toLowerCase();
                if (!term) {
                    suggestions.innerHTML = '';
                    suggestions.classList.remove('active');
                    app.views.tasks.render();
                    return;
                }
                const matches = window.tasks.filter(t =>
                    t.title.toLowerCase().includes(term) ||
                    t.description.toLowerCase().includes(term) ||
                    t.category.toLowerCase().includes(term)
                );
                renderSuggestions(matches);
                app.views.tasks.render();
            };

            searchInput.addEventListener('input', update);
            searchInput.addEventListener('focus', update);
            document.addEventListener('click', (e) => {
                if (!suggestions.contains(e.target) && e.target !== searchInput) {
                    suggestions.classList.remove('active');
                }
            });
            suggestions.addEventListener('click', (e) => {
                const item = e.target.closest('.suggestion-item');
                if (!item) return;
                const taskId = Number(item.dataset.taskId);
                suggestions.classList.remove('active');
                searchInput.blur();
                app.views.practice.startTask(taskId);
            });
        },
        highlight(text, term) {
            if (!term) return text;
            const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return text.replace(new RegExp(`(${esc})`, 'ig'), '<span class="suggestion-match">$1</span>');
        },

        // Microphone permissions
        checkMicrophonePermissions() {
            navigator.mediaDevices.getUserMedia({ audio: true })
                .then(stream => {
                    stream.getTracks().forEach(track => track.stop());
                    const btn = document.getElementById('recordBtn');
                    if (btn) btn.disabled = false;
                    document.getElementById('recordingStatus').textContent = 'Presiona el botón para comenzar a grabar';
                })
                .catch(err => {
                    console.error('Error al verificar permisos de micrófono:', err);
                    document.getElementById('recordingStatus').textContent = 'No se puede acceder al micrófono. Verifica los permisos.';
                    app.utils.showToast('No se puede acceder al micrófono. Verifica los permisos.', 'error');
                });
        },

        // Feedback visual
        showToast(message, type = 'info') {
            const toast = document.getElementById('toast');
            toast.textContent = message;
            toast.className = `toast show ${type}`;
            
            // Añadir animación de entrada más pronunciada
            toast.style.transform = 'translate(-50%, 30px) scale(0.9)';
            toast.style.opacity = '0';
            
            requestAnimationFrame(() => {
                toast.style.transition = 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
                toast.style.transform = 'translate(-50%, 0) scale(1)';
                toast.style.opacity = '1';
            });
            
            setTimeout(() => {
                toast.style.transform = 'translate(-50%, 30px) scale(0.9)';
                toast.style.opacity = '0';
                setTimeout(() => toast.classList.remove('show'), 400);
            }, 2600);
        },
        // Toast con acción (por ejemplo: Deshacer)
        showActionToast(message, actionLabel, onAction, type = 'info') {
            const toast = document.getElementById('toast');
            toast.innerHTML = '';
            toast.className = `toast show ${type}`;

            const text = document.createElement('span');
            text.textContent = message + ' ';
            const btn = document.createElement('button');
            btn.textContent = actionLabel;
            btn.style.marginLeft = '0.5rem';
            btn.style.fontWeight = '800';
            btn.style.border = 'none';
            btn.style.background = 'transparent';
            btn.style.color = 'var(--primary, #1cb0f6)';
            btn.style.cursor = 'pointer';

            toast.appendChild(text);
            toast.appendChild(btn);

            const hide = () => {
                toast.style.transform = 'translate(-50%, 30px) scale(0.9)';
                toast.style.opacity = '0';
                setTimeout(() => toast.classList.remove('show'), 400);
            };

            // Animación
            toast.style.transform = 'translate(-50%, 30px) scale(0.9)';
            toast.style.opacity = '0';
            requestAnimationFrame(() => {
                toast.style.transition = 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
                toast.style.transform = 'translate(-50%, 0) scale(1)';
                toast.style.opacity = '1';
            });

            // Acción
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                try { if (typeof onAction === 'function') onAction(); } catch (_) {}
                hide();
            }, { once: true });

            // Auto-cerrar si no hay interacción
            setTimeout(hide, 4000);
        },

        // Text-to-speech
        speak(text, { lang = 'en-US', rate = 0.9 } = {}) {
            if (!('speechSynthesis' in window)) {
                app.utils.showToast('Tu navegador no soporta síntesis de voz');
                return;
            }
            const u = new SpeechSynthesisUtterance(text);
            u.lang = lang;
            u.rate = rate;
            speechSynthesis.speak(u);
        },

        // Speech recognition
        startRecognition() {
            if (!app.state.recognitionSupported || app.state.recognizing) return;
            const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
            const rec = new SR();
            rec.lang = 'en-US';
            rec.continuous = true;
            rec.interimResults = true;

            app.state.recognitionSegments = [];
            app.state.transcript = '';

            rec.onresult = (event) => {
                let finalText = '';
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const result = event.results[i];
                    const text = result[0].transcript.trim();
                    if (result.isFinal) {
                        finalText += (finalText ? ' ' : '') + text;
                        app.state.recognitionSegments.push({ text, confidence: result[0].confidence || 1 });
                    }
                }
                if (finalText) {
                    app.state.transcript = (app.state.transcript ? app.state.transcript + ' ' : '') + finalText;
                }
            };
            rec.onerror = (e) => {
                console.warn('Speech recognition error:', e.error);
            };
            rec.onend = () => {
                app.state.recognizing = false;
            };

            rec.start();
            app.state.recognition = rec;
            app.state.recognizing = true;
        },
        stopRecognition() {
            if (app.state.recognition && app.state.recognizing) {
                try { app.state.recognition.stop(); } catch (_) {}
            }
        },

        // Helpers
        formatDuration(ms) {
            const seconds = Math.floor(ms / 1000);
            const mm = Math.floor(seconds / 60).toString().padStart(2, '0');
            const ss = Math.floor(seconds % 60).toString().padStart(2, '0');
            return `${mm}:${ss}`;
        },
        blobToDataUrl(blob) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        },
        todayStr() {
            const d = new Date();
            return d.toISOString().slice(0, 10);
        },
        isYesterday(dateStr) {
            const d = new Date(dateStr);
            const y = new Date();
            y.setDate(y.getDate() - 1);
            return d.toISOString().slice(0, 10) === y.toISOString().slice(0, 10);
        },
        updateStreakOnActivity() {
            const today = app.utils.todayStr();
            const last = app.state.userData.lastActivity;
            if (!last) {
                app.state.userData.streak = 1;
            } else {
                if (app.utils.isYesterday(last)) {
                    app.state.userData.streak += 1;
                } else if (last !== today) {
                    app.state.userData.streak = 1;
                }
            }
            app.state.userData.lastActivity = today;
        },

        // Definitions for vocabulary (subset covering provided tasks)
        definitions: {
            // professions
            teacher: 'maestro/a; persona que enseña',
            engineer: 'ingeniero/a; profesional de la ingeniería',
            doctor: 'médico/a; profesional de la salud',
            designer: 'diseñador/a; crea diseños',
            programmer: 'programador/a; desarrolla software',
            // hobbies
            reading: 'leer libros, artículos u otros textos',
            traveling: 'viajar; desplazarse a distintos lugares',
            cooking: 'cocinar; preparar alimentos',
            photography: 'fotografía; arte de hacer fotos',
            sports: 'deportes; actividades físicas competitivas',
            // adjectives
            passionate: 'apasionado/a; con gran entusiasmo',
            dedicated: 'dedicado/a; comprometido con una tarea',
            creative: 'creativo/a; con imaginación original',
            ambitious: 'ambicioso/a; con deseos de lograr más',
            friendly: 'amigable; amable y cordial',
            // interview skills
            leadership: 'liderazgo; habilidad para dirigir',
            communication: 'comunicación; transmisión de ideas',
            teamwork: 'trabajo en equipo; colaboración',
            'problem-solving': 'resolución de problemas; encontrar soluciones',
            adaptability: 'adaptabilidad; ajustarse a cambios',
            increased: 'aumentado; hecho más grande',
            improved: 'mejorado; hecho mejor',
            developed: 'desarrollado; creado o avanzado',
            managed: 'gestionado; administrado o dirigido',
            implemented: 'implementado; puesto en práctica',
            proactive: 'proactivo/a; toma iniciativa',
            reliable: 'fiable; digno de confianza',
            efficient: 'eficiente; produce buenos resultados con pocos recursos',
            innovative: 'innovador/a; introduce novedades',
            'detail-oriented': 'orientado/a a los detalles; cuidadoso y meticuloso',
            // restaurant
            'appetizer': 'entrante; plato pequeño antes del principal',
            'main course': 'plato principal',
            dessert: 'postre',
            beverage: 'bebida',
            'side dish': 'guarnición; acompañamiento',
            grilled: 'a la parrilla',
            fried: 'frito',
            baked: 'horneado',
            steamed: 'al vapor',
            roasted: 'asado',
            vegetarian: 'vegetariano',
            vegan: 'vegano',
            'gluten-free': 'sin gluten',
            'dairy-free': 'sin lácteos',
            spicy: 'picante',
            // tech/debate
            'artificial intelligence': 'inteligencia artificial',
            automation: 'automatización',
            cybersecurity: 'ciberseguridad',
            blockchain: 'cadena de bloques',
            'cloud computing': 'computación en la nube',
            revolutionary: 'revolucionario',
            disruptive: 'disruptivo; que cambia el status quo',
            transformative: 'transformador',
            'game-changing': 'cambia las reglas del juego',
            furthermore: 'además; también',
            nevertheless: 'sin embargo; no obstante',
            consequently: 'en consecuencia; por lo tanto',
            however: 'sin embargo',
            therefore: 'por lo tanto'
        }
    },

    handlers: {
        // Recording
        async toggleRecording() {
            const recordBtn = document.getElementById('recordBtn');
            const pauseBtn = document.getElementById('pauseBtn');
            const recordingStatus = document.getElementById('recordingStatus');
            const recordingHelpSection = document.getElementById('recordingHelpSection');
            const expressionsSection = document.getElementById('expressionsSection');
            
            try {
                if (!app.state.audioRecorder.isActive()) {
                    // Start
                    await app.state.audioRecorder.startRecording();
                    const analyser = app.state.audioRecorder.getAnalyser();
                    if (analyser) {
                        app.state.audioVisualizer.initialize(analyser);
                        app.state.audioVisualizer.start();
                    }
                    if (app.state.recognitionSupported) app.utils.startRecognition();

                    recordBtn.classList.add('recording');
                    recordingStatus.textContent = '🎤 Grabando... Sigue las sugerencias abajo';
                    // Reset pause-related state
                    app.state.isPaused = false;
                    app.state.elapsedMs = 0;
                    app.handlers.startTimer();
                    if (pauseBtn) {
                        pauseBtn.disabled = false;
                        pauseBtn.classList.remove('paused');
                        pauseBtn.textContent = '⏸';
                        pauseBtn.setAttribute('title', 'Pausar');
                    }
                    
                    // Mostrar ayuda durante grabación y ocultar expresiones estáticas
                    if (expressionsSection) expressionsSection.style.display = 'none';
                    if (recordingHelpSection) {
                        recordingHelpSection.style.display = 'block';
                        app.views.practice.showRecordingHelp();
                    }
                } else {
                    // Stop
                    const recordingData = await app.state.audioRecorder.stopRecording();
                    app.utils.stopRecognition();
                    app.state.audioVisualizer.stop();

                    app.state.recording = recordingData;
                    app.state.audioUrl = recordingData.audioUrl;

                    recordBtn.classList.remove('recording');
                    recordingStatus.textContent = '✅ Grabación completada';
                    app.handlers.stopTimer();
                    if (pauseBtn) {
                        pauseBtn.disabled = true;
                        pauseBtn.classList.remove('paused');
                        pauseBtn.textContent = '⏸';
                        pauseBtn.setAttribute('title', 'Pausar');
                    }
                    
                    // Ocultar ayuda y mostrar expresiones de nuevo
                    if (recordingHelpSection) recordingHelpSection.style.display = 'none';
                    if (expressionsSection) expressionsSection.style.display = 'block';

                    // Mostrar controles de reproducción y calificación
                    document.getElementById('playbackSection').style.display = 'block';

                    // Mostrar análisis (transcripción + errores)
                    app.views.practice.renderFeedback();
                }
            } catch (error) {
                app.utils.showToast(error.message || 'Error en la grabación', 'error');
                console.error('Error en la grabación:', error);
            }
        },
        async togglePauseRecording() {
            const pauseBtn = document.getElementById('pauseBtn');
            const recordingStatus = document.getElementById('recordingStatus');
            
            if (!app.state.audioRecorder || !app.state.audioRecorder.isActive()) {
                console.warn('No hay grabación activa');
                return;
            }

            try {
                const recorderState = app.state.audioRecorder.getRecorderState();
                console.log('Estado del MediaRecorder:', recorderState);
                console.log('Estado de pausa en app:', app.state.isPaused);

                if (!app.state.isPaused) {
                    // Pausar
                    console.log('Intentando pausar...');
                    const pauseSuccess = app.state.audioRecorder.pauseRecording();
                    
                    if (pauseSuccess) {
                        app.utils.stopRecognition();
                        app.state.audioVisualizer.stop();
                        app.handlers.stopTimer();
                        app.state.isPaused = true;
                        
                        if (pauseBtn) {
                            pauseBtn.classList.add('paused');
                            pauseBtn.textContent = '▶';
                            pauseBtn.setAttribute('title', 'Reanudar');
                        }
                        if (recordingStatus) recordingStatus.textContent = '⏸ Grabación en pausa';
                        
                        app.utils.showToast('⏸ Grabación pausada', 'info');
                    } else {
                        console.error('No se pudo pausar la grabación');
                        app.utils.showToast('No se pudo pausar la grabación', 'error');
                    }
                } else {
                    // Reanudar
                    console.log('Intentando reanudar...');
                    const resumeSuccess = app.state.audioRecorder.resumeRecording();
                    
                    if (resumeSuccess) {
                        if (app.state.recognitionSupported) app.utils.startRecognition();
                        
                        const analyser = app.state.audioRecorder.getAnalyser();
                        if (analyser) {
                            app.state.audioVisualizer.initialize(analyser);
                            app.state.audioVisualizer.start();
                        }
                        
                        // Reajustar el inicio del temporizador para excluir el tiempo en pausa
                        app.state.startTime = Date.now() - (app.state.elapsedMs || 0);
                        app.state.timerInterval = setInterval(() => app.handlers.updateTimer(), 1000);
                        app.state.isPaused = false;
                        
                        if (pauseBtn) {
                            pauseBtn.classList.remove('paused');
                            pauseBtn.textContent = '⏸';
                            pauseBtn.setAttribute('title', 'Pausar');
                        }
                        if (recordingStatus) recordingStatus.textContent = '🎤 Grabando... Sigue las sugerencias abajo';
                        
                        app.utils.showToast('▶ Grabación reanudada', 'success');
                    } else {
                        console.error('No se pudo reanudar la grabación');
                        app.utils.showToast('No se pudo reanudar la grabación', 'error');
                    }
                }
            } catch (e) {
                console.error('Error al pausar/reanudar:', e);
                app.utils.showToast('Error: ' + e.message, 'error');
            }
        },
        playRecording() {
            if (!app.state.audioUrl) return;
            
            const playBtn = document.getElementById('playBtn');
            const pausePlaybackBtn = document.getElementById('pausePlaybackBtn');
            
            // Si ya existe un reproductor y está reproduciendo, pausar
            if (app.state.audioPlayer && !app.state.audioPlayer.paused) {
                app.state.audioPlayer.pause();
                return;
            }
            
            // Si existe pero está pausado, reanudar
            if (app.state.audioPlayer && app.state.audioPlayer.paused) {
                app.state.audioPlayer.play().catch(err => {
                    console.error('Error al reanudar:', err);
                    app.utils.showToast('Error al reproducir el audio', 'error');
                });
                return;
            }
            
            // Crear nuevo reproductor de audio
            app.state.audioPlayer = new Audio(app.state.audioUrl);
            
            // Event listeners para el reproductor
            app.state.audioPlayer.onplay = () => {
                if (playBtn) playBtn.textContent = '⏸ Pausar';
                if (pausePlaybackBtn) {
                    pausePlaybackBtn.style.display = 'inline-block';
                    pausePlaybackBtn.textContent = '⏸ Pausar';
                }
            };
            
            app.state.audioPlayer.onpause = () => {
                if (playBtn) playBtn.textContent = '▶ Escuchar';
                if (pausePlaybackBtn) pausePlaybackBtn.textContent = '▶ Reanudar';
            };
            
            app.state.audioPlayer.onended = () => {
                if (playBtn) playBtn.textContent = '▶ Escuchar';
                if (pausePlaybackBtn) pausePlaybackBtn.style.display = 'none';
                app.state.audioPlayer = null;
            };
            
            // Reproducir
            app.state.audioPlayer.play().catch(err => {
                console.error('Error al reproducir:', err);
                app.utils.showToast('Error al reproducir el audio', 'error');
            });
        },
        
        togglePlaybackPause() {
            if (!app.state.audioPlayer) return;
            
            if (app.state.audioPlayer.paused) {
                app.state.audioPlayer.play();
                const pauseBtn = document.getElementById('pausePlaybackBtn');
                if (pauseBtn) pauseBtn.textContent = '⏸ Pausar';
            } else {
                app.state.audioPlayer.pause();
                const pauseBtn = document.getElementById('pausePlaybackBtn');
                if (pauseBtn) pauseBtn.textContent = '▶ Reanudar';
            }
        },
        retakeRecording() {
            // Detener y limpiar reproductor de audio si existe
            if (app.state.audioPlayer) {
                app.state.audioPlayer.pause();
                app.state.audioPlayer = null;
            }
            
            if (app.state.audioUrl) {
                URL.revokeObjectURL(app.state.audioUrl);
                app.state.audioUrl = null;
                app.state.recording = null;
            }
            app.state.transcript = '';
            app.state.recognitionSegments = [];
            document.getElementById('playbackSection').style.display = 'none';
            document.getElementById('feedbackSection').style.display = 'none';
            document.getElementById('recordingStatus').textContent = 'Presiona el botón para comenzar a grabar';
            
            // Reset botones de reproducción
            const playBtn = document.getElementById('playBtn');
            const pausePlaybackBtn = document.getElementById('pausePlaybackBtn');
            if (playBtn) playBtn.textContent = '▶ Escuchar';
            if (pausePlaybackBtn) pausePlaybackBtn.style.display = 'none';
            
            // Reset pausa de grabación
            const pauseBtn = document.getElementById('pauseBtn');
            if (pauseBtn) {
                pauseBtn.disabled = true;
                pauseBtn.classList.remove('paused');
                pauseBtn.textContent = '⏸';
                pauseBtn.setAttribute('title', 'Pausar');
            }
            app.state.isPaused = false;
            app.state.elapsedMs = 0;
            
            // Mostrar las expresiones de nuevo
            const expressionsSection = document.getElementById('expressionsSection');
            if (expressionsSection) expressionsSection.style.display = 'block';
            
            // Ocultar ayuda de grabación
            const recordingHelpSection = document.getElementById('recordingHelpSection');
            if (recordingHelpSection) recordingHelpSection.style.display = 'none';
            
            // Reset rating UI
            app.state.rating = null;
            document.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
            document.getElementById('completeBtn').disabled = true;
        },

        // Timer
        startTimer() {
            app.state.startTime = Date.now();
            app.handlers.updateTimer();
            app.state.timerInterval = setInterval(() => app.handlers.updateTimer(), 1000);
        },
        stopTimer() {
            clearInterval(app.state.timerInterval);
        },
        updateTimer() {
            const elapsed = Date.now() - app.state.startTime;
             app.state.elapsedMs = elapsed;
            const seconds = Math.floor((elapsed / 1000) % 60);
            const minutes = Math.floor((elapsed / 1000 / 60) % 60);
            document.getElementById('recordingTimer').textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        },

        // Complete task
        async completeTask() {
            if (!app.state.currentTask) return;
            if (!app.state.recording) {
                app.utils.showToast('Primero realiza una grabación', 'error');
                return;
            }
            if (!app.state.rating) {
                app.utils.showToast('Selecciona cómo te fue (emoji)', 'error');
                return;
            }

            // Usar tiempo transcurrido acumulado (excluye pausas)
            const durationMs = app.state.elapsedMs || (Date.now() - (app.state.startTime || Date.now()));
            const audioDataUrl = await app.utils.blobToDataUrl(app.state.recording.audioBlob);
            const transcript = app.state.transcript || '(Sin transcripción disponible)';

            const lowConfidence = (app.state.recognitionSegments || []).filter(s => (s.confidence || 1) < 0.7);

            const record = {
                id: Date.now(),
                taskId: app.state.currentTask.id,
                taskTitle: app.state.currentTask.title,
                date: new Date().toISOString(),
                duration: durationMs,
                rating: app.state.rating,
                transcript,
                lowConfidence,
                audioDataUrl
            };

            app.state.userData.recordings.unshift(record);
            app.state.userData.tasksCompleted += 1;
            app.state.userData.totalTime += Math.max(1, Math.round(durationMs / 60000));
            app.utils.updateStreakOnActivity();
            // Update progression (remove from home and add replacement)
            app.utils.onTaskCompletedProgress(app.state.currentTask.id);
            app.utils.saveUserData();

            // Celebración con confetti si tiene buena calificación
            if (app.state.rating >= 4 && typeof window.showConfetti === 'function') {
                window.showConfetti();
            }

            app.utils.showToast('¡Tarea completada! 🎉', 'success');
            
            // Notificar a la vista de hábitos
            if (window.habitsView && window.habitsView.onTaskCompleted) {
                window.habitsView.onTaskCompleted();
            }
            
            // Animar el botón de completar
            const completeBtn = document.getElementById('completeBtn');
            if (completeBtn && window.Animations) {
                window.Animations.bounceElement(completeBtn);
            }
            
            // Ir a historial después de un momento
            setTimeout(() => {
                document.querySelector('[data-view="history"]').click();
            }, 1500);
        },

        // Navigate to home (tasks view)
        navigateToHome() {
            const tasksBtn = document.querySelector('[data-view="tasks"]');
            if (tasksBtn) {
                tasksBtn.click();
            }
        }
    },

    views: {
        tasks: {
            render() {
                const container = document.getElementById('tasksList');
                const searchTerm = document.getElementById('searchInput')?.value.toLowerCase() || '';

                // Default view (no search and 'all') shows progressive queue
                const showQueue = !searchTerm && (window.currentFilter === 'all' || !window.currentFilter);
                let filteredTasks = [];
                if (showQueue) {
                    const ids = app.state.progress?.queue || [];
                    const completed = new Set(app.state.progress?.completedTaskIds || []);
                    filteredTasks = ids
                        .map(id => window.tasks.find(t => t.id === id))
                        .filter(Boolean)
                        .filter(t => !completed.has(t.id));
                    // If queue empty (e.g., all completed), fall back to any remaining tasks
                    if (filteredTasks.length === 0) {
                        filteredTasks = window.tasks.filter(t => !completed.has(t.id));
                    }
                } else {
                    filteredTasks = window.tasks;
                }
                if (window.currentFilter !== 'all') {
                    filteredTasks = filteredTasks.filter(t => t.difficulty === window.currentFilter);
                }
                if (searchTerm) {
                    filteredTasks = filteredTasks.filter(t =>
                        t.title.toLowerCase().includes(searchTerm) ||
                        t.description.toLowerCase().includes(searchTerm) ||
                        t.category.toLowerCase().includes(searchTerm)
                    );
                }

                if (filteredTasks.length === 0) {
                    container.innerHTML = `<div style="text-align: center; padding: 3rem 1rem; color: var(--text-secondary);"><div style="font-size: 3rem; margin-bottom: 1rem;">📝</div><p>No hay tareas que coincidan con tu búsqueda</p></div>`;
                    return;
                }

                // Optional label when showing queue
                const header = showQueue ? `<div class="card-subtitle" style="margin: .25rem 0 0.75rem; color: var(--text-secondary);">Recomendadas para ti</div>` : '';
                container.innerHTML = header + filteredTasks.map(task => `
                    <div class="card">
                        <div class="card-header">
                            <div>
                                <h3 class="card-title">${task.title}</h3>
                                <p class="card-subtitle">${task.category}</p>
                            </div>
                            <span class="badge ${app.views.tasks.badgeClass(task.difficulty)}">${task.level}</span>
                        </div>
                        <p class="card-text">${task.description}</p>
                        <button class="btn btn-primary" data-task-id="${task.id}">🎙 Comenzar Práctica</button>
                    </div>
                `).join('');

                container.querySelectorAll('button[data-task-id]').forEach(btn => {
                    btn.addEventListener('click', () => app.views.practice.startTask(Number(btn.dataset.taskId)));
                });
            },
            badgeClass(diff) {
                return diff === 'easy' ? 'badge-easy' : diff === 'medium' ? 'badge-medium' : 'badge-hard';
            }
        },

        practice: {
            startTask(taskId) {
                app.state.currentTask = window.tasks.find(t => t.id === taskId);

                // Cambiar a vista de práctica
                document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
                document.querySelector('[data-view="practice"]').classList.add('active');
                document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
                document.getElementById('practice-view').classList.add('active');

                // Reset UI
                app.state.transcript = '';
                app.state.recognitionSegments = [];
                app.state.rating = null;
                document.getElementById('playbackSection').style.display = 'none';
                document.getElementById('feedbackSection').style.display = 'none';
                document.getElementById('recordingStatus').textContent = 'Presiona el botón para comenzar a grabar';
                document.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
                const completeBtn = document.getElementById('completeBtn');
                completeBtn.disabled = true;

                // Headings
                document.getElementById('practiceTaskTitle').textContent = app.state.currentTask.title;
                document.getElementById('practiceTaskCategory').textContent = app.state.currentTask.category;
                document.getElementById('practiceTaskDescription').textContent = app.state.currentTask.description;
                const difficultyBadge = document.getElementById('practiceTaskDifficulty');
                difficultyBadge.textContent = app.state.currentTask.level;
                difficultyBadge.className = `badge ${app.views.tasks.badgeClass(app.state.currentTask.difficulty)}`;

                // Render contenido de apoyo (expresiones, vocabulario, preguntas)
                this.renderSupportContent();
            },

            renderSupportContent() {
                const task = app.state.currentTask;
                if (!task) return;

                // Tips
                const tipsHtml = `
                    <div class="tips-section">
                        <div class="tips-title">💡 Recomendaciones para esta práctica:</div>
                        <div class="tip-item">✓ Habla con claridad y en voz natural</div>
                        <div class="tip-item">✓ Usa las expresiones sugeridas</div>
                        <div class="tip-item">✓ No te apresures, tómate tu tiempo</div>
                        <div class="tip-item">✓ Practica la pronunciación antes de grabar (usa 🔊)</div>
                    </div>
                `;
                const tipsSection = document.getElementById('tipsSection');
                tipsSection.innerHTML = tipsHtml;
                tipsSection.style.display = 'block';

                // Expresiones útiles
                const expressionsHtml = task.expressions.map(exp => `
                    <div class="expression-card">
                        <div class="expression-header">
                            <span class="expression-phrase">💬 ${exp.phrase}</span>
                            <button class="play-expression-btn" data-speak="${this.escapeHtml(exp.phrase)}">🔊</button>
                        </div>
                        <div class="expression-example">
                            <span class="example-label">Ejemplo:</span>
                            <span>${exp.example}</span>
                        </div>
                        <div class="expression-context">
                            <span class="context-label">Significado/Contexto:</span>
                            <span>${exp.context}</span>
                        </div>
                    </div>
                `).join('');

                // Vocabulario + definiciones
                const vocabSections = Object.entries(task.vocabulary || {}).map(([category, words]) => {
                    const title = category.replace(/_/g, ' ');
                    const wordsHtml = words.map(w => {
                        const key = w.toLowerCase();
                        const def = app.utils.definitions[key] || '—';
                        return `
                            <div class="vocabulary-word" style="display:flex; align-items:center; gap:.5rem;">
                                <span>${w}</span>
                                <button class="play-expression-btn" data-speak="${this.escapeHtml(w)}" title="Escuchar">🔊</button>
                                <span style="color: var(--text-secondary); font-size:.85rem;">${def}</span>
                            </div>
                        `;
                    }).join('');
                    return `
                        <div class="vocabulary-section">
                            <h4 class="vocabulary-title">${this.capitalizeFirst(title)}:</h4>
                            <div class="vocabulary-words" style="flex-direction:column; align-items:flex-start;">${wordsHtml}</div>
                        </div>
                    `;
                }).join('');

                // Preguntas de práctica
                const questionsHtml = `
                    <div class="practice-questions">
                        <h4 class="mini-title">❓ Preguntas de Práctica</h4>
                        <div class="questions-list">
                            ${(task.questions || []).map((q, i) => `
                                <div class="question-item">
                                    <span class="question-number">${i + 1}.</span>
                                    <span class="question-text">${q}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;

                const expressionsSection = document.getElementById('expressionsSection');
                expressionsSection.style.display = 'block';
                document.getElementById('expressionsList').innerHTML = expressionsHtml + `
                    <div class="vocabulary-container">${vocabSections}</div>
                ` + questionsHtml;
            },

            renderFeedback() {
                const section = document.getElementById('feedbackSection');
                const hasSTT = app.state.recognitionSupported;
                const transcript = app.state.transcript || (!hasSTT ? 'Reconocimiento de voz no disponible en este navegador.' : 'No se capturó texto.');

                // Evaluación simple de expresiones usadas
                const task = app.state.currentTask;
                const used = [];
                const missing = [];
                if (task && transcript) {
                    (task.expressions || []).forEach(exp => {
                        const phrase = exp.phrase.replace(/\[[^\]]+\]/g, '').trim();
                        if (!phrase) return;
                        const key = phrase.split(/\s+/).slice(0, 2).join(' ').toLowerCase();
                        if (transcript.toLowerCase().includes(key)) used.push(exp.phrase); else missing.push(exp.phrase);
                    });
                }

                // Segmentos con baja confianza
                const doubtful = (app.state.recognitionSegments || []).filter(s => (s.confidence || 1) < 0.7);

                section.innerHTML = `
                    <div class="feedback-section">
                        <div class="feedback-overview">
                            <h4>📝 Transcripción</h4>
                            <div class="feedback-point">${this.escapeHtml(transcript)}</div>
                        </div>
                        <div class="expressions-analysis">
                            <h4>📌 Expresiones</h4>
                            ${used.length ? `<h5>Usaste:</h5><div>${used.map(e => `<span class="success-point">${this.escapeHtml(e)}</span>`).join(' ')}</div>` : ''}
                            ${missing.length ? `<h5>Te faltó usar:</h5><div>${missing.map(e => `<span class="missing-expression">${this.escapeHtml(e)}</span>`).join(' ')}</div>` : ''}
                        </div>
                        ${doubtful.length ? `
                        <div class="pronunciation-feedback">
                            <h4>🔎 Posibles errores de pronunciación (baja confianza)</h4>
                            ${doubtful.map(d => `<div class="error-highlight">${this.escapeHtml(d.text)} (conf: ${(d.confidence*100).toFixed(0)}%)</div>`).join('')}
                            <div class="pronunciation-improvement">
                                <div class="pronunciation-tip">
                                    <span class="tip-icon">✅</span>
                                    <span>Repite las frases marcadas usando el botón 🔊 en Expresiones/Vocabulario antes de volver a grabar.</span>
                                </div>
                            </div>
                        </div>` : ''}
                    </div>
                `;
                section.style.display = 'block';
            },

            // Mostrar ayuda durante la grabación
            showRecordingHelp() {
                const task = app.state.currentTask;
                if (!task) return;

                const helpContent = document.getElementById('recordingHelpContent');
                if (!helpContent) return;

                // Mostrar expresiones clave, preguntas y vocabulario relevante
                let helpHtml = '<div style="margin-bottom: 1rem;"><strong>📌 Usa estas expresiones:</strong></div>';
                
                // Expresiones principales
                if (task.expressions && task.expressions.length) {
                    helpHtml += task.expressions.slice(0, 3).map(exp => `
                        <div class="help-suggestion">
                            💬 "${exp.phrase}"
                            <div style="font-size: 0.9rem; font-weight: 600; color: var(--gray-medium); margin-top: 0.5rem;">
                                Ejemplo: ${exp.example}
                            </div>
                        </div>
                    `).join('');
                }

                // Preguntas a responder
                if (task.questions && task.questions.length) {
                    helpHtml += '<div style="margin: 1.5rem 0 0.75rem 0;"><strong>❓ Responde estas preguntas:</strong></div>';
                    helpHtml += task.questions.map((q, i) => `
                        <div class="help-suggestion">
                            ${i + 1}. ${q}
                        </div>
                    `).join('');
                }

                // Vocabulario útil
                if (task.vocabulary) {
                    helpHtml += '<div style="margin: 1.5rem 0 0.75rem 0;"><strong>📚 Vocabulario útil:</strong></div>';
                    helpHtml += '<div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">';
                    
                    Object.values(task.vocabulary).forEach(words => {
                        if (Array.isArray(words)) {
                            words.slice(0, 5).forEach(word => {
                                const def = app.utils.definitions[word.toLowerCase()] || '';
                                helpHtml += `
                                    <span class="help-vocab-item" data-speak="${this.escapeHtml(word)}" title="${def}">
                                        ${word}
                                    </span>
                                `;
                            });
                        }
                    });
                    
                    helpHtml += '</div>';
                }

                helpContent.innerHTML = helpHtml;
            },

            // small helpers
            escapeHtml(str) { return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); },
            capitalizeFirst(str) { return str.charAt(0).toUpperCase() + str.slice(1); }
        },

        history: {
            render() {
                const list = document.getElementById('recordingsList');
                const recs = app.state.userData.recordings || [];
                if (!recs.length) {
                    list.innerHTML = `<div style="text-align:center; color: var(--text-secondary); padding:1rem;">No hay grabaciones aún</div>`;
                    return;
                }
                list.innerHTML = recs.map(r => `
                    <div class="recording-item">
                        <div class="recording-header">
                            <div>
                                <div class="card-title">${r.taskTitle}</div>
                                <div class="recording-date">${new Date(r.date).toLocaleString()}</div>
                            </div>
                            <div class="recording-duration">⏱ ${app.utils.formatDuration(r.duration)} · ${'⭐'.repeat(r.rating)}</div>
                        </div>
                        <div class="card-text" style="white-space: pre-wrap;">${app.views.practice.escapeHtml(r.transcript || '')}</div>
                        <div class="recording-actions">
                            <button class="btn btn-secondary small-btn" data-play-id="${r.id}">▶ Escuchar</button>
                            <button class="btn btn-secondary small-btn" data-delete-id="${r.id}">🗑 Eliminar</button>
                        </div>
                    </div>
                `).join('');

                list.querySelectorAll('[data-play-id]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const id = Number(btn.dataset.playId);
                        const rec = recs.find(x => x.id === id);
                        if (rec && rec.audioDataUrl) {
                            new Audio(rec.audioDataUrl).play();
                        } else {
                            app.utils.showToast('Audio no disponible', 'error');
                        }
                    });
                });

                // Eliminar grabación
                list.querySelectorAll('[data-delete-id]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const id = Number(btn.dataset.deleteId);
                        const recIndex = app.state.userData.recordings.findIndex(x => x.id === id);
                        if (recIndex === -1) {
                            app.utils.showToast('No se encontró la grabación', 'error');
                            return;
                        }
                        const deleted = app.state.userData.recordings[recIndex];
                        // Eliminar sin diálogo nativo
                        app.state.userData.recordings.splice(recIndex, 1);
                        app.utils.saveUserData();
                        app.views.history.render();
                        // Mostrar opción de deshacer
                        app.utils.showActionToast('Grabación eliminada', 'Deshacer', () => {
                            app.state.userData.recordings.splice(recIndex, 0, deleted);
                            app.utils.saveUserData();
                            app.views.history.render();
                        }, 'info');
                    });
                });
            }
        }
    },

    // Global UI handlers not tied to view lifecycle
    utilsUIBound: false,
    utilsBoundHandlers() {
        if (this.utilsUIBound) return;
        this.utilsUIBound = true;
        // Delegación para botones de escuchar (expresiones y vocabulario)
        document.addEventListener('click', (e) => {
            const speakBtn = e.target.closest('[data-speak]');
            if (speakBtn) {
                const txt = speakBtn.getAttribute('data-speak');
                app.utils.speak(txt);
            }
            // Emoji rating
            const emojiBtn = e.target.closest('.emoji-btn');
            if (emojiBtn) {
                document.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
                emojiBtn.classList.add('selected');
                app.state.rating = Number(emojiBtn.dataset.rating) || null;
                const completeBtn = document.getElementById('completeBtn');
                if (completeBtn) completeBtn.disabled = !app.state.rating;
            }
        });
    },

    // Wire up main handlers
    utilsReady: false,

    // Setup practice buttons
    setupOnceFlag: false,
    utilsSetupOnce() {
        if (this.setupOnceFlag) return;
        this.setupOnceFlag = true;
        const recordBtn = document.getElementById('recordBtn');
        const pauseBtn = document.getElementById('pauseBtn');
        const playBtn = document.getElementById('playBtn');
        const pausePlaybackBtn = document.getElementById('pausePlaybackBtn');
        const retakeBtn = document.getElementById('retakeBtn');
        const completeBtn = document.getElementById('completeBtn');
        const logoBtn = document.getElementById('logoBtn');

        if (recordBtn) recordBtn.addEventListener('click', () => app.handlers.toggleRecording());
        if (pauseBtn) pauseBtn.addEventListener('click', () => app.handlers.togglePauseRecording());
        if (playBtn) playBtn.addEventListener('click', () => app.handlers.playRecording());
        if (pausePlaybackBtn) pausePlaybackBtn.addEventListener('click', () => app.handlers.togglePlaybackPause());
        if (retakeBtn) retakeBtn.addEventListener('click', () => app.handlers.retakeRecording());
        if (completeBtn) completeBtn.addEventListener('click', () => app.handlers.completeTask());
        if (logoBtn) logoBtn.addEventListener('click', () => app.handlers.navigateToHome());

        this.utilsBoundHandlers();
    }
};

// Ensure setup of handlers after DOM is ready
(function bindAfterDOM() {
    const ready = () => {
        // Attach practice handlers and delegated handlers once
        app.utilsSetupOnce();
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ready);
    } else {
        ready();
    }
})();

app.init();
