import { useEffect } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router-dom'

/**
 * 站内跳转统一走 View Transitions：
 * - 支持 document.startViewTransition 的浏览器：旧页淡出、新页淡入
 * - 不支持 / 用户开了减少动态：退回普通 navigate
 * - 外部链接、静态文件、同页锚点不拦截
 */

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => { finished: Promise<void> }
}

export default function RouteTransitions() {
  const navigate = useNavigate()

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

      const target = event.target as Element | null
      const anchor = target?.closest('a')
      if (!(anchor instanceof HTMLAnchorElement)) return
      if (anchor.target && anchor.target !== '_self') return
      if (anchor.hasAttribute('download')) return
      if (anchor.dataset.noTransition !== undefined) return

      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      // 同页锚点（#main、#latest）交给浏览器滚动
      if (url.pathname === window.location.pathname && url.search === window.location.search) return
      // /rss.xml、图片等静态文件不当作路由
      if (/\.[a-z0-9]+$/i.test(url.pathname)) return

      // 阻止浏览器整页跳转；React Router 的 Link 看到 defaultPrevented 会跳过
      event.preventDefault()

      const to = `${url.pathname}${url.search}${url.hash}`
      const doc = document as ViewTransitionDocument
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

      if (!doc.startViewTransition || reduce) {
        navigate(to)
        return
      }

      doc.startViewTransition(() => {
        flushSync(() => navigate(to))
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      })
    }

    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [navigate])

  return null
}
