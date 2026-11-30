const memoToggle = document.getElementById("memo-toggle");
const memos = document.querySelectorAll(".memo");
const tagFilters = document.querySelectorAll("[data-tag-filter]");
const clipCards = document.querySelectorAll("[data-clip-card]");

let activeTag = null;

const syncTagFilter = () => {
  tagFilters.forEach((filter) => {
    const isActive = filter.dataset.tagFilter === activeTag;
    filter.setAttribute("aria-pressed", String(isActive));
  });

  clipCards.forEach((card) => {
    card.classList.toggle(
      "hidden",
      activeTag !== null && card.dataset.tag !== activeTag,
    );
  });
};

tagFilters.forEach((filter) => {
  filter.addEventListener("click", () => {
    activeTag =
      activeTag === filter.dataset.tagFilter ? null : filter.dataset.tagFilter;
    syncTagFilter();
  });
});

const syncMemos = () => {
  memos.forEach((memo) => {
    memo.classList.toggle("hidden", !memoToggle.checked);
  });
};

if (memoToggle) {
  memoToggle.addEventListener("change", syncMemos);
  syncMemos();
}

syncTagFilter();
