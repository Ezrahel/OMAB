import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Settings, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Logo from './Logo';
import NotificationBell from './NotificationBell';

const initialsOf = (name, fallback) =>
    (name || fallback || 'U').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

export const Avatar = ({ src, name, size = 'size-8' }) => (
    <span className={`${size} inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-subtle text-[12px] font-medium text-ink-soft ring-1 ring-line`}>
        {src ? <img src={src} alt="" className="size-full object-cover" /> : initialsOf(name)}
    </span>
);

const AccountMenu = ({ settingsPath }) => {
    const { profile, user, signOut } = useAuth();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const onClick = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const name = profile?.full_name || user?.email;

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-md py-1 pl-1 pr-2 transition-colors hover:bg-subtle"
            >
                <Avatar src={profile?.avatar_url} name={name} />
                <span className="hidden max-w-[10rem] truncate text-sm font-medium sm:block">{name}</span>
                <ChevronDown className="hidden size-4 text-muted sm:block" />
            </button>

            {open && (
                <div role="menu" className="absolute right-0 z-50 mt-2 w-60 rounded-lg bg-white p-1 shadow-pop">
                    <div className="border-b border-line px-3 py-2.5">
                        <p className="truncate text-sm font-medium">{profile?.full_name || 'Account'}</p>
                        <p className="truncate text-[13px] text-muted">{user?.email}</p>
                    </div>
                    <Link role="menuitem" to={settingsPath} onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-subtle">
                        <Settings className="size-4 text-muted" /> Settings
                    </Link>
                    <button
                        role="menuitem"
                        type="button"
                        onClick={async () => { await signOut(); navigate('/'); }}
                        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-subtle"
                    >
                        <LogOut className="size-4 text-muted" /> Sign out
                    </button>
                </div>
            )}
        </div>
    );
};

const SidebarNav = ({ groups, onNavigate }) => (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Dashboard">
        {groups.map((group) => (
            <div key={group.label || 'main'}>
                {group.label && <p className="mb-1.5 px-3 text-xs font-medium text-muted">{group.label}</p>}
                <ul className="space-y-0.5">
                    {group.links.map(({ to, label, icon: Icon, end }) => (
                        <li key={to}>
                            <NavLink
                                to={to}
                                end={end}
                                onClick={onNavigate}
                                className={({ isActive }) => `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${isActive
                                    ? 'bg-brand-50 font-medium text-brand-700'
                                    : 'text-ink-soft hover:bg-subtle/70 hover:text-ink'}`}
                            >
                                {({ isActive }) => (
                                    <>
                                        <Icon className={`size-4 ${isActive ? 'text-brand-600' : 'text-muted'}`} aria-hidden="true" />
                                        {label}
                                    </>
                                )}
                            </NavLink>
                        </li>
                    ))}
                </ul>
            </div>
        ))}
    </nav>
);

/**
 * Shared shell for the customer, pharmacy and admin portals.
 * @param {{ groups: {label?: string, links: {to, label, icon, end?}[]}[], portalLabel: string,
 *           settingsPath: string, sidebarFooter?: React.ReactNode, topBarExtra?: React.ReactNode }} props
 */
const AppShell = ({ groups, portalLabel, settingsPath, sidebarFooter, topBarExtra }) => {
    const [mobileOpen, setMobileOpen] = useState(false);
    const close = () => setMobileOpen(false);

    const sidebar = (
        <div className="flex h-full flex-col">
            <div className="flex h-14 items-center justify-between border-b border-line px-5">
                <Logo />
                <button type="button" onClick={close} className="rounded-md p-1 text-muted hover:bg-subtle lg:hidden" aria-label="Close menu">
                    <X className="size-5" />
                </button>
            </div>
            <p className="px-6 pt-4 text-xs font-medium text-muted">{portalLabel}</p>
            <SidebarNav groups={groups} onNavigate={close} />
            {sidebarFooter && <div className="border-t border-line p-3">{sidebarFooter}</div>}
        </div>
    );

    return (
        <div className="min-h-screen bg-surface">
            <a href="#app-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">
                Skip to content
            </a>

            <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line bg-white lg:block">{sidebar}</aside>

            {mobileOpen && (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <div className="absolute inset-0 bg-ink/30" onClick={close} aria-hidden="true" />
                    <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-pop">{sidebar}</aside>
                </div>
            )}

            <div className="lg:pl-60">
                <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
                    <button type="button" onClick={() => setMobileOpen(true)} className="-ml-1 rounded-md p-2 text-ink-soft hover:bg-subtle lg:hidden" aria-label="Open menu">
                        <Menu className="size-5" />
                    </button>
                    <div className="flex flex-1 items-center justify-end gap-1.5">
                        {topBarExtra}
                        <NotificationBell />
                        <AccountMenu settingsPath={settingsPath} />
                    </div>
                </header>

                <main id="app-main" className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default AppShell;
