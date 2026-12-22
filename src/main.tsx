import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

// Lazy, so the phone does not download three.js through the tunnel.
const Page = lazy(() =>
  location.pathname === '/controller' ? import('./controller/Controller') : import('./host/Host'),
)

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={null}>
    <Page />
  </Suspense>,
)
