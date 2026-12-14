const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Échappe une valeur avant de l'interpoler dans du HTML construit à la main
 * (emails). Convient au contenu texte comme aux attributs entre guillemets.
 */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => HTML_ESCAPES[c]);
}

/**
 * Renvoie l'URL si elle est absolue et en http(s), null sinon
 * (javascript:, data:, chemin relatif, valeur illisible…).
 */
export function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}
