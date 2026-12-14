const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Échappe une valeur avant de l'insérer dans un email HTML (texte ou attribut entre guillemets).
 * Les données viennent de la page FFCAM ou de messages d'erreur : elles ne doivent jamais
 * pouvoir ajouter du balisage.
 */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => HTML_ESCAPES[c]);
}
