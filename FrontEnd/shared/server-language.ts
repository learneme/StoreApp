import { applyLanguage, getStoredLanguage, setStoredLanguage } from "./localizer";

const language = getStoredLanguage();
setStoredLanguage(language);
if (!document.body.hasAttribute("data-native-language")) applyLanguage(language);
document.querySelectorAll<HTMLSelectElement>("[data-language-picker]").forEach(select => {
  select.value = language;
  select.addEventListener("change", () => {
    const next = select.value;
    if (next !== "en" && next !== "fr" && next !== "ar") return;
    setStoredLanguage(next);
    if (select.hasAttribute("data-native")) window.location.reload();
    else applyLanguage(next);
  });
});
