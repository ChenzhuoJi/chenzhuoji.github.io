import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { site } from '../data/site'
import Icon from '../components/Icon'

export default function NotFound() {
  return (
    <>
      <Helmet>
        <title>{`404 · ${site.name}`}</title>
      </Helmet>

      <div className="empty">
        <p className="empty-code">404</p>
        <Link className="icon-btn" to="/" aria-label="回首页" title="回首页">
          <Icon name="home" size={18} />
        </Link>
      </div>
    </>
  )
}
