import type { ComponentChildren } from 'preact';
import styles from './about-page.module.css';
import { useMessages } from './messages-context';
import { Window } from './window';

const REPOSITORY = 'https://github.com/Sumolari/ff8-utils';
const REDDIT_POST =
  'https://www.reddit.com/r/FinalFantasy/comments/berob7/ff8_magic_junction_table/';
const REDDIT_COMMENT =
  'https://www.reddit.com/r/FinalFantasy/comments/berob7/comment/el81vvg/';
const WIKI = 'https://finalfantasy.fandom.com/wiki/Junction_system';
const MODDING_WIKI = 'https://github.com/HobbitDur/FF8ModdingWiki';
const IFRIT_ENHANCED = 'https://github.com/HobbitDur/IfritEnhanced';
const HYNE = 'https://github.com/myst6re/hyne';
const THREE = 'https://threejs.org';
const FONT = 'https://fonts.google.com/specimen/Share+Tech';

export function AboutPage() {
  const { about } = useMessages();
  const [beforeLink, afterLink] = about.fanProject.split('{repository}');
  const repository = <ExternalLink href={REPOSITORY}>GitHub</ExternalLink>;
  return (
    <main class={styles.page} data-scroll="y">
      <div class={styles.blocks}>
        <Window title={about.tool} class={styles.tool}>
          <p>{about.purpose}</p>
          <p>
            {beforeLink}
            {repository}
            {afterLink}
          </p>
        </Window>
        <Window title={about.credits} class={styles.credits}>
          <dl>
            <Row name={about.gameData}>{about.gameDataSource}</Row>
            <Row name={about.thanks}>
              <ExternalLink href={REDDIT_POST}>
                {about.redditTable}
              </ExternalLink>
              <ExternalLink href={REDDIT_COMMENT}>
                {about.redditComment}
              </ExternalLink>
              <ExternalLink href={WIKI}>Final Fantasy Wiki</ExternalLink>
              <ExternalLink href={MODDING_WIKI}>
                {about.moddingWiki}
              </ExternalLink>
              <ExternalLink href={IFRIT_ENHANCED}>
                {about.englishNames}
              </ExternalLink>
              <ExternalLink href={HYNE}>{about.placeNames}</ExternalLink>
            </Row>
            <Row name={about.viewer}>
              <ExternalLink href={THREE}>three.js</ExternalLink>
            </Row>
            <Row name={about.font}>
              <ExternalLink href={FONT}>Share Tech</ExternalLink>
            </Row>
          </dl>
        </Window>
        <Window title={about.legal} class={styles.legal}>
          <dl>
            <Row name={about.license}>MIT</Row>
            <Row name={about.sourceCode}>{repository}</Row>
          </dl>
          <p>{about.legalNote}</p>
        </Window>
      </div>
    </main>
  );
}

function Row({
  name,
  children,
}: {
  name: string;
  children: ComponentChildren;
}) {
  return (
    <div class={styles.row}>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: ComponentChildren;
}) {
  return (
    <a class={styles.link} href={href} target="_blank" rel="noopener">
      {children}
    </a>
  );
}
