import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import BaseLayout from './layouts/BaseLayout'
import Home from './pages/Home'
import Post from './pages/Post'
import AllPosts from './pages/AllPosts'
import Gallery from './pages/Gallery'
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
          {/* 首页是 90 年代个人主页，同样不套站内的页眉页脚 */}
          <Route index element={<Home />} />
          <Route element={<BaseLayout />}>
            <Route path="posts" element={<AllPosts />} />
            <Route path="posts/:slug" element={<Post />} />
            <Route path="gallery" element={<Gallery />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </HelmetProvider>
  )
}
