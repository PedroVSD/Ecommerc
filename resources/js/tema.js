const btn = document.getElementById("theme-toggle");
const logoImg = document.getElementById("logo-image");
const svgLogo = document.getElementById("svg-logo");

btn.addEventListener("click", () => {
  const html = document.documentElement;
  const current = html.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);

  if (next === "light") {
    logoImg.src = "/images/Logolight.svg";
    svgLogo.src = "/images/gamepad-2light.svg";
  } else {
    logoImg.src = "/images/Logo.svg";
    svgLogo.src = "/images/Logo2.svg";
  }
});