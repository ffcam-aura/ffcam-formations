import { describe, it, expect, vi } from 'vitest';
import { FormationRepository } from './FormationRepository';
import { prisma } from '@/lib/prisma';
import { formationSchema } from '@/types/formation';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    formations: { findUnique: vi.fn() },
  },
}));

const prismaRow = {
  id: 42,
  reference: 'REF123',
  titre: 'Formation Test',
  discipline_id: null,
  information_stagiaire: null,
  nombre_participants: 10,
  places_restantes: null,
  hebergement_id: null,
  tarif: null,
  lieu_id: null,
  organisateur: 'Org Test',
  responsable: 'Responsable Test',
  email_contact: null,
  first_seen_at: new Date('2024-01-01T00:00:00.000Z'),
  last_seen_at: new Date('2024-01-02T00:00:00.000Z'),
  status: 'active',
  created_at: null,
  updated_at: null,
  disciplines: null,
  lieux: null,
  types_hebergement: null,
  formations_dates: [],
  formations_documents: [
    { id: 1, formation_id: 42, type: null, nom: 'Fiche', url: 'https://example.org/f.pdf', created_at: null, updated_at: null },
  ],
};

// La ligne Prisma typée fait apparaître les colonnes nullables que le DTO
// Formation déclare non nulles : la projection doit rester conforme au schéma.
describe('FormationRepository - colonnes nullables', () => {
  it('remplace un type de document nul par une chaîne vide', async () => {
    vi.mocked(prisma.formations.findUnique).mockResolvedValue(prismaRow as never);

    const formation = await new FormationRepository().findFormationByReference('REF123');

    expect(formation?.documents).toEqual([{ type: '', nom: 'Fiche', url: 'https://example.org/f.pdf' }]);
    expect(formationSchema.parse(formation)).toBeTruthy();
  });
});
