"use client";

import { useUser } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { AlertCircle, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { logger } from "@/lib/logger";
import { getAllRegionOptions, COMITE_TOOLTIP } from "@/lib/regions";
import { getAllNiveauOptions } from "@/lib/niveaux";
import { MultiSelect } from "@/components/ui/multi-select";

const REGION_OPTIONS = getAllRegionOptions();
const NIVEAU_OPTIONS = getAllNiveauOptions();

type Discipline = {
  id: string;
  label: string;
};

interface NotificationsFormProps {
  initialDisciplines: Discipline[];
}

type ApiError = {
  message: string;
  code?: string;
  status?: number;
};

export default function NotificationsForm({ initialDisciplines }: NotificationsFormProps) {
  const { user } = useUser();
  const [selectedDisciplines, setSelectedDisciplines] = useState<string[]>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [selectedNiveaux, setSelectedNiveaux] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [saveError, setSaveError] = useState<ApiError | null>(null);

  useEffect(() => {
    const loadPreferences = async () => {
      if (!user) return;
      setLoadError(null);
      try {
        const response = await fetch('/api/users');
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || 'Erreur lors du chargement des préférences');
        }
        const data = await response.json();
        // Ancien format : tableau de disciplines seul
        if (Array.isArray(data)) {
          setSelectedDisciplines(data);
        } else {
          setSelectedDisciplines(data.disciplines ?? []);
          setSelectedRegions(data.regions ?? []);
          setSelectedNiveaux(data.niveaux ?? []);
        }
      } catch (error) {
        logger.error('Erreur lors du chargement des préférences', error instanceof Error ? error : undefined);
        setLoadError({
          message: error instanceof Error ? error.message : 'Erreur inconnue',
          status: error instanceof Response ? error.status : undefined
        });
        toast({
          title: "Erreur de chargement",
          description: error instanceof Error ? error.message : "Une erreur est survenue",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadPreferences();
  }, [user]);

  const handleDisciplineToggle = (disciplineId: string) => {
    setSaveError(null); // Reset save error on change
    setSelectedDisciplines(prev =>
      prev.includes(disciplineId)
        ? prev.filter(id => id !== disciplineId)
        : [...prev, disciplineId]
    );
  };

  const handleSave = async () => {
    if (!user) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disciplines: selectedDisciplines, regions: selectedRegions, niveaux: selectedNiveaux }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Erreur lors de la sauvegarde');
      }

      toast({
        title: "Succès",
        description: "Vos préférences ont été enregistrées",
      });
    } catch (error) {
      logger.error('Erreur lors de la sauvegarde', error instanceof Error ? error : undefined);
      setSaveError({
        message: error instanceof Error ? error.message : 'Erreur inconnue',
        status: error instanceof Response ? error.status : undefined
      });
      toast({
        title: "Erreur de sauvegarde",
        description: error instanceof Error ? error.message : "Une erreur est survenue",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const filteredDisciplines = initialDisciplines.filter(discipline =>
    discipline.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="text-gray-500">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="container max-w-3xl mx-auto p-4">
      <Card>
        <CardHeader>

          {loadError && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Erreur de chargement</AlertTitle>
              <AlertDescription>
                {loadError.message}
                {loadError.status && (
                  <span className="block text-sm mt-1">
                    Code d&apos;erreur: {loadError.status}
                  </span>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => window.location.reload()}
                >
                  Réessayer
                </Button>
              </AlertDescription>
            </Alert>
          )}

          <CardTitle>Notifications</CardTitle>
          <CardDescription>
            Sélectionnez les disciplines pour lesquelles vous souhaitez recevoir des notifications.
          </CardDescription>
          <div className="relative mt-4">
            <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Rechercher une discipline..."
              aria-label="Rechercher une discipline"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            {filteredDisciplines.map((discipline) => (
              <div
                key={discipline.id}
                className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors"
              >
                <Checkbox
                  id={discipline.id}
                  checked={selectedDisciplines.includes(discipline.id)}
                  onCheckedChange={() => handleDisciplineToggle(discipline.id)}
                  className="mt-1"
                />
                <div className="space-y-1">
                  <Label
                    htmlFor={discipline.id}
                    className="text-sm font-medium cursor-pointer"
                  >
                    {discipline.label}
                  </Label>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t pt-6">
            <Label htmlFor="notification-niveaux" className="text-sm font-medium">
              Niveau de stage <span className="font-normal text-gray-500">(optionnel)</span>
            </Label>
            <p className="mt-1 mb-3 text-sm text-gray-500">
              Limitez les alertes à certains niveaux (par exemple la certification initiateur 1er degré),
              pour toutes les disciplines cochées ci-dessus. Sans sélection, vous êtes alerté pour tous les niveaux.
            </p>
            <MultiSelect
              id="notification-niveaux"
              label="Niveau de stage"
              placeholder="Tous les niveaux"
              options={NIVEAU_OPTIONS}
              value={selectedNiveaux}
              onChange={(niveaux) => {
                setSaveError(null);
                setSelectedNiveaux(niveaux);
              }}
              className="max-w-md"
              buttonClassName="px-3 py-2 min-h-[44px] rounded-md border border-input bg-white text-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div className="mt-6 border-t pt-6">
            <Label htmlFor="notification-comites" className="text-sm font-medium">
              Comité régional organisateur <span className="font-normal text-gray-500">(optionnel)</span>
            </Label>
            <p className="mt-1 mb-3 text-sm text-gray-500">
              Limitez les alertes aux formations organisées par certains comités régionaux.
              Sans sélection, vous êtes alerté pour tous les comités. {COMITE_TOOLTIP}
            </p>
            <MultiSelect
              id="notification-comites"
              label="Comité régional organisateur"
              placeholder="Tous les comités régionaux"
              options={REGION_OPTIONS}
              value={selectedRegions}
              onChange={(regions) => {
                setSaveError(null);
                setSelectedRegions(regions);
              }}
              className="max-w-md"
              buttonClassName="px-3 py-2 min-h-[44px] rounded-md border border-input bg-white text-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          {saveError && (
            <Alert variant="destructive" className="mt-4">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Erreur de sauvegarde</AlertTitle>
              <AlertDescription>
                {saveError.message}
                {saveError.status && (
                  <span className="block text-sm mt-1">
                    Code d&apos;erreur: {saveError.status}
                  </span>
                )}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end mt-6">
            <Button
              onClick={handleSave}
              disabled={isSaving || !!loadError}
            >
              {isSaving ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}