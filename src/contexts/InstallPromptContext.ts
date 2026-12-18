import { createContext, useContext } from 'react'

type Value = {
  deferred: BeforeInstallPromptEvent | null
  installMessage: string | null
  promptInstall: () => Promise<void>
  dismissDeferred: () => void
  clearInstallMessage: () => void
}

export const InstallPromptContext = createContext<Value | null>(null)

export function useInstallPrompt() {
  const ctx = useContext(InstallPromptContext)
  if (!ctx) {
    throw new Error('useInstallPrompt must be used within InstallPromptProvider')
  }
  return ctx
}
