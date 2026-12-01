(() => {
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  const initSlider = (slider) => {
    const track = slider.querySelector("[data-slider-track]");
    const slides = track ? [...track.children] : [];
    const prev = slider.querySelector("[data-slider-prev]");
    const next = slider.querySelector("[data-slider-next]");
    const counter = slider.querySelector("[data-slider-counter]");

    if (!track || slides.length === 0) return;

    const lastIndex = slides.length - 1;
    let index = 0;

    const render = () => {
      if (counter) counter.textContent = `${index + 1} / ${slides.length}`;
      if (prev) prev.disabled = index === 0;
      if (next) next.disabled = index === lastIndex;
    };

    const goTo = (target) => {
      index = clamp(target, 0, lastIndex);
      render();
      track.style.transform = `translateX(-${index * 100}%)`;
    };

    prev?.addEventListener("click", () => goTo(index - 1));
    next?.addEventListener("click", () => goTo(index + 1));

    render();
  };

  document.querySelectorAll("[data-slider]").forEach(initSlider);
})();
