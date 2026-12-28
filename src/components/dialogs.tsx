import { DeckDialog } from './deck-dialog';
import { EnemyModelDialog } from './enemy-model';
import { GfModelDialog } from './gf-model';
import { PlayerModelDialog } from './player-model';
import { SearchDialog } from './search-dialog';
import { SettingsDialog } from './settings-dialog';
import { SourceDialog } from './source-dialog';
import { StoryPicker } from './story-picker';
import { ViewerDialog } from './viewer-dialog';

/** The dialogs that any page can open. */
export function Dialogs() {
  return (
    <>
      <SettingsDialog />
      <StoryPicker />
      <SearchDialog />
      <GfModelDialog />
      <DeckDialog />
      <PlayerModelDialog />
      <SourceDialog />
      <EnemyModelDialog />
      <ViewerDialog />
    </>
  );
}
