import React, { useState } from 'react';
import { X, UserPlus, Check, Lock, Trash2, Download, Upload, Copy } from 'lucide-react';
import { INK_PALETTE, formatStudyTime } from '../data/exams';
import {
  UserProfile,
  exportUserBackup,
  getUserSummaryStats,
  importUserBackup,
} from '../utils/userStore';
import { soundEngine } from '../utils/audio';

interface UserModalProps {
  users: UserProfile[];
  activeUserId: string;
  onSwitchUser: (userId: string) => void;
  onCreateUser: (
    profile: Omit<UserProfile, 'id' | 'createdAt'>,
    withDefaultCourses: boolean
  ) => void;
  onDeleteUser: (userId: string) => void;
  onImportUser: (
    imported: NonNullable<ReturnType<typeof importUserBackup>>
  ) => void;
  onClose: () => void;
}

export const UserModal: React.FC<UserModalProps> = ({
  users,
  activeUserId,
  onSwitchUser,
  onCreateUser,
  onDeleteUser,
  onImportUser,
  onClose,
}) => {
  const [mode, setMode] = useState<'list' | 'create' | 'backup'>('list');
  const [name, setName] = useState('');
  const [sealChar, setSealChar] = useState('');
  const [inkColor, setInkColor] = useState(INK_PALETTE[2].color);
  const [pin, setPin] = useState('');
  const [useDefaultCourses, setUseDefaultCourses] = useState(false);

  const [unlockTarget, setUnlockTarget] = useState<UserProfile | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [exportCode, setExportCode] = useState('');
  const [importCode, setImportCode] = useState('');
  const [backupNotice, setBackupNotice] = useState('');

  const activeUser = users.find((u) => u.id === activeUserId) || users[0];

  const handleSelectUser = (u: UserProfile) => {
    if (u.id === activeUserId) {
      onClose();
      return;
    }
    if (u.pin) {
      setUnlockTarget(u);
      setPinInput('');
      setPinError('');
    } else {
      soundEngine.playGuqinChime();
      onSwitchUser(u.id);
      onClose();
    }
  };

  const handleVerifyPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget) return;
    if (pinInput.trim() === unlockTarget.pin) {
      soundEngine.playGuqinChime();
      onSwitchUser(unlockTarget.id);
      setUnlockTarget(null);
      onClose();
    } else {
      soundEngine.playRulerTap();
      setPinError('口令不对，请再试一次');
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    soundEngine.playGuqinChime();
    onCreateUser(
      {
        name: clean,
        sealChar: (sealChar.trim() || clean[0] || '墨').slice(0, 1),
        inkColor,
        pin: pin.trim() || undefined,
      },
      useDefaultCourses
    );
    onClose();
  };

  const handleExport = () => {
    const code = exportUserBackup(activeUser);
    setExportCode(code);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setBackupNotice('已生成并复制当前书生的专属书匣备份码！');
    } else {
      setBackupNotice('已生成备份码，请全选复制保存。');
    }
  };

  const handleImport = () => {
    const res = importUserBackup(importCode);
    if (!res) {
      soundEngine.playRulerTap();
      setBackupNotice('备份码格式有误，请确认完整粘贴。');
      return;
    }
    soundEngine.playGuqinChime();
    onImportUser(res);
    setBackupNotice(`已恢复书生「${res.profile.name}」的完整书匣并切换进入！`);
    setImportCode('');
    window.setTimeout(() => onClose(), 700);
  };

  return (
    <div className="ink-modal-backdrop" onClick={onClose}>
      <div className="ink-manager-sheet" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ink-modal-close" onClick={onClose} aria-label="关闭">
          <X size={18} />
        </button>

        <div className="start-sheet-head">
          <span className="start-head-seal" style={{ backgroundColor: activeUser.inkColor }}>
            {activeUser.sealChar}
          </span>
          <div>
            <h3>书生名帖 · 独立书房</h3>
            <p>每位书生的考期课表、学习时长、纸飞机树洞与雅戏珍玩完全独立隔离。</p>
          </div>
        </div>

        <div className="user-modal-tabs">
          <button
            type="button"
            className={mode === 'list' ? 'is-active' : ''}
            onClick={() => {
              setMode('list');
              setUnlockTarget(null);
            }}
          >
            切换书生 ({users.length})
          </button>
          <button
            type="button"
            className={mode === 'create' ? 'is-active' : ''}
            onClick={() => setMode('create')}
          >
            新建名帖
          </button>
          <button
            type="button"
            className={mode === 'backup' ? 'is-active' : ''}
            onClick={() => setMode('backup')}
          >
            跨设备导入/导出
          </button>
        </div>

        {/* Mode 1: Switch User */}
        {mode === 'list' && !unlockTarget && (
          <div className="user-profile-list">
            {users.map((u) => {
              const stats = getUserSummaryStats(u.id);
              const isCurrent = u.id === activeUserId;
              return (
                <div
                  key={u.id}
                  className={`user-profile-card ${isCurrent ? 'is-current' : ''}`}
                  onClick={() => handleSelectUser(u)}
                >
                  <span className="row-seal" style={{ backgroundColor: u.inkColor }}>
                    {u.sealChar}
                  </span>
                  <div className="user-card-meta">
                    <div className="user-card-name-row">
                      <strong>{u.name}</strong>
                      {u.pin && <Lock size={12} className="user-pin-icon" />}
                      {isCurrent && <span className="user-current-tag">当前书案</span>}
                    </div>
                    <span>
                      {stats.courseCount} 科 · 累计 {formatStudyTime(stats.totalSeconds)} ·{' '}
                      {stats.planeCount} 架纸飞机
                    </span>
                  </div>
                  {users.length > 1 && !isCurrent && (
                    <button
                      type="button"
                      className="manager-del-btn"
                      title="删除此书生及全部记录"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`确定清空并删除「${u.name}」的全部学习记录与纸飞机吗？`)) {
                          onDeleteUser(u.id);
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* PIN Verification Prompt */}
        {mode === 'list' && unlockTarget && (
          <form className="user-pin-box" onSubmit={handleVerifyPin}>
            <p>
              进入 <strong>{unlockTarget.name}</strong> 的私密书房需验证口令：
            </p>
            <div className="user-pin-row">
              <input
                type="password"
                maxLength={8}
                className="manager-name-input"
                placeholder="输入私密口令"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                autoFocus
              />
              <button type="submit" className="btn-ink-primary">
                <Check size={14} />
                进入
              </button>
            </div>
            {pinError && <span className="user-pin-error">{pinError}</span>}
            <button
              type="button"
              className="ink-chip-btn"
              onClick={() => setUnlockTarget(null)}
            >
              返回列表
            </button>
          </form>
        )}

        {/* Mode 2: Create New User */}
        {mode === 'create' && (
          <form className="user-create-form" onSubmit={handleCreateSubmit}>
            <div className="user-form-row">
              <label>书生雅号</label>
              <input
                type="text"
                maxLength={12}
                className="manager-name-input"
                placeholder="如：青衫客 / 小林"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="user-form-split">
              <div className="user-form-row">
                <label>名帖印章（1字）</label>
                <input
                  type="text"
                  maxLength={1}
                  className="manager-name-input"
                  placeholder="留空取首字"
                  value={sealChar}
                  onChange={(e) => setSealChar(e.target.value)}
                />
              </div>
              <div className="user-form-row">
                <label>私密口令（选填）</label>
                <input
                  type="password"
                  maxLength={8}
                  className="manager-name-input"
                  placeholder="保护树洞不被人翻看"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                />
              </div>
            </div>

            <div className="user-form-row">
              <label>印泥配色</label>
              <div className="manager-color-row">
                {INK_PALETTE.map((swatch) => (
                  <button
                    key={swatch.color}
                    type="button"
                    className={`color-swatch-dot ${inkColor === swatch.color ? 'is-active' : ''}`}
                    style={{ backgroundColor: swatch.color }}
                    onClick={() => setInkColor(swatch.color)}
                    title={swatch.name}
                  />
                ))}
              </div>
            </div>

            <label className="user-check-row">
              <input
                type="checkbox"
                checked={useDefaultCourses}
                onChange={(e) => setUseDefaultCourses(e.target.checked)}
              />
              <span>预置默认四科示例（不勾选则从全新课表开始，可随时在「岁时」里自定科目）</span>
            </label>

            <button type="submit" className="btn-ink-primary guanpu-toss-btn">
              <UserPlus size={15} />
              立此名帖并进入书房
            </button>
          </form>
        )}

        {/* Mode 3: Export / Import across devices */}
        {mode === 'backup' && (
          <div className="user-backup-panel">
            <div className="backup-section">
              <strong>导出「{activeUser.name}」的书匣码</strong>
              <p>把你的课表、学习时长、纸飞机与关扑珍玩带到手机或另一台电脑。</p>
              <button type="button" className="ink-chip-btn" onClick={handleExport}>
                <Download size={14} />
                生成并复制书匣码
              </button>
              {exportCode && (
                <div className="backup-code-row">
                  <textarea readOnly rows={2} value={exportCode} />
                  <button
                    type="button"
                    className="ink-chip-btn"
                    onClick={() => navigator.clipboard?.writeText(exportCode)}
                  >
                    <Copy size={13} />
                    复制
                  </button>
                </div>
              )}
            </div>

            <div className="backup-section">
              <strong>导入已有书匣码</strong>
              <textarea
                rows={2}
                placeholder="在此粘贴从另一台设备复制的书匣码……"
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
              />
              <button
                type="button"
                className="btn-ink-primary"
                disabled={!importCode.trim()}
                onClick={handleImport}
              >
                <Upload size={14} />
                导入为独立书生并进入
              </button>
            </div>

            {backupNotice && <p className="guanpu-result-line">{backupNotice}</p>}
          </div>
        )}
      </div>
    </div>
  );
};
