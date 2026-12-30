import { fill } from '@/i18n/format';
import { PATHS } from '@/i18n/routes';
import {
  CHICOBO_CARD,
  FORESTS,
  type Forest,
  type ForestArea,
  SANCTUARY,
} from '@/logic/chocobo-forests';
import { SCENES } from '@/logic/scenes';
import { MAP_SIZE } from '@/logic/world-map';
import { CHOCOBO_FOREST } from '@/logic/zones';
import { isCardHidden, isZoneHidden } from '@/state/store';
import { CardFace } from './card-face';
import styles from './chocobo-page.module.css';
import detailStyles from './detail-panel.module.css';
import { StoryPeriods } from './enemy-story';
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
import { WorldImage } from './world-map';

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
          <ForestMap />
        </Window>
        <Window title={chocoboTexts.solutions} class={rulesStyles.rule}>
          <p class={questStyles.text}>
            <WhistleText text={chocoboTexts.solutionsText} />
          </p>
          <ol class={`${questStyles.steps} ${styles.forests}`}>
            {FORESTS.map((forest, index) => (
              <li key={forest.id}>
                <h3>
                  <Letter>{letterOf(index)}</Letter>
                  {chocoboTexts.forests[forest.id].name}
                </h3>
                <Solution forest={forest} />
              </li>
            ))}
          </ol>
        </Window>
        <Window title={chocoboTexts.sanctuary} class={rulesStyles.rule}>
          <div class={styles.solution}>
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
            <div class={styles.data}>
              <ol class={styles.numbered}>
                {chocoboTexts.sanctuarySteps.map((text) => (
                  <li key={text}>{text}</li>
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

const Letter = ({ children }: { children: string }) => (
  <span class={styles.letter}>{children}</span>
);

/** The map of the world with the forests, and their names. */
function ForestMap() {
  const { chocoboTexts } = useMessages();
  const places = [
    ...FORESTS.map(({ id, place, position }) => ({
      name: chocoboTexts.forests[id].name,
      place,
      position,
    })),
    { name: chocoboTexts.sanctuary, ...SANCTUARY },
  ];
  return (
    <div class={styles.world}>
      <div class={styles.frame}>
        <Still image={MAP_SIZE}>
          <WorldImage />
          {places.map(({ place, position }, index) => (
            <span
              key={place}
              aria-hidden="true"
              class={`${styles.mark} ${styles.letter}`}
              style={at(position)}
            >
              {letterOf(index)}
            </span>
          ))}
        </Still>
      </div>
      <ol class={styles.places}>
        {places.map(({ name, place }, index) => (
          <li key={place}>
            <Letter>{letterOf(index)}</Letter>
            <ZoneThumbnail zone={place} />
            <div>
              {name}
              <br />
              <PlaceLink zone={place} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Solution({ forest }: { forest: Forest }) {
  const { chocoboTexts, zoneTexts } = useMessages();
  const texts = chocoboTexts.forests[forest.id];
  return (
    <div class={styles.solution}>
      {isZoneHidden(CHOCOBO_FOREST) ? (
        <HiddenPicture zone={CHOCOBO_FOREST} />
      ) : (
        <ForestPicture forest={forest} name={texts.name} />
      )}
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
