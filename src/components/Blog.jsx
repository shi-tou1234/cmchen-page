import { useEffect, useRef, useState } from 'react'
import Reveal from './Reveal'
import Arrow from './Arrow'
import SplitText from './SplitText'
import Typewriter from './Typewriter'
import TravelMap from './TravelMap'
import blog from '../data/content/blog.json'

const CACHE_KEY = 'cmchen-page:blog-posts'
const CACHE_TTL = 10 * 60 * 1000

function readCache() {
  try {
    const { posts, at } = JSON.parse(localStorage.getItem(CACHE_KEY) || '')
    if (Array.isArray(posts) && posts.length && Date.now() - at < CACHE_TTL) return posts
  } catch {
    /* 缓存不可用就直接请求 */
  }
  return null
}

// 运行时抓取博客首页，解析最新的 4 篇（标题 / 分类 / 链接），保持实时
async function fetchLatestPosts(signal) {
  const res = await fetch(blog.url, { cache: 'no-store', signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const cards = Array.from(doc.querySelectorAll('article.post-card')).slice(0, 4)
  return cards
    .map((card) => {
      const title = card.querySelector('.post-card__title')?.textContent?.trim() ?? ''
      const cat = (card.querySelector('.post-card__tag')?.textContent ?? '')
        .replace(/^#/, '')
        .trim()
      const raw =
        card.querySelector('a.post-card__stretched-link')?.getAttribute('href') ?? ''
      const url = new URL(raw, blog.url)
      const href = /^https?:$/.test(url.protocol) ? url.href : ''
      // 日期在卡片的 .post-card__meta 文本里（如「2026 年 6 月 24 日」），归一化为 2026-06-24
      // 博客站无 <time> 元素；拿不到就留空（槽位照占，布局不挤乱）
      const metaText = card.querySelector('.post-card__meta')?.textContent ?? ''
      const cn = metaText.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/)
      const iso = metaText.match(/\d{4}-\d{1,2}-\d{1,2}/)
      const date = cn
        ? `${cn[1]}-${cn[2].padStart(2, '0')}-${cn[3].padStart(2, '0')}`
        : iso
          ? iso[0]
          : ''
      return { title, cat, href, date }
    })
    .filter((p) => p.title && p.href && p.href !== blog.url)
}

export default function Blog() {
  // 惰性初始化：挂载即有缓存可用；null = 加载中
  const [posts, setPosts] = useState(() => readCache())
  const [error, setError] = useState(false)

  const sectionRef = useRef(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // 缓存有效时无需再次下载博客首页，未命中则等读者接近文章区。
    if (posts) return
    const controller = new AbortController()
    let active = true
    let timer
    let observer
    async function load() {
      observer?.disconnect()
      if (!active) return
      timer = setTimeout(() => controller.abort(), 8000)
      try {
        const list = await fetchLatestPosts(controller.signal)
        if (!active) return
        if (!list.length) {
          setError(true)
          return
        }
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ posts: list, at: Date.now() }))
        } catch {
          /* 存储不可用时仍可显示本次结果 */
        }
        setPosts(list)
      } catch {
        if (active) setError(true)
      } finally {
        clearTimeout(timer)
      }
    }
    if (!attempt && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) load()
      }, { rootMargin: '600px 0px' })
      observer.observe(sectionRef.current)
    } else {
      load()
    }
    return () => {
      active = false
      observer?.disconnect()
      clearTimeout(timer)
      controller.abort()
    }
  }, [attempt, posts])

  return (
    <section ref={sectionRef} className="section" id="blog">
      <span className="sec-ghost" aria-hidden="true">BLOG</span>
      <div className="container">
        <Reveal>
          <div className="section-head">
            <div>
              <div className="sec-no">05</div>
              <p className="eyebrow">Blog</p>
              <h2 className="section-title">
                <SplitText text="最新文章" />
              </h2>
              <p className="section-desc">
                <Typewriter text={blog.typewriter} speed={85} />
              </p>
            </div>
            <span className="sec-rule" aria-hidden="true" />
            <a
              className="view-all"
              href={blog.url}
              target="_blank"
              rel="noreferrer"
            >
              {blog.viewAllLabel}
              <span className="arrow">
                <Arrow />
              </span>
            </a>
          </div>
        </Reveal>
        <Reveal>
          <p className="blog-quote">
            「{blog.quote}」
            <span className="q-src">{blog.quoteSource}</span>
          </p>
        </Reveal>
        <div className="blog-list">
          {!posts && !error && (
            <div className="post post--status" role="status">{blog.loadingText}</div>
          )}
          {error && !posts && (
            <div className="post post--status" role="status">
              {blog.errorText}
              <button className="blog-retry" type="button" onClick={() => {
                setError(false)
                setAttempt(value => value + 1)
              }}>重新加载</button>
            </div>
          )}
          {posts &&
            posts.map((post, i) => (
              <Reveal key={post.href} delay={i * 140} ease="settle">
                <a
                  className="post"
                  href={post.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="post-idx">{`P—${String(i + 1).padStart(2, '0')}`}</span>
                  <span className="post-cat">{post.cat}</span>
                  <span className="post-date">{post.date}</span>
                  <span className="post-title">{post.title}</span>
                  <span className="arrow">
                    <Arrow />
                  </span>
                </a>
              </Reveal>
            ))}
        </div>
        <Reveal>
          <div className="travel-block">
            <div className="travel-head">
              <p className="eyebrow">Footprints</p>
              <h3 className="travel-title">去过的地方</h3>
              <p className="travel-sub">DATA SYNCED WITH BLOG · ABOUT PAGE</p>
            </div>
            <TravelMap />
          </div>
        </Reveal>
      </div>
    </section>
  )
}
