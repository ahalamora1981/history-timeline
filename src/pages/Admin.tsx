import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api';
import ConfirmDialog from '../components/ConfirmDialog';
import type { Role, UserStat } from '../../shared/types';


interface FormState {
  mode: 'create' | 'edit';
  id?: string;
  username: string;
  password: string;
  role: Role;
}

function fmt(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function Admin() {
  const [users, setUsers] = useState<UserStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<FormState | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<UserStat | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setUsers(await api.adminList());
      setError(null);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // 轻提示 4 秒自动消失
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const filtered = users.filter((u) => u.username.toLowerCase().includes(query.trim().toLowerCase()));

  const openCreate = () => {
    setFormErr(null);
    setForm({ mode: 'create', username: '', password: '', role: 'user' });
  };

  const openEdit = (u: UserStat) => {
    setFormErr(null);
    setForm({ mode: 'edit', id: u.id, username: u.username, password: '', role: u.role });
  };

  const submit = async () => {
    if (!form || busy) return;
    setBusy(true);
    setFormErr(null);
    try {
      if (form.mode === 'create') {
        await api.adminCreate({ username: form.username.trim(), password: form.password, role: form.role });
      } else if (form.id) {
        const patch: Record<string, unknown> = { role: form.role };
        if (form.password) patch.password = form.password;
        await api.adminUpdate(form.id, patch);
      }
      setForm(null);
      await load();
    } catch (err) {
      setFormErr((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const toggleDisabled = async (u: UserStat) => {
    try {
      await api.adminUpdate(u.id, { disabled: !u.disabled });
      setNotice(u.disabled ? '已启用 ' + u.username : '已停用 ' + u.username);
      await load();
    } catch (err) {
      setNotice((err as ApiError).message);
    }
  };

  const remove = (u: UserStat) => {
    setRemoving(u);
  };

  const confirmRemove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await api.adminDelete(removing.id);
      setRemoving(null);
      setNotice('已删除用户 ' + removing.username);
      await load();
    } catch (err) {
      setNotice((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const active = users.filter((u) => !u.disabled).length;

  return (
    <div className="admin">
      <div className="admin-head">
        <div>
          <div className="eyebrow">管理员</div>
          <h2 style={{ marginTop: 6 }}>用户管理</h2>
        </div>
      </div>

      <div className="card sum" style={{ marginBottom: 16 }}>
        <div>
          <b>{users.length}</b>
          <i>用户总数</i>
        </div>
        <div>
          <b>{active}</b>
          <i>启用中</i>
        </div>
        <div>
          <b>{users.length - active}</b>
          <i>已停用</i>
        </div>
        <div>
          <b>{users.reduce((s, u) => s + u.historyCount, 0)}</b>
          <i>累计答卷</i>
        </div>
        <div>
          <b>{users.reduce((s, u) => s + u.mistakeCount, 0)}</b>
          <i>累计错题</i>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search">
            <span style={{ color: '#b8b1a1', fontSize: 14 }}>⌕</span>
            <input placeholder="搜索用户名" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <button className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }} onClick={openCreate}>
            + 新增用户
          </button>
        </div>

        {loading ? (
          <div className="center-note">加载中…</div>
        ) : error ? (
          <div className="center-note" style={{ color: 'var(--red)' }}>{error}</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>用户名</th>
                  <th>角色</th>
                  <th>状态</th>
                  <th>成绩数</th>
                  <th>错题数</th>
                  <th>平均分</th>
                  <th>最近登录</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className={u.disabled ? 'disabled' : ''}>
                    <td>
                      <span className="uname">{u.username}</span>
                      <span className="sub">{u.id}</span>
                    </td>
                    <td>
                      <span className={`role ${u.role}`}>{u.role}</span>
                    </td>
                    <td>
                      {u.disabled ? (
                        <>
                          <span className="dot-off" />
                          停用
                        </>
                      ) : (
                        <>
                          <span className="dot-on" />
                          启用
                        </>
                      )}
                    </td>
                    <td className="num">{u.historyCount}</td>
                    <td className="num">{u.mistakeCount}</td>
                    <td className="num">{u.avgScore ?? '—'}</td>
                    <td className="num" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      {fmt(u.lastLoginAt)}
                    </td>
                    <td>
                      <div className="ops">
                        <button onClick={() => openEdit(u)}>重置密码</button>
                        {u.role !== 'admin' && (
                          <button onClick={() => toggleDisabled(u)}>{u.disabled ? '启用' : '停用'}</button>
                        )}
                        <button
                          className="danger"
                          onClick={() => remove(u)}
                          disabled={u.role === 'admin'}
                          title={u.role === 'admin' ? '不能删除管理员账号' : undefined}
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8}>
                      <div className="center-note">没有匹配的用户</div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="hint" style={{ padding: '14px 2px 0' }}>
        每位用户的数据单独存放在服务器的一个 JSON 文件中；删除用户会同时删除其成绩、错题与学习进度。
      </p>

      <ConfirmDialog
        open={!!removing}
        title="删除用户？"
        message={'「' + (removing?.username ?? '') + '」的成绩、错题与学习进度会一并删除，且不可恢复。'}
        confirmText="确认删除"
        danger
        busy={busy}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />

      {notice && <div className="toast">{notice}</div>}

      {form && (
        <div className="modal-mask" onClick={() => setForm(null)}>
          <div className="card modal" onClick={(e) => e.stopPropagation()}>
            <h3>{form.mode === 'create' ? '新增用户' : `修改用户「${form.username}」`}</h3>
            <p className="modal-sub">
              {form.mode === 'create' ? '创建后把用户名和密码交给使用者。' : '留空密码表示不修改。'}
            </p>

            {form.mode === 'create' && (
              <div className="field">
                <label>用户名</label>
                <input
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="3–32 位，字母数字下划线或中文"
                />
              </div>
            )}

            <div className="field">
              <label>{form.mode === 'create' ? '密码' : '新密码（留空不改）'}</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="至少 6 位"
              />
            </div>

            <div className="field">
              <label>角色</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                <option value="user">user（只能做题与学习）</option>
                <option value="admin">admin（只能管理用户）</option>
              </select>
            </div>

            {formErr && <div className="form-err">{formErr}</div>}

            <div className="modal-foot">
              <button className="btn btn-ghost btn-sm" onClick={() => setForm(null)}>
                取消
              </button>
              <button className="btn btn-primary btn-sm" onClick={submit} disabled={busy}>
                {busy ? '保存中…' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
