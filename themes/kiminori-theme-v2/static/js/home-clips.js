(() => {
    const SPEED = 30; // px / second
    const INERTIA_FRICTION = 0.25; // 秒（慣性の減衰時定数）
    const INERTIA_MIN_SPEED = 80; // px / second（これ以下では慣性なし）
    const INERTIA_STOP_SPEED = 35; // px / second（これ以下で自動スクロールに戻す）
    const INERTIA_MAX_SPEED = 1200; // px / second
    const CLICK_DRAG_THRESHOLD = 8; // px（これ以上動いたらドラッグ、未満ならクリック）
    const ROTATION_DEG = 12;
    const ROTATION = (ROTATION_DEG * Math.PI) / 180;
    const COS = Math.cos(ROTATION);
    const SIN = Math.sin(ROTATION);

    const mod = (value, length) => ((value % length) + length) % length;
    const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

    document.querySelectorAll("[data-clip-stage]").forEach((stage) => {
        // 旧実装の複製が残っている場合は取り除く
        stage.querySelectorAll("[data-clip-clone]").forEach((clone) => clone.remove());

        const cardsInDom = () =>
            [...stage.children].filter(
                (el) => el.nodeType === Node.ELEMENT_NODE && !el.hasAttribute("data-clip-clone"),
            );

        // DOMの並びが、そのままループを流れる順番になる
        let order = cardsInDom();
        if (!order.length) return;

        const prepareCard = (card) => {
            card.style.position = "absolute";
            card.style.top = "0";
            card.style.left = "0";
            card.style.transformOrigin = "center";
            card.style.transform = `translate3d(0, 0, 0) rotate(${ROTATION_DEG}deg)`;
        };

        order.forEach(prepareCard);

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

        let phase = 0;
        let metrics = null;
        let auto = !reducedMotion.matches;
        let inertiaVelocity = 0;
        let drag = null;
        let suppressClick = false;
        let suppressClickTimer = 0;
        let lastFrame = 0;

        const measure = () => {
            const cards = cardsInDom();
            if (!cards.length) {
                order = [];
                metrics = null;
                return;
            }
            order = cards;

            const cardWidth = cards.reduce((width, card) => Math.max(width, card.offsetWidth), 0) || 256;
            const gapValue = parseFloat(getComputedStyle(stage).getPropertyValue("--clip-gap"));
            const gap = Number.isFinite(gapValue) ? gapValue : 16;
            const pitch = cardWidth + gap;
            const count = cards.length;
            // 枚数の偶奇に関わらず、位相が常に pitch 間隔で均等に並ぶようにする
            const loopLength = count * pitch;
            const rowLength = loopLength / 2;

            const maxHeight = cards.reduce((height, card) => Math.max(height, card.offsetHeight), 0);
            const rowGapValue = parseFloat(getComputedStyle(stage).getPropertyValue("--clip-row-gap"));
            const rowGap = Number.isFinite(rowGapValue) ? rowGapValue : 40;

            const stageWidth = stage.clientWidth;
            const stageHeight = stage.clientHeight;
            if (!stageWidth || !stageHeight) return;

            // 2段分のコンテンツをステージの中央に置く
            const contentHeight = maxHeight * 2 + rowGap;
            const offsetY = (stageHeight - contentHeight) / 2;
            const centerX = stageWidth / 2;
            const topLaneCenterY = offsetY + maxHeight / 2;
            const bottomLaneCenterY = offsetY + maxHeight + rowGap + maxHeight / 2;

            // 折り返しはカード全体がステージの外に出る位置で行い、左右の余白を均等にする
            const exitX = (stageWidth - rowLength - cardWidth) / 2;
            const enterX = exitX + rowLength;

            metrics = {
                cardWidth,
                pitch,
                count,
                rowLength,
                loopLength,
                exitX,
                enterX,
                stageWidth,
                maxHeight,
                centerX,
                topLaneCenterY,
                bottomLaneCenterY,
            };
        };

        const updateTabindex = (card, visible) => {
            if (visible) {
                if (card.dataset.clipOffscreen === "true") {
                    card.removeAttribute("tabindex");
                    delete card.dataset.clipOffscreen;
                }
            } else if (card.dataset.clipOffscreen !== "true") {
                card.setAttribute("tabindex", "-1");
                card.dataset.clipOffscreen = "true";
            }
        };

        const render = () => {
            if (!metrics) return;

            const {
                cardWidth,
                pitch,
                rowLength,
                loopLength,
                exitX,
                enterX,
                stageWidth,
                maxHeight,
                centerX,
                topLaneCenterY,
                bottomLaneCenterY,
            } = metrics;

            order.forEach((card, index) => {
                const position = mod(phase + index * pitch, loopLength);
                const isTop = position < rowLength;
                const x = isTop ? enterX - position : exitX + (position - rowLength);
                const width = card.offsetWidth;
                const height = card.offsetHeight;
                const laneCenterY = isTop ? topLaneCenterY : bottomLaneCenterY;

                // 回転前の段の中心から見たカード中心の位置
                const dx = x + width / 2 - centerX;
                const dy = height / 2 - maxHeight / 2;
                const cardCenterX = centerX + COS * dx - SIN * dy;
                const cardCenterY = laneCenterY + SIN * dx + COS * dy;

                card.style.transform = `translate3d(${(cardCenterX - width / 2).toFixed(2)}px, ${(cardCenterY - height / 2).toFixed(2)}px, 0) rotate(${ROTATION_DEG}deg)`;

                const lane = isTop ? "top" : "bottom";
                if (card.dataset.clipLane !== lane) card.dataset.clipLane = lane;

                // 画面外のカードにはキーボードフォーカスが当たらないようにする
                updateTabindex(card, x + cardWidth > 0 && x < stageWidth);
            });
        };

        const tick = (now) => {
            if (!lastFrame) lastFrame = now;
            const delta = clamp((now - lastFrame) / 1000, 0, 0.05);
            lastFrame = now;

            if (drag?.dragging) {
                // ドラッグ中は pointermove 側で phase を更新する
            } else if (inertiaVelocity !== 0 && metrics) {
                phase = mod(phase + inertiaVelocity * delta, metrics.loopLength);
                inertiaVelocity *= Math.exp(-delta / INERTIA_FRICTION);

                if (Math.abs(inertiaVelocity) < INERTIA_STOP_SPEED) {
                    inertiaVelocity = 0;
                    auto = !reducedMotion.matches;
                }
            } else if (auto && metrics) {
                phase = mod(phase + SPEED * delta, metrics.loopLength);
            }

            render();
            requestAnimationFrame(tick);
        };

        const suppressNextClick = () => {
            suppressClick = true;
            clearTimeout(suppressClickTimer);
            suppressClickTimer = window.setTimeout(() => {
                suppressClick = false;
            }, 400);
        };

        stage.addEventListener(
            "click",
            (event) => {
                if (!suppressClick) return;

                suppressClick = false;
                clearTimeout(suppressClickTimer);
                event.preventDefault();
                event.stopImmediatePropagation();
            },
            true,
        );

        // 掴んだカードが上段なら左へ、下段なら右へ流す
        const chooseLane = (event) => {
            const card = event.target.closest("a");
            if (card && stage.contains(card)) {
                if (card.dataset.clipLane === "top") return -1;
                if (card.dataset.clipLane === "bottom") return 1;
            }

            const rect = stage.getBoundingClientRect();
            return event.clientY < rect.top + rect.height / 2 ? -1 : 1;
        };

        stage.addEventListener("pointerdown", (event) => {
            if (drag || (event.pointerType === "mouse" && event.button !== 0)) return;

            // 前回のドラッグ用のクリック抑止が残っていても、この操作には影響させない
            suppressClick = false;
            clearTimeout(suppressClickTimer);

            // 前の慣性が残っていたら、自動スクロールを再開しておく
            inertiaVelocity = 0;
            auto = !reducedMotion.matches;

            drag = {
                pointerId: event.pointerId,
                direction: chooseLane(event),
                startX: event.clientX,
                startY: event.clientY,
                startPhase: phase,
                lastX: event.clientX,
                lastY: event.clientY,
                lastTime: performance.now(),
                velocity: 0,
                samples: 0,
                dragging: false,
                captured: false,
            };
        });

        stage.addEventListener("pointermove", (event) => {
            if (!drag || event.pointerId !== drag.pointerId) return;

            const dx = event.clientX - drag.startX;
            const dy = event.clientY - drag.startY;

            if (!drag.dragging) {
                if (Math.hypot(dx, dy) < CLICK_DRAG_THRESHOLD) return;

                drag.dragging = true;
                auto = false;
                inertiaVelocity = 0;

                // スロップ分は移動に含めず、ここからドラッグを開始する
                drag.startX = event.clientX;
                drag.startY = event.clientY;
                drag.startPhase = phase;
                drag.lastX = event.clientX;
                drag.lastY = event.clientY;
                drag.lastTime = performance.now();
                drag.velocity = 0;
                drag.samples = 0;

                stage.classList.add("is-dragging");

                try {
                    stage.setPointerCapture(event.pointerId);
                    drag.captured = true;
                } catch {
                    // 合成イベントなど、ポインタが有効でない場合はキャプチャしない
                }

                return;
            }

            if (!metrics) return;

            const distance = (event.clientX - drag.startX) * COS + (event.clientY - drag.startY) * SIN;
            phase = mod(drag.startPhase + drag.direction * distance, metrics.loopLength);

            const now = performance.now();
            const elapsed = now - drag.lastTime;

            if (elapsed > 0) {
                const stepDistance = (event.clientX - drag.lastX) * COS + (event.clientY - drag.lastY) * SIN;
                const instant = clamp(
                    (drag.direction * stepDistance * 1000) / elapsed,
                    -INERTIA_MAX_SPEED * 2,
                    INERTIA_MAX_SPEED * 2,
                );

                drag.velocity = drag.samples ? drag.velocity * 0.6 + instant * 0.4 : instant;
                drag.samples += 1;
                drag.lastX = event.clientX;
                drag.lastY = event.clientY;
                drag.lastTime = now;
            }

            if (event.cancelable) event.preventDefault();
        });

        const endDrag = (event) => {
            if (!drag || event.pointerId !== drag.pointerId) return;

            const state = drag;
            drag = null;

            if (state.captured && stage.hasPointerCapture(event.pointerId)) {
                stage.releasePointerCapture(event.pointerId);
            }

            // 動いていない場合はタップとして、ネイティブのクリックに任せる
            if (!state.dragging) return;

            stage.classList.remove("is-dragging");
            suppressNextClick();

            if (event.type !== "pointerup") {
                auto = !reducedMotion.matches;
                return;
            }

            // 指を止めてから離した場合は、その分だけ速度を落とす
            const idle = Math.max(0, performance.now() - state.lastTime);
            state.velocity *= Math.exp(-idle / 120);

            if (Math.abs(state.velocity) >= INERTIA_MIN_SPEED) {
                inertiaVelocity = clamp(state.velocity, -INERTIA_MAX_SPEED, INERTIA_MAX_SPEED);
                auto = false;
            } else {
                inertiaVelocity = 0;
                auto = !reducedMotion.matches;
            }
        };

        stage.addEventListener("pointerup", endDrag);
        stage.addEventListener("pointercancel", endDrag);
        stage.addEventListener("lostpointercapture", (event) => {
            // タッチでは pointerdown の対象が暗黙的にキャプチャされており、
            // stage に付け替える際に子要素側でも lostpointercapture が発火する。
            // それはドラッグ継続のためのものなので、stage 自身が失った場合だけ終了する。
            if (event.target !== stage) return;
            endDrag(event);
        });
        stage.addEventListener("dragstart", (event) => event.preventDefault());
        stage.addEventListener("focusin", () => {
            if (stage.scrollLeft !== 0) stage.scrollLeft = 0;
            if (stage.scrollTop !== 0) stage.scrollTop = 0;
        });

        const observedCards = new Set();
        const cardResizeObserver = new ResizeObserver(() => {
            measure();
            render();
        });

        order.forEach((card) => {
            cardResizeObserver.observe(card);
            observedCards.add(card);
        });

        new ResizeObserver(() => {
            measure();
            render();
        }).observe(stage);

        const syncCards = () => {
            const domCards = cardsInDom();
            const domSet = new Set(domCards);
            const sameOrder =
                domCards.length === order.length && domCards.every((card, index) => card === order[index]);

            observedCards.forEach((card) => {
                if (domSet.has(card)) return;
                cardResizeObserver.unobserve(card);
                observedCards.delete(card);
            });

            domCards.forEach((card) => {
                if (observedCards.has(card)) return;
                prepareCard(card);
                cardResizeObserver.observe(card);
                observedCards.add(card);
            });

            if (sameOrder) return;

            order = domCards;
            if (!order.length) {
                metrics = null;
                return;
            }

            measure();
            render();
        };

        new MutationObserver(syncCards).observe(stage, { childList: true });

        reducedMotion.addEventListener?.("change", () => {
            if (reducedMotion.matches) {
                auto = false;
            } else if (!drag && inertiaVelocity === 0) {
                auto = true;
            }
        });

        measure();
        render();
        lastFrame = performance.now();
        requestAnimationFrame(tick);
    });
})();
