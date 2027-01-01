import { DeckDialog } from './deck-dialog';
import { EnemyModelDialog } from './enemy-model';
import { GfModelDialog } from './gf-model';
import { MentionDialog } from './mention-dialog';
import { MentionTooltip } from './mention-tooltip';
import { PlayerModelDialog } from './player-model';
import { SearchDialog } from './search-dialog';
import { SettingsDialog } from './settings-dialog';
import { SourceDialog } from './source-dialog';
import { SpellFilterDialog } from './spell-filter-dialog';
import { StoryPicker } from './story-picker';
import { StoryQuestion } from './story-question';
import { ViewerDialog } from './viewer-dialog';

/** The dialogs that any page can open. */
export function Dialogs() {
  return (
    <>
      <SettingsDialog />
      <SpellFilterDialog />
      <StoryPicker />
      <SearchDialog />
      <MentionDialog />
      <GfModelDialog />
      <DeckDialog />
      <PlayerModelDialog />
      <SourceDialog />
      <EnemyModelDialog />
      <ViewerDialog />
      {/* The last one, so that it is above the dialogs of a link. */}
      <StoryQuestion />
      <MentionTooltip />
    </>
  );
}
