import { useEffect, useMemo } from 'preact/hooks';
import type { Messages } from '@/i18n/messages';
import type { Language, Page } from '@/i18n/routes';
import { connectBrowser } from '@/state/browser';
import {
  abilityDetail,
  cancelMove,
  cardDetail,
  enemyDetail,
  gfDetail,
  itemDetail,
  mapDetail,
  openSearch,
  playerDetail,
  pointDetail,
  shopDetail,
  spellDetail,
  zoneDetail,
} from '@/state/store';
import { AbilityListPage } from './ability-list-page';
import { AbilityDetails } from './ability-panel';
import { AboutPage } from './about-page';
import styles from './app.module.css';
import { ArenaPage } from './arena-page';
import { BestPage } from './best-page';
import { BuilderPage } from './builder-page';
import { CardListPage } from './card-list-page';
import { CardDetails } from './card-panel';
import { DeckDialog } from './deck-dialog';
import { DetailSheet } from './detail-sheet';
import { EnemyListPage } from './enemy-list-page';
import { EnemyModelDialog } from './enemy-model';
import { EnemyDetails } from './enemy-panel';
import { GameRulesPage } from './game-rules-page';
import { GfListPage } from './gf-list-page';
import { GfModelDialog } from './gf-model';
import { GfDetails } from './gf-panel';
import { ItemListPage } from './item-list-page';
import { ItemDetails } from './item-panel';
import { MapEntryDetails, MapPage } from './map-page';
import { PageContext } from './messages-context';
import { PlayerListPage } from './player-list-page';
import { PlayerModelDialog } from './player-model';
import { PlayerDetails } from './player-panel';
import { PointListPage } from './point-list-page';
import { PointDetails } from './point-panel';
import { SearchDialog } from './search-dialog';
import { SettingsDialog } from './settings-dialog';
import { ShopListPage } from './shop-list-page';
import { ShopMatrixPage } from './shop-matrix-page';
import { ShopDetails } from './shop-panel';
import { PhoneMenu, SiteHeader } from './site-header';
import { SolverPage } from './solver-page';
import { SourceDialog } from './source-dialog';
import { SpellListPage } from './spell-list-page';
import { SpellDetails } from './spell-panel';
import { StoryPicker } from './story-picker';
import { TeamPage } from './team-page';
import { useNavigation } from './use-navigation';
import { ViewerDialog } from './viewer-dialog';
import { ZoneListPage } from './zone-list-page';
import { ZoneDetails } from './zone-panel';

const CONTENT = {
  builder: BuilderPage,
  spellList: SpellListPage,
  best: BestPage,
  pointList: PointListPage,
  enemyList: EnemyListPage,
  itemList: ItemListPage,
  shopMatrix: ShopMatrixPage,
  abilityList: AbilityListPage,
  gfList: GfListPage,
  team: TeamPage,
  map: MapPage,
  zoneList: ZoneListPage,
  shopList: ShopListPage,
  cardList: CardListPage,
  playerList: PlayerListPage,
  gameRules: GameRulesPage,
  arena: ArenaPage,
  solver: SolverPage,
  about: AboutPage,
};

const isSearchShortcut = (event: KeyboardEvent) =>
  event.metaKey || event.ctrlKey
    ? event.key.toLowerCase() === 'k' && !event.shiftKey && !event.altKey
    : event.key === '/' && !(event.target instanceof HTMLInputElement);

interface Props {
  language: Language;
  page: Page;
  messages: Messages;
}

export function App(first: Props) {
  const { page, language, messages, announcement } = useNavigation(first);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the first page has the link.
  useEffect(() => connectBrowser(first.page), []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancelMove();
      if (!isSearchShortcut(event)) return;
      event.preventDefault();
      openSearch();
    };
    addEventListener('keydown', onKeyDown);
    return () => removeEventListener('keydown', onKeyDown);
  }, []);

  const texts = useMemo(() => ({ language, messages }), [language, messages]);
  const Content = CONTENT[page];
  return (
    <PageContext.Provider value={texts}>
      <div class={styles.app} data-page={page}>
        <SiteHeader page={page} />
        <Content />
      </div>
      <PhoneMenu page={page} />
      <SettingsDialog />
      <StoryPicker />
      <SearchDialog />
      <DetailSheet detail={spellDetail} title={messages.ui.spell}>
        {(spell) => <SpellDetails spell={spell} />}
      </DetailSheet>
      <DetailSheet detail={enemyDetail} title={messages.ui.enemy}>
        {(enemy) => <EnemyDetails enemy={enemy} />}
      </DetailSheet>
      <DetailSheet detail={pointDetail} title={messages.zoneTexts.point}>
        {(point) => <PointDetails key={point} id={point} />}
      </DetailSheet>
      <DetailSheet detail={zoneDetail} title={messages.zoneTexts.zone}>
        {(zone) => <ZoneDetails key={zone} id={zone} />}
      </DetailSheet>
      <DetailSheet detail={mapDetail} title={messages.zoneTexts.selection}>
        {(name) => <MapEntryDetails key={name} name={name} />}
      </DetailSheet>
      <DetailSheet detail={itemDetail} title={messages.itemTexts.item}>
        {(item) => <ItemDetails key={item} id={item} />}
      </DetailSheet>
      <DetailSheet detail={shopDetail} title={messages.shopTexts.shop}>
        {(shop) => <ShopDetails key={shop} number={shop} />}
      </DetailSheet>
      <DetailSheet detail={cardDetail} title={messages.cardTexts.card}>
        {(card) => <CardDetails key={card} id={card} />}
      </DetailSheet>
      <DetailSheet detail={playerDetail} title={messages.playerTexts.player}>
        {(player) => <PlayerDetails key={player} number={player} />}
      </DetailSheet>
      <DetailSheet detail={abilityDetail} title={messages.gfTexts.ability}>
        {(ability) => <AbilityDetails key={ability} id={ability} />}
      </DetailSheet>
      <DetailSheet detail={gfDetail} title={messages.gfTexts.gf}>
        {(gf) => <GfDetails key={gf} name={gf} />}
      </DetailSheet>
      <GfModelDialog />
      <DeckDialog />
      <PlayerModelDialog />
      <SourceDialog />
      <EnemyModelDialog />
      <ViewerDialog />
      <p aria-live="polite" class={styles.announcement}>
        {announcement}
      </p>
    </PageContext.Provider>
  );
}
