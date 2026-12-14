import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Home from '@/app/(public)/page'
import { makeFormation } from '@/test/factories'
import { defaultFilters } from '@/hooks/userFormationsFilter'

const mockFormations = [
  makeFormation({ reference: 'MATH-1', titre: 'Formation Mathématiques', lieu: 'Paris', discipline: 'Mathématiques', organisateur: 'Org1' }),
  makeFormation({ reference: 'PHYS-1', titre: 'Formation Physique', lieu: 'Lyon', discipline: 'Physique', organisateur: 'Org2', placesRestantes: 0 }),
]

// Mock des hooks
vi.mock('@/hooks/useFormations', () => ({
  useFormations: vi.fn()
}))

vi.mock('@/hooks/userFormationsFilter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/userFormationsFilter')>()),
  useFormationFilters: vi.fn(() => ({
    filters: {},
    setFilters: vi.fn(),
    filteredFormations: mockFormations
  }))
}))

// Mock des composants pour éviter les erreurs de rendu ; on garde les props reçues par les filtres
const filtersProps = vi.hoisted(() => ({ current: {} as Record<string, unknown> }))
vi.mock('@/components/features/formations/FormationsFilters', () => ({
  default: (props: Record<string, unknown>) => {
    filtersProps.current = props
    return <div data-testid="filters">Filters</div>
  }
}))

vi.mock('@/components/features/formations/FormationList', () => ({
  default: () => <div data-testid="formation-list">Formation List</div>
}))

vi.mock('@/components/features/formations/FormationsHeader', () => ({
  FormationsHeader: () => <div data-testid="formations-header">Header</div>
}))

vi.mock('@/components/features/formations/FormationsToolbar', () => ({
  FormationsToolbar: () => <div data-testid="formations-toolbar">Toolbar</div>
}))

// Import du mock pour pouvoir contrôler les retours
import { useFormations } from '@/hooks/useFormations'
import { useFormationFilters } from '@/hooks/userFormationsFilter'

describe('Home', () => {
  it('should render loading state', () => {
    vi.mocked(useFormations).mockReturnValue({
      formations: [],
      lastSyncDate: "",
      loading: true,
      error: null,
      retry: undefined,
      retryCount: 0
    })

    render(<Home />)
    expect(screen.getByTestId('spinner')).toBeInTheDocument()
  })

  it('should render error state', () => {
    vi.mocked(useFormations).mockReturnValue({
      formations: [],
      lastSyncDate: "",
      loading: false,
      error: { message: "Erreur de chargement", type: 'server', canRetry: true },
      retry: vi.fn(),
      retryCount: 0
    })

    const { container } = render(<Home />)
    expect(screen.getByText('Erreur du serveur')).toBeInTheDocument()
    expect(screen.getByText('Erreur de chargement')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Réessayer/ })).toBeInTheDocument()
    expect(container.textContent).not.toContain('&apos;')
  })

  it("affiche le titre d'une erreur inconnue sans entité HTML", () => {
    vi.mocked(useFormations).mockReturnValue({
      formations: [],
      lastSyncDate: "",
      loading: false,
      error: { message: "Détail", type: 'unknown', canRetry: false },
      retry: undefined,
      retryCount: 0
    })

    const { container } = render(<Home />)
    expect(screen.getByText("Une erreur s'est produite")).toBeInTheDocument()
    expect(container.textContent).not.toContain('&apos;')
  })

  it('should render formations list when data is loaded', () => {
    vi.mocked(useFormations).mockReturnValue({
      formations: mockFormations,
      lastSyncDate: "2024-03-20",
      loading: false,
      error: null,
      retry: undefined,
      retryCount: 0
    })

    render(<Home />)
    
    // Vérifie que le conteneur principal est présent
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveClass('container')

    // Vérifie que les composants principaux sont rendus
    expect(screen.getByTestId('formations-header')).toBeInTheDocument()
    expect(screen.getByTestId('filters')).toBeInTheDocument()
    expect(screen.getByTestId('formations-toolbar')).toBeInTheDocument()
    expect(screen.getByTestId('formation-list')).toBeInTheDocument()
  })

  describe('liste chargée', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-14T12:00:00.000Z'))
    })
    afterEach(() => {
      vi.useRealTimers()
      vi.mocked(useFormationFilters).mockReturnValue({
        filters: {} as never, setFilters: vi.fn(), filteredFormations: mockFormations,
      })
    })

    const lastSeenAt = '2026-12-14T04:00:38.000Z'
    const formations = [
      makeFormation({ reference: 'A', lieu: 'Évian', organisateur: 'CAF Zeta', dates: ['2027-02-06T00:00:00.000Z'], lastSeenAt }),
      makeFormation({ reference: 'B', lieu: 'Annecy', organisateur: 'CAF Alpha', dates: ['2027-03-01T00:00:00.000Z'], lastSeenAt }),
      makeFormation({ reference: 'C', lieu: 'Chamonix', organisateur: 'CAF Passé', dates: ['2025-03-01T00:00:00.000Z'], lastSeenAt: '2025-03-02T04:00:00.000Z' }),
    ]
    const afficher = (filters = defaultFilters, filteredFormations = formations) => {
      vi.mocked(useFormations).mockReturnValue({
        formations, lastSyncDate: lastSeenAt, loading: false, error: null, retry: undefined, retryCount: 0,
      })
      vi.mocked(useFormationFilters).mockReturnValue({ filters, setFilters: vi.fn(), filteredFormations })
      return render(<Home />)
    }

    it('propose les lieux et organisateurs des formations à venir, triés', () => {
      afficher()
      expect(filtersProps.current.locations).toEqual(['Annecy', 'Évian'])
      expect(filtersProps.current.organisateurs).toEqual(['CAF Alpha', 'CAF Zeta'])
    })

    it('propose aussi ceux des formations passées quand elles sont affichées', () => {
      afficher({ ...defaultFilters, showPastFormations: true })
      expect(filtersProps.current.locations).toEqual(['Annecy', 'Chamonix', 'Évian'])
      expect(filtersProps.current.organisateurs).toEqual(['CAF Alpha', 'CAF Passé', 'CAF Zeta'])
    })

    it("garde le lieu et l'organisateur venus de l'URL même sans formation à venir", () => {
      afficher({ ...defaultFilters, location: 'Chamonix', organisateur: 'CAF Passé' })
      expect(filtersProps.current.locations).toEqual(['Annecy', 'Chamonix', 'Évian'])
      expect(filtersProps.current.organisateurs).toEqual(['CAF Alpha', 'CAF Passé', 'CAF Zeta'])
    })

    it("le bouton de l'état vide demande aux filtres de se remettre à zéro (champs et URL)", () => {
      afficher({ ...defaultFilters, searchQuery: 'xyz' }, [])
      expect(filtersProps.current.resetSignal).toBe(0)

      fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser les filtres' }))

      expect(filtersProps.current.resetSignal).toBe(1)
    })
  })
})
