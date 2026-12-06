interface Props {
  variant: 'user' | 'admin';
  username: string;
  current: string;
  onNavigate: (to: 'study' | 'start' | 'mine' | 'admin') => void;
  onLogout: () => void;
}

export default function TopNav({ variant, username, current, onNavigate, onLogout }: Props) {
  return (
    <nav className="topnav">
      <div className="brand">时间线测验</div>
      <div className="tabs">
        {variant === 'admin' ? (
          <button className={current === 'admin' ? 'on' : ''} onClick={() => onNavigate('admin')}>
            用户管理
          </button>
        ) : (
          <>
            <button className={current === 'study' ? 'on' : ''} onClick={() => onNavigate('study')}>
              学习
            </button>
            <button className={current === 'start' ? 'on' : ''} onClick={() => onNavigate('start')}>
              测验
            </button>
            <button className={current === 'mine' ? 'on' : ''} onClick={() => onNavigate('mine')}>
              我的
            </button>
          </>
        )}
      </div>
      <div className="who">
        {username}
        {variant === 'admin' && <span style={{ fontSize: 12 }}>· 管理员</span>}
        <button onClick={onLogout}>退出</button>
      </div>
    </nav>
  );
}
