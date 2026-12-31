import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import {
  CHICOBO_CARD,
  FORESTS,
  type Forest,
  type ForestArea,
  type ForestId,
  SANCTUARY,
  SANCTUARY_ROUTE,
} from '@/logic/chocobo-forests';
import type { Position } from '@/logic/draw-points';
import { SCENES } from '@/logic/scenes';
import { CHOCOBO_FOREST } from '@/logic/zones';
import { type ForestPlaces, isCardHidden, isZoneHidden } from '@/state/store';
import { CardFace } from './card-face';
import styles from './chocobo-page.module.css';
import detailStyles from './detail-panel.module.css';
import { StoryPeriods } from './enemy-story';
import { ForestMap } from './forest-map';
import rulesStyles from './game-rules-page.module.css';
import { CardName, Thing } from './item-name';
import { MarkedPicture } from './marked-picture';
import { letterOf } from './marks';
import { useMessages, usePage } from './messages-context';
import { PlaceLink, ZoneThumbnail } from './place-name';
import { HiddenPicture } from './place-picture';
import questStyles from './queen-page.module.css';
import { at, StageImage, Still } from './stage';
import { Window } from './window';

const ITEMS_SYMBOL = '◆';

export function ChocoboPage() {
  const { language, messages } = usePage();
  const { chocoboTexts, gifts, queenTexts } = messages;
  return (
    <main class={rulesStyles.page} data-scroll="y">
      <div class={rulesStyles.blocks}>
        <p>{chocoboTexts.intro}</p>
        <Window title={chocoboTexts.rules} class={rulesStyles.rule}>
          <ul class={questStyles.facts}>
            {chocoboTexts.ruleList.map((text) => (
              <li key={text}>
                <WhistleText text={text} />
              </li>
            ))}
          </ul>
        </Window>
        <Window title={chocoboTexts.where} class={rulesStyles.rule}>
          <AllForests />
        </Window>
        <Window title={chocoboTexts.solutions} class={rulesStyles.rule}>
          <p class={questStyles.text}>
            <WhistleText text={chocoboTexts.solutionsText} />
          </p>
          <ol class={`${questStyles.steps} ${styles.forests}`}>
            {FORESTS.map((forest, index) => (
              <li key={forest.id} id={placeId(forest.id)} class={styles.target}>
                <h3>
                  <Letter>{letterOf(index)}</Letter>
                  {chocoboTexts.forests[forest.id].name}
                </h3>
                <Solution forest={forest} mark={FOREST_MARKS[index]} />
              </li>
            ))}
          </ol>
        </Window>
        <div id={placeId('sanctuary')} class={styles.target}>
          <Window title={chocoboTexts.sanctuary} class={rulesStyles.rule}>
            <div class={styles.solution}>
              <div class={styles.pictures}>
                {isZoneHidden(CHOCOBO_FOREST) ? (
                  <HiddenPicture zone={CHOCOBO_FOREST} />
                ) : (
                  <MarkedPicture
                    scene={SANCTUARY.gift.scene as string}
                    zone={CHOCOBO_FOREST}
                    mark={SANCTUARY.gift.mark}
                    name={gifts['chocobo-sanctuary'].who}
                  />
                )}
                <ForestMap
                  label={chocoboTexts.route}
                  marks={ROUTE_MARKS}
                  inView={SANCTUARY_ROUTE}
                  route={SANCTUARY_ROUTE}
                />
              </div>
              <div class={styles.data}>
                <ol class={styles.numbered}>
                  {chocoboTexts.sanctuarySteps.map((text) => (
                    <li key={text}>
                      <ForestText text={text} />
                    </li>
                  ))}
                </ol>
                <div class={styles.card}>
                  <CardFace
                    id={CHICOBO_CARD}
                    isHidden={isCardHidden(CHICOBO_CARD)}
                  />
                  <CardName id={CHICOBO_CARD} />
                </div>
                <p>
                  {chocoboTexts.queen}{' '}
                  <a class={detailStyles.link} href={PATHS[language].queen}>
                    {queenTexts.show}
                  </a>
                </p>
              </div>
            </div>
          </Window>
        </div>
      </div>
    </main>
  );
}

