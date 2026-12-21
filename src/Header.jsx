import { useEffect, useState } from 'react'
import { Menu, Moon, Sun, Search, X } from 'lucide-react'
import './shell.css'

const links = [
  ['guide', 'Biblioteca', '/guide/'],
  ['quarkus', 'Quarkus', '/quarkus-guide/'],
  ['aws', 'AWS', '/aws-solutions-architect-guide/'],
]

export default function Header({ page, onMenu, expanded, onIndex, onSearch, children }) {
  const [dark, setDark] = useState(() => localStorage.theme === 'dark')
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.theme = document.documentElement.dataset.theme
  }, [dark])
  useEffect(() => {
    function shortcut(e) {
      if (e.target.matches('input, textarea, [contenteditable]')) return
      if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key === 'k')) {
        e.preventDefault()
        onSearch()
      }
    }
    const refresh = () => setDark(localStorage.theme === 'dark')
    window.addEventListener('keydown', shortcut)
    window.addEventListener('pageshow', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('keydown', shortcut)
      window.removeEventListener('pageshow', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [onSearch])
  return (
    <header className="top">
      {onMenu && (
        <button className="menu" aria-label="Módulos" aria-expanded={expanded} onClick={onMenu}>
          {expanded ? <X /> : <Menu />}
        </button>
      )}
      <a className="brand" href="/guide/">
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--blue)"
          strokeWidth="1.8"
          strokeLinejoin="round"
        >
          <path d="M2 4l10 4 10-4v15l-10 4-10-4zM12 8v15M6 1l6 2.5L18 1" />
        </svg>
        Study Guides
      </a>
      <nav>
        {links.map(([id, label, url]) => (
          <a
            key={id}
            href={url}
            aria-current={page === id ? 'page' : undefined}
            onClick={
              page === id && onIndex
                ? (e) => {
                    e.preventDefault()
                    onIndex()
                  }
                : undefined
            }
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="lookup">
        <Search size={18} />
        {children || (
          <button onClick={onSearch} aria-label="Buscar conteúdo">
            <span>Buscar conteúdo</span>
          </button>
        )}
        <kbd>/</kbd>
      </div>
      <button className="mode" aria-label="Alternar tema" onClick={() => setDark(!dark)}>
        {dark ? <Sun /> : <Moon />}
      </button>
    </header>
  )
}
