import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FormationsToolbar } from './FormationsToolbar';
import type { DisplayOptions } from '@/hooks/useUrlFilters';

const updateDisplayInUrl = vi.fn();
let displayFromUrl: DisplayOptions = { sortOption: 'date-asc', viewMode: 'grid' };
vi.mock('@/hooks/useUrlFilters', () => ({
  useUrlFilters: () => ({ updateDisplayInUrl, getDisplayFromUrl: () => displayFromUrl }),
}));

const renderToolbar = (props: Partial<Parameters<typeof FormationsToolbar>[0]> = {}) => {
  const setSortOption = vi.fn();
  const setViewMode = vi.fn();
  render(
    <FormationsToolbar
      formationCount={3}
      sortOption="date-asc"
      setSortOption={setSortOption}
      viewMode="grid"
      setViewMode={setViewMode}
      {...props}
    />
  );
  return { setSortOption, setViewMode };
};

describe('FormationsToolbar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    displayFromUrl = { sortOption: 'date-asc', viewMode: 'grid' };
  });

  it("reprend le tri et la vue présents dans l'URL (retour d'une fiche)", () => {
    displayFromUrl = { sortOption: 'publication-date', viewMode: 'list' };
    const { setSortOption, setViewMode } = renderToolbar();

    expect(setSortOption).toHaveBeenCalledWith('publication-date');
    expect(setViewMode).toHaveBeenCalledWith('list');
    expect(updateDisplayInUrl).not.toHaveBeenCalled();
  });

  it("garde le tri choisi dans l'URL", () => {
    const { setSortOption } = renderToolbar({ viewMode: 'list' });

    fireEvent.change(screen.getByRole('combobox', { name: 'Trier les formations' }), { target: { value: 'price' } });

    expect(setSortOption).toHaveBeenCalledWith('price');
    expect(updateDisplayInUrl).toHaveBeenCalledWith({ sortOption: 'price', viewMode: 'list' });
  });

  it("garde la vue choisie dans l'URL et signale la vue active", () => {
    const { setViewMode } = renderToolbar({ sortOption: 'title' });

    expect(screen.getByRole('button', { name: 'Vue grille' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Vue liste' })).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: 'Vue liste' }));

    expect(setViewMode).toHaveBeenCalledWith('list');
    expect(updateDisplayInUrl).toHaveBeenCalledWith({ sortOption: 'title', viewMode: 'list' });
  });
});