/** A text in which each whistle has its own color. */
function WhistleText({ text }: { text: string }) {
  const { sonar, ziner } = useMessages().chocoboTexts.whistles;
  return (
    <>
      {text.split(new RegExp(`(${sonar}|${ziner})`)).map((part, index) =>
        part === sonar || part === ziner ? (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text do not move.
            key={index}
            class={styles.whistle}
            data-whistle={part === sonar ? 'sonar' : 'ziner'}
          >
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

type PlaceId = ForestId | 'sanctuary';
const placeId = (id: PlaceId) => `forest-${id}`;

/** The name of a forest, with its letter on the maps. It goes to the forest in this page. */
function ForestLink({
  id,
  letter,
  name,
}: {
  id: PlaceId;
  letter?: string;
  name: string;
}) {
  const { language } = usePage();
  return (
    <a
      class={detailStyles.link}
      href={`${PATHS[language].chocobo}#${placeId(id)}`}
    >
      {letter && (
        <>
          <SmallLetter>{letter}</SmallLetter>{' '}
        </>
      )}
      {name}
    </a>
  );
}

/** A text of the section of the Sanctuary, in which each forest has its letter and a link. */
function ForestText({ text }: { text: string }) {
  const { forests, sanctuaryShort } = useMessages().chocoboTexts;
  const names = FORESTS.map(({ id }) => forests[id].name);
  return (
    <>
      {text
        .split(new RegExp(`(${[...names, sanctuaryShort].join('|')})`))
        .map((part) => {
          const index = names.indexOf(part);
          if (index >= 0)
            return (
              <ForestLink
                key={part}
                id={FORESTS[index].id}
                letter={letterOf(index)}
                name={part}
              />
            );
          return part === sanctuaryShort ? (
            <span key={part}>
              <SmallLetter>{SANCTUARY_MARK.letter}</SmallLetter> {part}
            </span>
          ) : (
            part
          );
        })}
    </>
  );
}

const SmallLetter = ({ children }: { children: string }) => (
  <span class={`${styles.letter} ${styles.small}`}>{children}</span>
);

const Letter = ({ children }: { children: string }) => (
  <span class={styles.letter}>{children}</span>
);

const markOf = (
  position: Position,
  index: number,
): ForestPlaces['marks'][number] => ({
  letter: letterOf(index),
  position,
});
const FOREST_MARKS = FORESTS.map(({ position }, index) =>
  markOf(position, index),
);
const SANCTUARY_MARK = markOf(SANCTUARY.position, FORESTS.length);
const ROUTE_FORESTS = ['beginner', 'basics', 'roaming'];
const ROUTE_MARKS = FOREST_MARKS.filter((_, index) =>
  ROUTE_FORESTS.includes(FORESTS[index].id),
).concat(SANCTUARY_MARK);

/** The map of the world with the forests, and their names. */
function AllForests() {
  const { chocoboTexts, zoneTexts } = useMessages();
  const places = [
    ...FORESTS.map(({ id, place }) => ({
      id,
      name: chocoboTexts.forests[id].name,
      place,
    })),
    {
      id: 'sanctuary' as const,
      name: chocoboTexts.sanctuary,
      place: SANCTUARY.place,
    },
  ];
  return (
    <div class={styles.world}>
      <div class={styles.pictures}>
        <ForestMap
          label={zoneTexts.worldMap}
          marks={[...FOREST_MARKS, SANCTUARY_MARK]}
        />
        <p class={styles.hint}>{chocoboTexts.mapHint}</p>
      </div>
      <ol class={styles.places}>
        {places.map(({ id, name, place }, index) => (
          <li key={place}>
            <Letter>{letterOf(index)}</Letter>
            <ZoneThumbnail zone={place} />
            <div>
              <ForestLink id={id} name={name} />
              <br />
              <PlaceLink zone={place} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

interface SolutionProps {
  forest: Forest;
  mark: ForestPlaces['marks'][number];
}

function Solution({ forest, mark }: SolutionProps) {
  const { chocoboTexts, zoneTexts } = useMessages();
  const texts = chocoboTexts.forests[forest.id];
  return (
    <div class={styles.solution}>
      <div class={styles.pictures}>
        {isZoneHidden(CHOCOBO_FOREST) ? (
          <HiddenPicture zone={CHOCOBO_FOREST} />
        ) : (
          <ForestPicture forest={forest} name={texts.name} />
        )}
        <ForestMap
          label={fill(chocoboTexts.forestOnMap, { forest: texts.name })}
          marks={[mark]}
          inView={[mark.position]}
        />
      </div>
      <div class={styles.data}>
        <ol class={styles.areas}>
          {texts.steps.map((text, index) => (
            <li key={text}>
              <AreaBadge name={String(index + 1)} />
              <span>
                <WhistleText text={text} />
              </span>
            </li>
          ))}
          <li>
            <AreaBadge name={ITEMS_SYMBOL} />
            <span>
              <span class="visually-hidden">{chocoboTexts.items}: </span>
              {texts.items}
            </span>
          </li>
        </ol>
        <div>
          <h4>{chocoboTexts.items}</h4>
          <ul class={styles.things}>
            {forest.gift.items.map(({ item, amount }) => (
              <li key={item}>
                <Thing thing={{ type: 'item', id: item, amount }} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4>{zoneTexts.visit}</h4>
          <StoryPeriods periods={forest.periods} />
        </div>
      </div>
    </div>
  );
}

const AreaBadge = ({ name }: { name: string }) => (
  <span aria-hidden="true" class={styles.badge} data-area={name}>
    {name}
  </span>
);

interface PictureProps {
  forest: Forest;
  name: string;
}

/** The picture of a forest, with the areas in which the user plays the ChocoZiner. */
function ForestPicture({ forest, name }: PictureProps) {
  const { chocoboTexts } = useMessages();
  const { scene, center, part, steps, items } = forest;
  const { size } = SCENES[scene];
  const areas: (ForestArea & { name: string })[] = [
    ...steps.map((area, index) => ({ ...area, name: String(index + 1) })),
    { ...items, name: ITEMS_SYMBOL },
  ];
  return (
    <div class={styles.frame}>
      <Still image={size} center={center} part={part}>
        <StageImage
          name={scene}
          size={size}
          label={fill(chocoboTexts.picture, { forest: name })}
        />
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${size.join(' ')}`}
          class={styles.drawing}
          style={{ '--w': size[0], '--h': size[1] }}
        >
          {areas.map(({ path, name: area }) => (
            <path key={area} d={path} data-area={area} />
          ))}
          {areas.map(({ target, label, name: area }) => (
            <line
              key={area}
              x1={label[0]}
              y1={label[1]}
              x2={target[0]}
              y2={target[1]}
            />
          ))}
        </svg>
        {areas.map(({ label, name: area }) => (
          <span
            key={area}
            aria-hidden="true"
            class={`${styles.mark} ${styles.badge}`}
            data-area={area}
            style={at(label)}
          >
            {area}
          </span>
        ))}
      </Still>
    </div>
  );
}
