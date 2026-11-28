// 修改：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R4B 2026-11-23；修改：R7 2026-11-28
import { BrowserRouter, Route, Routes } from 'react-router'

import { AppLayout } from './components/layout/AppLayout'
import { AboutPage } from './pages/AboutPage'
import { AuthorPage } from './pages/AuthorPage'
import { DetectPage } from './pages/DetectPage'
import { DevCrashPage } from './pages/DevCrashPage'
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
          {import.meta.env.DEV && <Route path="author" element={<AuthorPage />} />}
          {import.meta.env.DEV && <Route path="dev-crash" element={<DevCrashPage />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
