const savedTheme = localStorage.getItem("theme") || "dark";
document.documentElement.setAttribute("data-theme", savedTheme);

document.addEventListener("DOMContentLoaded", () => {
    const buttons = document.querySelectorAll('.theme-toggle, .theme-toggle-header, .theme-toggle-mobile, .theme-toggle-list');
    const userToggle = document.getElementById('user-dropdown-toggle');
    const userMenu = document.querySelector('.user-menu-container');
    
    const logoImg = document.getElementById("logo-image");
    const logoSVG = document.getElementById("svg-logo");

    function updateImages(theme) {
        if (logoImg) {
            logoImg.src = theme === "light" ? "/images/Logolight.svg" : "/images/Logo.svg";
        }
        
        if (logoSVG) {
            logoSVG.src = theme === "light" ? "/images/gamepad-2light.svg" : "/images/Logo2.svg";
        }
    }

    updateImages(savedTheme);

    buttons.forEach(btn => {
        btn.addEventListener("click", () => {
            const current = document.documentElement.getAttribute("data-theme");
            const next = current === "dark" ? "light" : "dark";

            localStorage.setItem("theme", next);
            document.documentElement.setAttribute("data-theme", next);
            
            updateImages(next);
        });
    });

    // Fecha menu do usuário ao clicar fora
    if (userToggle && userMenu) {
        document.addEventListener('click', (e) => {
            if (!userMenu.contains(e.target)) {
                userToggle.checked = false;
            }
        });
        // Esc fecha
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') userToggle.checked = false;
        });
    }
});