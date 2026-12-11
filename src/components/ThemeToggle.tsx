import { useTheme } from '../hooks/useTheme'
import Icon from './Icon'

export default function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const isDark = theme === 'dark'
  const label = isDark ? '切换到亮色' : '切换到暗色'

  return (
    <button type="button" onClick={toggle} aria-label={label} title={label}>
      <Icon name={isDark ? 'sun' : 'moon'} />
    </button>
  )
}
