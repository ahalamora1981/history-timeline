import { useState } from 'react';
import { api, ApiError } from '../lib/api';
import type { PublicUser } from '../../shared/types';

export default function Login({ onLoggedIn }: { onLoggedIn: (user: PublicUser) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { user } = await api.login(username.trim(), password);
      onLoggedIn(user);
    } catch (err) {
      const e2 = err as ApiError;
      setError(e2.message || '登录失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="card login-card" onSubmit={submit}>
        <div className="eyebrow">高中历史 · 合格考</div>
        <h1>时间线测验</h1>
        <p className="sub">登录后继续你的学习与测验记录。</p>

        <div className="field">
          <label htmlFor="u">用户名</label>
          <input
            id="u"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="请输入用户名"
          />
        </div>
        <div className="field">
          <label htmlFor="p">密码</label>
          <input
            id="p"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="请输入密码"
          />
        </div>

        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? '登录中…' : '登录'}
        </button>
        {error && <div className="err">{error}</div>}
        <div className="tip">账号由管理员分配</div>
      </form>
    </div>
  );
}
