import React, { useMemo, useState } from 'react';
import { Shuffle, ExternalLink, CloudRain, Waves, PenTool, VolumeX, Send, X } from 'lucide-react';
import {
  HYPE_SONGS,
  HypeSong,
  SONG_VIBE_LABELS,
  SongVibe,
  getSongSearchLinks,
} from '../data/songs';
import { AmbientMode, soundEngine } from '../utils/audio';

export interface DumpItem {
  id: string;
  text: string;
  createdAt: string;
}

interface MusicAndDumpViewProps {
  ambient: AmbientMode;
  onChangeAmbient: (mode: AmbientMode) => void;
  dumpItems: DumpItem[];
  onRemoveDump: (id: string) => void;
  onClearDump: () => void;
  onOpenTreehole: () => void;
}

const VIBES: SongVibe[] = ['all', 'hype', 'pop', 'anime', 'warm'];

export const MusicAndDumpView: React.FC<MusicAndDumpViewProps> = ({
  ambient,
  onChangeAmbient,
  dumpItems,
  onRemoveDump,
  onClearDump,
  onOpenTreehole,
}) => {
  const [vibe, setVibe] = useState<SongVibe>('all');
  const [songId, setSongId] = useState<string>(HYPE_SONGS[0].id);

  const filtered = useMemo(
    () => (vibe === 'all' ? HYPE_SONGS : HYPE_SONGS.filter((s) => s.vibe === vibe)),
    [vibe]
  );

  const currentSong: HypeSong = useMemo(
    () => filtered.find((s) => s.id === songId) || filtered[0],
    [filtered, songId]
  );

  const rollSong = (targetVibe: SongVibe = vibe) => {
    soundEngine.playBambooClack();
    const pool =
      targetVibe === 'all' ? HYPE_SONGS : HYPE_SONGS.filter((s) => s.vibe === targetVibe);
    const candidates = pool.length > 1 ? pool.filter((s) => s.id !== currentSong.id) : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    setSongId(picked.id);
  };

  const links = getSongSearchLinks(currentSong);

  return (
    <div className="page-container wind-page">
      {/* 1. Ambient Courtyard Sound */}
      <section className="wind-section">
        <div className="wind-head">
          <h2>临窗水声</h2>
        </div>
        <div className="ambient-row four-cols">
          <button
            type="button"
            className={`ambient-pill ${ambient === 'off' ? 'is-active' : ''}`}
            onClick={() => onChangeAmbient('off')}
          >
            <VolumeX size={15} />
            静默
          </button>
          <button
            type="button"
            className={`ambient-pill ${ambient === 'stream' ? 'is-active' : ''}`}
            onClick={() => onChangeAmbient('stream')}
          >
            <Waves size={15} />
            流水
          </button>
          <button
            type="button"
            className={`ambient-pill ${ambient === 'rain' ? 'is-active' : ''}`}
            onClick={() => onChangeAmbient('rain')}
          >
            <CloudRain size={15} />
            下雨
          </button>
          <button
            type="button"
            className={`ambient-pill ${ambient === 'writing' ? 'is-active' : ''}`}
            onClick={() => onChangeAmbient('writing')}
          >
            <PenTool size={15} />
            写字
          </button>
        </div>
      </section>

      {/* 2. Hype Pop Music Recommendation */}
      <section className="wind-section">
        <div className="wind-head">
          <h2>提气歌单</h2>
          <button type="button" className="ink-chip-btn" onClick={() => rollSong()}>
            <Shuffle size={14} />
            换一曲
          </button>
        </div>

        <div className="vibe-filter-row">
          {VIBES.map((v) => (
            <button
              key={v}
              type="button"
              className={`vibe-chip ${vibe === v ? 'is-active' : ''}`}
              onClick={() => {
                setVibe(v);
                rollSong(v);
              }}
            >
              {SONG_VIBE_LABELS[v]}
            </button>
          ))}
        </div>

        <div className="song-ink-card">
          <div className="song-ink-title">
            <strong>{currentSong.title}</strong>
            <span>{currentSong.artist}</span>
          </div>
          <p className="song-ink-hook">{currentSong.hook}</p>
          <div className="song-ink-links">
            <a href={links.netease} target="_blank" rel="noreferrer">
              网易云 <ExternalLink size={12} />
            </a>
            <a href={links.qq} target="_blank" rel="noreferrer">
              QQ音乐 <ExternalLink size={12} />
            </a>
            <a href={links.bilibili} target="_blank" rel="noreferrer">
              B站 <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </section>

      {/* 3. Flown Emotion Paper Planes Archive */}
      <section className="wind-section">
        <div className="wind-head">
          <h2>已放飞的纸飞机</h2>
          <div className="head-inline-actions">
            <button type="button" className="ink-chip-btn" onClick={onOpenTreehole}>
              <Send size={13} />
              再折一架
            </button>
            {dumpItems.length > 0 && (
              <button type="button" className="ink-text-danger" onClick={onClearDump}>
                清空
              </button>
            )}
          </div>
        </div>

        <div className="jar-list">
          {dumpItems.length === 0 ? (
            <div className="jar-empty">
              <span>尚无落笔，不开心时可在书案折纸飞机放飞</span>
            </div>
          ) : (
            dumpItems.map((item) => (
              <div key={item.id} className="jar-item">
                <div className="jar-item-copy">
                  <span>{item.text}</span>
                  <small>{item.createdAt} · 已随风飞远</small>
                </div>
                <button
                  type="button"
                  className="jar-del-btn"
                  onClick={() => onRemoveDump(item.id)}
                  aria-label="删除"
                >
                  <X size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
