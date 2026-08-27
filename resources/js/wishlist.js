document.addEventListener('DOMContentLoaded', () => {
  const forms = document.querySelectorAll('.wishlist-form, .wishlist-form-card, .wishlist-detail-form');

  // Inicializa estado via API check (apenas se logado)
  forms.forEach(async (form) => {
    const action = form.getAttribute('action') || '';
    const match = action.match(/\/wishlist\/toggle\/(\d+)/);
    if (!match) return;
    const productId = match[1];
    const btn = form.querySelector('.wishlist-btn, .wishlist-btn-card, .wishlist-detail-btn');
    const icon = btn?.querySelector('i');
    if (!btn || !icon) return;

    try {
      const res = await fetch(`/wishlist/check/${productId}`, { headers: { Accept: 'application/json' } });
      if (!res.ok) return;
      const json = await res.json();
      if (json.inWishlist) {
        btn.classList.add('active');
        icon.className = 'fa-solid fa-heart';
      } else {
        btn.classList.remove('active');
        icon.className = 'fa-regular fa-heart';
      }
    } catch {}
  });

  // Intercepta submit para AJAX sem reload
  forms.forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('.wishlist-btn, .wishlist-btn-card, .wishlist-detail-btn');
      const icon = btn?.querySelector('i');
      if (!btn) return;

      btn.style.pointerEvents = 'none';
      btn.style.opacity = '0.6';

      try {
        const formData = new FormData(form);
        const res = await fetch(form.action, {
          method: 'POST',
          body: formData,
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        });
        const json = await res.json();

        if (!res.ok) {
          window.showToast?.(json.error || 'Erro', 'error');
          return;
        }

        // Atualiza estado visual com animação
        const inWishlist = json.inWishlist;
        btn.classList.remove('active');
        void btn.offsetWidth; // reflow para animação

        if (inWishlist) {
          btn.classList.add('active');
          if (icon) icon.className = 'fa-solid fa-heart';
          btn.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }],
            { duration: 350, easing: 'ease-out' }
          );
          window.showToast?.(json.message || 'Adicionado à wishlist!', 'success');
        } else {
          if (icon) icon.className = 'fa-regular fa-heart';
          btn.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(0.9)' }, { transform: 'scale(1)' }],
            { duration: 250, easing: 'ease-out' }
          );
          window.showToast?.(json.message || 'Removido da wishlist', 'success');
        }
      } catch (err) {
        console.error(err);
        window.showToast?.('Erro de conexão', 'error');
      } finally {
        btn.style.pointerEvents = '';
        btn.style.opacity = '';
      }
    });
  });
});
