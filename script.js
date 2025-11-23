let index = 0;
const slides = document.querySelectorAll('.slide');

function changeSlide() {
  slides[index].classList.remove('active');
  index = (index + 1) % slides.length;
  slides[index].classList.add('active');
}

// Cambia cada 3.5 segundos

setInterval(changeSlide, 3500);
function toggleMenu() {
    const menu = document.getElementById("mobileMenu");
    menu.style.display = (menu.style.display === "flex") ? "none" : "flex";
}
