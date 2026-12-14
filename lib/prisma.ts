import { PrismaClient } from '@prisma/client'

// Neon met le compute en veille : son réveil dépasse parfois les 5 s de connect_timeout par
// défaut de Prisma (P1001 « Can't reach database server » aux crons de 4h et 6h). Neon
// recommande 15 s.
const CONNECT_TIMEOUT_SECONDS = '15'

/**
 * Ajoute connect_timeout à l'URL de connexion s'il n'y figure pas. Sans URL (build CI) ou avec
 * une URL illisible, renvoie undefined : Prisma retombe sur env("POSTGRES_URL") du schéma.
 */
export function withConnectTimeout(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined
  try {
    const url = new URL(rawUrl)
    if (url.searchParams.has('connect_timeout')) return rawUrl
    url.searchParams.set('connect_timeout', CONNECT_TIMEOUT_SECONDS)
    return url.toString()
  } catch {
    return undefined
  }
}

const globalForPrisma = global as unknown as { prisma?: PrismaClient }

function createPrismaClient(): PrismaClient {
  const datasourceUrl = withConnectTimeout(process.env.POSTGRES_URL)
  return new PrismaClient(datasourceUrl ? { datasourceUrl } : undefined)
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
