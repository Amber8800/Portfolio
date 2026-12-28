(() => {
  const reader = document.querySelector(".case-reader");
  const pages = [...reader.querySelectorAll("[data-case-page]")];
  const pager = document.querySelector(".case-footer");
  const previous = pager.querySelector("[data-previous]");
  const next = pager.querySelector("[data-next]");
  const number = pager.querySelector(".case-page-number");
  const zoom = document.querySelector("[data-zoom]");
  let current = -1;

  function indexFromHash(hash) {
    const target = document.getElementById(hash.slice(1));
    return pages.indexOf(target?.closest("[data-case-page]"));
  }

  function showPage(index, focusHeading = false) {
    if (index === current) return;
    if (current >= 0) reader.dataset.turn = index > current ? "forward" : "backward";
    pages.forEach((page, pageIndex) => { page.hidden = pageIndex !== index; });
    current = index;
    previous.setAttribute("aria-disabled", String(index === 0));
    next.setAttribute("aria-disabled", String(index === pages.length - 1));
    number.textContent = `${index + 1} / ${pages.length}`;
    reader.scrollTo(0, 0);
    if (focusHeading) {
      const heading = pages[index].querySelector("h1, h2");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  function goToPage(index, focusHeading = false) {
    if (index < 0 || index >= pages.length || index === current) return;
    const hash = `#${pages[index].id}`;
    try {
      history.pushState(null, "", hash);
    } catch {
      location.hash = hash;
    }
    showPage(index, focusHeading);
  }

  previous.addEventListener("click", () => goToPage(current - 1));
  next.addEventListener("click", () => goToPage(current + 1));
  zoom.addEventListener("click", () => {
    const enlarged = reader.toggleAttribute("data-zoomed");
    zoom.setAttribute("aria-pressed", String(enlarged));
    reader.scrollTo(0, 0);
  });
  document.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey) return;
    const index = indexFromHash(link.hash);
    if (index < 0) return;
    event.preventDefault();
    goToPage(index, true);
  });
  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest?.("input, textarea, select, [contenteditable]") ||
        !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    goToPage(current + (event.key === "ArrowRight" ? 1 : -1));
  });
  window.addEventListener("hashchange", () => showPage(Math.max(0, indexFromHash(location.hash))));

  document.body.classList.add("is-paginated");
  pager.hidden = false;
  zoom.hidden = false;
  showPage(Math.max(0, indexFromHash(location.hash)));
})();
