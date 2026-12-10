import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  Home,
  Users,
  Building2,
  Network,
  Sparkles,
  Wallet,
  CheckSquare,
  ShieldCheck,
  SlidersHorizontal,
  Lock,
  Menu,
  X,
  LogOut,
  LogIn,
  Bell,
  PlayCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  related_id: string;
  action_url: string;
  is_read: number;
  match_status: string | null;
  created_at: string;
}

export function triggerNotificationRefresh() {
  window.dispatchEvent(new CustomEvent('coliving-refresh-notifications'));
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const displayName = user?.fullName || user?.full_name || user?.email;

  const loadNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>(
        '/api/notifications'
      );
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // Ignore transient network errors during background polling
    }
  }, [user]);

  useEffect(() => {
    void loadNotifications();
    if (!user) return;
    const timer = window.setInterval(() => void loadNotifications(), 5000);
    const handler = () => void loadNotifications();
    window.addEventListener('coliving-refresh-notifications', handler);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('coliving-refresh-notifications', handler);
    };
  }, [user, loadNotifications]);

  const markRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    await loadNotifications();
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    await loadNotifications();
  };

  const handleMatchAction = async (
    notif: NotificationItem,
    status: 'accepted' | 'declined'
  ) => {
    if (!notif.related_id) return;
    await apiRequest(`/api/roommates/matches/${notif.related_id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    await loadNotifications();
    triggerNotificationRefresh();
  };

  const closeNav = () => setMobileOpen(false);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="row-between">
            <div className="brand-title">Hearth &amp; Co</div>
            <button
              type="button"
              className="btn btn-sm mobile-toggle"
              onClick={closeNav}
              aria-label="Close navigation"
            >
              <X size={15} />
            </button>
          </div>
          <p className="brand-sub">People-centric co-living</p>
        </div>

        <div>
          <div className="nav-section-label">Discovery</div>
          <nav className="nav-list">
            <NavLink to="/" end className="nav-link" onClick={closeNav}>
              <Home size={15} /> Overview
            </NavLink>
            <NavLink to="/demo" className="nav-link" onClick={closeNav}>
              <PlayCircle size={15} /> User Flow &amp; Demo
            </NavLink>
            <NavLink to="/discover" className="nav-link" onClick={closeNav}>
              <Users size={15} /> Roommate Matching
            </NavLink>
            <NavLink to="/properties" className="nav-link" onClick={closeNav}>
              <Building2 size={15} /> Properties &amp; Tours
            </NavLink>
            <NavLink to="/groups" className="nav-link" onClick={closeNav}>
              <Network size={15} /> Group Graph
            </NavLink>
            <NavLink to="/assistant" className="nav-link" onClick={closeNav}>
              <Sparkles size={15} /> AI Assistant
            </NavLink>
          </nav>
        </div>

        <div>
          <div className="nav-section-label">Shared Living</div>
          <nav className="nav-list">
            <NavLink to="/living/expenses" className="nav-link" onClick={closeNav}>
              <Wallet size={15} /> Shared Expenses
            </NavLink>
            <NavLink to="/living/chores" className="nav-link" onClick={closeNav}>
              <CheckSquare size={15} /> Responsibilities
            </NavLink>
            <NavLink to="/reviews" className="nav-link" onClick={closeNav}>
              <ShieldCheck size={15} /> Verified Reviews
            </NavLink>
          </nav>
        </div>

        <div>
          <div className="nav-section-label">Account &amp; Trust</div>
          <nav className="nav-list">
            <NavLink to="/profile" className="nav-link" onClick={closeNav}>
              <SlidersHorizontal size={15} /> Lifestyle &amp; Privacy
            </NavLink>
            <NavLink to="/security" className="nav-link" onClick={closeNav}>
              <Lock size={15} /> Security Center
            </NavLink>
          </nav>
        </div>

        <div className="sidebar-footer">
          {user ? (
            <div className="stack" style={{ gap: 8 }}>
              <div>
                <div style={{ fontWeight: 600 }}>{displayName}</div>
                <div className="muted">{user.city}</div>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => void logout()}>
                <LogOut size={14} /> Sign out
              </button>
            </div>
          ) : (
            <Link to="/auth" className="btn btn-primary btn-sm" onClick={closeNav}>
              <LogIn size={14} /> Sign in / Register
            </Link>
          )}
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="row">
            <button
              type="button"
              className="btn btn-sm mobile-toggle"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={16} /> Menu
            </button>
            <span className="muted">
              Find the right place. Find the right people. Live better together.
            </span>
          </div>

          <div className="topbar-meta" style={{ position: 'relative' }}>
            {user ? (
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((prev) => !prev)}
                >
                  <Bell size={14} />
                  <span>Notifications</span>
                  {unreadCount > 0 && (
                    <span className="badge badge-warn mono">{unreadCount}</span>
                  )}
                </button>
                <span className="badge badge-ok">Signed in: {displayName}</span>

                {notifOpen && (
                  <div
                    className="card stack"
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: '115%',
                      width: 360,
                      maxWidth: '90vw',
                      maxHeight: 420,
                      overflowY: 'auto',
                      zIndex: 60,
                      gap: 10
                    }}
                  >
                    <div className="row-between">
                      <strong style={{ fontSize: 13.5 }}>
                        Notifications ({unreadCount} unread)
                      </strong>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => void markAllRead()}
                        >
                          Mark all read
                        </button>
                      )}
                    </div>

                    {notifications.length === 0 ? (
                      <div className="muted" style={{ fontSize: 12.5 }}>
                        No notifications yet. Express interest in a roommate or try the User Flow
                        Demo to test live alerts.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className="card-subtle stack"
                          style={{
                            gap: 6,
                            padding: '10px 12px',
                            background: n.is_read ? 'var(--bg-surface)' : 'var(--accent-soft)'
                          }}
                        >
                          <div className="row-between">
                            <strong style={{ fontSize: 12.5 }}>{n.title}</strong>
                            {!n.is_read && <span className="badge badge-warn">New</span>}
                          </div>
                          <div className="muted" style={{ fontSize: 12 }}>
                            {n.body}
                          </div>
                          <div className="row">
                            {n.type === 'match_request' && n.match_status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => void handleMatchAction(n, 'accepted')}
                                >
                                  Accept
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => void handleMatchAction(n, 'declined')}
                                >
                                  Decline
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => {
                                setNotifOpen(false);
                                if (!n.is_read) void markRead(n.id);
                                navigate(n.action_url || '/discover');
                              }}
                            >
                              Open
                            </button>
                            {!n.is_read && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => void markRead(n.id)}
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </>
            ) : (
              <Link to="/auth" className="badge">
                Guest preview · Sign in
              </Link>
            )}
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
