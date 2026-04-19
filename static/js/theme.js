(() => {
  const THEMES = ["light", "dark", "cyberpunk", "ocean", "sunset"];
  const STORAGE_KEY = "soc-theme";
  const DEFAULT_THEME = "dark";

  function applyTheme(theme) {
    if (!THEMES.includes(theme)) theme = DEFAULT_THEME;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEY, theme);

    // Sync active state in the dropdown if present
    document.querySelectorAll("[data-theme-choice]").forEach((el) => {
      el.classList.toggle("active", el.dataset.themeChoice === theme);
    });
  }

  function getSavedTheme() {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_THEME;
  }

  // Apply immediately to avoid flash
  applyTheme(getSavedTheme());

  document.addEventListener("DOMContentLoaded", () => {
    // Re-apply after DOM ready so dropdown indicators update
    applyTheme(getSavedTheme());

    document.querySelectorAll("[data-theme-choice]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        applyTheme(el.dataset.themeChoice);
      });
    });
  });
})();
