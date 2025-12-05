document.addEventListener('DOMContentLoaded', () => {
  const cards = document.querySelectorAll('.genre-card');
  if (!cards || cards.length === 0) return;

  cards.forEach(card => {
    // Ensure anchor stays keyboard-accessible; we only intercept plain clicks
    card.addEventListener('click', (e) => {
      // Allow opening in new tab / special clicks
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const href = card.getAttribute('href');
      if (!href) return;

      e.preventDefault();

      // Optional: show a quick active style while navigating
      cards.forEach(c => c.classList.remove('genre-active'));
      card.classList.add('genre-active');

      // Navigate to the search route with the genre query
      window.location.href = href;
    });
  });
});
