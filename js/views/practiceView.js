let currentTask = null;
let recording = null;
let currentRating = null;
let mispronunciations = [];

function startTask(taskId) {
    currentTask = tasks.find(t => t.id === taskId);
    currentRating = null;

    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('[data-view="practice"]').classList.add('active');
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('practice-view').classList.add('active');

    document.getElementById('practiceTaskTitle').textContent = currentTask.title;
    document.getElementById('practiceTaskCategory').textContent = currentTask.category;
    document.getElementById('practiceTaskDescription').textContent = currentTask.description;

    const difficultyBadge = document.getElementById('practiceTaskDifficulty');
    difficultyBadge.textContent = badgeLabel(currentTask.difficulty);
    difficultyBadge.className = `badge ${badgeClass(currentTask.difficulty)}`;

    setupPracticeUI();
    setupExpressionsList();
}

function setupPracticeUI() {
    // Configurar sección de tips
    document.getElementById('tipsSection').innerHTML = `
        <div class="tips-section">
            <div class="tips-title">💡 Recomendaciones para esta práctica:</div>
            <div class="tip-item">✓ Habla con claridad y en voz natural</div>
            <div class="tip-item">✓ Usa las expresiones sugeridas</div>
            <div class="tip-item">✓ No te apresures, tómate tu tiempo</div>
            <div class="tip-item">✓ Practica la pronunciación antes de grabar</div>
        </div>
    `;
    document.getElementById('tipsSection').style.display = 'block';
}

function setupExpressionsList() {
    const expressionsSection = document.getElementById('expressionsSection');
    expressionsSection.style.display = 'block';
    
    document.getElementById('expressionsList').innerHTML = currentTask.expressions
        .map(exp => `
            <div class="expression-card">
                <div class="expression-header">
                    <span class="expression-phrase">💬 ${exp.phrase}</span>
                    <button class="play-expression-btn" data-exp="${escapeHtml(exp.phrase)}">🔊</button>
                </div>
                <div class="expression-example">
                    <span class="example-label">Ejemplo:</span>
                    <span>${exp.example}</span>
                </div>
                <div class="expression-context">
                    <span class="context-label">Contexto:</span>
                    <span>${exp.context}</span>
                </div>
            </div>
        `).join('');

    // Agregar vocabulario y preguntas
    setupVocabularyAndQuestions();
}

function setupVocabularyAndQuestions() {
    const vocabularyHtml = Object.entries(currentTask.vocabulary)
        .map(([category, words]) => `
            <div class="vocabulary-section">
                <h4 class="vocabulary-title">${capitalizeFirst(category.replace('_', ' '))}:</h4>
                <div class="vocabulary-words">
                    ${words.map(word => `
                        <span class="vocabulary-word" onclick="speakExpression('${word}')">${word} 🔊</span>
                    `).join('')}
                </div>
            </div>
        `).join('');
    
    const questionsHtml = `
        <div class="practice-questions">
            <h4 class="mini-title">❓ Preguntas de Práctica</h4>
            <div class="questions-list">
                ${currentTask.questions.map((q, i) => `
                    <div class="question-item">
                        <span class="question-number">${i + 1}.</span>
                        <span class="question-text">${q}</span>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    document.getElementById('expressionsList').innerHTML += vocabularyHtml + questionsHtml;
}

function setupPracticeHandlers() {
    const recordBtn = document.getElementById('recordBtn');
    const playBtn = document.getElementById('playBtn');
    const retakeBtn = document.getElementById('retakeBtn');
    const completeBtn = document.getElementById('completeBtn');

    recordBtn.addEventListener('click', toggleRecording);
    playBtn.addEventListener('click', playRecording);
    retakeBtn.addEventListener('click', retakeRecording);
    completeBtn.addEventListener('click', completeTask);

    document.querySelectorAll('.emoji-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
            this.classList.add('selected');
            currentRating = parseInt(this.dataset.rating);
            document.getElementById('completeBtn').disabled = false;
        });
    });
}

// Helper functions
function escapeHtml(str) {
    return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function capitalizeFirst(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function speakExpression(text) {
    if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.rate = 0.9;
        speechSynthesis.speak(utterance);
    } else {
        showToast('Tu navegador no soporta síntesis de voz');
    }
}