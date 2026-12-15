import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Equipos from './Equipos.tsx'

// Página oculta: se abre escribiendo /equipos (o /equipo) en la barra de direcciones.
const ruta = window.location.pathname.replace(/\/+$/, '').toLowerCase()
const esPaginaEquipos = ruta === '/equipos' || ruta === '/equipo'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {esPaginaEquipos ? <Equipos /> : <App />}
  </StrictMode>,
)
