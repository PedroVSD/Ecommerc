// 1. Função Global para o Toast, a notificação quando adiciona o item no carrinho.
// Aqui que entre o ajax
window.showToast = function (message, type = 'success') {

    const container = document.getElementById('toast-container');
    if (!container) {
        return;
    }

    const toast = document.createElement('div');
    toast.className = 'toast';

    // Ícone dinâmico (sucesso ou erro)
    const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-xmark';
    const colorVar = type === 'success' ? 'var(--accent-success)' : 'var(--accent-danger)';

    toast.style.borderLeftColor = colorVar;
    toast.innerHTML = `<i class="fa-solid ${icon}" style="color: ${colorVar}"></i> <span></span>`;
    toast.querySelector('span').textContent = message; // texto puro: evita injetar HTML

    container.appendChild(toast);

    // Pequeno delay para permitir a transição CSS
    setTimeout(() => {
        toast.classList.add('show');
    }, 100);

    // Remove depois de 3 segundos
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}

// 2. Interceptar Formulários
document.addEventListener('DOMContentLoaded', () => {

    const forms = document.querySelectorAll('.ajax-cart-form');

    forms.forEach(form => {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const submitBtn = form.querySelector('button[type="submit"]');

            // Efeito visual simples no botão (feedback instantâneo)
            const originalOpacity = submitBtn.style.opacity;
            submitBtn.style.opacity = '0.7';
            submitBtn.style.cursor = 'wait';

            try {
                const formData = new FormData(form);

                // Envia para o backend
                const response = await fetch(form.action, {
                    method: 'POST',
                    body: formData,
                    headers: { 'Accept': 'application/json' }
                });

                const data = await response.json().catch(() => ({}));
                if (response.ok) {
                    window.showToast(data.message || 'Produto adicionado ao carrinho!', 'success');
                } else {
                    window.showToast(data.error || 'Erro ao adicionar.', 'error');
                }

            } catch (error) {
                console.error('Erro de conexão:', error);
                window.showToast('Erro de conexão.', 'error');
            } finally {
                submitBtn.style.opacity = originalOpacity || '1';
                submitBtn.style.cursor = 'pointer';
            }
        });
    });
});