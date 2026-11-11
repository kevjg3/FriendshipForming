import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import HelloWorld from './routes/HelloWorld'
import StylesPage from './routes/styles/StylesPage'

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HelloWorld />} />
        <Route path="/styles" element={<StylesPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
