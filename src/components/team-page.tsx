import { useEffect } from 'preact/hooks';
import { cancelTeamDrag, closeTeam } from '@/state/team';
import { GfEditor } from './gf-editor';
import { TeamGfs } from './team-gfs';
import { TeamList } from './team-list';
import { TeamMemberPanel } from './team-member-panel';
import { TeamMembers } from './team-members';
import styles from './team-page.module.css';
import { TeamGhost } from './team-parts';
import { OfferDialog, ShareDialog } from './team-share';

export function TeamPage() {
  useEffect(() => {
    const onKeyDown = ({ key }: KeyboardEvent) => {
      if (key === 'Escape') cancelTeamDrag();
    };
    addEventListener('keydown', onKeyDown);
    return () => {
      removeEventListener('keydown', onKeyDown);
      closeTeam();
    };
  }, []);
  return (
    <>
      <main class={styles.page}>
        <TeamMembers />
        <TeamGfs />
        <TeamMemberPanel />
        <TeamList />
      </main>
      <TeamGhost />
      <GfEditor />
      <ShareDialog />
      <OfferDialog />
    </>
  );
}
