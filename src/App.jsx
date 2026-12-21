import Header from './Header'
import { Check, ArrowRight, ArrowLeft } from 'lucide-react'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { flushSync } from 'react-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { parseKnowledge } from './utils/parseKnowledge'
import knowledgeMd from './data/knowledge.md?raw'
import './index.css'

const page = 'quarkus'
const title = 'Quarkus'
const PROGRESS_KEY = 'quarkus-progress'
const LAST_MOD_KEY = 'quarkus-last-module'

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}')
  } catch {
    return {}
  }
}

function vt(fn) {
  if (document.startViewTransition) {
    document.startViewTransition(() => {
      flushSync(fn)
    })
  } else {
    fn()
  }
}

function App() {
  const [modules, setModules] = useState([])
  const [activeModule, setActiveModule] = useState(null)
  const [activeSection, setActiveSection] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [viewed, setViewed] = useState(loadProgress)
  const [paletteOpen, setPaletteOpen] = useState(false)
  useEffect(() => {
    const parsed = parseKnowledge(knowledgeMd)
    setModules(parsed)
    const lastId = localStorage.getItem(LAST_MOD_KEY)
    if (lastId) {
      const m = parsed.find((p) => p.id === lastId)
      if (m) {
        setActiveModule(m)
        setActiveSection(m.sections[0]?.id || null)
      }
    }
  }, [])

  const totalSections = modules.reduce((acc, m) => acc + m.sections.length, 0)
  const moduleIndex = activeModule ? modules.findIndex((m) => m.id === activeModule.id) : -1
  const complete = (mod) => mod.sections.length > 0 && mod.sections.every((s) => viewed[s.id])
  const done = modules.filter(complete).length
  const viewedCount = modules.flatMap((m) => m.sections).filter((s) => viewed[s.id]).length
  useEffect(() => {
    if (modules.length)
      localStorage.setItem(page + '-summary', JSON.stringify({ done, total: modules.length }))
    document.querySelector('.mod-btn.active')?.scrollIntoView({ block: 'nearest' })
  }, [done, modules, activeModule])

  function finishModule() {
    const next = { ...viewed }
    for (const section of activeModule.sections) next[section.id] = true
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(next))
    setViewed(next)
    if (nextModule) openModule(nextModule)
    else goToIndex()
  }

  const filteredModules = useMemo(() => {
    if (!search.trim()) return modules
    const q = search.toLowerCase()
    return modules.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.sections.some((s) => s.title.toLowerCase().includes(q)),
    )
  }, [modules, search])

  function markViewed(secId) {
    if (viewed[secId]) return
    const next = { ...viewed, [secId]: true }
    setViewed(next)
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(next))
  }

  function openModule(mod) {
    vt(() => {
      setSearch('')
      setActiveModule(mod)
      setActiveSection(mod.sections[0]?.id || null)
      setSidebarOpen(false)
      localStorage.setItem(LAST_MOD_KEY, mod.id)
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function goToSection(secId) {
    vt(() => {
      setActiveSection(secId)
      setSidebarOpen(false)
      markViewed(secId)
    })
    const el = document.getElementById('sec-' + secId)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function goToIndex() {
    vt(() => {
      setSearch('')
      setActiveModule(null)
      setActiveSection(null)
      setSidebarOpen(false)
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const prevModule = moduleIndex > 0 ? modules[moduleIndex - 1] : null
  const nextModule = moduleIndex < modules.length - 1 ? modules[moduleIndex + 1] : null
  const currentSections = activeModule?.sections

  useEffect(() => {
    function handleKey(e) {
      if (paletteOpen) return
      if (e.key === 'Escape') setSidebarOpen(false)

      if (!activeModule) return
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowLeft' && prevModule) {
        openModule(prevModule)
        e.preventDefault()
      }
      if (e.key === 'ArrowRight' && nextModule) {
        openModule(nextModule)
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [activeModule, prevModule, nextModule, paletteOpen])

  // TOC scrollspy
  useEffect(() => {
    if (!activeModule || currentSections.length === 0) return
    const els = currentSections.map((s) => document.getElementById('sec-' + s.id)).filter(Boolean)
    if (els.length === 0) return
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            const id = e.target.getAttribute('id')?.replace('sec-', '')
            if (id) setActiveSection(id)
          }
        }
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0 },
    )
    els.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [activeModule, currentSections])

  return (
    <div className="app-layout">
      <Header
        page={page}
        onIndex={goToIndex}
        onMenu={() => setSidebarOpen(!sidebarOpen)}
        expanded={sidebarOpen}
        onSearch={() => setPaletteOpen(true)}
      />
      <div className="app-body">
        {sidebarOpen && (
          <button
            aria-label="Fechar menu"
            className="overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <aside className={sidebarOpen ? 'sidebar open' : 'sidebar'}>
          <button className="guide-title" onClick={goToIndex}>
            {title}
          </button>
          <p>
            {done} de {modules.length} módulos concluídos
          </p>
          <progress max={modules.length || 1} value={done} aria-label="Módulos concluídos" />
          <input
            type="search"
            className="search-input"
            placeholder="Filtrar módulos"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {filteredModules.map((mod) => {
            const active = mod === activeModule
            return (
              <div key={mod.id}>
                <button
                  className={active ? 'mod-btn active' : 'mod-btn'}
                  onClick={() => openModule(mod)}
                  aria-current={active ? 'step' : undefined}
                >
                  <span>{mod.number}</span>
                  {mod.label}
                  {complete(mod) && <Check size={17} />}
                </button>
                {active && (
                  <details>
                    <summary>Nesta página</summary>
                    {mod.sections.map((sec) => (
                      <button
                        key={sec.id}
                        className={activeSection === sec.id ? 'sec active' : 'sec'}
                        onClick={() => goToSection(sec.id)}
                      >
                        {viewed[sec.id] ? '✓ ' : ''}
                        {sec.title}
                      </button>
                    ))}
                  </details>
                )}
              </div>
            )
          })}
          {!filteredModules.length && <p>Nenhum módulo encontrado</p>}
        </aside>
        <main className="content-area">
          {!activeModule ? (
            <WelcomeScreen
              modules={modules}
              totalSections={totalSections}
              totalViewed={viewedCount}
              onOpen={openModule}
            />
          ) : (
            <div className="content-wrap">
              <div className="content-inner" key={activeModule.id}>
                <div className="mod-eyebrow">
                  <button onClick={goToIndex}>{title}</button>　›　Módulo {activeModule.number}
                </div>
                <h1>{activeModule.label}</h1>
                {activeModule.intro && (
                  <div className="md intro">
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                      {activeModule.intro}
                    </ReactMarkdown>
                  </div>
                )}
                {activeModule.number === '04' && (
                  <div className="example">
                    <div>
                      <span>Spring</span>
                      <code>
                        @Autowired
                        <br />
                        PedidoService pedidos;
                      </code>
                    </div>
                    <div>
                      <span>Quarkus</span>
                      <code>
                        @Inject
                        <br />
                        PedidoService pedidos;
                      </code>
                    </div>
                  </div>
                )}
                {currentSections.map((sec) => {
                  const isViewed = !!viewed[sec.id]
                  return (
                    <div
                      key={sec.id}
                      className={`section-block ${isViewed ? 'viewed' : ''}`}
                      id={`sec-${sec.id}`}
                    >
                      <h3 className="section-title-h3">
                        <button
                          className="section-view-btn"
                          aria-pressed={isViewed}
                          onClick={() => markViewed(sec.id)}
                          title="Marcar como lido"
                        >
                          {isViewed ? '✓' : '○'}
                        </button>
                        {sec.title}
                      </h3>
                      <div className="md">
                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                          {sec.content}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )
                })}

                <div className="mod-nav-arrows">
                  {prevModule && (
                    <button onClick={() => openModule(prevModule)}>
                      <ArrowLeft size={18} /> Módulo anterior
                    </button>
                  )}
                  <button className="primary" onClick={finishModule}>
                    {nextModule ? 'Concluir e avançar' : 'Concluir e voltar ao índice'}
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {paletteOpen && (
        <CommandPalette
          modules={modules}
          onOpen={openModule}
          onClose={() => setPaletteOpen(false)}
        />
      )}
    </div>
  )
}

function CommandPalette({ modules, onOpen, onClose }) {
  const [query, setQuery] = useState('')
  const [idx, setIdx] = useState(0)
  const inputRef = useRef(null)

  const items = useMemo(() => {
    const q = query.toLowerCase().trim()
    if (!q) return []
    const result = []
    for (const mod of modules) {
      if (mod.title.toLowerCase().includes(q)) {
        result.push({ type: 'module', mod, label: mod.title.replace(/Módulo \d+: /, '') })
      }
      for (const sec of mod.sections) {
        if (sec.title.toLowerCase().includes(q)) {
          result.push({
            type: 'section',
            mod,
            sec,
            label: sec.title + ` — ${mod.title.replace(/Módulo \d+: /, '')}`,
          })
        }
      }
    }
    return result.slice(0, 20)
  }, [modules, query])

  useEffect(() => {
    setIdx(0)
  }, [query])

  useEffect(() => {
    inputRef.current?.focus()
    function handleKey(e) {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setIdx((i) => Math.min(i + 1, items.length - 1))
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setIdx((i) => Math.max(i - 1, 0))
      }
      if (e.key === 'Enter' && items[idx]) {
        const item = items[idx]
        if (item.type === 'section') {
          onOpen(item.mod)
          setTimeout(() => {
            const el = document.getElementById('sec-' + item.sec.id)
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }, 100)
        } else {
          onOpen(item.mod)
        }
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [items, idx, onClose, onOpen])

  return (
    <div className="palette-overlay" onClick={onClose}>
      <div className="palette-modal" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="palette-input"
          type="text"
          placeholder="Buscar módulos e tópicos…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="palette-results">
          {items.length === 0 && query.trim() && (
            <div className="palette-empty">Nenhum resultado para "{query}"</div>
          )}
          {items.map((item, i) => (
            <button
              key={item.type + '-' + (item.sec?.id || item.mod.id)}
              className={`palette-item ${i === idx ? 'focused' : ''}`}
              onMouseDown={() => {
                if (item.type === 'section') {
                  onOpen(item.mod)
                  setTimeout(() => {
                    const el = document.getElementById('sec-' + item.sec.id)
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }, 100)
                } else {
                  onOpen(item.mod)
                }
                onClose()
              }}
            >
              <span className="palette-type">{item.type === 'module' ? 'M' : 'S'}</span>
              <span className="palette-label">{item.label}</span>
            </button>
          ))}
        </div>
        {items.length > 0 && (
          <div className="palette-footer">
            <span>↑↓ navegar</span>
            <span>↵ abrir</span>
            <span>⌘K buscar</span>
            <span>⎋ fechar</span>
          </div>
        )}
      </div>
    </div>
  )
}

function WelcomeScreen({ modules, totalSections, totalViewed, onOpen }) {
  const [welSearch, setWelSearch] = useState('')

  const filtered = welSearch.trim()
    ? modules.filter(
        (m) =>
          m.title.toLowerCase().includes(welSearch.toLowerCase()) ||
          m.sections.some((s) => s.title.toLowerCase().includes(welSearch.toLowerCase())),
      )
    : modules

  return (
    <div className="welcome">
      <div className="welcome-tag">// Guia de Estudos</div>
      <h1 className="welcome-h1">
        Do Spring para o <span>Quarkus</span>
      </h1>
      <p className="welcome-sub">
        Um guia prático para desenvolvedores Spring que querem dominar o Quarkus. Aproveite seu
        conhecimento existente e faça a transição de forma natural.
      </p>
      <div className="welcome-btns">
        <button className="btn-primary" onClick={() => modules[0] && onOpen(modules[0])}>
          Começar agora →
        </button>
      </div>

      <div className="stats-bar">
        <div>
          <div className="stat-val">{modules.length}</div>
          <div className="stat-lbl">Módulos</div>
        </div>
        <div>
          <div className="stat-val">{totalSections}</div>
          <div className="stat-lbl">Tópicos</div>
        </div>
        <div>
          <div className="stat-val">{totalViewed}</div>
          <div className="stat-lbl">Vistos</div>
        </div>
        <div>
          <div className="stat-val">⌘K</div>
          <div className="stat-lbl">Busca rápida</div>
        </div>
        <div>
          <div className="stat-val">←→</div>
          <div className="stat-lbl">Navegação</div>
        </div>
      </div>

      <div className="welcome-search">
        <input
          className="search-input wel-search-input"
          type="text"
          placeholder="Buscar módulo…"
          value={welSearch}
          onChange={(e) => setWelSearch(e.target.value)}
        />
      </div>

      <div className="modules-grid">
        {filtered.map((mod) => {
          return (
            <button key={mod.id} className="module-card" onClick={() => onOpen(mod)}>
              <div className="card-num">Módulo {mod.number}</div>
              <div className="card-title">{mod.title.replace(/Módulo \d+: /, '')}</div>
              <div className="card-count">
                {mod.sections.length} tópico{mod.sections.length !== 1 ? 's' : ''}
              </div>
            </button>
          )
        })}
        {filtered.length === 0 && <div className="search-empty">Nenhum módulo encontrado</div>}
      </div>

      <div className="shortcuts-hint">
        <span>⌘K buscar global</span>
        <span>← → navegar módulos</span>
        <span>○ marcar lido</span>
      </div>
    </div>
  )
}

function PreBlock({ children }) {
  const [copied, setCopied] = useState(false)
  const codeRef = useRef(null)
  const handleCopy = useCallback(() => {
    const text = codeRef.current?.textContent || ''
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }, [])
  return (
    <div className="code-wrap">
      <button className={`copy-btn ${copied ? 'copied' : ''}`} onClick={handleCopy}>
        {copied ? 'Copiado' : 'Copiar'}
      </button>
      <pre ref={codeRef}>{children}</pre>
    </div>
  )
}

const mdComponents = {
  pre({ children }) {
    return <PreBlock>{children}</PreBlock>
  },
}

export default App
