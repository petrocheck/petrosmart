// frontend/src/pages/RateManagement.jsx
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { apiRequest } from '../api/client';

function formatDate(dateStr) {
    return new Date(dateStr).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
    });
}

function unitLabel(unit) {
    return unit === 'kg' ? 'Kg' : 'L';
}

function DirectionIcon({ direction }) {
    if (direction === 'up') return <span className="material-symbols-outlined text-[16px] align-middle text-emerald-600">arrow_upward</span>;
    if (direction === 'down') return <span className="material-symbols-outlined text-[16px] align-middle text-error">arrow_downward</span>;
    return <span className="material-symbols-outlined text-[16px] align-middle text-on-surface-variant">remove</span>;
}

// ── Add Rate Modal ─────────────────────────────────────────────
function AddRateModal({ fuels, onClose, onSubmit, submitting, error }) {
    const [prices, setPrices] = useState(
        Object.fromEntries(fuels.map((f) => [f.id, f.current_price]))
    );

    const handleSubmit = () => {
        const rates = fuels
            .map((f) => ({ fuel_type_id: f.id, new_price: prices[f.id] }))
            .filter((r) => parseFloat(r.new_price) > 0);
        onSubmit(rates);
    };

    return (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-md p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-headline-sm text-headline-sm text-on-surface">Update Today's Rate</h3>
                    <button onClick={onClose} className="text-on-surface-variant hover:text-on-surface">
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>

                {error && (
                    <div className="mb-4 text-body-sm text-error bg-error-container rounded-lg px-3 py-2">
                        {error}
                    </div>
                )}

                <div className="space-y-4">
                    {fuels.map((f) => (
                        <div key={f.id}>
                            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">
                                {f.fuel_name} (₹/{unitLabel(f.unit)})
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                value={prices[f.id]}
                                onChange={(e) => setPrices((p) => ({ ...p, [f.id]: e.target.value }))}
                                className="w-full border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
                            />
                        </div>
                    ))}
                </div>

                <div className="flex gap-3 mt-6">
                    <button
                        onClick={onClose}
                        className="flex-1 py-2 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-container-low font-label-md text-label-md"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="flex-1 py-2 rounded-lg bg-secondary text-on-secondary hover:bg-on-secondary-fixed-variant disabled:opacity-50 font-label-md text-label-md"
                    >
                        {submitting ? 'Saving...' : 'Save Rate'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── Main Page ────────────────────────────────────────────────────
export default function RateManagement() {
    const navigate = useNavigate();
    const [rates, setRates] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [modalError, setModalError] = useState(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [todayRes, historyRes] = await Promise.all([
                apiRequest('/rates/today'),
                apiRequest('/rates/history'),
            ]);
            setRates(todayRes.data);
            setHistory(historyRes.data);
        } catch (e) {
            setError('Failed to load rates. Please try again.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const handleAddRate = async (newRates) => {
        setSubmitting(true);
        setModalError(null);
        try {
            await apiRequest('/rates', 'POST', { rates: newRates });
            setModalOpen(false);
            await load();
        } catch (e) {
            setModalError('Failed to save rate. Please check the values and try again.');
        } finally {
            setSubmitting(false);
        }
    };

    // Stable column order for the history table
    const columns = Array.from(new Set(history.flatMap((row) => Object.keys(row.fuels))));

    return (
        <div className="bg-background text-on-background font-body-md h-screen flex overflow-hidden">
            <Sidebar active="rates" />

            <main className="ml-[260px] flex-1 flex flex-col h-screen relative bg-[#F8FAFC]">
                <header className="bg-surface dark:bg-inverse-surface border-b border-outline-variant dark:border-outline flex justify-between items-center px-8 h-16 w-full shrink-0 z-10 sticky top-0">
                    <div className="flex items-center gap-8 flex-1">
                        <h2 className="font-headline-md text-headline-md text-on-surface truncate">Rate Management</h2>
                        <div className="relative w-96 hidden lg:block">
                            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
                            <input
                                className="w-full bg-[#F1F5F9] border-none rounded-lg pl-10 pr-4 py-2 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-2 focus:ring-secondary focus:bg-white transition-all"
                                placeholder="Search..."
                                type="text"
                            />
                        </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                        <button className="p-2 text-on-surface-variant hover:text-secondary hover:bg-surface-container-low rounded-full transition-colors relative">
                            <span className="material-symbols-outlined">notifications</span>
                            <span className="absolute top-2 right-2 w-2 h-2 bg-error rounded-full"></span>
                        </button>
                        <button
                            onClick={() => navigate('/settings')}
                            className="p-2 text-on-surface-variant hover:text-secondary hover:bg-surface-container-low rounded-full transition-colors"
                        >
                            <span className="material-symbols-outlined">settings</span>
                        </button>
                    </div>
                </header>

                <div className="flex-1 overflow-auto p-8">
                    <h3 className="font-headline-sm text-headline-sm text-on-surface mb-4">Rate (Petrol/Diesel)</h3>

                    {error && (
                        <div className="mb-4 font-body-sm text-body-sm text-error bg-error-container rounded-lg px-4 py-2">
                            {error}
                        </div>
                    )}

                    {/* Today's Rate card */}
                    <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-5 mb-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                        <div className="flex items-center justify-between mb-4">
                            <span className="font-label-md text-label-md text-on-surface-variant tracking-wide uppercase">
                                Today's Rate ({formatDate(new Date())})
                            </span>
                            <button
                                onClick={() => { setModalError(null); setModalOpen(true); }}
                                disabled={loading || rates.length === 0}
                                className="flex items-center gap-1.5 bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary font-label-md text-label-md px-4 py-2 rounded-lg disabled:opacity-50"
                            >
                                <span className="material-symbols-outlined text-[18px]">add</span> Add Rate
                            </button>
                        </div>

                        {loading ? (
                            <p className="font-body-md text-body-md text-on-surface-variant">Loading rates...</p>
                        ) : rates.length === 0 ? (
                            <p className="font-body-md text-body-md text-on-surface-variant">
                                No fuel types set up yet — add them in Step 2 of the setup wizard first.
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                {rates.map((f) => (
                                    <div key={f.id} className="flex items-center justify-between border border-outline-variant rounded-lg p-4">
                                        <div>
                                            <p className="font-body-sm text-body-sm text-on-surface-variant">
                                                {f.fuel_name} (₹/{unitLabel(f.unit)})
                                            </p>
                                            <p className="font-headline-sm text-headline-sm text-on-surface mt-1">
                                                ₹ {parseFloat(f.current_price).toFixed(2)}
                                                <span className="font-body-sm text-body-sm text-on-surface-variant font-normal"> per {f.unit === 'kg' ? 'Kg' : 'litre'}</span>
                                            </p>
                                        </div>
                                        <div className="bg-secondary-container p-2 rounded-lg">
                                            <span className="material-symbols-outlined text-on-secondary-container">local_gas_station</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Rate History table */}
                    <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-5 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                        <h4 className="font-headline-sm text-headline-sm text-on-surface mb-4">Rate History</h4>
                        <div className="overflow-x-auto">
                            <table className="w-full font-body-sm text-body-sm">
                                <thead>
                                    <tr className="text-left text-on-surface-variant uppercase text-[11px] border-b border-outline-variant">
                                        <th className="py-2 pr-4">S. No</th>
                                        <th className="py-2 pr-4">Date</th>
                                        {columns.map((c) => (
                                            <th key={c} className="py-2 pr-4">{c} Price</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {history.length === 0 && !loading && (
                                        <tr>
                                            <td colSpan={2 + columns.length} className="py-4 text-on-surface-variant">
                                                No rate changes recorded yet.
                                            </td>
                                        </tr>
                                    )}
                                    {history.map((row, i) => (
                                        <tr key={row.date} className="border-b border-outline-variant/50">
                                            <td className="py-2.5 pr-4 text-secondary font-medium">{i + 1}</td>
                                            <td className="py-2.5 pr-4 text-on-surface">{formatDate(row.date)}</td>
                                            {columns.map((c) => {
                                                const cell = row.fuels[c];
                                                if (!cell) return <td key={c} className="py-2.5 pr-4 text-on-surface-variant">—</td>;
                                                const color =
                                                    cell.direction === 'up' ? 'text-emerald-600'
                                                        : cell.direction === 'down' ? 'text-error'
                                                            : 'text-on-surface-variant';
                                                return (
                                                    <td key={c} className={`py-2.5 pr-4 font-medium ${color}`}>
                                                        <DirectionIcon direction={cell.direction} /> {parseFloat(cell.price).toFixed(2)} ₹/{unitLabel(cell.unit)}
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </main>

            {modalOpen && (
                <AddRateModal
                    fuels={rates}
                    onClose={() => setModalOpen(false)}
                    onSubmit={handleAddRate}
                    submitting={submitting}
                    error={modalError}
                />
            )}
        </div>
    );
}