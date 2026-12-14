import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import homeEsMd from '../data/spanish/home.md?raw'
import { parseHomeContent } from '../utils/homeContent.js'
import heroImage from '../images/webimagen/home-worlds.webp'
import heroImageLarge from '../images/webimagen/home-worlds-2x.webp'
import flagBackground from '../images/webimagen/home-flag-bg.webp'
import flagCloth from '../images/webimagen/home-flag-cloth.webp'
import './Home.css'

const content = parseHomeContent(homeEsMd)
const pillars = ['agnostic', 'fast', 'universe']

function Arrow() {
  return <span aria-hidden="true">↗</span>
}

// Zona de la bandera dentro de la ilustración (1672 × 941) y de la tela dentro de esa zona.
const FLAG = { x: 590, y: 462, w: 130, h: 83, px: 2 }
const CLOTH = { from: 50, to: 216 }

/**
 * La tela se redibuja columna a columna con una onda que nace en el mástil:
 * allí no se mueve y hacia la punta ondea cada vez más. Debajo va el mismo
 * trozo de cielo sin bandera, así la tela original no asoma al moverse.
 */
function WavingFlag({ paused }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const cloth = document.createElement('canvas')
    cloth.width = canvas.width
    cloth.height = canvas.height
    const clothCtx = cloth.getContext('2d')
    const background = new Image()
    const sprite = new Image()
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const span = CLOTH.to - CLOTH.from
    let frame = 0
    let last = 0
    let time = 0
    let disposed = false

    const draw = (still) => {
      const { width, height } = canvas
      const gust = still ? 0 : 3.4 + 1.3 * Math.sin(time * 0.45)
      clothCtx.clearRect(0, 0, width, height)
      clothCtx.globalCompositeOperation = 'source-over'
      clothCtx.drawImage(sprite, 0, 0, CLOTH.from, height, 0, 0, CLOTH.from, height)
      for (let x = CLOTH.from; x < width; x += 1) {
        const u = Math.min(1, (x - CLOTH.from) / span)
        const phase = u * 7.2 - time * 3.1
        const lift = gust * u ** 0.85 * (Math.sin(phase) + 0.35 * Math.sin(phase * 1.9 + 1.3))
        clothCtx.drawImage(sprite, x, 0, 1, height, x, lift, 1, height)
      }
      // Los pliegues: la cara que sube queda en sombra y la que baja recibe luz.
      clothCtx.globalCompositeOperation = 'source-atop'
      for (let x = CLOTH.from; x < width; x += 2) {
        const u = Math.min(1, (x - CLOTH.from) / span)
        const slope = Math.cos(u * 7.2 - time * 3.1) * u * (gust / 4.7)
        clothCtx.fillStyle = slope > 0 ? `rgba(20,10,10,${(slope * 0.22).toFixed(3)})` : `rgba(255,214,170,${(-slope * 0.16).toFixed(3)})`
        clothCtx.fillRect(x, 0, 2, height)
      }
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(background, 0, 0, width, height)
      ctx.drawImage(cloth, 0, 0)
    }

    const tick = (now) => {
      if (disposed) return
      frame = requestAnimationFrame(tick)
      // 30 imágenes por segundo bastan para una tela al fondo.
      if (now - last < 32) return
      time += Math.min(0.1, (now - last) / 1000)
      last = now
      draw(false)
    }

    const sync = () => {
      cancelAnimationFrame(frame)
      if (disposed || !background.complete || !sprite.complete || !sprite.naturalWidth || !background.naturalWidth) return
      if (paused || preference.matches) draw(true)
      else {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }

    background.onload = sync
    sprite.onload = sync
    background.src = flagBackground
    sprite.src = flagCloth
    preference.addEventListener('change', sync)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      preference.removeEventListener('change', sync)
    }
  }, [paused])

  return <canvas ref={canvasRef} className="landing-flag" width={FLAG.w * FLAG.px} height={FLAG.h * FLAG.px} aria-hidden="true" />
}

