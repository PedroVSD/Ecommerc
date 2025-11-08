const btn = document.getElementById("theme-toggle");
const logoImg = document.getElementById("logo-image");
const logoSVG = document.getElementById("svg-logo");

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  
  if (logoImg) {
    if (theme === "light") {
      logoImg.src = "images/Logolight.svg";
      logoSVG.src = "images/gamepad-2light.svg"
    } else {
      logoImg.src = "images/Logo.svg";
      logoSVG.src = "images/Logo2.svg"
    }
  }
}

const savedTheme = localStorage.getItem("theme") || "dark";
applyTheme(savedTheme);

btn.addEventListener("click", () => {
  const html = document.documentElement;
  const current = html.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  
  localStorage.setItem("theme", next);
  applyTheme(next);
});