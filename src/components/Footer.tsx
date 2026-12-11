import { site } from '../data/site'
import Icon from './Icon'

export default function Footer() {
  const github = site.social.find((item) => item.label === 'GitHub')

  return (
    <footer className="site-foot">
      <div className="site-wrap site-foot__inner">
        <span>© {site.since}</span>

        <div className="foot-icons">
          <a href="/rss.xml" aria-label="RSS" title="RSS">
            <Icon name="rss" size={14} />
          </a>
          {github && (
            <a
              href={github.href}
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub"
              title="GitHub"
            >
              <Icon name="github" size={14} filled />
            </a>
          )}
        </div>
      </div>
    </footer>
  )
}
