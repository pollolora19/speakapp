// Navigation
function setupNavigation() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
            document.getElementById(`${view}-view`).classList.add('active');
            if (view === 'history') renderRecordingsHistory();
        });
    });
}

// Local Storage
function loadUserData() {
    const saved = localStorage.getItem('speakUpData');
    if (saved) {
        userData = JSON.parse(saved);
        updateUI();
    }
}

function saveUserData() {
    localStorage.setItem('speakUpData', JSON.stringify(userData));
    updateUI();
}

// UI helpers
function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// Update UI elements
function updateUI() {
    // Update streak
    document.getElementById('streakCount').textContent = userData.streak;
    
    // Update stats
    document.getElementById('totalTasks').textContent = userData.tasksCompleted;
    document.getElementById('totalStreak').textContent = userData.streak;
    document.getElementById('totalTime').textContent = userData.totalTime;
    document.getElementById('totalRecordings').textContent = userData.recordings.length;

    // Update streak goal
    const streakProgress = (userData.streak / 7) * 100;
    document.getElementById('streakGoal').textContent = `${userData.streak}/7`;
    document.getElementById('streakProgress').style.width = `${streakProgress}%`;
}