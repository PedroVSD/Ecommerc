const input = document.getElementById('live-search-input');
const resultsBox = document.getElementById('live-search-results');
let timeout = null;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

if (input && resultsBox) {
  input.addEventListener('input', function () {
    const query = this.value

    // Limpa timeout anterior (Debounce - espera parar de digitar)
    clearTimeout(timeout)

    if (query.length < 2) {
      resultsBox.style.display = 'none'
      resultsBox.innerHTML = ''
      return
    }

    //Deboucing
    timeout = setTimeout(async () => {
      try {
        const response = await fetch(`/api/live-search?q=${encodeURIComponent(query)}`)
        const games = await response.json()

        resultsBox.innerHTML = ''

        if (games.length > 0) {
          games.forEach((game) => {
            const imgUrl =
              game.image && game.image.startsWith('http')
                ? game.image
                : `/uploads/${game.image || 'default.png'}`

            const item = document.createElement('a')
            item.href = `/products/${game.id}`
            item.className = 'search-item'

            const img = document.createElement('img')
            img.src = imgUrl
            img.alt = game.name

            const info = document.createElement('div')
            info.className = 'search-info'

            const title = document.createElement('span')
            title.className = 'search-title'
            title.textContent = game.name

            const price = document.createElement('span')
            price.className = 'search-price'
            price.textContent = `R$ ${parseFloat(game.price).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`

            info.appendChild(title)
            info.appendChild(price)
            item.appendChild(img)
            item.appendChild(info)
            resultsBox.appendChild(item)
          })

          // Link para ver todos os resultados - href escapado, texto via textContent
          const viewAll = document.createElement('a')
          viewAll.href = `/search?q=${encodeURIComponent(query)}`
          viewAll.className = 'search-view-all'
          viewAll.textContent = `Ver todos os resultados para "${query}"`
          resultsBox.appendChild(viewAll)

          resultsBox.style.display = 'block'
        } else {
          const noResults = document.createElement('div')
          noResults.className = 'search-no-results'
          noResults.textContent = 'Nenhum jogo encontrado.'
          resultsBox.appendChild(noResults)
          resultsBox.style.display = 'block'
        }
      } catch (error) {
        console.error('Erro na busca:', error)
      }
    }, 300)
  })

  // Fechar ao clicar fora
  document.addEventListener('click', function (e) {
    if (!input.contains(e.target) && !resultsBox.contains(e.target)) {
      resultsBox.style.display = 'none'
    }
  })
}