const savedTheme = localStorage.getItem("theme") || "dark";
document.documentElement.setAttribute("data-theme", savedTheme);

document.addEventListener("DOMContentLoaded", () => {
    
    const btn = document.getElementById("theme-toggle");
    const logoImg = document.getElementById("logo-image");
    const logoSVG = document.getElementById("svg-logo");

    function updateImages(theme) {
        if (logoImg && logoSVG) {
            logoImg.src = theme === "light" ? "images/Logolight.svg" : "images/Logo.svg";
            logoSVG.src = theme === "light" ? "images/gamepad-2light.svg" : "images/Logo2.svg";
        }
    }

    updateImages(savedTheme);

    if (btn) {
        btn.addEventListener("click", () => {
            const current = document.documentElement.getAttribute("data-theme");
            const next = current === "dark" ? "light" : "dark";
            
            localStorage.setItem("theme", next);
            document.documentElement.setAttribute("data-theme", next);
            
            updateImages(next);
        });
    }
});