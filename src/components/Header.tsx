import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ThemeToggle from './ThemeToggle'
import SearchDialog from './SearchDialog'
import Icon from './Icon'
import { site } from '../data/site'

export default function Header() {
  const [searchOpen, setSearchOpen] = useState(false)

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
