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
const FONT = 'https://fonts.google.com/specimen/Share+Tech';

export function AboutPage() {
  const { about } = useMessages();
  return (
    <main class={styles.page} data-scroll="y">
      <div class={styles.blocks}>
        <Window title={about.tool} class={styles.tool}>
          <p>{about.purpose}</p>
          <p>{about.fanProject}</p>
          <div class={styles.links}>
            <ExternalLink href={REPOSITORY}>{about.sourceCode}</ExternalLink>
            <ExternalLink href={`${REPOSITORY}/issues`}>
              {about.reportProblem}
            </ExternalLink>
          </div>
        </Window>
        <Window title={about.credits} class={styles.credits}>
          <dl>
            <Row name={about.repository}>
              <ExternalLink href={REPOSITORY}>Sumolari/ff8-utils</ExternalLink>
            </Row>
            <Row name={about.junctionData}>
              <ExternalLink href={REDDIT_POST}>
                {about.redditTable}
              </ExternalLink>
              <ExternalLink href={REDDIT_COMMENT}>
                {about.redditComment}
              </ExternalLink>
              <ExternalLink href={WIKI}>Final Fantasy Wiki</ExternalLink>
            </Row>
            <Row name={about.icons}>{about.iconsSource}</Row>
            <Row name={about.font}>
              <ExternalLink href={FONT}>Share Tech</ExternalLink>
            </Row>
          </dl>
        </Window>
        <Window title={about.legal} class={styles.legal}>
          <dl>
            <Row name={about.license}>MIT</Row>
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
