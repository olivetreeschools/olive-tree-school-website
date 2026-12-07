import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const fontsLink = document.getElementById('google-fonts-css') as HTMLLinkElement | null
if (fontsLink) {
  fontsLink.media = 'all'
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
