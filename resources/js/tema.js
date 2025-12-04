// 1. Aplica o tema imediatamente (antes de carregar o HTML) para evitar "piscar"
const savedTheme = localStorage.getItem("theme") || "dark";
document.documentElement.setAttribute("data-theme", savedTheme);

document.addEventListener("DOMContentLoaded", () => {
    
    // 2. Seleciona TODOS os botões de tema (Header, Mobile e User Menu)
    const buttons = document.querySelectorAll('.theme-toggle, .theme-toggle-mobile, .theme-toggle-list');
    
    const logoImg = document.getElementById("logo-image");
    const logoSVG = document.getElementById("svg-logo");

    // Função para atualizar as imagens
    function updateImages(theme) {
        // Verifica e atualiza o Logo principal (se existir)
        // IMPORTANTE: Use a barra '/' no início para garantir que funcione em qualquer rota
        if (logoImg) {
            logoImg.src = theme === "light" ? "/images/Logolight.svg" : "/images/Logo.svg";
        }
        
        // Verifica e atualiza o SVG secundário (se existir)
        if (logoSVG) {
            logoSVG.src = theme === "light" ? "/images/gamepad-2light.svg" : "/images/Logo2.svg";
        }
    }

    // Atualiza as imagens no carregamento inicial
    updateImages(savedTheme);

    // 3. Adiciona o evento de clique em CADA botão encontrado
    buttons.forEach(btn => {
        btn.addEventListener("click", () => {
            const current = document.documentElement.getAttribute("data-theme");
            const next = current === "dark" ? "light" : "dark";
            
            // Salva e aplica
            localStorage.setItem("theme", next);
            document.documentElement.setAttribute("data-theme", next);
            
            // Atualiza as imagens
            updateImages(next);
        });
    });
});