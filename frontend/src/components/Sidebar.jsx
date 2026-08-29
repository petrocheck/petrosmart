// frontend/src/components/Sidebar.jsx
import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', path: '/dashboard' },
    { key: 'purchases', label: 'Purchases', icon: 'shopping_cart', path: '#' },
    { key: 'stocks', label: 'Stocks', icon: 'inventory_2', path: '#' },
    { key: 'suppliers', label: 'Suppliers', icon: 'group', path: '#' },
    { key: 'rates', label: 'Rate (Petrol/Diesel)', icon: 'local_gas_station', path: '/rates' },
    { key: 'nozzles', label: 'Nozzle Management', icon: 'speed', path: '/nozzles' },
    { key: 'reports', label: 'Reports', icon: 'analytics', path: '#' },
];

export default function Sidebar({ active }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        function handleClick(e) {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setMenuOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const displayName = user?.full_name || 'User';
    const displayRole = user?.role
        ? user.role.charAt(0).toUpperCase() + user.role.slice(1) + ' Account'
        : 'Account';
    const initial = displayName.charAt(0).toUpperCase();

    return (
        <aside className="bg-surface dark:bg-inverse-surface w-[260px] h-screen fixed left-0 top-0 border-r border-outline-variant dark:border-outline flex flex-col h-full py-6 z-20">
            <div className="px-6 mb-8 flex items-center gap-3">
                <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center text-on-secondary shrink-0">
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>local_gas_station</span>
                </div>
                <div>
                    <h1 className="font-headline-md text-headline-md font-bold text-on-surface dark:text-inverse-on-surface leading-none">PetroSmart</h1>
                    <p className="font-body-sm text-body-sm text-on-surface-variant uppercase tracking-wider mt-1 text-[10px]">MANAGEMENT HUB</p>
                </div>
            </div>

            <nav className="flex-1 px-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                    const isActive = item.key === active;
                    return (
                        <a
                            key={item.key}
                            href={item.path}
                            onClick={(e) => {
                                if (item.path === '#') { e.preventDefault(); return; }
                                e.preventDefault();
                                navigate(item.path);
                            }}
                            className={
                                isActive
                                    ? "flex items-center gap-3 bg-secondary-container text-on-secondary-container rounded-lg px-4 py-3 border-l-4 border-secondary hover:bg-surface-container-low dark:hover:bg-surface-container-highest transition-colors scale-[0.98] transition-transform duration-200"
                                    : "flex items-center gap-3 text-on-surface-variant hover:text-on-surface px-4 py-3 hover:bg-surface-container-low dark:hover:bg-surface-container-highest transition-colors"
                            }
                        >
                            <span className="material-symbols-outlined">{item.icon}</span>
                            <span className="font-label-md text-label-md">{item.label}</span>
                        </a>
                    );
                })}
            </nav>

            <div className="px-4 mt-auto relative" ref={menuRef}>
                {menuOpen && (
                    <div
                        style={{
                            position: 'absolute', bottom: '100%', left: 16, right: 16,
                            marginBottom: 8, background: '#fff', border: '1px solid #c6c6cd',
                            borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', overflow: 'hidden', zIndex: 30,
                        }}
                    >
                        <button
                            onClick={handleLogout}
                            style={{
                                width: '100%', display: 'flex', alignItems: 'center', gap: 8,
                                padding: '10px 14px', background: 'none', border: 'none',
                                cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#ba1a1a', textAlign: 'left',
                            }}
                        >
                            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>logout</span>
                            Logout
                        </button>
                    </div>
                )}

                <div className="flex items-center gap-3 text-on-surface-variant px-4 py-3 border-t border-outline-variant pt-4 rounded-lg">
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-secondary shrink-0 flex items-center justify-center text-on-secondary font-label-md text-label-md">
                        {initial}
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="font-label-md text-label-md truncate text-on-surface">{displayName}</p>
                        <p className="font-body-sm text-body-sm text-on-surface-variant truncate">{displayRole}</p>
                    </div>
                    <button onClick={() => setMenuOpen(o => !o)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
                        <span className="material-symbols-outlined text-on-surface-variant">more_vert</span>
                    </button>
                </div>
            </div>
        </aside>
    );
}