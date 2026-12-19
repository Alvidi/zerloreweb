export const SITE_NAME = 'ZeroLore'
export const DEFAULT_SEO_LANG = 'es'
export const SOCIAL_IMAGE_PATH = '/images/zerolore-social.png'
export const SOCIAL_IMAGE_WIDTH = '1200'
export const SOCIAL_IMAGE_HEIGHT = '630'
export const SOCIAL_IMAGE_ALT = 'ZeroLore logo'

export const SEO_BY_LANG = {
  es: {
    '/': {
      title: 'ZeroLore | Tus miniaturas. Tu universo.',
      description:
        'Un wargame gratuito para cualquier miniatura y cualquier época. Reglas sencillas, tus propios ejércitos y libertad para crear tu universo.',
      summary:
        'Juega con las miniaturas que ya tienes. Consulta el reglamento gratuito, prepara tu ejército y cuenta tu propia historia.',
      pageType: 'WebSite',
    },
    '/reglamento': {
      title: 'Reglamento | ZeroLore',
      description:
        'Consulta el reglamento de ZeroLore: sistema rapido, brutal y cinematografico para tus partidas.',
      summary:
        'Lee las reglas base, opciones de activación, combate, puestos de mando, roles y Héroes de ZeroLore.',
      pageType: 'Article',
    },
    '/generador': {
      title: 'Ejércitos | ZeroLore',
      description:
        'Elige tu Héroe, monta tus unidades y descarga tu ejército de ZeroLore listo para imprimir.',
      summary:
        'Consulta Héroes, unidades y sus fichas listas para descargar en ZeroLore.',
      pageType: 'WebApplication',
    },
    '/simulacion': {
      title: 'Simulación | ZeroLore',
      description:
        'Simula un ataque de ZeroLore: elige atacante, defensor y arma, mira lo que cabe esperar y tira los dados.',
      summary:
        'Prueba ataques entre unidades y Héroes de ZeroLore con previsión de daño y dados animados.',
      pageType: 'WebApplication',
    },
    '/derechos-de-autor': {
      title: 'Derechos de autor | ZeroLore',
      description:
        'Aviso legal de ZeroLore: derechos de autor, condiciones de uso y propiedad intelectual del proyecto.',
      summary:
        'Consulta las condiciones de uso, autoria y derechos de autor de ZeroLore.',
      pageType: 'WebPage',
    },
  },
}

export const ROUTE_PATHS = ['/', '/reglamento', '/generador', '/simulacion', '/derechos-de-autor']

export const LOCALE_BY_LANG = {
  es: 'es_ES',
}

export function normalizeSiteUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '')
}

export function joinSiteUrl(siteUrl, path) {
  const normalizedSiteUrl = normalizeSiteUrl(siteUrl)
  if (!normalizedSiteUrl) return path
  if (!path || path === '/') return `${normalizedSiteUrl}/`
  return `${normalizedSiteUrl}${path}`
}

export function getMetaForPath(pathname, lang = DEFAULT_SEO_LANG) {
  const normalizedLang = lang === 'es' ? lang : DEFAULT_SEO_LANG
  const pack = SEO_BY_LANG[normalizedLang] || SEO_BY_LANG[DEFAULT_SEO_LANG]
  return pack[pathname] || pack['/']
}

export function buildStructuredData({ siteUrl, pathname, lang = DEFAULT_SEO_LANG }) {
  const meta = getMetaForPath(pathname, lang)
  const url = joinSiteUrl(siteUrl, pathname)
  const inLanguage = 'es'
  const sameAs = [
    'https://discord.gg/6ZMGUUTRQT',
    'https://www.youtube.com/@zeroloretmg',
  ]

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url,
    inLanguage,
    description: meta.description,
  }

  const webpage = {
    '@context': 'https://schema.org',
    '@type': meta.pageType || 'WebPage',
    name: meta.title,
    description: meta.description,
    url,
    isPartOf: {
      '@type': 'WebSite',
      name: SITE_NAME,
      url: joinSiteUrl(siteUrl, '/'),
    },
    inLanguage,
  }

  const organization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: joinSiteUrl(siteUrl, '/'),
    logo: joinSiteUrl(siteUrl, '/images/zerolore-social.png'),
    sameAs,
  }

  return pathname === '/' ? [website, organization] : [webpage, organization]
}

export function buildRobotsTxt(siteUrl) {
  const lines = [
    'User-agent: *',
    'Allow: /',
  ]

  if (siteUrl) {
    lines.push(`Sitemap: ${joinSiteUrl(siteUrl, '/sitemap.xml')}`)
  }

  return `${lines.join('\n')}\n`
}

export function buildSitemapXml(siteUrl) {
  const normalizedSiteUrl = normalizeSiteUrl(siteUrl)
  if (!normalizedSiteUrl) return ''

  const urls = ROUTE_PATHS.map((pathname) => {
    const loc = joinSiteUrl(normalizedSiteUrl, pathname)
    return `  <url>\n    <loc>${loc}</loc>\n  </url>`
  }).join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
