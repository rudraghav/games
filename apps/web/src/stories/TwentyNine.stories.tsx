import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { StandardDeckProvider } from '@games/ui';
import type { components } from '@games/api-client/wire';
import { mapRoom, mapScreen } from '@games/api-client/mappers';
import { tableRegistry } from '@/games/registry';
import { tableCardBack, tableDeck, tableTheme } from '@/games/table-themes';
import { midgameScenarios } from './generated/midgame-scenarios';
import { screens } from './generated/screens';

/**
 * 29 on the salon carpet, from legally reached states (`scripts/export_midgame_scenarios.py`)
 * and the big screen's watcher projection (`scripts/export_screen_fixtures.py`). The frame
 * carries the salon theme, its card back and its deck, as the room does.
 */
function TwentyNinePreview({
  scenario,
  screen,
  pending = false,
  disconnected = false,
}: {
  scenario?: string;
  /** A big-screen fixture label: the table as a watcher with no seat sees it. */
  screen?: string;
  pending?: boolean;
  disconnected?: boolean;
}) {
  const watcher = screen ? screens.find((item) => item.label === screen) : undefined;
  const source = scenario ? midgameScenarios.find((item) => item.id === scenario) : undefined;
  const room = watcher
    ? mapScreen(watcher.screen as components['schemas']['ScreenView'])
    : mapRoom(source!.room);
  const Table = tableRegistry[room.gameId];
  return (
    <div className="room-page" data-card-back={tableCardBack(room.gameId, null)}>
      <div className="room-table-frame" data-table-theme={tableTheme(room.gameId)}>
        <StandardDeckProvider deck={tableDeck(room.gameId)}>
          <Table
            room={{ ...room, paused: disconnected }}
            match={room.game!}
            selfId={watcher ? '' : source!.selfId}
            onAction={() => undefined}
            pending={pending}
          />
        </StandardDeckProvider>
      </div>
    </div>
  );
}

const meta = { title: 'Games/29', component: TwentyNinePreview } satisfies Meta<
  typeof TwentyNinePreview
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Bidding: Story = { args: { scenario: 'twenty-nine-4-17-2' } };
export const OpeningBid: Story = { args: { scenario: 'twenty-nine-4-31-2' } };
export const ChoosingTrump: Story = { args: { scenario: 'twenty-nine-4-17-5' } };
export const BidderLeads: Story = { args: { scenario: 'twenty-nine-4-17-6' } };
export const OpponentLeads: Story = { args: { scenario: 'twenty-nine-4-31-6' } };
export const DealSummary: Story = { args: { scenario: 'twenty-nine-4-17-39' } };
export const Pending: Story = { args: { scenario: 'twenty-nine-4-17-2', pending: true } };
export const Disconnected: Story = { args: { scenario: 'twenty-nine-4-31-6', disconnected: true } };
export const BigScreen: Story = { args: { screen: '29 · minimum seats' } };
