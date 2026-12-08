import { translateString, type Lang } from "./translations";

export type { Lang };

/** Shared storage key so the chosen language follows the user between apps. */
export const LANGUAGE_KEY = "learnme:language";

const TEXT_ATTRIBUTES = [
  "placeholder",
  "title",
  "aria-label",
  "aria-description",
  "alt",
  "aria-placeholder",
] as const;

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEMPLATE",
  "CODE",
  "PRE",
  "KBD",
  "SAMP",
]);

const SKIP_SELECTOR = "[data-no-translate], [contenteditable='true'], [contenteditable='']";

type AttributeState = Record<string, { source: string; translated: string }>;

const textState = new WeakMap<Text, { source: string; translated: string }>();
const attributeState = new WeakMap<Element, AttributeState>();

let currentLang: Lang = getStoredLanguage();
let observer: MutationObserver | null = null;
let originalTitle: string | null = null;

export function getStoredLanguage(): Lang {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_KEY);
    if (stored === "ar" || stored === "en" || stored === "fr") return stored;
  } catch {
    /* storage may be unavailable (private mode, embedded views) */
  }
  return "en";
}

export function setStoredLanguage(lang: Lang): void {
  document.cookie = `django_language=${lang};path=/;max-age=31536000;SameSite=Lax`;
  try {
    window.localStorage.setItem(LANGUAGE_KEY, lang);
  } catch {
    /* ignore unavailable storage */
  }
}

function isSkippedElement(element: Element | null): boolean {
  if (!element) return false;
  if (SKIP_TAGS.has(element.tagName)) return true;
  return Boolean(element.closest?.(SKIP_SELECTOR));
}

function translateTextNode(node: Text): void {
  if (isSkippedElement(node.parentElement)) return;
  if (node.parentElement?.tagName === "TEXTAREA") return;
  const value = node.nodeValue ?? "";
  if (!value.trim()) return;

  const previous = textState.get(node);
  if (previous && previous.translated === value) return;

  const translated = translateString(value, currentLang);
  if (translated === value) return;

  textState.set(node, { source: value, translated });
  node.nodeValue = translated;
}

function translateAttributes(element: Element): void {
  if (isSkippedElement(element)) return;
  let state = attributeState.get(element);
  for (const name of TEXT_ATTRIBUTES) {
    const value = element.getAttribute(name);
    if (!value || !value.trim()) continue;

    const previous = state?.[name];
    if (previous && previous.translated === value) continue;

    const translated = translateString(value, currentLang);
    if (translated === value) continue;

    if (!state) {
      state = {};
      attributeState.set(element, state);
    }
    state[name] = { source: value, translated };
    element.setAttribute(name, translated);
  }
}

function translateTextWithin(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNode(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;

  const element = root as Element;
  if (element.nodeType === Node.ELEMENT_NODE) {
    if (isSkippedElement(element)) return;
    translateAttributes(element);
    element.querySelectorAll("*").forEach(translateAttributes);
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return isSkippedElement((node as Text).parentElement)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT;
    },
  });
  let node = walker.nextNode();
  while (node) {
    translateTextNode(node as Text);
    node = walker.nextNode();
  }
}

function translateTitle(): void {
  if (originalTitle === null) originalTitle = document.title;
  if (currentLang === "en") return;
  const translated = translateString(originalTitle, currentLang);
  if (translated !== originalTitle && document.title !== translated) {
    document.title = translated;
  }
}

function handleMutations(mutations: MutationRecord[]): void {
  if (currentLang === "en") return;

  for (const mutation of mutations) {
    if (mutation.type === "characterData") {
      translateTextNode(mutation.target as Text);
    } else if (mutation.type === "childList") {
      mutation.addedNodes.forEach((node) => translateTextWithin(node));
    } else if (mutation.type === "attributes" && mutation.attributeName) {
      translateAttributes(mutation.target as Element);
    }
  }
  translateTitle();
}

function ensureObserver(): void {
  if (observer) return;
  observer = new MutationObserver(handleMutations);
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...TEXT_ATTRIBUTES],
  });
}

function restoreEnglish(): void {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const state = textState.get(node as Text);
    if (state && (node as Text).nodeValue === state.translated) {
      (node as Text).nodeValue = state.source;
    }
    node = walker.nextNode();
  }

  document.body.querySelectorAll("*").forEach((element) => {
    const state = attributeState.get(element);
    if (!state) return;
    for (const name of TEXT_ATTRIBUTES) {
      const entry = state[name];
      if (entry && element.getAttribute(name) === entry.translated) {
        element.setAttribute(name, entry.source);
      }
    }
  });

  if (originalTitle !== null) document.title = originalTitle;
}

/** Apply a language to the document: direction, font class, and translated UI. */
export function applyLanguage(lang: Lang): void {
  if (lang !== currentLang) restoreEnglish();
  currentLang = lang;
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === "ar" ? "rtl" : "ltr";
  root.classList.toggle("lm-lang-ar", lang === "ar");
  root.classList.toggle("lm-lang-en", lang === "en");
  root.classList.toggle("lm-lang-fr", lang === "fr");

  ensureObserver();

  if (lang !== "en") {
    translateTextWithin(document.body);
    translateTitle();
  } else {
    restoreEnglish();
  }

  window.dispatchEvent(new CustomEvent("learnme:language", { detail: lang }));
}

/** Translate a single string in the current language (used by React components). */
export function translate(value: string, lang: Lang = currentLang): string {
  return translateString(value, lang);
}

type LocalizedRecord = Record<string, unknown>;

/**
 * Pick the Arabic version of a worker-entered value when Arabic is active.
 * Falls back to the English/base value when the Arabic field is empty.
 */
export function localized(
  item: LocalizedRecord | null | undefined,
  field: string,
  lang: Lang = currentLang,
): string {
  if (!item) return "";
  const base = item[field];
  const fallback = typeof base === "string" ? base : base == null ? "" : String(base);
  if (lang === "en") return fallback;
  const arabic = item[`${field}_${lang}`];
  return typeof arabic === "string" && arabic.trim() ? arabic : fallback;
}

/** Current language, useful outside React. */
export function currentLanguage(): Lang {
  return currentLang;
}
