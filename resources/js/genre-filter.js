document.addEventListener('DOMContentLoaded', () => {
  const cards = document.querySelectorAll('.genre-card');
  if (!cards || cards.length === 0) return;

  cards.forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const href = card.getAttribute('href');
      if (!href) return;

      e.preventDefault();

      cards.forEach(c => c.classList.remove('genre-active'));
      card.classList.add('genre-active');

      window.location.href = href;
    });
  });
});
