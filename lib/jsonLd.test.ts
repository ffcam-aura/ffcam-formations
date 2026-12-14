import { describe, it, expect } from 'vitest';
import { toJsonLd } from './jsonLd';

describe('toJsonLd', () => {
  it('sérialise un objet en JSON relisible', () => {
    const data = { '@type': 'Course', name: 'Stage alpinisme', price: 120 };
    expect(JSON.parse(toJsonLd(data))).toEqual(data);
  });

  it('ne laisse jamais une balise </script> fermer le bloc', () => {
    const titre = '</script><script>alert(1)</script>';
    const out = toJsonLd({ name: titre });

    expect(out).not.toContain('<');
    expect(out).not.toMatch(/<\/script/i);
    // La donnée reste intacte une fois le JSON relu
    expect(JSON.parse(out).name).toBe(titre);
  });

  it('neutralise aussi les commentaires HTML et les entités', () => {
    const value = '<!-- x --> & y';
    const out = toJsonLd({ value });

    expect(out).not.toContain('<!--');
    expect(out).not.toContain('>');
    expect(out).not.toContain('&');
    expect(JSON.parse(out).value).toBe(value);
  });
});
