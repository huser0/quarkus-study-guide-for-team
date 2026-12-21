export function parseKnowledge(markdown) {
  const lines = markdown.split('\n')
  const modules = []
  let currentModule = null
  let currentSection = null
  let contentBuffer = []

  const flushSection = () => {
    if (currentSection && contentBuffer.length > 0) {
      currentSection.content = contentBuffer.join('\n').trim()
      contentBuffer = []
    }
  }

  const flushModule = () => {
    flushSection()
    if (currentSection) {
      currentModule.sections.push(currentSection)
      currentSection = null
    }
  }

  const used = new Set()
  let fence = ''
  for (const line of lines) {
    const marker = line.trimStart().match(/^(\x60{3,}|~{3,})/)?.[0]
    const inside = !!fence
    if (!fence && marker) fence = marker
    else if (marker?.startsWith(fence) && line.trim() === marker) fence = ''
    if (inside || marker) {
      if (currentSection) contentBuffer.push(line)
      else if (currentModule) currentModule.intro += line + '\n'
      continue
    }
    // H1 - title only
    if (line.startsWith('# ') && !line.startsWith('## ')) {
      continue
    }

    // H2 - new module
    if (line.startsWith('## ')) {
      if (currentModule) {
        flushModule()
        modules.push(currentModule)
      }
      const title = line.replace('## ', '').trim()
      currentModule = {
        id: slugify(title),
        intro: '',
        number: (title.match(/^Módulo (\d+)/)?.[1] || String(modules.length + 1)).padStart(2, '0'),
        label: title.replace(/^Módulo \d+: /, ''),
        title,
        sections: [],
      }
      continue
    }

    // H3 - new section
    if (line.startsWith('### ')) {
      if (currentModule) {
        flushSection()
        if (currentSection) {
          currentModule.sections.push(currentSection)
        }
        const title = line.replace('### ', '').trim()
        const base = slugify(title)
        let id = base
        while (used.has(id))
          id = currentModule.id + '-' + base + '-' + currentModule.sections.length
        used.add(id)
        currentSection = {
          id,
          title,
          content: '',
        }
      }
      continue
    }

    if (currentSection) {
      contentBuffer.push(line)
    } else if (currentModule) currentModule.intro += line + '\n'
  }

  // flush last
  if (currentModule) {
    flushModule()
    modules.push(currentModule)
  }

  for (const mod of modules) {
    if (!mod.sections.length && mod.intro.trim()) {
      mod.sections.push({ id: mod.id + '-intro', title: 'Visão geral', content: mod.intro })
      mod.intro = ''
    }
  }
  return modules
}

function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}
