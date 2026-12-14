const JSON_LD_ESCAPES: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
};

/**
 * Sérialise des données structurées pour une balise
 * `<script type="application/ld+json">` injectée via dangerouslySetInnerHTML.
 *
 * JSON.stringify laisse passer `</script>` tel quel : une valeur importée de la
 * FFCAM (titre, lieu, discipline…) pourrait alors fermer la balise et injecter
 * du HTML. Les échappements <, > et & sont du JSON valide :
 * le contenu relu par les moteurs est identique, mais le navigateur n'y voit
 * plus aucune balise (recommandation de la doc Next.js pour le JSON-LD).
 */
export function toJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/[<>&]/g, c => JSON_LD_ESCAPES[c]);
}
