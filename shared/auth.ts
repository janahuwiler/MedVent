// Anmeldung
//  1. Zugang: gemeinsames Passwort
//  2. Profil: «Wer bist du?» und persönlicher PIN

/** Mitglied, wie es die App anzeigt (ohne PIN) */
export type Member = {
  id: string
  name: string
}

/** Stand der Anmeldung im aktuellen Browser */
export type SessionInfo = {
  /** Gemeinsames Passwort wurde eingegeben */
  access: boolean
  /** gewähltes Profil, null = noch keines gewählt */
  member: Member | null
}

/** PIN: genau 4 Ziffern */
export const PIN_PATTERN = /^\d{4}$/
