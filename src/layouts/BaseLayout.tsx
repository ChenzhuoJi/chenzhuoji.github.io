import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import PwaPrompts from '../components/PwaPrompts'
import RouteTransitions from '../components/RouteTransitions'

export default function BaseLayout() {
  const { pathname } = useLocation()
  const prevPath = useRef(pathname)

  // 自己管理滚动位置，避免浏览器在返回/前进时再插一次滚动
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
  }, [])

  useEffect(() => {
    if (pathname !== prevPath.current) {
      prevPath.current = pathname
      // 路由切换必须瞬时复位；别让平滑滚动把新页面扫一遍
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
  }, [pathname])

  return (
    <div className="page-shell">
      <RouteTransitions />
      <a className="skip-link" href="#main">
        跳到正文
      </a>
      <Header />
      <main id="main" className="site-main">
        <div className="site-wrap">
          <Outlet />
        </div>
      </main>
      <Footer />
      <PwaPrompts />
    </div>
  )
}
