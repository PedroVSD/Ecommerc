const hamburgerButton = document.querySelector('.hamburger-button')
const menuPanel = document.querySelector('.menu-panel')


hamburgerButton.addEventListener('click', () => {
  menuPanel.classList.toggle('is-open')
})
