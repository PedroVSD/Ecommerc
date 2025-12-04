const input = document.getElementById('live-search-input');
const resultsBox = document.getElementById('live-search-results');
let timeout = null;

input.addEventListener('input', function () {
    const query = this.value;

    // Limpa timeout anterior (Debounce - espera parar de digitar)
    clearTimeout(timeout);

    if (query.length < 2) {
        resultsBox.style.display = 'none';
        resultsBox.innerHTML = '';
        return;
    }

    // Espera 300ms após parar de digitar para buscar
    timeout = setTimeout(async () => {
        try {
            const response = await fetch(`/api/live-search?q=${encodeURIComponent(query)}`);
            const games = await response.json();

            if (games.length > 0) {
                let html = '';

                games.forEach(game => {
                    // Lógica da Imagem Híbrida no JS
                    const imgUrl = game.image && game.image.startsWith('http')
                        ? game.image
                        : `/uploads/${game.image || 'default.png'}`;

                    // Cria o item da lista (link para detalhes)
                    // IMPORTANTE: Ajuste a rota se não for /products/show/
                    html += `
              <a href="/products/show/${game.id}" class="search-item">
                <img src="${imgUrl}" alt="${game.name}">
                <div class="search-info">
                  <span class="search-title">${game.name}</span>
                  <span class="search-price">R$ ${parseFloat(game.price).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              </a>
            `;
                });

                // Link para ver todos os resultados
                html += `
            <a href="/search?q=${encodeURIComponent(query)}" class="search-view-all">
              Ver todos os resultados para "${query}"
            </a>
          `;

                resultsBox.innerHTML = html;
                resultsBox.style.display = 'block';
            } else {
                resultsBox.innerHTML = `<div class="search-no-results">Nenhum jogo encontrado.</div>`;
                resultsBox.style.display = 'block';
            }

        } catch (error) {
            console.error('Erro na busca:', error);
        }
    }, 300);
});

// Fechar ao clicar fora
document.addEventListener('click', function (e) {
    if (!input.contains(e.target) && !resultsBox.contains(e.target)) {
        resultsBox.style.display = 'none';
    }
});