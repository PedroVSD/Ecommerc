// Hero Carousel - Dinâmico com imagens estáticas
let heroIndex = 0;
let autoSlideInterval = null;

function getHeroElements() {
  return {
    slides: document.querySelectorAll('.hero-slide'),
    dots: document.querySelectorAll('.dot'),
    container: document.querySelector('.hero-container'),
  }
}

function showHeroSlide(n) {
  const { slides, dots } = getHeroElements();
  if (slides.length === 0) return;
  if (n >= slides.length) heroIndex = 0;
  if (n < 0) heroIndex = slides.length - 1;
  slides.forEach(s => s.classList.remove('active'));
  dots.forEach(d => d.classList.remove('active'));
  if (slides[heroIndex]) slides[heroIndex].classList.add('active');
  if (dots[heroIndex]) dots[heroIndex].classList.add('active');
  // Anima barra de progresso — 10s conforme carrossel dinâmico
  const bar = document.querySelector('.hero-progress-bar');
  if (bar) {
    bar.style.transition = 'none';
    bar.style.width = '0%';
    void bar.offsetWidth;
    bar.style.transition = 'width 10s linear';
    bar.style.width = '100%';
  }
}

function moveHeroSlide(n) {
  heroIndex += n;
  showHeroSlide(heroIndex);
  resetAutoSlide();
}

function currentHeroSlide(n) {
  heroIndex = n;
  showHeroSlide(heroIndex);
  resetAutoSlide();
}

function startAutoSlide() {
  const { slides } = getHeroElements();
  if (slides.length <= 1) return;
  clearInterval(autoSlideInterval);
  autoSlideInterval = setInterval(() => {
    heroIndex++;
    showHeroSlide(heroIndex);
  }, 10000);
}

function resetAutoSlide() {
  clearInterval(autoSlideInterval);
  startAutoSlide();
}

window.moveHeroSlide = moveHeroSlide;
window.currentHeroSlide = currentHeroSlide;

document.addEventListener('DOMContentLoaded', () => {
  const { slides, container } = getHeroElements();
  if (slides.length > 0) {
    showHeroSlide(0);
    startAutoSlide();
    // Pausa no hover - UX senior
    if (container) {
      container.addEventListener('mouseenter', () => clearInterval(autoSlideInterval));
      container.addEventListener('mouseleave', () => startAutoSlide());
      // Swipe touch
      let startX = 0;
      container.addEventListener('touchstart', e => startX = e.touches[0].clientX, { passive: true });
      container.addEventListener('touchend', e => {
        const dx = e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 50) moveHeroSlide(dx > 0 ? -1 : 1);
      });
    }
  }
});
//Parte da busca dos jogos na API

document.addEventListener('DOMContentLoaded', () => {
    const btnSearch = document.getElementById('btn-search');
    const inputName = document.getElementById('name');
    const previewContainer = document.getElementById('api-preview-container'); // Container do preview

    // Garante que o container comece escondido
    if (previewContainer) previewContainer.style.display = 'none';

    if (btnSearch && inputName) {
        btnSearch.addEventListener('click', async () => {
            const query = inputName.value.trim();
            if (!query || query.length < 2) {
                alert('Por favor, digite o nome do jogo (min 2 caracteres).');
                return;
            }

            const originalText = btnSearch.innerHTML;
            btnSearch.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Buscando...';
            btnSearch.disabled = true;

            try {
                const response = await fetch(`/api/search-game?name=${encodeURIComponent(query)}`);
                const data = await response.json();

                if (response.ok) {
                    inputName.value = data.name;
                    document.getElementById('description').value = data.description;

                    document.getElementById('price').value = (Math.random() * (350 - 100) + 100).toFixed(2);

                    
                    const checkboxes = document.querySelectorAll('.platform-checkbox');
                    const apiPlatforms = data.platforms.join(' ').toLowerCase(); // Junta tudo numa string minúscula para facilitar a busca

                    checkboxes.forEach(cb => {
                        const cbValue = cb.value.toLowerCase();

                        // Reseta primeiro
                        cb.checked = false;

                        if (apiPlatforms.includes(cbValue)) {
                            cb.checked = true;
                        }
                        if (cbValue.includes('xbox') && apiPlatforms.includes('xbox')) cb.checked = true;
                        if (cbValue.includes('switch') && (apiPlatforms.includes('switch') || apiPlatforms.includes('nintendo'))) cb.checked = true;
                    });

                    const imgUrl = data.image;
                    if (imgUrl) {
                        document.getElementById('api_image_url').value = imgUrl;

                        // Mostra o preview
                        const previewImg = document.getElementById('api-preview-img');
                        if (previewImg && previewContainer) {
                            previewImg.src = imgUrl;
                            previewContainer.style.display = 'inline-block';
                        }
                    }

                } else {
                    alert('Jogo não encontrado!');
                }

            } catch (error) {
                console.error(error);
                alert('Erro ao buscar dados.');
            } finally {
                btnSearch.innerHTML = originalText;
                btnSearch.disabled = false;
            }
        });
    }
});