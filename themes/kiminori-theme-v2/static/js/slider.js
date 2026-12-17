(() => {
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const SWIPE_RATIO = 0.15;
  const EDGE_RESISTANCE = 0.35;
  const DRAG_START_THRESHOLD = 8;

  const getTranslateX = (element) => {
    const transform = getComputedStyle(element).transform;
    if (!transform || transform === "none") return 0;
    const matrix = new DOMMatrixReadOnly(transform);
    return matrix.m41;
  };

  const initSlider = (slider) => {
    const track = slider.querySelector("[data-slider-track]");
    const slides = track ? [...track.children] : [];
    const prev = slider.querySelector("[data-slider-prev]");
    const next = slider.querySelector("[data-slider-next]");
    const counter = slider.querySelector("[data-slider-counter]");

    if (!track || slides.length === 0) return;

    const lastIndex = slides.length - 1;
    let index = 0;
    let width = track.clientWidth;
    let drag = null;

    const render = () => {
      if (counter) counter.textContent = `${index + 1} / ${slides.length}`;
      if (prev) prev.disabled = index === 0;
      if (next) next.disabled = index === lastIndex;
    };

    const setTranslate = (px) => {
      track.style.transform = `translateX(${px}px)`;
    };

    const goTo = (target) => {
      index = clamp(target, 0, lastIndex);
      render();
      track.style.transition = "";
      setTranslate(-index * width);
    };

    prev?.addEventListener("click", () => goTo(index - 1));
    next?.addEventListener("click", () => goTo(index + 1));

    slider.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(index - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(index + 1);
      }
    });

    const onPointerDown = (event) => {
      if (slides.length < 2) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;

      width = track.clientWidth;
      drag = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startPx: getTranslateX(track),
        dx: 0,
        active: false,
      };
    };

    const onPointerMove = (event) => {
      if (!drag || event.pointerId !== drag.id) return;

      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;

      if (!drag.active) {
        if (
          Math.abs(dx) < DRAG_START_THRESHOLD &&
          Math.abs(dy) < DRAG_START_THRESHOLD
        ) {
          return;
        }

        // 縦方向のスクロールが優先された場合はスワイプを中断する
        if (Math.abs(dy) > Math.abs(dx)) {
          drag = null;
          return;
        }

        drag.active = true;
        track.style.transition = "none";
        try {
          track.setPointerCapture(event.pointerId);
        } catch {
          // ポインタキャプチャ非対応でも続行する
        }
      }

      event.preventDefault();
      drag.dx = dx;

      let offset = dx;
      if (
        (index === 0 && dx > 0) ||
        (index === lastIndex && dx < 0)
      ) {
        offset = dx * EDGE_RESISTANCE;
      }

      setTranslate(drag.startPx + offset);
    };

    const finishDrag = (event, cancelled = false) => {
      if (!drag || event.pointerId !== drag.id) return;

      const { active, dx } = drag;
      drag = null;

      if (!active) return;

      if (cancelled) {
        goTo(index);
        return;
      }

      const threshold = Math.max(40, width * SWIPE_RATIO);

      if (dx <= -threshold) {
        goTo(index + 1);
      } else if (dx >= threshold) {
        goTo(index - 1);
      } else {
        goTo(index);
      }
    };

    track.addEventListener("pointerdown", onPointerDown);
    track.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", (event) => finishDrag(event));
    window.addEventListener("pointercancel", (event) =>
      finishDrag(event, true)
    );

    window.addEventListener("resize", () => {
      if (drag) return;
      width = track.clientWidth;
      setTranslate(-index * width);
    });

    render();
  };

  document.querySelectorAll("[data-slider]").forEach(initSlider);
})();
