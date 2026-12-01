import { handleApi } from '../lib/router.js'

// Einzige Vercel Function: nimmt alle Anfragen an /api/<name> an und verteilt sie (siehe lib/router.ts)

export const GET = handleApi
export const POST = handleApi
export const PUT = handleApi
export const DELETE = handleApi
