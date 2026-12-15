/** Logs rich-text problems while developing; silent in production (no log noise per render). */
export const devWarn = (message: string, detail?: unknown) => {
  if (process.env.NODE_ENV === 'development') console.warn(`[RichText] ${message}`, detail ?? '')
}
