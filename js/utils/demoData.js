// Datos de demostración para Hábitos (opcional)
// Puedes ejecutar esto en la consola del navegador para ver la vista poblada con datos de ejemplo

function initDemoHabitsData() {
    // Estado de demostración
    const demoState = {
        currentStreak: 5,
        bestStreak: 12,
        dailyGoal: 3,
        completedToday: 2,
        activityData: {},
        achievements: {
            firstStreak: true,
            practitioner: true,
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

    // Historial de demostración (últimos 30 días con actividad variada)
    const demoHistory = [];
    const today = new Date();
    
    for (let i = 0; i < 30; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        
        // Crear actividad aleatoria pero realista
        let tasksForDay = 0;
        if (i < 5) {
            // Últimos 5 días: alta actividad (racha actual)
            tasksForDay = Math.floor(Math.random() * 3) + 2; // 2-4 tareas
        } else if (i < 15) {
            // Días 6-15: actividad moderada
            tasksForDay = Math.random() > 0.3 ? Math.floor(Math.random() * 4) + 1 : 0;
        } else {
            // Días más antiguos: actividad baja
            tasksForDay = Math.random() > 0.5 ? Math.floor(Math.random() * 3) + 1 : 0;
        }
        
        // Crear tareas para ese día
        for (let j = 0; j < tasksForDay; j++) {
            const taskDate = new Date(date);
            taskDate.setHours(Math.floor(Math.random() * 8) + 8); // Entre 8am y 4pm
            taskDate.setMinutes(Math.floor(Math.random() * 60));
            
            demoHistory.push({
                id: Date.now() + i * 1000 + j,
                taskId: Math.floor(Math.random() * 10) + 1,
                taskTitle: [
                    'Presentarse en inglés',
                    'Ordenar comida en un restaurante',
                    'Dar indicaciones',
                    'Hablar del clima',
                    'Describir tu rutina diaria'
                ][Math.floor(Math.random() * 5)],
                date: taskDate.toISOString(),
                completedAt: taskDate.toISOString(),
                duration: Math.floor(Math.random() * 120000) + 60000, // 1-3 minutos
                rating: Math.floor(Math.random() * 2) + 4, // 4-5 estrellas
                transcript: 'Demo transcript...',
                lowConfidence: [],
                audioDataUrl: null
            });
        }
    }

    // Guardar en localStorage
    localStorage.setItem('speakAppHabits', JSON.stringify(demoState));
    localStorage.setItem('speakAppHistory', JSON.stringify(demoHistory));
    
    // Actualizar userData también
    const userData = JSON.parse(localStorage.getItem('speakAppData') || '{}');
    userData.recordings = demoHistory;
    userData.tasksCompleted = demoHistory.length;
    userData.totalTime = Math.floor(demoHistory.reduce((sum, r) => sum + r.duration, 0) / 60000);
    userData.streak = demoState.currentStreak;
    localStorage.setItem('speakAppData', JSON.stringify(userData));
    
    console.log('✅ Datos de demostración cargados!');
    console.log(`📊 ${demoHistory.length} tareas completadas`);
    console.log(`🔥 Racha actual: ${demoState.currentStreak} días`);
    console.log('🔄 Recarga la página para ver los cambios');
    
    return {
        state: demoState,
        history: demoHistory
    };
}

// Para usar en consola:
// initDemoHabitsData();

console.log('💡 Ejecuta initDemoHabitsData() para cargar datos de demostración');
