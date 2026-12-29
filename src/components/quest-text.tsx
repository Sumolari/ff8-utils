import { Fragment } from 'preact';
import { PATHS } from '@/i18n/routes';
import { QUEST_LINKS } from '@/logic/queen-quest';
import detailStyles from './detail-panel.module.css';
import { usePage } from './messages-context';

const LINK = /\[([^\]]+)\]\((\w+)\)/;
/** Each link of a text gives two parts after the text before it: its words and its name. */
const PARTS_OF_LINK = 3;

/** A text about the quest of the Queen of Cards, with links to its players and places. */
export function QuestText({ text }: { text: string }) {
  const { language } = usePage();
  const parts = text.split(LINK);
  const hrefOf = (name: string) => {
    const target = QUEST_LINKS[name];
    return 'player' in target
      ? `${PATHS[language].playerList}#player-${target.player}`
      : `${PATHS[language].zoneList}#zone-${target.zone}`;
  };
  return (
    <>
      {parts.map((part, index) => {
        const place = index % PARTS_OF_LINK;
        if (place === 2) return null;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text do not move.
          <Fragment key={index}>
            {place === 1 ? (
              <a class={detailStyles.link} href={hrefOf(parts[index + 1])}>
                {part}
              </a>
            ) : (
              part
            )}
          </Fragment>
        );
      })}
    </>
  );
}
