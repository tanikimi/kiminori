(() => {
  const FEEDBACK_DURATION = 2000; // ms（チェックアイコンを表示する時間）

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch {
        // 権限などで失敗した場合はフォールバックを試す
      }
    }

    // Clipboard API が使えない環境向けのフォールバック
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();

    const copied = document.execCommand("copy");
    textarea.remove();

    if (!copied) throw new Error("Copy failed");
  };

  document.querySelectorAll("[data-copy-link]").forEach((button) => {
    const icon = button.querySelector("[data-copy-icon]");
    const url = button.dataset.url;
    let locked = false; // チェック表示が終わるまで再コピーを受け付けない

    button.addEventListener("click", async () => {
      if (!url || locked) return;

      locked = true;

      try {
        await copyText(url);
      } catch (error) {
        locked = false;
        console.error("リンクのコピーに失敗しました", error);
        return;
      }

      if (!icon) {
        locked = false;
        return;
      }

      icon.dataset.copied = "true";

      window.setTimeout(() => {
        icon.dataset.copied = "false";
        locked = false;
      }, FEEDBACK_DURATION);
    });
  });
})();
