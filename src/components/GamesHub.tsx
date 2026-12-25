import React, { useState } from 'react';
import { PitchPotGame } from './PitchPotGame';
import { ChuiwanGame } from './ChuiwanGame';
import { CujuGame } from './CujuGame';
import { PoloGame } from './PoloGame';
import { JiangnanMergeGame } from './JiangnanMergeGame';
import { soundEngine } from '../utils/audio';

type GameKind = 'pitchpot' | 'chuiwan' | 'cuju' | 'polo' | 'merge';

const GAMES: { id: GameKind; label: string }[] = [
  { id: 'pitchpot', label: '投壶' },
  { id: 'chuiwan', label: '捶丸' },
  { id: 'cuju', label: '蹴鞠' },
  { id: 'polo', label: '马球' },
  { id: 'merge', label: '合狸猫' },
];

export const GamesHub: React.FC<{ userId: string }> = ({ userId }) => {
  const [game, setGame] = useState<GameKind>('pitchpot');

  return (
    <div className="page-container games-hub-page">
      <div className="games-tab-bar" role="tablist" aria-label="古代雅戏选择">
        {GAMES.map((g) => (
          <button
            key={g.id}
            type="button"
            className={game === g.id ? 'is-active' : ''}
            onClick={() => {
              soundEngine.playBambooClack();
              setGame(g.id);
            }}
          >
            {g.label}
          </button>
        ))}
      </div>

      {game === 'pitchpot' && <PitchPotGame key={`pp_${userId}`} userId={userId} />}
      {game === 'chuiwan' && <ChuiwanGame key={`cw_${userId}`} userId={userId} />}
      {game === 'cuju' && <CujuGame key={`cj_${userId}`} userId={userId} />}
      {game === 'polo' && <PoloGame key={`pl_${userId}`} userId={userId} />}
      {game === 'merge' && <JiangnanMergeGame key={`mg_${userId}`} userId={userId} />}
    </div>
  );
};
