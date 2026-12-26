import { screen, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  mapDetail,
  mapLayers,
  resetStore,
  showSpoilers,
  storyPoint,
  viewerOpen,
} from '@/state/store';
import { renderPage } from '@/test/render';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const region = (name: string) => screen.getByRole('region', { name });
const EARLY = 65;

beforeEach(() => {
  resetStore();
  history.replaceState(null, '', '/');
});

describe('draw points list', () => {
  it('shows the points of each filter', async () => {
    const { user } = renderPage('pointList');
    const rows = () => document.querySelectorAll('tr[data-name]').length;
    expect(rows()).toBe(227);
    await user.click(button('Hidden 29'));
    expect(rows()).toBe(29);
    expect(
      screen.queryByRole('columnheader', { name: 'Visibility' }),
    ).toBeNull();
    await user.click(button('Map 127'));
    expect(
      screen.getByRole('columnheader', { name: 'Position' }),
    ).toBeInTheDocument();
  });

  it('shows the details of a point', async () => {
    location.hash = '#point-10';
    const { user } = renderPage('pointList');
    const panel = within(region('Draw point'));
    expect(panel.getByRole('heading', { level: 3 })).toHaveTextContent(
      'Silence',
    );
    expect(panel.getByText('No longer available')).toBeInTheDocument();
    expect(panel.getByText('6–15')).toBeInTheDocument();
    expect(panel.getByRole('link', { name: 'Show the zone' })).toHaveAttribute(
      'href',
      '/en/world/zones#zone-93',
    );
    await user.click(button('Enlarge the picture'));
    expect(viewerOpen.value).toBe(true);
    expect(
      screen.getByRole('dialog', { name: 'Dollet- Town Square' }),
    ).toBeInTheDocument();
  });

  it('explains why a point is hidden', () => {
    location.hash = '#point-45';
    renderPage('pointList');
    expect(region('Draw point')).toHaveTextContent('Move-Find');
  });

  it('hides the names of the places that come later', async () => {
    showSpoilers.value = false;
    storyPoint.value = 0;
    location.hash = '#point-10';
    const { user } = renderPage('pointList');
    expect(document.body).not.toHaveTextContent('Dollet');
    const panel = within(region('Draw point'));
    const hidden = panel.getByRole('button', { name: /Hidden place/ });
    await user.click(hidden);
    expect(
      panel.getByRole('link', { name: 'Dollet- Town Square' }),
    ).toHaveFocus();
  });
});

describe('spell preview', () => {
  it('has the draw points of the spell', () => {
    storyPoint.value = 1750;
    location.hash = '#silence';
    renderPage('spellList');
    const place = screen.getByRole('link', { name: 'Dollet- Town Square' });
    expect(place.parentElement).toHaveTextContent('6–15 spells');
  });
});

describe('enemies of a spell', () => {
  const title = () =>
    screen.getByRole('heading', { name: /^Draw from enemies/ });

  it('have their number at the story point', () => {
    storyPoint.value = 1750;
    location.hash = '#cure';
    renderPage('spellList');
    const list = title().parentElement?.querySelector(':scope > ul');
    const count = list?.children.length;
    expect(count).toBeGreaterThan(0);
    expect(title()).toHaveTextContent(`Draw from enemies ${count}`);
  });

  it('are zero if all of them come later', () => {
    storyPoint.value = 0;
    location.hash = '#ultima';
    renderPage('spellList');
    expect(title()).toHaveTextContent('Draw from enemies 0');
  });
});

describe('zones list', () => {
  it('shows the details of a zone', () => {
    location.hash = '#zone-17';
    renderPage('zoneList');
    const panel = within(region('Zone'));
    expect(panel.getByRole('heading', { level: 3 })).toHaveTextContent(
      'Shenand Hill',
    );
    expect(panel.getByRole('link', { name: 'Thrustaevis' })).toHaveAttribute(
      'href',
      '/en/enemies/list#thrustaevis',
    );
    expect(
      panel.getByRole('link', { name: 'Show on the map' }),
    ).toHaveAttribute('href', '/en/world/map#zone-17');
  });

  it('does not show the content of a hidden zone', () => {
    showSpoilers.value = false;
    storyPoint.value = EARLY;
    location.hash = '#zone-229';
    renderPage('zoneList');
    const zone = region('Zone');
    expect(zone).toHaveTextContent('Hidden place');
    expect(within(zone).queryByRole('img')).toBeNull();
    expect(within(zone).queryByText('Enemies')).toBeNull();
  });
});

describe('map', () => {
  it('has layers and shows the selected entry', async () => {
    const { user } = renderPage('map');
    const layer = (name: string) => screen.getByRole('checkbox', { name });
    expect(layer('Zones')).toBeChecked();
    expect(screen.queryByRole('button', { name: 'Winhill' })).toBeNull();
    await user.click(layer('Entrances to places'));
    await user.click(button('Winhill'));
    expect(mapDetail.locked.value).toBe('zone-138');
    expect(region('Zone')).toHaveTextContent('Winhill');
    await user.click(button('Winhill'));
    expect(mapDetail.locked.value).toBeNull();
  });

  it('shows the layer of a link', () => {
    mapLayers.value = new Set();
    location.hash = '#point-138';
    renderPage('map');
    expect(mapLayers.value.has('points')).toBe(true);
    expect(
      within(region('Draw point')).getByText('Column 45, row 30'),
    ).toBeInTheDocument();
  });
});
