import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import Icon from './Icon'

/** registerSW 返回的更新函数，只在这里保存一份 */
let applyUpdate: ((reloadPage?: boolean) => Promise<void>) | null = null

export default function PwaPrompts() {
  const [needUpdate, setNeedUpdate] = useState(false)

  // 注册 Service Worker；页面重新可见时顺带检查新版本
  useEffect(() => {
    applyUpdate = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedUpdate(true)
      },
    })

    let lastCheck = 0
    const check = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastCheck < 10 * 60 * 1000) return
      lastCheck = Date.now()
      navigator.serviceWorker
        ?.getRegistration()
        .then((registration) => registration?.update())
        .catch(() => {})
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  if (!needUpdate) return null

  return (
    <div className="pwa-update">
      <button
        type="button"
        onClick={() => void applyUpdate?.(true)}
        aria-label="立即更新"
        title="立即更新"
      >
        <Icon name="refresh" size={14} />
      </button>
      <button
        type="button"
        onClick={() => setNeedUpdate(false)}
        aria-label="稍后更新"
        title="稍后更新"
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  )
}
