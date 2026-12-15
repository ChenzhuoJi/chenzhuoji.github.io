import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import BaseLayout from './layouts/BaseLayout'
import Home from './pages/Home'
import Post from './pages/Post'
import AllPosts from './pages/AllPosts'
import Projects from './pages/Projects'
import Project from './pages/Project'
import NotFound from './pages/NotFound'

// 旧落地页不参与首屏，单独切出去
const Landing = lazy(() => import('./pages/Landing'))

export default function App() {
  return (
    <HelmetProvider>
      <BrowserRouter>
        <Routes>
          {/* 落地页自成一体，不套站内的页眉页脚 */}
          <Route
            path="landing"
            element={
              <Suspense fallback={null}>
                <Landing />
              </Suspense>
            }
          />
          <Route element={<BaseLayout />}>
            {/* 首页正文仍是 90 年代个人主页，但页眉、页脚、主题与站内共用 */}
            <Route index element={<Home />} />
            <Route path="posts" element={<AllPosts />} />
            <Route path="posts/:slug" element={<Post />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/:slug" element={<Project />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </HelmetProvider>
  )
}
