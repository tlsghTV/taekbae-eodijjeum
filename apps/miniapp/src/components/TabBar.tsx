import { Search } from './icons.tsx';
import './TabBar.css';

export type TabKey = 'home' | 'search' | 'history';

type Props = {
  active: TabKey;
  onChange: (tab: TabKey) => void;
  /** Number of parcels in transit, shown on the Home tab */
  activeCount: number;
};

function HomeIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10.5 L12 4 L20 10.5 V19 a1 1 0 0 1 -1 1 H5 a1 1 0 0 1 -1 -1 Z" />
      <path d="M9.5 20 V14.5 H14.5 V20" />
    </svg>
  );
}

function BoxIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8 L12 4 L20 8 V16 L12 20 L4 16 Z" />
      <path d="M4 8 L12 12 L20 8" />
      <path d="M12 12 V20" />
    </svg>
  );
}

const TABS: { key: TabKey; label: string; icon: () => React.ReactElement }[] = [
  { key: 'home', label: '홈', icon: HomeIcon },
  { key: 'search', label: '조회', icon: () => <Search size={24} /> },
  { key: 'history', label: '기록', icon: BoxIcon },
];

export function TabBar({ active, onChange, activeCount }: Props) {
  return (
    <nav className="tabbar" aria-label="하단 탭">
      {TABS.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          type="button"
          className={`tabbar-item ${active === key ? 'is-active' : ''}`}
          aria-current={active === key ? 'page' : undefined}
          onClick={() => onChange(key)}
        >
          <span className="tabbar-icon">
            <Icon />
            {key === 'home' && activeCount > 0 && <span className="tabbar-dot" aria-label={`오고 있는 택배 ${activeCount}개`} />}
          </span>
          <span className="tabbar-label">{label}</span>
        </button>
      ))}
    </nav>
  );
}
