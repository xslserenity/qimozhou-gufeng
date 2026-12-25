import React, { useState } from 'react';
import { X, UserPlus, Check, Lock, Trash2, Download, Upload, Copy, LogOut } from 'lucide-react';
import { INK_PALETTE, formatStudyTime } from '../data/exams';
import {
  UserProfile,
  exportUserBackup,
  getUserSummaryStats,
  hashPassword,
  importUserBackup,
} from '../utils/userStore';
import { soundEngine } from '../utils/audio';

interface UserModalProps {
  users: UserProfile[];
  activeUserId: string;
  deepseekKey: string;
  onSaveDeepseekKey: (key: string) => void;
  onSwitchUser: (userId: string) => void;
  onCreateUser: (profile: UserProfile) => void;
  onDeleteUser: (userId: string) => void;
  onImportUser: (imported: NonNullable<ReturnType<typeof importUserBackup>>) => void;
  onLogout: () => void;
  onClose: () => void;
}

export const UserModal: React.FC<UserModalProps> = ({
  users,
  activeUserId,
  deepseekKey,
  onSaveDeepseekKey,
  onSwitchUser,
  onCreateUser,
  onDeleteUser,
  onImportUser,
  onLogout,
  onClose,
}) => {
  const [mode, setMode] = useState<'list' | 'create' | 'backup'>('list');
  const [aiKeyDraft, setAiKeyDraft] = useState(deepseekKey);
  const [name, setName] = useState('');
  const [sealChar, setSealChar] = useState('');
  const [inkColor, setInkColor] = useState(INK_PALETTE[2].color);
  const [password, setPassword] = useState('');
  const [createError, setCreateError] = useState('');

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
    if (u.passwordHash) {
      setUnlockTarget(u);
      setPinInput('');
      setPinError('');
    } else {
      soundEngine.playGuqinChime();
      onSwitchUser(u.id);
      onClose();
    }
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget) return;
    const hashed = await hashPassword(pinInput);
    if (hashed === unlockTarget.passwordHash) {
      soundEngine.playGuqinChime();
      onSwitchUser(unlockTarget.id);
      setUnlockTarget(null);
      onClose();
    } else {
      soundEngine.playRulerTap();
      setPinError('口令不对，请再试一次');
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    const clean = name.trim();
    if (!clean) return;
    if (users.some((u) => u.username.toLowerCase() === clean.toLowerCase())) {
      setCreateError('该雅号已存在，请换一个');
      return;
    }
    const pwdHash = password.trim() ? await hashPassword(password) : '';
    const profile: UserProfile = {
      id: `scholar_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      username: clean,
      name: clean,
      sealChar: (sealChar.trim() || clean[0] || '墨').slice(0, 1),
      inkColor,
      passwordHash: pwdHash,
      createdAt: Date.now(),
    };
    soundEngine.playGuqinChime();
    onCreateUser(profile);
    onClose();
  };

  const handleExport = () => {
    const code = exportUserBackup(activeUser);
    setExportCode(code);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setBackupNotice('已生成并复制当前书生的专属书匣备份码（不含私密 API Key）！');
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
    setBackupNotice(`已恢复「${res.profile.name}」的完整书匣并切换进入！`);
    setImportCode('');
    window.setTimeout(() => onClose(), 650);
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
            <h3>书生名帖 · 独立账号</h3>
            <p>每个账号的考试ddl、学习时长、纸飞机与小游戏战绩严格隔离。</p>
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
            切换账号 ({users.length})
          </button>
          <button
            type="button"
            className={mode === 'create' ? 'is-active' : ''}
            onClick={() => setMode('create')}
          >
            新建账号
          </button>
          <button
            type="button"
            className={mode === 'backup' ? 'is-active' : ''}
            onClick={() => setMode('backup')}
          >
            备份与设置
          </button>
        </div>

        {mode === 'list' && !unlockTarget && (
          <>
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
                        {u.passwordHash && <Lock size={12} className="user-pin-icon" />}
                        {isCurrent && <span className="user-current-tag">当前登录</span>}
                      </div>
                      <span>
                        {stats.courseCount} 科 · 累计 {formatStudyTime(stats.totalSeconds)} ·{' '}
                        {stats.planeCount} 架纸飞机
                      </span>
                    </div>
                    {!isCurrent && (
                      <button
                        type="button"
                        className="manager-del-btn"
                        title="删除此账号及全部记录"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`确定清空并删除「${u.name}」的全部数据吗？`)) {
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

            <div className="manager-footer">
              <button
                type="button"
                className="ink-chip-btn"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
              >
                <LogOut size={14} />
                退出当前账号
              </button>
              <button type="button" className="btn-ink-primary" onClick={onClose}>
                完成
              </button>
            </div>
          </>
        )}

        {mode === 'list' && unlockTarget && (
          <form className="user-pin-box" onSubmit={handleVerifyPin}>
            <p>
              切换到 <strong>{unlockTarget.name}</strong> 需验证登录口令：
            </p>
            <div className="user-pin-row">
              <input
                type="password"
                maxLength={16}
                className="manager-name-input"
                placeholder="输入登录口令"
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
            <button type="button" className="ink-chip-btn" onClick={() => setUnlockTarget(null)}>
              返回列表
            </button>
          </form>
        )}

        {mode === 'create' && (
          <form className="user-create-form" onSubmit={handleCreateSubmit}>
            <div className="user-form-row">
              <label>书生雅号（用户名）</label>
              <input
                type="text"
                maxLength={14}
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
                <label>登录口令（选填）</label>
                <input
                  type="password"
                  maxLength={16}
                  className="manager-name-input"
                  placeholder="SHA-256 加密保护"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

            {createError && <span className="user-pin-error">{createError}</span>}

            <button type="submit" className="btn-ink-primary guanpu-toss-btn">
              <UserPlus size={15} />
              创建全新空白书房并切换
            </button>
          </form>
        )}

        {mode === 'backup' && (
          <div className="user-backup-panel">
            <div className="backup-section">
              <strong>导出「{activeUser.name}」的书匣码</strong>
              <p>把课表、学习时长、纸飞机与关扑珍玩迁移到手机或另一台电脑。</p>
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
                导入为独立账号并进入
              </button>
            </div>

            <div className="backup-section">
              <strong>DeepSeek 纸团 AI 密钥（选填 · 仅存本机）</strong>
              <p>填了后会由 DeepSeek 实时生成 25 字内短句，不填则使用本地精选热梗库。</p>
              <div className="paper-ai-form">
                <input
                  type="password"
                  className="manager-name-input"
                  placeholder="sk-..."
                  value={aiKeyDraft}
                  onChange={(e) => setAiKeyDraft(e.target.value)}
                />
                <button
                  type="button"
                  className="ink-chip-btn"
                  onClick={() => {
                    onSaveDeepseekKey(aiKeyDraft.trim());
                    setBackupNotice(
                      aiKeyDraft.trim() ? '已保存 DeepSeek 密钥（仅存本机）' : '已清除密钥，改用本地热梗库'
                    );
                  }}
                >
                  <Check size={13} />
                  保存
                </button>
              </div>
            </div>

            {backupNotice && <p className="guanpu-result-line">{backupNotice}</p>}
          </div>
        )}
      </div>
    </div>
  );
};
