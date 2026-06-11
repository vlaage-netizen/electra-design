import { Link, useLocation } from 'react-router-dom';
import { Home, Layers } from 'lucide-react';

const navItems = [
  { path: '/', label: 'Проекты', icon: Home },
  { path: '/equipment', label: 'Каталог', icon: Layers },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();

  return (
    <div className="swiss-pencil-paper">
      {/* Header */}
      <header className="swiss-pencil-header">
        <div className="swiss-pencil-container">
          <div className="swiss-pencil-header-inner">
            {/* Logo */}
            <Link to="/" className="swiss-pencil-logo">
              <span className="swiss-pencil-logo-name">Electra</span>
              <span className="swiss-pencil-logo-tag">Design</span>
            </Link>

            {/* Navigation */}
            <nav className="swiss-pencil-nav">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`swiss-pencil-nav-item ${isActive ? 'swiss-pencil-nav-item-active' : ''}`}
                  >
                    <Icon size={18} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="swiss-pencil-container">
        {children}
      </main>
    </div>
  );
}