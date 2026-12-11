import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ThemeToggle from './ThemeToggle'
import SearchDialog from './SearchDialog'
import Icon, { type IconName } from './Icon'
import { site } from '../data/site'

interface NavItem {
  to: string
  icon: IconName
  label: string
  /** 这些前缀下都算当前页 */
  match: string[]
}

const NAV: NavItem[] = [
  { to: '/posts', icon: 'list', label: '文章', match: ['/', '/posts'] },
  { to: '/gallery', icon: 'image', label: '照片', match: ['/gallery'] },
]

function isActive(pathname: string, match: string[]) {
  return match.some((m) =>
    m === '/' ? pathname === '/' : pathname === m || pathname.startsWith(`${m}/`),
  )
}

export default function Header() {
  const [searchOpen, setSearchOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <>
      <header className="site-head">
        <div className="site-wrap site-head__inner">
          <Link to="/" className="wordmark">
            {site.name}
          </Link>

          <nav className="site-nav" aria-label="主导航">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                aria-label={item.label}
                title={item.label}
                aria-current={isActive(pathname, item.match) ? 'page' : undefined}
              >
                <Icon name={item.icon} active={isActive(pathname, item.match)} />
              </Link>
            ))}
          </nav>

          <div className="site-tools">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="搜索"
              title="搜索"
            >
              <Icon name="search" />
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}
