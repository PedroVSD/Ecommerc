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



//Parte da busca dos jogos na API

document.addEventListener('DOMContentLoaded', () => {
    const btnSearch = document.getElementById('btn-search');
    const inputName = document.getElementById('name');
    const previewContainer = document.getElementById('api-preview-container'); // Container do preview

    // Garante que o container comece escondido
    if (previewContainer) previewContainer.style.display = 'none';

    if (btnSearch) {
        btnSearch.addEventListener('click', async () => {
            const query = inputName.value;
            if (!query) {
                alert('Por favor, digite o nome do jogo primeiro.');
                return;
            }

            // Loading visual
            const originalText = btnSearch.innerHTML;
            btnSearch.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Buscando...';
            btnSearch.disabled = true;

            try {
                // Chama sua rota interna (que chama a RAWG)
                const response = await fetch(`/api/search-game?name=${encodeURIComponent(query)}`);
                const data = await response.json();

                if (response.ok) {
                    // 1. Preenche Nome e Descrição
                    inputName.value = data.name;
                    document.getElementById('description').value = data.description;

                    // 2. Preenche Preço (Aleatório)
                    document.getElementById('price').value = (Math.random() * (350 - 100) + 100).toFixed(2);

                    // 3. Lógica dos Checkboxes de Plataforma
                    // A API retorna algo como: platforms: ["PlayStation 5", "PC", "Xbox Series S/X"]
                    const checkboxes = document.querySelectorAll('.platform-checkbox');
                    const apiPlatforms = data.platforms.join(' ').toLowerCase(); // Junta tudo numa string minúscula para facilitar a busca

                    checkboxes.forEach(cb => {
                        const cbValue = cb.value.toLowerCase();

                        // Reseta primeiro
                        cb.checked = false;

                        // Verifica se a plataforma da API contém o texto do checkbox
                        // Ex: se API tem "PlayStation 5", marca o checkbox "Playstation 5"
                        if (apiPlatforms.includes(cbValue)) {
                            cb.checked = true;
                        }
                        // Casos especiais (apelidos)
                        if (cbValue.includes('xbox') && apiPlatforms.includes('xbox')) cb.checked = true;
                        if (cbValue.includes('switch') && (apiPlatforms.includes('switch') || apiPlatforms.includes('nintendo'))) cb.checked = true;
                    });

                    // 4. Imagem da API
                    const imgUrl = data.image;
                    if (imgUrl) {
                        // Define o valor no input hidden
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
                // Restaura o botão
                btnSearch.innerHTML = originalText;
                btnSearch.disabled = false;
            }
        });
    }
});