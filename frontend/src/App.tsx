// 修改：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { BrowserRouter, Route, Routes } from 'react-router'

import { AppLayout } from './components/layout/AppLayout'
import { AboutPage } from './pages/AboutPage'
import { DetectPage } from './pages/DetectPage'
import { HomePage } from './pages/HomePage'
import { LearnPage } from './pages/LearnPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PracticePage } from './pages/PracticePage'
import { StyleGuidePage } from './pages/StyleGuidePage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="detect" element={<DetectPage />} />
          <Route path="practice" element={<PracticePage />} />
          <Route path="learn" element={<LearnPage />} />
          <Route path="about" element={<AboutPage />} />
          {import.meta.env.DEV && <Route path="styleguide" element={<StyleGuidePage />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
