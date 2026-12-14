import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ObfuscatedInscriptionButton from './ObfuscatedInscriptionButton';

describe('ObfuscatedInscriptionButton', () => {
  it("ouvre une demande d'inscription par e-mail quand il reste des places", () => {
    render(<ObfuscatedInscriptionButton email="orga@example.org" formationTitle="Stage neige" />);

    const lien = screen.getByRole('link', { name: /Demande d'inscription/ });
    expect(lien.getAttribute('href')).toMatch(/^mailto:orga@example\.org\?subject=/);
  });

  it("formation complète : bouton désactivé, sans lien d'inscription", () => {
    render(<ObfuscatedInscriptionButton email="orga@example.org" formationTitle="Stage neige" disabled />);

    expect(screen.getByRole('button', { name: 'Formation complète' })).toBeDisabled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
  });
});
