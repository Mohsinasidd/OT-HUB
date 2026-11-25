import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = {
  employee: [
    { to: '/', label: 'Open Slots' },
    { to: '/my-ot', label: 'My OT' },
  ],
  manager: [
    { to: '/', label: 'Slots' },
    { to: '/slots/new', label: 'Create Slot' },
    { to: '/reports', label: 'Report' },
  ],
  admin: [
    { to: '/', label: 'Users' },
    { to: '/reports', label: 'Report' },
    { to: '/audit-log', label: 'Audit Log' },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const links = user ? NAV_LINKS[user.role] || [] : [];

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-brand">OT Hub</div>
        <nav className="app-nav">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end className="app-nav-link">
              {link.label}
            </NavLink>
          ))}
        </nav>
        {user && (
          <div className="app-header-user">
            <span>
              {user.name} ({user.role}
              {user.department ? `, ${user.department}` : ''})
            </span>
            <button type="button" onClick={logout} className="btn btn-secondary">
              Logout
            </button>
          </div>
        )}
      </header>
      <main className="app-content">
        <Outlet />
      </main>
    </div>
  );
}
