import { describe, it, expect } from 'vitest';
import { escapeHtml } from './html';

describe('escapeHtml', () => {
  it('neutralise les balises et les guillemets', () => {
    expect(escapeHtml('<a href="x">l\'été & co</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;l&#39;été &amp; co&lt;/a&gt;'
    );
  });

  it('laisse un texte ordinaire intact', () => {
    expect(escapeHtml('Alpinisme niveau 2, 6a')).toBe('Alpinisme niveau 2, 6a');
  });
});