function Home() {
  const [motionPaused, setMotionPaused] = useState(false)

  return (
    <div className={`home-landing${motionPaused ? ' is-motion-paused' : ''}`}>
      <header className="landing-hero" id="landing">
        <div className="landing-hero-art" aria-hidden="true">
          <div className="landing-scene">
            <img
              src={heroImage}
              srcSet={`${heroImage} 1672w, ${heroImageLarge} 3344w`}
              sizes="(max-width: 720px) 180vw, 115vw"
              alt=""
              width="1672"
              height="941"
              fetchPriority="high"
            />
            <WavingFlag paused={motionPaused} />
            <div className="landing-sun-rays" />
            <div className="landing-sun-glow" />
            <div className="landing-magic-aura" />
            <div className="landing-magic-core" />
            <div className="landing-robot-shutter" />
            <div className="landing-robot-light" />
            <div className="landing-mist landing-mist-back" />
            <div className="landing-mist landing-mist-front" />
            <div className="landing-atmosphere">
              {Array.from({ length: 28 }, (_, index) => (
                <span
                  className="landing-ember"
                  key={index}
                  style={{
                    left: `${46 + (index * 17) % 51}%`,
                    bottom: `${8 + (index * 7) % 32}%`,
                    '--spark-size': `${2.4 + (index % 3) * 0.8}px`,
                    '--spark-drift': `${(index % 2 ? -1 : 1) * (16 + (index % 6) * 6)}px`,
                    '--spark-rise': `${95 + (index % 4) * 35}px`,
                    animationDuration: `${10 + (index % 6) * 1.7}s`,
                    animationDelay: `${index * -2.3}s`,
                  }}
                />
              ))}
              {Array.from({ length: 16 }, (_, index) => (
                <span
                  className="landing-spell-spark"
                  key={index}
                  style={{
                    left: `${39.5 + (index * 1.7) % 9}%`,
                    top: `${18.5 + (index % 5) * 1.7}%`,
                    '--spark-size': `${3.2 + (index % 3) * 0.8}px`,
                    '--spark-drift': `${(index % 2 ? -1 : 1) * 22}px`,
                    animationDelay: `${index * -0.65}s`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="landing-hero-inner">
          <div className="landing-hero-copy">
            <p className="eyebrow">{content.hero.eyebrow}</p>
            <h1>
              {content.hero.title}
              <span>{content.hero.title_accent}</span>
            </h1>
            <p className="landing-intro">{content.hero.subtitle}</p>
            <div className="landing-actions">
              <Link className="primary" to="/reglamento">
                {content.hero.primary_cta}<Arrow />
              </Link>
              <Link className="ghost" to="/generador">
                {content.hero.secondary_cta}
              </Link>
            </div>
            <p className="landing-free-note">
              <span aria-hidden="true">✦</span> {content.hero.note}
            </p>
          </div>
        </div>
        <button
          className="landing-motion-toggle"
          onClick={() => setMotionPaused((paused) => !paused)}
          aria-label={motionPaused ? content.hero.motion_play : content.hero.motion_pause}
          title={motionPaused ? content.hero.motion_play : content.hero.motion_pause}
        >
          <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
            {motionPaused ? <path d="M6 3.5 16 10 6 16.5Z" /> : <path d="M5 4h3v12H5zm7 0h3v12h-3z" />}
          </svg>
        </button>
      </header>

      <section className="section landing-pillars" id="pilares" aria-labelledby="pillars-title">
        <h2 className="eyebrow landing-section-label" id="pillars-title">{content.overview.title}</h2>
        <div className="landing-pillars-grid">
          {pillars.map((pillarKey, index) => (
            <article className="landing-pillar" key={pillarKey}>
              <span className="landing-pillar-index" aria-hidden="true">0{index + 1}</span>
              <h3>{content.pillars[pillarKey].title}</h3>
              <p>{content.pillars[pillarKey].body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section landing-start" id="explorar" aria-labelledby="start-title">
        <div className="landing-start-panel">
          <div className="landing-start-copy">
            <p className="eyebrow">{content.toolkit.eyebrow}</p>
            <h2 id="start-title">{content.toolkit.title}</h2>
            <p>{content.toolkit.body}</p>
          </div>
          <Link className="primary" to="/generador">{content.toolkit.cta}<Arrow /></Link>
        </div>
        <div className="landing-community" id="contacto">
          <div>
            <h2>{content.join.title}</h2>
            <p>{content.join.subtitle}</p>
          </div>
          <a className="landing-community-link" href="https://discord.gg/6ZMGUUTRQT" target="_blank" rel="noreferrer">
            {content.join.button}<Arrow />
          </a>
          <a className="landing-contact" href="mailto:zeroloretmg@gmail.com">{content.join.email_text}</a>
        </div>
      </section>
    </div>
  )
}

export default Home
