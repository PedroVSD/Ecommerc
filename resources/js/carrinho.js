// 1. Função Global para o Toast
window.showToast = function (message, type = 'success') {
    console.log('🔔 Tentando mostrar toast:', message); // DEBUG

    const container = document.getElementById('toast-container');
    if (!container) {
        console.error('❌ Erro: #toast-container não encontrado no HTML!');
        return;
    }

    const toast = document.createElement('div');
    toast.className = 'toast';

    // Ícone dinâmico (sucesso ou erro)
    const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-xmark';
    const colorVar = type === 'success' ? 'var(--accent-success)' : 'var(--accent-danger)';

    toast.style.borderLeftColor = colorVar;
    toast.innerHTML = `<i class="fa-solid ${icon}" style="color: ${colorVar}"></i> <span>${message}</span>`;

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
    console.log('✅ Script de Carrinho carregado'); // DEBUG

    const forms = document.querySelectorAll('.ajax-cart-form');
    console.log(`🔍 Encontrados ${forms.length} formulários de compra`); // DEBUG

    forms.forEach(form => {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            console.log('🛒 Clique em comprar detectado!'); // DEBUG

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

                console.log('📡 Resposta do servidor:', response.status); // DEBUG

                if (response.ok) {
                    window.showToast('Produto adicionado ao carrinho!', 'success');
                } else {
                    window.showToast('Erro ao adicionar.', 'error');
                }

            } catch (error) {
                console.error('❌ Erro de conexão:', error);
                window.showToast('Erro de conexão.', 'error');
            } finally {
                submitBtn.style.opacity = originalOpacity || '1';
                submitBtn.style.cursor = 'pointer';
            }
        });
    });
});