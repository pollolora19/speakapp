// Mejora de navegación con scroll suave
(function() {
    const nav = document.querySelector('.nav');
    if (!nav) return;

    let centeringTimeout = null;

    // Centrar el botón activo al cargar
    function centerActiveButton() {
        clearTimeout(centeringTimeout);
        centeringTimeout = setTimeout(() => {
            const activeBtn = nav.querySelector('.nav-btn.active');
            if (!activeBtn) return;

            const navWidth = nav.offsetWidth;
            const btnLeft = activeBtn.offsetLeft;
            const btnWidth = activeBtn.offsetWidth;
            
            // Calcular posición para centrar el botón
            const scrollPosition = btnLeft - (navWidth / 2) + (btnWidth / 2);
            
            nav.scrollTo({
                left: scrollPosition,
                behavior: 'smooth'
            });
        }, 50);
    }

    // Observar cambios en botones activos con debounce
    let observerTimeout = null;
    const observer = new MutationObserver(() => {
        clearTimeout(observerTimeout);
        observerTimeout = setTimeout(() => {
            centerActiveButton();
        }, 100);
    });

    // Observar la navegación
    observer.observe(nav, {
        attributes: true,
        attributeFilter: ['class'],
        subtree: true
    });

    // Centrar al cargar
    setTimeout(centerActiveButton, 150);

    // Agregar indicador visual de scroll
    function updateScrollIndicator() {
        const isAtStart = nav.scrollLeft <= 10;
        const isAtEnd = nav.scrollLeft >= (nav.scrollWidth - nav.offsetWidth - 10);
        
        if (isAtStart) {
            nav.classList.add('scroll-start');
        } else {
            nav.classList.remove('scroll-start');
        }
        
        if (isAtEnd) {
            nav.classList.add('scroll-end');
        } else {
            nav.classList.remove('scroll-end');
        }
    }

    nav.addEventListener('scroll', updateScrollIndicator);
    updateScrollIndicator();
})();
