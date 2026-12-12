import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './ui/theme/tokens.css'
import './ui/theme/base.css'
import { applyTheme, loadTheme } from './ui/theme/theme'

// Apply the stored theme before the first render, so the wrong one never flashes.
applyTheme(document.documentElement, loadTheme(localStorage))

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
