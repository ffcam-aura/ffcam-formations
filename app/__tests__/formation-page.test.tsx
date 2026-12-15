import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FormationPage, { generateMetadata } from '@/app/formation/[slug]/page'
import { makeFormation } from '@/test/factories'
import { findCachedFormation, getCachedFormations, getCachedLastSync } from '@/lib/cachedFormations'
import type { Formation } from '@/types/formation'

vi.mock('@/lib/cachedFormations', () => ({
  findCachedFormation: vi.fn(),
  getCachedFormations: vi.fn(),
  getCachedLastSync: vi.fn(),
}))
vi.mock('@/components/seo/StructuredData', () => ({
  FormationStructuredData: () => null,
  BreadcrumbStructuredData: () => null,
}))
vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('NEXT_NOT_FOUND') },
}))

const LAST_SYNC = '2026-12-14T04:00:38.000Z'
const AVERTISSEMENT = "Cette formation n'apparaît plus sur le site de la FFCAM"
const slug = 'stage-ski-chamonix-2027SNSMINI93706'

const enLigne = makeFormation({
  reference: '2027SNSMINI93706',
  titre: 'Stage ski',
  lieu: 'Chamonix',
  discipline: 'Ski alpinisme',
  dates: ['2027-02-06T00:00:00.000Z', '2027-02-08T00:00:00.000Z'],
  placesRestantes: 8,
  nombreParticipants: 10,
  lastSeenAt: LAST_SYNC,
})
// Exemple de l'audit : vue pour la dernière fois le 07/12, toujours « 8 places »
const retiree = { ...enLigne, lastSeenAt: '2026-12-07T04:00:12.000Z' }

const params = Promise.resolve({ slug })
const afficher = async (formation: Formation) => {
  vi.mocked(findCachedFormation).mockResolvedValue(formation)
  return render(await FormationPage({ params }))
}

describe('Fiche formation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-14T19:00:00.000Z'))
    vi.mocked(getCachedFormations).mockResolvedValue([])
    vi.mocked(getCachedLastSync).mockResolvedValue(LAST_SYNC)
  })
  afterEach(() => vi.useRealTimers())

  it('affiche les places disponibles d’une formation en ligne', async () => {
    await afficher(enLigne)

    expect(screen.getByText('8 / 10 places disponibles')).toBeInTheDocument()
    expect(screen.getByText('8 places restantes')).toBeInTheDocument()
    expect(screen.queryByText(AVERTISSEMENT)).not.toBeInTheDocument()
  })

  it('remplace les places par un avertissement quand la formation a disparu du site FFCAM', async () => {
    await afficher(retiree)

    expect(screen.getAllByText(AVERTISSEMENT)).toHaveLength(2)
    expect(screen.queryByText(/places disponibles/)).not.toBeInTheDocument()
    expect(screen.queryByText(/places restantes/)).not.toBeInTheDocument()
  })

  it("ne présume rien si la date de dernière synchronisation est illisible", async () => {
    vi.mocked(getCachedLastSync).mockRejectedValue(new Error('base endormie'))
    await afficher(retiree)

    expect(screen.queryByText(AVERTISSEMENT)).not.toBeInTheDocument()
  })

  it("formation retirée : pas de demande d'inscription, bouton inactif", async () => {
    await afficher(retiree)

    expect(screen.getByRole('button', { name: 'Inscription indisponible' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: /inscription/i })).not.toBeInTheDocument()
  })

  it('formation retirée sans e-mail : pas de lien vers la FFCAM non plus', async () => {
    await afficher({ ...retiree, emailContact: null })

    expect(screen.getByRole('button', { name: 'Inscription indisponible' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: /inscri/i })).not.toBeInTheDocument()
  })

  it('formation complète sans e-mail : bouton désactivé, sans lien', async () => {
    await afficher({ ...enLigne, emailContact: null, placesRestantes: 0 })

    expect(screen.getByRole('button', { name: 'Formation complète' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: /Formation complète/ })).not.toBeInTheDocument()
  })

  it('annonce des dates à confirmer sans afficher « 0 jour(s) »', async () => {
    await afficher({ ...enLigne, dates: [] })

    expect(screen.getByText('Dates à confirmer')).toBeInTheDocument()
    expect(screen.queryByText(/jour\(s\)/)).not.toBeInTheDocument()
  })

  describe('metadata', () => {
    it('déclare l’URL canonique de la fiche', async () => {
      vi.mocked(findCachedFormation).mockResolvedValue(enLigne)
      const metadata = await generateMetadata({ params: Promise.resolve({ slug: 'ancien-titre-2027SNSMINI93706' }) })

      expect(metadata.alternates?.canonical).toBe('/formation/stage-ski-chamonix-2027SNSMINI93706')
      expect(metadata.description).toBe('Formation Ski alpinisme du 06/02/2027 au 08/02/2027 à Chamonix. 8 places disponibles. Tarif: 500€')
    })

    it("n'annonce pas de places pour une formation retirée du site FFCAM", async () => {
      vi.mocked(findCachedFormation).mockResolvedValue(retiree)
      const metadata = await generateMetadata({ params })

      expect(metadata.description).toContain(AVERTISSEMENT)
      expect(metadata.description).not.toContain('places disponibles')
    })

    it('décrit une fiche introuvable sans entité HTML', async () => {
      vi.mocked(findCachedFormation).mockResolvedValue(null)
      const metadata = await generateMetadata({ params })

      expect(metadata.description).toBe("Cette formation n'existe pas ou n'est plus disponible.")
    })
  })
})
