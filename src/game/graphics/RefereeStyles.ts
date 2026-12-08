import type { RefereeAppearance, RefereeRestPose } from './ArenaCharacters';
import { buildGoldenReferee, goldenRefereePose } from './GoldenReferee';
import { buildTournamentReferee } from './TournamentReferee';

interface RefereeStyleDefinition {
  label: string;
  build: RefereeAppearance;
  restPose?: RefereeRestPose;
}

export const REFEREE_STYLES = {
  tournament: { label: '礼服裁判', build: buildTournamentReferee },
  golden: { label: '奶蛙裁判', build: buildGoldenReferee, restPose: goldenRefereePose },
} satisfies Record<string, RefereeStyleDefinition>;

export type RefereeStyle = keyof typeof REFEREE_STYLES;

export function isRefereeStyle(value: string | null): value is RefereeStyle {
  return value !== null && Object.prototype.hasOwnProperty.call(REFEREE_STYLES, value);
}
