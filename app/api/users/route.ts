import { auth, currentUser } from '@clerk/nextjs/server'
import { UserService } from '@/services/user/users.service';
import { NextResponse } from 'next/server';
import { UserRepository } from '@/repositories/UserRepository';
import { logger } from '@/lib/logger';
import { z } from 'zod';
import { isKnownRegionCode } from '@/lib/regions';
import { isKnownNiveau } from '@/lib/niveaux';

const updatePreferencesSchema = z.object({
  disciplines: z.array(z.string().min(1, 'Discipline cannot be empty')),
  // Codes région des comités organisateurs ; optionnel pour rester compatible
  regions: z.array(z.string().refine(isKnownRegionCode, 'Unknown region code')).optional(),
  // Niveaux de stage (lib/niveaux) ; optionnel pour rester compatible
  niveaux: z.array(z.string().refine(isKnownNiveau, 'Unknown level')).optional()
});

const dedupe = (values?: string[]) => (values ? [...new Set(values)] : undefined);

const userRepository = new UserRepository();
const userService = new UserService(userRepository);

export async function GET() {
    let userId: string | null = null;
    try {
        const authResult = await auth();
        userId = authResult.userId;

        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const settings = await userService.getNotificationSettings(userId);
        return NextResponse.json(settings);
    } catch (error) {
        logger.error('Erreur API /api/users GET', error as Error, { userId: userId || 'unknown' });
        return NextResponse.json(
            { error: 'Failed to fetch user preferences' },
            { status: 500 }
        );
    }
}

export async function POST(request: Request) {
    let userId: string | null = null;
    try {
        const authResult = await auth();
        userId = authResult.userId;

        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Récupère les informations de l'utilisateur depuis Clerk
        // Adresse principale choisie par l'utilisateur dans Clerk (toujours vérifiée),
        // et non la première de la liste, qui peut être une ancienne adresse.
        // Sans adresse principale, on refuse plutôt que d'en deviner une.
        const user = await currentUser();
        const email = user?.primaryEmailAddress?.emailAddress;
        if (!email) {
            return NextResponse.json(
                { error: 'User email not found' },
                { status: 400 }
            );
        }

        // Validate request body
        const body = await request.json();
        const parseResult = updatePreferencesSchema.safeParse(body);

        if (!parseResult.success) {
            return NextResponse.json(
                { error: 'Invalid request body', details: parseResult.error.flatten() },
                { status: 400 }
            );
        }

        const { disciplines, regions, niveaux } = parseResult.data;
        await userService.updateNotificationPreferences(userId, email, disciplines, {
            regions: dedupe(regions),
            niveaux: dedupe(niveaux)
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        logger.error('Erreur API /api/users POST', error as Error, { userId: userId || 'unknown' });
        return NextResponse.json(
            { error: 'Failed to update user preferences' },
            { status: 500 }
        );
    }
}