import React, { useState } from 'react';
import { LogIn, UserPlus, Upload, Lock, ArrowRight } from 'lucide-react';
import { INK_PALETTE } from '../data/exams';
import {
  UserProfile,
  hashPassword,
  importUserBackup,
} from '../utils/userStore';
import { soundEngine } from '../utils/audio';

interface AuthGateViewProps {
  users: UserProfile[];
  onRegister: (profile: UserProfile) => void;
  onLogin: (userId: string) => void;
  onImport: (imported: NonNullable<ReturnType<typeof importUserBackup>>) => void;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  users,
  onRegister,
  onLogin,
  onImport,
}) => {
  const [mode, setMode] = useState<'register' | 'login' | 'import'>(
    users.length > 0 ? 'login' : 'register'
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [sealChar, setSealChar] = useState('');
  const [inkColor, setInkColor] = useState(INK_PALETTE[2].color);
  const [selectedLoginId, setSelectedLoginId] = useState<string>(users[0]?.id || '');
  const [loginPass, setLoginPass] = useState('');
  const [importCode, setImportCode] = useState('');
  const [error, setError] = useState('');

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const clean = username.trim();
    if (!clean) {
      setError('请先起一个书生雅号');
      return;
    }
    if (users.some((u) => u.username.toLowerCase() === clean.toLowerCase())) {
      setError('这个雅号已被本机注册，请换一个或直接登录');
      return;
    }
    const pwdHash = password.trim() ? await hashPassword(password) : '';
    const profile: UserProfile = {
      id: `scholar_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      username: clean,
      name: clean,
      sealChar: (sealChar.trim() || clean[0] || '砚').slice(0, 1),
      inkColor,
      passwordHash: pwdHash,
      createdAt: Date.now(),
    };
    soundEngine.playGuqinChime();
    onRegister(profile);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const target = users.find((u) => u.id === selectedLoginId) || users[0];
    if (!target) {
      setError('尚未创建账号，请先立帖注册');
      return;
    }
    if (target.passwordHash) {
      const h = await hashPassword(loginPass);
      if (h !== target.passwordHash) {
        soundEngine.playRulerTap();
        setError('登录口令不对，请重试');
        return;
      }
    }
    soundEngine.playGuqinChime();
    onLogin(target.id);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = importUserBackup(importCode);
    if (!res) {
      soundEngine.playRulerTap();
      setError('书匣备份码格式不正确，请完整粘贴');
      return;
    }
    soundEngine.playGuqinChime();
    onImport(res);
  };

  return (
    <div className="auth-gate-page">
      <div className="auth-gate-card">
        <div className="auth-gate-hero">
          <span className="brand-seal auth-seal-lg">砚</span>
          <h1>期末周之古风小女子体验服</h1>
          <p>一窗江南烟雨，一盏案头清灯。请先立帖入座，独享属于你自己的考期、纸飞机与雅戏。</p>
        </div>

        <div className="user-modal-tabs">
          <button
            type="button"
            className={mode === 'register' ? 'is-active' : ''}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            新客立帖
          </button>
          <button
            type="button"
            className={mode === 'login' ? 'is-active' : ''}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            已有账号 ({users.length})
          </button>
          <button
            type="button"
            className={mode === 'import' ? 'is-active' : ''}
            onClick={() => {
              setMode('import');
              setError('');
            }}
          >
            导入书匣
          </button>
        </div>

        {mode === 'register' && (
          <form className="user-create-form" onSubmit={handleRegisterSubmit}>
            <div className="user-form-row">
              <label>你的雅号（用户名）</label>
              <input
                type="text"
                maxLength={14}
                className="manager-name-input"
                placeholder="如：临窗小女子 / 卷王本王"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            <div className="user-form-split">
              <div className="user-form-row">
                <label>印章单字</label>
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
                  placeholder="保护隐私不混用"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <div className="user-form-row">
              <label>挑选印泥颜色</label>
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

            {error && <span className="user-pin-error">{error}</span>}

            <button type="submit" className="btn-ink-primary guanpu-toss-btn">
              <UserPlus size={15} />
              创建独立书房并进入
              <ArrowRight size={15} />
            </button>
          </form>
        )}

        {mode === 'login' && (
          <form className="user-create-form" onSubmit={handleLoginSubmit}>
            {users.length === 0 ? (
              <p className="auth-empty-tip">本机还没有创建过书生名帖，请先切到「新客立帖」创建！</p>
            ) : (
              <>
                <div className="user-profile-list">
                  {users.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className={`user-profile-card ${
                        (selectedLoginId || users[0].id) === u.id ? 'is-current' : ''
                      }`}
                      onClick={() => {
                        setSelectedLoginId(u.id);
                        setLoginPass('');
                        setError('');
                      }}
                    >
                      <span className="row-seal" style={{ backgroundColor: u.inkColor }}>
                        {u.sealChar}
                      </span>
                      <div className="user-card-meta">
                        <div className="user-card-name-row">
                          <strong>{u.name}</strong>
                          {u.passwordHash && <Lock size={12} className="user-pin-icon" />}
                        </div>
                        <span>点击选中后进入专属书案</span>
                      </div>
                    </button>
                  ))}
                </div>

                {(users.find((u) => u.id === (selectedLoginId || users[0].id))?.passwordHash ||
                  '') !== '' && (
                  <div className="user-form-row">
                    <label>输入登录口令</label>
                    <input
                      type="password"
                      className="manager-name-input"
                      placeholder="输入你设定的口令"
                      value={loginPass}
                      onChange={(e) => setLoginPass(e.target.value)}
                      required
                    />
                  </div>
                )}

                {error && <span className="user-pin-error">{error}</span>}

                <button type="submit" className="btn-ink-primary guanpu-toss-btn">
                  <LogIn size={15} />
                  推窗入座
                </button>
              </>
            )}
          </form>
        )}

        {mode === 'import' && (
          <form className="user-create-form" onSubmit={handleImportSubmit}>
            <div className="user-form-row">
              <label>粘贴从其他设备导出的「书匣码」</label>
              <textarea
                rows={3}
                className="auth-import-area"
                placeholder="在此粘贴书匣码，即可恢复你的考期、学习时长与纸飞机……"
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
              />
            </div>
            {error && <span className="user-pin-error">{error}</span>}
            <button
              type="submit"
              className="btn-ink-primary guanpu-toss-btn"
              disabled={!importCode.trim()}
            >
              <Upload size={15} />
              导入并进入书房
            </button>
          </form>
        )}

        <p className="auth-privacy-note">
          初始课表完全空白，不预置任何他人信息；各账号记录在本机独立隔离存储。
        </p>
      </div>
    </div>
  );
};
