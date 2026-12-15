import { describe, it, expect, vi } from 'vitest';
import { makeFormation } from '@/test/factories';

const { mockGetCachedFormations } = vi.hoisted(() => ({
  mockGetCachedFormations: vi.fn(),
}));

vi.mock('@/lib/cachedFormations', () => ({
  getCachedFormations: mockGetCachedFormations,
}));

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { GET } from '../formations/route';

describe('GET /api/formations', () => {
  it("ne renvoie ni l'e-mail ni le nom du responsable des formations", async () => {
    mockGetCachedFormations.mockResolvedValue([
      makeFormation({ reference: 'A', emailContact: 'benevole@example.org', responsable: 'Jean Dupont' }),
      makeFormation({ reference: 'B', emailContact: null, responsable: 'Marie Martin' }),
    ]);

    const response = await GET(new Request('http://localhost/api/formations', {
      headers: { 'x-forwarded-for': '203.0.113.10' },
    }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toHaveLength(2);
    for (const formation of body) {
      expect(formation).not.toHaveProperty('emailContact');
      expect(formation).not.toHaveProperty('responsable');
    }
    const raw = JSON.stringify(body);
    expect(raw).not.toContain('benevole@example.org');
    expect(raw).not.toContain('Jean Dupont');
  });

  it("garde les champs utilisés par l'accueil", async () => {
    const formation = makeFormation({ reference: 'C' });
    mockGetCachedFormations.mockResolvedValue([formation]);

    const response = await GET(new Request('http://localhost/api/formations', {
      headers: { 'x-forwarded-for': '203.0.113.11' },
    }));
    const [item] = await response.json();

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { emailContact, responsable, ...publicFields } = formation;
    expect(item).toEqual(publicFields);
  });

  it("renvoie un message d'erreur lisible, sans entité HTML", async () => {
    mockGetCachedFormations.mockRejectedValue(new Error('boom'));

    const response = await GET(new Request('http://localhost/api/formations', {
      headers: { 'x-forwarded-for': '203.0.113.11' },
    }));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.message).toBe("Une erreur inattendue s'est produite. Veuillez réessayer plus tard.");
  });
});
