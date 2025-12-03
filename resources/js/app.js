let heroIndex = 0;
  const slides = document.querySelectorAll('.hero-slide');
  const dots = document.querySelectorAll('.dot');
  let autoSlideInterval;

  function showHeroSlide(n) {
    if (n >= slides.length) heroIndex = 0;
    if (n < 0) heroIndex = slides.length - 1;

    // Remove classe active de todos
    slides.forEach(slide => slide.classList.remove('active'));
    dots.forEach(dot => dot.classList.remove('active'));

    // Adiciona no atual
    slides[heroIndex].classList.add('active');
    dots[heroIndex].classList.add('active');
  }

  function moveHeroSlide(n) {
    heroIndex += n;
    showHeroSlide(heroIndex);
    resetAutoSlide(); // Reseta o timer se o usuário clicar
  }

  function currentHeroSlide(n) {
    heroIndex = n;
    showHeroSlide(heroIndex);
    resetAutoSlide();
  }

  function startAutoSlide() {
    autoSlideInterval = setInterval(() => {
      heroIndex++;
      showHeroSlide(heroIndex);
    }, 5000); // Troca a cada 5 segundos
  }

  function resetAutoSlide() {
    clearInterval(autoSlideInterval);
    startAutoSlide();
  }

  // Inicia
  startAutoSlide();