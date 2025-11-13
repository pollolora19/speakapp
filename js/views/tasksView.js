let currentFilter = 'all';

function setupFilterHandlers() {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            app.views.tasks.render();
        });
    });
    
    // Renderizar tareas inicialmente
    app.views.tasks.render();
}

// Helper functions
function badgeClass(diff) {
    return diff === 'easy' ? 'badge-easy' : diff === 'medium' ? 'badge-medium' : 'badge-hard';
}

function badgeLabel(diff) {
    return diff === 'easy' ? 'Fácil' : diff === 'medium' ? 'Medio' : 'Difícil';
}
