"""Small, dependency-free HTML sanitiser for article rich text.

The article editor produces a predictable subset of HTML.  Anything outside
that subset (scripts, iframes, event handlers, javascript: URLs, …) is removed
before the value is stored, so both the API and the Django admin stay safe.
"""

from html import escape
from html.parser import HTMLParser
from urllib.parse import urlparse

ALLOWED_TAGS = {
    "a",
    "b",
    "blockquote",
    "br",
    "code",
    "del",
    "div",
    "em",
    "figcaption",
    "figure",
    "h1",
    "h2",
    "h3",
    "h4",
    "hr",
    "i",
    "img",
    "li",
    "ol",
    "p",
    "pre",
    "s",
    "span",
    "strike",
    "strong",
    "table",
    "tbody",
    "td",
    "th",
    "thead",
    "tr",
    "u",
    "ul",
}

ALLOWED_ATTRIBUTES = {
    "a": {"href", "title", "target", "rel"},
    "blockquote": {"cite"},
    "code": {"class"},
    "div": {"class"},
    "img": {"src", "alt", "title", "width", "height"},
    "span": {"class"},
    "td": {"colspan", "rowspan"},
    "th": {"colspan", "rowspan"},
}

VOID_TAGS = {"br", "hr", "img"}

# These elements are removed together with everything inside them.
DROP_CONTENT_TAGS = {
    "applet",
    "audio",
    "button",
    "canvas",
    "embed",
    "form",
    "iframe",
    "input",
    "math",
    "noscript",
    "object",
    "script",
    "select",
    "style",
    "svg",
    "template",
    "textarea",
    "video",
}

SAFE_URL_SCHEMES = {"", "http", "https", "mailto", "tel"}


def _safe_url(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return ""
    lowered = value.lower().replace("\n", "").replace("\r", "")
    if lowered.startswith(("javascript:", "vbscript:", "data:")):
        return ""
    try:
        parsed = urlparse(value)
    except ValueError:
        return ""
    if parsed.scheme and parsed.scheme.lower() not in SAFE_URL_SCHEMES:
        return ""
    return value


def _safe_class(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return ""
    allowed = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 _-")
    if len(value) > 120 or any(char not in allowed for char in value):
        return ""
    return value


class _Sanitizer(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.open_tags: list[str] = []
        self.skip_depth = 0

    def _clean_attrs(self, tag: str, attrs) -> str:
        allowed = ALLOWED_ATTRIBUTES.get(tag, set())
        rendered: list[str] = []
        seen: set[str] = set()
        for name, value in attrs:
            name = (name or "").lower()
            if name not in allowed or name in seen:
                continue
            value = value or ""
            if name in {"href", "src", "cite"}:
                value = _safe_url(value)
                if not value:
                    continue
            elif name == "class":
                value = _safe_class(value)
                if not value:
                    continue
            elif name in {"target", "rel"}:
                value = value.strip()[:40]
            elif name in {"width", "height", "colspan", "rowspan"}:
                if not value.isdigit():
                    continue
            else:
                value = value.strip()[:240]
            seen.add(name)
            rendered.append(f' {name}="{escape(value, quote=True)}"')
        if tag == "a" and "target" in seen and "rel" not in seen:
            rendered.append(' rel="noopener noreferrer"')
        return "".join(rendered)

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag in DROP_CONTENT_TAGS:
            if tag not in {"input", "embed"}:
                self.skip_depth += 1
            return
        if self.skip_depth:
            return
        if tag not in ALLOWED_TAGS:
            return
        self.parts.append(f"<{tag}{self._clean_attrs(tag, attrs)}>")
        if tag not in VOID_TAGS:
            self.open_tags.append(tag)

    def handle_startendtag(self, tag, attrs):
        tag = tag.lower()
        if tag in DROP_CONTENT_TAGS or self.skip_depth:
            return
        if tag not in ALLOWED_TAGS:
            return
        self.parts.append(f"<{tag}{self._clean_attrs(tag, attrs)} />")

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in DROP_CONTENT_TAGS:
            if self.skip_depth:
                self.skip_depth -= 1
            return
        if self.skip_depth:
            return
        if tag not in ALLOWED_TAGS or tag in VOID_TAGS:
            return
        if tag not in self.open_tags:
            return
        while self.open_tags:
            current = self.open_tags.pop()
            self.parts.append(f"</{current}>")
            if current == tag:
                break

    def handle_data(self, data):
        if self.skip_depth:
            return
        self.parts.append(escape(data, quote=False))

    def handle_entityref(self, name):
        if not self.skip_depth:
            self.parts.append(f"&{escape(name, quote=False)};")

    def handle_charref(self, name):
        if not self.skip_depth:
            self.parts.append(f"&#{escape(name, quote=False)};")

    def get_html(self) -> str:
        while self.open_tags:
            self.parts.append(f"</{self.open_tags.pop()}>")
        return "".join(self.parts).strip()


def sanitize_html(value: str | None) -> str:
    """Return a cleaned version of *value* that is safe to render as HTML."""
    if not value:
        return ""
    parser = _Sanitizer()
    try:
        parser.feed(value)
        parser.close()
    except Exception:  # pragma: no cover - malformed markup should never crash a save
        return escape(value)
    return parser.get_html()
