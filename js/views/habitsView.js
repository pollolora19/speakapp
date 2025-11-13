// Sistema de Hábitos y Seguimiento
(function() {
    'use strict';

    // Estado de hábitos
    const habitsState = {
        currentStreak: 0,
        bestStreak: 0,
        dailyGoal: 3,
        completedToday: 0,
        activityData: {},
        achievements: {
            firstStreak: false,
            practitioner: false,
            consistent: false,
            dedicated: false,
            expert: false,
            master: false
        },
        settings: {
            practiceTime: '08:00',
            activeDays: [1, 2, 3, 4, 5],
            notificationType: 'normal',
            motivationalMessages: true,
            achievementAlerts: true
        }
    };

    // Inicializar vista de hábitos
    function initHabitsView() {
        loadHabitsData();
        setupEventListeners();
        updateAllDisplays();
        generateActivityCalendar();
    }

    // Cargar datos del localStorage
    function loadHabitsData() {
        const saved = localStorage.getItem('speakAppHabits');
        if (saved) {
            const data = JSON.parse(saved);
            Object.assign(habitsState, data);
        }
        
        // Actualizar racha basada en última actividad
        updateStreakFromHistory();
    }

    // Guardar datos
    function saveHabitsData() {
        localStorage.setItem('speakAppHabits', JSON.stringify(habitsState));
    }

    // Actualizar racha desde historial
    function updateStreakFromHistory() {
        const history = JSON.parse(localStorage.getItem('speakAppHistory') || '[]');
        if (history.length === 0) {
            habitsState.currentStreak = 0;
            return;
        }

        let streak = 0;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Contar días consecutivos hacia atrás
        for (let i = 0; i >= -100; i--) {
            const checkDate = new Date(today);
            checkDate.setDate(checkDate.getDate() + i);
            const dateStr = checkDate.toISOString().split('T')[0];
            
            const hasActivity = history.some(item => {
                const itemDate = new Date(item.completedAt);
                return itemDate.toISOString().split('T')[0] === dateStr;
            });

            if (hasActivity) {
                streak++;
            } else if (i < 0) {
                // Si no hay actividad en el pasado, rompe la racha
                break;
            }
        }

        habitsState.currentStreak = streak;
        
        // Actualizar mejor racha
        if (streak > habitsState.bestStreak) {
            habitsState.bestStreak = streak;
        }

        // Contar tareas completadas hoy
        const todayStr = today.toISOString().split('T')[0];
        habitsState.completedToday = history.filter(item => {
            const itemDate = new Date(item.completedAt);
            return itemDate.toISOString().split('T')[0] === todayStr;
        }).length;

        saveHabitsData();
    }

    // Configurar event listeners
    function setupEventListeners() {
        // Botones de meta diaria
        document.querySelectorAll('.goal-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.goal-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                habitsState.dailyGoal = parseInt(this.dataset.goal);
                saveHabitsData();
                updateDailyGoalDisplay();
            });
        });

        // Botones de días de la semana
        document.querySelectorAll('.day-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                this.classList.toggle('active');
                const day = parseInt(this.dataset.day);
                const index = habitsState.settings.activeDays.indexOf(day);
                
                if (index > -1) {
                    habitsState.settings.activeDays.splice(index, 1);
                } else {
                    habitsState.settings.activeDays.push(day);
                }
                saveHabitsData();
            });
        });

        // Guardar configuración
        const saveBtn = document.getElementById('saveHabitBtn');
        if (saveBtn) {
            saveBtn.addEventListener('click', saveHabitSettings);
        }

        // Toggles
        const motivationalToggle = document.getElementById('motivationalMessages');
        const achievementToggle = document.getElementById('achievementAlerts');
        
        if (motivationalToggle) {
            motivationalToggle.checked = habitsState.settings.motivationalMessages;
            motivationalToggle.addEventListener('change', (e) => {
                habitsState.settings.motivationalMessages = e.target.checked;
                saveHabitsData();
            });
        }
        
        if (achievementToggle) {
            achievementToggle.checked = habitsState.settings.achievementAlerts;
            achievementToggle.addEventListener('change', (e) => {
                habitsState.settings.achievementAlerts = e.target.checked;
                saveHabitsData();
            });
        }

        // Tipo de notificación
        const notificationSelect = document.getElementById('notificationType');
        if (notificationSelect) {
            notificationSelect.value = habitsState.settings.notificationType;
            notificationSelect.addEventListener('change', (e) => {
                habitsState.settings.notificationType = e.target.value;
                saveHabitsData();
            });
        }

        // Hora de práctica
        const practiceTimeInput = document.getElementById('practiceTime');
        if (practiceTimeInput) {
            practiceTimeInput.value = habitsState.settings.practiceTime;
            practiceTimeInput.addEventListener('change', (e) => {
                habitsState.settings.practiceTime = e.target.value;
                saveHabitsData();
            });
        }
    }

    // Guardar configuración de hábitos
    function saveHabitSettings() {
        saveHabitsData();
        
        if (window.toast) {
            window.toast.show('✅ Configuración guardada', 'success');
        }

        // Solicitar permiso de notificaciones si está disponible
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }

    // Actualizar todos los displays
    function updateAllDisplays() {
        updateStreakDisplay();
        updateDailyGoalDisplay();
        updateStatsDisplay();
        updateAchievements();
        updateProgressRing();
        updateDaysSelector();
    }

    // Actualizar selector de días según configuración guardada
    function updateDaysSelector() {
        document.querySelectorAll('.day-btn').forEach(btn => {
            const day = parseInt(btn.dataset.day);
            if (habitsState.settings.activeDays.includes(day)) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    // Actualizar display de racha
    function updateStreakDisplay() {
        const streakEl = document.getElementById('currentStreak');
        const messageEl = document.getElementById('streakMessage');
        
        if (streakEl) {
            streakEl.textContent = habitsState.currentStreak;
        }

        if (messageEl) {
            const messages = [
                { min: 0, max: 0, text: '¡Comienza tu racha hoy! 🚀' },
                { min: 1, max: 2, text: '¡Buen comienzo! Sigue así 💪' },
                { min: 3, max: 6, text: '¡Excelente progreso! 🌟' },
                { min: 7, max: 13, text: '¡Una semana completa! Increíble 🔥' },
                { min: 14, max: 29, text: '¡Dos semanas! Eres imparable 🚀' },
                { min: 30, max: 99, text: '¡Un mes de racha! Eres un maestro 👑' },
                { min: 100, max: Infinity, text: '¡Leyenda absoluta! 100+ días 🏆' }
            ];

            const message = messages.find(m => 
                habitsState.currentStreak >= m.min && habitsState.currentStreak <= m.max
            );
            
            messageEl.textContent = message ? message.text : '¡Increíble dedicación! ✨';
        }
    }

    // Actualizar display de meta diaria
    function updateDailyGoalDisplay() {
        const progressEl = document.getElementById('dailyGoalProgress');
        const textEl = document.getElementById('goalProgressText');
        
        const percentage = Math.min((habitsState.completedToday / habitsState.dailyGoal) * 100, 100);
        
        if (progressEl) {
            progressEl.style.width = percentage + '%';
        }
        
        if (textEl) {
            textEl.textContent = `${habitsState.completedToday}/${habitsState.dailyGoal} tareas`;
        }

        // Actualizar botón activo
        document.querySelectorAll('.goal-btn').forEach(btn => {
            if (parseInt(btn.dataset.goal) === habitsState.dailyGoal) {
                btn.classList.add('active');
            }
        });
    }

    // Actualizar anillo de progreso
    function updateProgressRing() {
        const circle = document.getElementById('progressRingCircle');
        const text = document.getElementById('progressRingText');
        
        if (!circle || !text) return;

        const percentage = Math.min((habitsState.completedToday / habitsState.dailyGoal) * 100, 100);
        const circumference = 2 * Math.PI * 54; // radio = 54
        const offset = circumference - (percentage / 100) * circumference;
        
        circle.style.strokeDashoffset = offset;
        text.textContent = Math.round(percentage) + '%';
    }

    // Actualizar estadísticas
    function updateStatsDisplay() {
        const history = JSON.parse(localStorage.getItem('speakAppHistory') || '[]');
        
        // Mejor racha
        const bestStreakEl = document.getElementById('bestStreak');
        if (bestStreakEl) {
            bestStreakEl.textContent = habitsState.bestStreak;
        }

        // Días activos totales
        const uniqueDays = new Set(history.map(item => {
            const date = new Date(item.completedAt);
            return date.toISOString().split('T')[0];
        }));
        
        const totalDaysEl = document.getElementById('totalDays');
        if (totalDaysEl) {
            totalDaysEl.textContent = uniqueDays.size;
        }

        // Completitud de esta semana
        const weekStart = new Date();
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        weekStart.setHours(0, 0, 0, 0);
        
        const weekTasks = history.filter(item => new Date(item.completedAt) >= weekStart);
        const expectedDays = Math.min(7, Math.ceil((new Date() - weekStart) / (1000 * 60 * 60 * 24)));
        const weekCompletion = expectedDays > 0 ? Math.round((weekTasks.length / (expectedDays * habitsState.dailyGoal)) * 100) : 0;
        
        const weekCompletionEl = document.getElementById('weekCompletion');
        if (weekCompletionEl) {
            weekCompletionEl.textContent = weekCompletion + '%';
        }

        // Metas cumplidas
        const goalsMetEl = document.getElementById('goalsMet');
        if (goalsMetEl) {
            let goalsMet = 0;
            uniqueDays.forEach(dateStr => {
                const dayTasks = history.filter(item => {
                    const itemDate = new Date(item.completedAt);
                    return itemDate.toISOString().split('T')[0] === dateStr;
                });
                if (dayTasks.length >= habitsState.dailyGoal) {
                    goalsMet++;
                }
            });
            goalsMetEl.textContent = goalsMet;
        }
    }

    // Generar calendario de actividad
    function generateActivityCalendar() {
        const calendar = document.getElementById('activityCalendar');
        if (!calendar) return;

        calendar.innerHTML = '';
        
        const history = JSON.parse(localStorage.getItem('speakAppHistory') || '[]');
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Generar últimas 4 semanas (28 días)
        for (let i = 27; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            
            // Contar tareas de este día
            const dayTasks = history.filter(item => {
                const itemDate = new Date(item.completedAt);
                return itemDate.toISOString().split('T')[0] === dateStr;
            }).length;

            // Determinar nivel de actividad
            let level = 0;
            if (dayTasks >= 5) level = 4;
            else if (dayTasks >= 3) level = 3;
            else if (dayTasks >= 1) level = 2;

            const dayEl = document.createElement('div');
            dayEl.className = `activity-day level-${level}`;
            if (i === 0) dayEl.classList.add('today');
            
            dayEl.title = `${dateStr}: ${dayTasks} tareas`;
            dayEl.addEventListener('click', () => {
                if (window.toast) {
                    window.toast.show(`📅 ${dateStr}: ${dayTasks} tareas completadas`, 'info');
                }
            });
            
            calendar.appendChild(dayEl);
        }
    }

    // Actualizar logros
    function updateAchievements() {
        const history = JSON.parse(localStorage.getItem('speakAppHistory') || '[]');
        
        // Primera Racha (3 días)
        if (habitsState.currentStreak >= 3) {
            unlockAchievement('firstStreak', 0);
        }
        
        // Practicante (10 tareas)
        if (history.length >= 10) {
            unlockAchievement('practitioner', 1);
        }
        
        // Consistente (7 días de racha)
        if (habitsState.currentStreak >= 7) {
            unlockAchievement('consistent', 2);
        }
        
        // Dedicado (30 días de racha)
        if (habitsState.currentStreak >= 30) {
            unlockAchievement('dedicated', 3);
        }
        
        // Experto (50 tareas)
        if (history.length >= 50) {
            unlockAchievement('expert', 4);
        }
        
        // Maestro (100 días de racha)
        if (habitsState.currentStreak >= 100) {
            unlockAchievement('master', 5);
        }
    }

    // Desbloquear logro
    function unlockAchievement(achievementKey, badgeIndex) {
        if (habitsState.achievements[achievementKey]) return; // Ya desbloqueado

        habitsState.achievements[achievementKey] = true;
        saveHabitsData();

        // Actualizar UI
        const badges = document.querySelectorAll('.achievement-badge');
        if (badges[badgeIndex]) {
            badges[badgeIndex].classList.remove('locked');
            badges[badgeIndex].classList.add('unlocked');
        }

        // Mostrar notificación
        if (habitsState.settings.achievementAlerts && window.toast) {
            const badge = badges[badgeIndex];
            const name = badge?.querySelector('.badge-name')?.textContent || 'Logro';
            window.toast.show(`🏆 ¡Logro desbloqueado: ${name}!`, 'success');
            
            // Confetti si está disponible
            if (window.animations && window.animations.confetti) {
                window.animations.confetti();
            }
        }
    }

    // Actualizar cuando se complete una tarea
    function onTaskCompleted() {
        updateStreakFromHistory();
        updateAllDisplays();
        generateActivityCalendar();
        
        // Verificar si se cumplió la meta diaria
        if (habitsState.completedToday === habitsState.dailyGoal) {
            if (habitsState.settings.motivationalMessages && window.toast) {
                window.toast.show('🎯 ¡Meta diaria cumplida! Excelente trabajo', 'success');
                
                if (window.animations && window.animations.confetti) {
                    window.animations.confetti();
                }
            }
        }
    }

    // Exponer funciones globalmente
    window.habitsView = {
        init: initHabitsView,
        onTaskCompleted: onTaskCompleted,
        updateDisplay: updateAllDisplays
    };

    // Inicializar cuando el DOM esté listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initHabitsView);
    } else {
        initHabitsView();
    }

})();
