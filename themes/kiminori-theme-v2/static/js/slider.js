(() => {
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const scrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)")
    .matches
    ? "auto"
    : "smooth";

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
      track.scrollTo({
        left: index * track.clientWidth,
        behavior: scrollBehavior,
      });
    };

    // スワイプや横スクロールがスナップ位置に収まったときだけ index を同期する
    const sync = () => {
      if (track.clientWidth === 0) return;

      const position = track.scrollLeft / track.clientWidth;
      const nearest = Math.round(position);

      if (Math.abs(position - nearest) < 0.05) {
        index = clamp(nearest, 0, lastIndex);
        render();
      }
    };

    prev?.addEventListener("click", () => goTo(index - 1));
    next?.addEventListener("click", () => goTo(index + 1));
    track.addEventListener("scroll", sync, { passive: true });

    // マウス・ペンはドラッグ、タッチはブラウザ標準のスワイプで操作する
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startScrollLeft = 0;

    track.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch" || event.button !== 0) return;

      dragging = true;
      moved = false;
      startX = event.clientX;
      startScrollLeft = track.scrollLeft;

      // ドラッグ中はスナップを止めて、ポインターの位置に追従させる
      track.style.scrollSnapType = "none";

      try {
        track.setPointerCapture(event.pointerId);
      } catch {
        // ポインターキャプチャ非対応の環境ではそのままドラッグを続ける
      }
    });

    track.addEventListener("pointermove", (event) => {
      if (!dragging) return;

      const distance = event.clientX - startX;
      if (Math.abs(distance) > 3) moved = true;

      track.scrollLeft = startScrollLeft - distance;
    });

    const endDrag = (event) => {
      if (!dragging) return;

      dragging = false;
      track.style.scrollSnapType = "";

      if (track.hasPointerCapture?.(event.pointerId)) {
        track.releasePointerCapture(event.pointerId);
      }

      if (moved) {
        goTo(Math.round(track.scrollLeft / track.clientWidth));
      }
    };

    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);

    window.addEventListener("resize", () => {
      track.scrollTo({ left: index * track.clientWidth, behavior: "auto" });
    });

    render();
  };

  document.querySelectorAll("[data-slider]").forEach(initSlider);
})();
