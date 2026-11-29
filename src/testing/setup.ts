import { configure } from '@testing-library/react'

// Gemeinsame Einstellungen für alle Tests (siehe vite.config.ts, setupFiles)
//
// findBy… und waitFor warten standardmässig nur 1 s auf ein Ergebnis. Auf einem ausgelasteten
// Rechner oder in der CI reicht das nicht immer, ohne dass die App fehlerhaft ist.
configure({ asyncUtilTimeout: 5000 })
