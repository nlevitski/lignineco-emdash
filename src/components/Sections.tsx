import { PortableText, type PortableTextComponents } from '@portabletext/react'
import type { PortableTextBlock } from '@portabletext/types'
import type { ReactNode, CSSProperties } from 'react'
import { media, photo, background, type Article, type bodyData, type layoutData } from '../lib/content'
import { messages, type Locale } from '../lib/sites'
import heroCSS from '../styles/hero.module.scss'
import brief from '../styles/brief.module.scss'
import exp from '../styles/expandable.module.scss'
import feat from '../styles/features.module.scss'
import card from '../styles/card.module.scss'
import aboutCSS from '../styles/aboutUs.module.scss'
import samples from '../styles/samples.module.scss'

type Layout = Awaited<ReturnType<typeof layoutData>>
type Body = Awaited<ReturnType<typeof bodyData>>
type Styles = Record<string, string>
function Rich({ value, styles }: { value: PortableTextBlock[]; styles: Styles }) {
  const components: Partial<PortableTextComponents> = {
    block: {
      normal: ({ children }) => <p className={styles.paragraph}>{children}</p>,
      h3: ({ children }) => <h3 className={styles.heading3}>{children}</h3>,
    },
    list: {
      bullet: ({ children }) => <ul className={styles.list}>{children}</ul>,
      number: ({ children }) => <ol className={styles.list}>{children}</ol>,
    },
    listItem: ({ children }) => <li className={styles.listItem}>{children}</li>,
    marks: {
      link: ({ value, children }) => {
        const url = value?.href ?? value?.url
        return /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url) ? (
          <a href={url} className={styles.link}>
            {children}
          </a>
        ) : (
          <>{children}</>
        )
      },
    },
    types: {
      image: ({ value }) => (
        <img
          loading="lazy"
          className="max-w-full"
          alt={value.alt || ''}
          src={photo(value.asset ?? value, 1024)}
        />
      ),
    },
  }
  return <PortableText value={value ?? []} components={components} />
}
function Expand({
  locale,
  id,
  children,
  wrapper,
}: {
  locale: Locale
  id: string
  children: ReactNode
  wrapper: string
}) {
  const { button } = messages[locale]
  return (
    <>
      <input type="checkbox" className={exp.checkbox} id={'toggle-' + id} />
      <label
        htmlFor={'toggle-' + id}
        className={[
          exp.labelButton,
          exp.labelButton_primary,
          exp.labelButton_alignSelf,
          'uppercase font-semibold',
        ].join(' ')}
      >
        <span className={exp.more}>{button.more}</span>
        <span className={exp.less}>{button.less}</span>
      </label>
      <div className={exp.expandableContent}>
        <div className={exp.expandableBox}>
          <div className={wrapper}>{children}</div>
        </div>
      </div>
    </>
  )
}
export function Hero({ hero, locale }: { hero: Layout['hero']; locale: Locale }) {
  const labels = messages[locale].heroVideo
  const bg = {
    '--mobile': background(hero.mobile || hero.background, 768),
    '--wide': background(hero.background, 1440),
    '--large': background(hero.background, 1920),
  } as CSSProperties
  const s = heroCSS
  return (
    <section id={hero.anchor} className={s.container + ' hero-bg'} style={bg}>
      {media(hero.video) && (
        <div className={s.videoLayer} data-hero-video="">
          <video className={s.video} aria-hidden="true" muted autoPlay loop playsInline preload="none">
            <source
              src={media(hero.video)}
              type={hero.video?.mimeType}
              media="(min-width: 961px) and (prefers-reduced-motion: no-preference)"
            />
          </video>
          <button
            type="button"
            className={s.videoControl}
            hidden
            data-play={labels.play}
            data-pause={labels.pause}
            data-play-label={labels.playLabel}
            data-pause-label={labels.pauseLabel}
          >
            {labels.pause}
          </button>
        </div>
      )}
      <h1 className={s.title}>{hero.title}</h1>
      <h2 className={s.subtitle}>{hero.subtitle}</h2>
    </section>
  )
}
function Brief({ item, first, locale }: { item: Article; first: boolean; locale: Locale }) {
  const s = brief
  return (
    <section
      className={[s.container, s.container_bgFixed, 'section-bg'].join(' ')}
      style={{ '--bg': background(item.background) } as CSSProperties}
    >
      <div className={s.wrapper} id={item.anchor}>
        <div className={s.holder}>
          <div className={s.imgWrapper}>
            <div className={s.imgBox} style={{ aspectRatio: first ? '779 / 716' : '1' }}>
              <img
                className="cover-photo"
                alt={item.cover?.alt || ''}
                loading="lazy"
                src={photo(item.cover, 768)}
                srcSet={
                  item.cover
                    ? [480, 768, 1024].map((w) => photo(item.cover, w) + ' ' + w + 'w').join(', ')
                    : undefined
                }
                sizes="(max-width:768px) 80vw, 35vw"
                style={first ? { objectFit: 'fill' } : { objectPosition: '75% 50%' }}
              />
            </div>
          </div>
          <h2 className={s.title + ' ' + s.upper}>
            {item.title}
            <hr className={s.hrLong} />
          </h2>
          <div className={s.contentBox}>
            <Rich value={item.teaser} styles={s} />
          </div>
        </div>
        <Expand locale={locale} id={item.anchor} wrapper={s.expandableContentBox}>
          {item.info && <div className={s.integratedInfo}>{item.info}</div>}
          <Rich value={item.body} styles={s} />
        </Expand>
      </div>
    </section>
  )
}
export function Sections({ data, locale }: { data: Body; locale: Locale }) {
  const { features, icons, articles, about, products } = data
  const a = aboutCSS
  return (
    <>
      {articles[0] && <Brief first item={articles[0]} locale={locale} />}
      <section className={feat.features} id={features.anchor}>
        <h2 className={feat.title}>{features.title}</h2>
        <ul className={feat.featureList}>
          {icons.map((icon, i) => (
            <li className={card.card} key={i}>
              <div className={card.imgBox}>
                <img
                  loading="lazy"
                  className="cover-photo"
                  src={media(icon.picture) || undefined}
                  alt={icon.picture?.alt || ''}
                />
              </div>
              <div className={card.caption}>
                {icon.target ? <a href={'#' + icon.target}>{icon.title}</a> : icon.title}
              </div>
            </li>
          ))}
        </ul>
        <Expand locale={locale} id={features.anchor} wrapper={feat.expandableContent}>
          <Rich value={features.body} styles={feat} />
        </Expand>
      </section>
      {articles.slice(1).map((item) => (
        <Brief first={false} key={item.anchor} item={item} locale={locale} />
      ))}
      <section
        className={[a.container, a.container_bgFixed, 'section-bg'].join(' ')}
        style={{ '--bg': background(about.background) } as CSSProperties}
      >
        <div className={a.wrapper} id={about.anchor}>
          <div className={a.holder}>
            <h2 className={a.heading2}>{about.title}</h2>
            <Rich value={about.body} styles={a} />
            <h3 className={a.productsTitle}>{about.products_title}</h3>
            <div className={samples.panel}>
              {products.map((p, i) => (
                <div key={i} className={samples.card}>
                  <div className={samples.imgBox}>
                    <img
                      loading="lazy"
                      className="cover-photo"
                      alt={p.picture?.alt || ''}
                      src={photo(p.picture, 480)}
                    />
                  </div>
                  <div className={samples.caption}>{p.title}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
