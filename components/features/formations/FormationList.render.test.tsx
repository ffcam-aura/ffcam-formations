import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import FormationList from './FormationList';
import { NavigationProvider } from '@/contexts/NavigationContext';
import { makeFormation } from '@/test/factories';

const formations = [
  makeFormation({ reference: 'A', titre: 'Stage A' }),
  makeFormation({ reference: 'B', titre: 'Stage B' }),
];

describe('FormationList', () => {
  it.each(['grid', 'list'] as const)('produit une liste valide, sans <li> imbriqués (vue %s)', (viewMode) => {
    const { container } = render(
      <NavigationProvider>
        <FormationList formations={formations} viewMode={viewMode} />
      </NavigationProvider>
    );

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(container.querySelectorAll('li li')).toHaveLength(0);
  });
});
