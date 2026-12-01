// Anmeldung
//  1. Zugang: gemeinsames Gruppen-Passwort
//  2. Profil: «Wer bist du?» und persönlicher PIN

/** Familienmitglied, wie es die App anzeigt (ohne PIN) */
export type Member = {
  id: string
  name: string
}

/** Stand der Anmeldung im aktuellen Browser */
export type SessionInfo = {
  /** Gruppen-Passwort wurde eingegeben */
  access: boolean
  /** gewähltes Profil, null = noch keines gewählt */
  member: Member | null
}

/** PIN: genau 4 Ziffern */
export const PIN_PATTERN = /^\d{4}$/
