export function escapeText(value) {
    return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
}

export function escapeQuotedAttribute(value) {
    return escapeText(value).replaceAll('"', '&quot;');
}

export function escapeMarkup(value) {
    return escapeQuotedAttribute(value).replaceAll('>', '&gt;');
}
