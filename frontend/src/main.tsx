
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import { AuthProvider } from './context/AuthContext'
import App from './App.tsx'

import './index.css'

const THEME_STORAGE_KEY = 'collabry-theme'

type ThemePreference = 'light' | 'dark' | 'system'

const getThemePreference = (): ThemePreference => {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY)

  if (
    savedTheme === 'light' ||
    savedTheme === 'dark' ||
    savedTheme === 'system'
  ) {
    return savedTheme
  }

  return 'dark'
}

const applyTheme = () => {
  const preference = getThemePreference()

  const actualTheme =
    preference === 'system'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : preference

  document.documentElement.dataset.theme = actualTheme
}

// Apply the saved theme before rendering the application.
applyTheme()

// Follow operating-system theme changes when System is selected.
const systemThemeQuery = window.matchMedia('(prefers-color-scheme: light)')

systemThemeQuery.addEventListener('change', () => {
  if (getThemePreference() === 'system') {
    applyTheme()
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
