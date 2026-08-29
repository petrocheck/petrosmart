// frontend/src/pages/NozzleManagement.jsx
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { apiRequest } from '../api/client';

const PAGE_SIZE = 10;

function formatDate(dateStr) {
    return new Date(dateStr).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
    });
}

// Simple, deterministic color per fuel so the same fuel always gets
// the same dot color without needing a DB column for it.
function fuelDotColor(fuelName = '') {
    const name = fuelName.toLowerCase();
    if (name.includes('premium')) return 'bg-indigo-500';
    if (name.includes('diesel')) return 'bg-amber-500';
    if (name.includes('cng') || name.includes('gas')) return 'bg-cyan-500';
    if (name.includes('petrol')) return 'bg-emerald-500';
    return 'bg-secondary';
}

function StatCard({ label, sublabel, value, icon, tone }) {
    const tones = {
        blue: { bg: 'bg-secondary-container', fg: 'text-on-secondary-container', text: 'text-secondary' },
        green: { bg: 'bg-emerald-100', fg: 'text-emerald-600', text: 'text-emerald-600' },
        orange: { bg: 'bg-amber-100', fg: 'text-amber-600', text: 'text-amber-600' },
        purple: { bg: 'bg-violet-100', fg: 'text-violet-600', text: 'text-violet-600' },
    };
    const t = tones[tone] || tones.blue;

    return (
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4 flex items-start justify-between">
            <div>
                <p className={`font-label-md text-label-md uppercase tracking-wide ${t.text}`}>{label}</p>
                <p className="font-headline-lg text-headline-lg text-on-surface mt-1">{value}</p>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">{sublabel}</p>
            </div>
            <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${t.bg}`}>
                <span className={`material-symbols-outlined ${t.fg}`}>{icon}</span>
            </div>
        </div>
    );
}

function StatusBadge({ active }) {
    return active ? (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-label-md text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Active
        </span>
    ) : (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-label-md text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span> Inactive
        </span>
    );
}

// ── Add / Edit Nozzle Modal ────────────────────────────────────
function NozzleModal({ mode, initial, dispensingPumps, tanks, onClose, onSubmit, submitting, error }) {
    const [form, setForm] = useState({
        dispensing_pump_id: initial?.dispensing_pump_id || dispensingPumps[0]?.id || '',
        tank_id: initial?.tank_id || tanks[0]?.id || '',
        nozzle_label: initial?.nozzle_label || '',
        opening_reading: initial?.opening_reading ?? 0,
        is_active: initial?.is_active ?? true,
    });

    const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    return (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-md p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-headline-sm text-headline-sm text-on-surface">
                        {mode === 'edit' ? 'Edit Nozzle' : 'Add New Nozzle'}
                    </h3>
                    <button onClick={onClose} className="text-on-surface-variant hover:text-on-surface">
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>

                {error && (
                    <div className="mb-4 font-body-sm text-body-sm text-error bg-error-container rounded-lg px-3 py-2">
                        {error}
                    </div>
                )}

                <div className="space-y-4">
                    {mode === 'add' && (
                        <div>
                            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Dispensing Pump</label>
                            <select
                                value={form.dispensing_pump_id}
                                onChange={(e) => set('dispensing_pump_id', e.target.value)}
                                className="w-full border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
                            >
                                {dispensingPumps.map((dp) => (
                                    <option key={dp.id} value={dp.id}>{dp.pump_machine_name}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div>
                        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Tank / Fuel Type</label>
                        <select
                            value={form.tank_id}
                            onChange={(e) => set('tank_id', e.target.value)}
                            className="w-full border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
                        >
                            {tanks.map((t) => (
                                <option key={t.id} value={t.id}>{t.tank_name} — {t.fuel_name}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Nozzle Label (optional)</label>
                        <input
                            type="text"
                            value={form.nozzle_label}
                            onChange={(e) => set('nozzle_label', e.target.value)}
                            placeholder="e.g. NOZ 01"
                            className="w-full border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
                        />
                    </div>

                    <div>
                        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Initial Meter Reading (L)</label>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={form.opening_reading}
                            onChange={(e) => set('opening_reading', e.target.value)}
                            className="w-full border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
                        />
                        <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                            Used as the opening reading for the first shift.
                        </p>
                    </div>

                    {mode === 'edit' && (
                        <div className="flex items-center gap-2">
                            <input
                                id="nozzle-active"
                                type="checkbox"
                                checked={form.is_active}
                                onChange={(e) => set('is_active', e.target.checked)}
                                className="w-4 h-4"
                            />
                            <label htmlFor="nozzle-active" className="font-body-md text-body-md text-on-surface">Active</label>
                        </div>
                    )}
                </div>

                <div className="flex gap-3 mt-6">
                    <button
                        onClick={onClose}
                        className="flex-1 py-2 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-container-low font-label-md text-label-md"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => onSubmit(form)}
                        disabled={submitting}
                        className="flex-1 py-2 rounded-lg bg-secondary text-on-secondary hover:bg-on-secondary-fixed-variant disabled:opacity-50 font-label-md text-label-md"
                    >
                        {submitting ? 'Saving...' : mode === 'edit' ? 'Save Changes' : 'Add Nozzle'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── Delete Confirm ────────────────────────────────────────────
function ConfirmDeleteModal({ nozzleLabel, onCancel, onConfirm, submitting }) {
    return (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-sm p-6">
                <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2">Remove nozzle?</h3>
                <p className="font-body-md text-body-md text-on-surface-variant mb-6">
                    This will remove <strong>{nozzleLabel}</strong>. Past sales history tied to it is kept for records.
                </p>
                <div className="flex gap-3">
                    <button
                        onClick={onCancel}
                        className="flex-1 py-2 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-container-low font-label-md text-label-md"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={submitting}
                        className="flex-1 py-2 rounded-lg bg-error text-on-error hover:opacity-90 disabled:opacity-50 font-label-md text-label-md"
                    >
                        {submitting ? 'Removing...' : 'Remove'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── Main Page ────────────────────────────────────────────────
export default function NozzleManagement() {
    const navigate = useNavigate();
    const [nozzles, setNozzles] = useState([]);
    const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0, out_of_service: 0 });
    const [dispensingPumps, setDispensingPumps] = useState([]);
    const [tanks, setTanks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [page, setPage] = useState(1);

    const [modal, setModal] = useState(null); // { mode: 'add' | 'edit', nozzle? }
    const [modalSubmitting, setModalSubmitting] = useState(false);
    const [modalError, setModalError] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [listRes, optionsRes] = await Promise.all([
                apiRequest('/nozzles'),
                apiRequest('/nozzles/options'),
            ]);
            setNozzles(listRes.data);
            setSummary(listRes.summary);
            setDispensingPumps(optionsRes.dispensingPumps);
            setTanks(optionsRes.tanks);
        } catch (e) {
            setError('Failed to load nozzles. Please try again.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const handleAdd = async (form) => {
        setModalSubmitting(true);
        setModalError(null);
        try {
            await apiRequest('/nozzles', 'POST', {
                dispensing_pump_id: form.dispensing_pump_id,
                tank_id: form.tank_id,
                nozzle_label: form.nozzle_label || undefined,
                opening_reading: form.opening_reading,
            });
            setModal(null);
            await load();
        } catch (e) {
            setModalError('Failed to add nozzle. Please check the pump has a free slot (max 4).');
        } finally {
            setModalSubmitting(false);
        }
    };

    const handleEdit = async (form) => {
        setModalSubmitting(true);
        setModalError(null);
        try {
            await apiRequest(`/nozzles/${modal.nozzle.id}`, 'PUT', {
                tank_id: form.tank_id,
                nozzle_label: form.nozzle_label,
                opening_reading: form.opening_reading,
                is_active: form.is_active,
            });
            setModal(null);
            await load();
        } catch (e) {
            setModalError('Failed to save changes.');
        } finally {
            setModalSubmitting(false);
        }
    };

    const handleDelete = async () => {
        setDeleteSubmitting(true);
        try {
            await apiRequest(`/nozzles/${deleteTarget.id}`, 'DELETE');
            setDeleteTarget(null);
            await load();
        } catch (e) {
            setError('Failed to remove nozzle. Please try again.');
        } finally {
            setDeleteSubmitting(false);
        }
    };

    const totalPages = Math.max(1, Math.ceil(nozzles.length / PAGE_SIZE));
    const pageRows = nozzles.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    return (
        <div className="bg-background text-on-background font-body-md h-screen flex overflow-hidden">
            <Sidebar active="nozzles" />

            <main className="ml-[260px] flex-1 flex flex-col h-screen relative bg-[#F8FAFC]">
                <header className="bg-surface dark:bg-inverse-surface border-b border-outline-variant dark:border-outline flex justify-between items-center px-8 h-16 w-full shrink-0 z-10 sticky top-0">
                    <div className="flex items-center gap-8 flex-1">
                        <div>
                            <h2 className="font-headline-md text-headline-md text-on-surface truncate leading-tight">Nozzle Management</h2>
                            <p className="font-body-sm text-body-sm text-on-surface-variant">Dashboard &gt; Nozzle Management</p>
                        </div>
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
                    {error && (
                        <div className="mb-4 font-body-sm text-body-sm text-error bg-error-container rounded-lg px-4 py-2">
                            {error}
                        </div>
                    )}

                    {/* Stat cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                        <StatCard label="Total Nozzles" sublabel="Registered Nozzles" value={summary.total} icon="local_gas_station" tone="blue" />
                        <StatCard label="Active Nozzles" sublabel="Currently Active" value={summary.active} icon="check_circle" tone="green" />
                        <StatCard label="Inactive Nozzles" sublabel="Currently Inactive" value={summary.inactive} icon="block" tone="orange" />
                        <StatCard label="Out of Service" sublabel="Not in Use" value={summary.out_of_service} icon="build" tone="purple" />
                    </div>

                    {/* Nozzle List */}
                    <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-5 mb-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h4 className="font-headline-sm text-headline-sm text-on-surface">Nozzle List</h4>
                                <p className="font-body-sm text-body-sm text-on-surface-variant">View and manage all nozzles</p>
                            </div>
                            <button
                                onClick={() => { setModalError(null); setModal({ mode: 'add' }); }}
                                disabled={loading || dispensingPumps.length === 0 || tanks.length === 0}
                                className="flex items-center gap-1.5 bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary font-label-md text-label-md px-4 py-2 rounded-lg disabled:opacity-50"
                            >
                                <span className="material-symbols-outlined text-[18px]">add</span> Add New Nozzle
                            </button>
                        </div>

                        {loading ? (
                            <p className="font-body-md text-body-md text-on-surface-variant">Loading nozzles...</p>
                        ) : dispensingPumps.length === 0 || tanks.length === 0 ? (
                            <p className="font-body-md text-body-md text-on-surface-variant">
                                Set up your dispensing pumps and tanks in the setup wizard before adding nozzles.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full font-body-sm text-body-sm">
                                    <thead>
                                        <tr className="text-left text-on-surface-variant uppercase text-[11px] border-b border-outline-variant">
                                            <th className="py-2 pr-4">Nozzle No.</th>
                                            <th className="py-2 pr-4">Fuel Type</th>
                                            <th className="py-2 pr-4">Tank</th>
                                            <th className="py-2 pr-4">Initial Meter Reading (L)</th>
                                            <th className="py-2 pr-4">Status</th>
                                            <th className="py-2 pr-4">Created On</th>
                                            <th className="py-2 pr-4">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pageRows.length === 0 && (
                                            <tr><td colSpan={7} className="py-4 text-on-surface-variant">No nozzles yet.</td></tr>
                                        )}
                                        {pageRows.map((n, i) => {
                                            const globalIndex = (page - 1) * PAGE_SIZE + i;
                                            const label = `NZ-${String(globalIndex + 1).padStart(2, '0')}`;
                                            return (
                                                <tr key={n.id} className="border-b border-outline-variant/50">
                                                    <td className="py-2.5 pr-4 text-on-surface font-medium">{label}</td>
                                                    <td className="py-2.5 pr-4 text-on-surface">
                                                        <span className={`inline-block w-2.5 h-2.5 rounded-full mr-2 align-middle ${fuelDotColor(n.fuel_name)}`}></span>
                                                        {n.fuel_name}
                                                    </td>
                                                    <td className="py-2.5 pr-4 text-on-surface-variant">{n.tank_name}</td>
                                                    <td className="py-2.5 pr-4 text-on-surface-variant">{parseFloat(n.opening_reading).toFixed(2)}</td>
                                                    <td className="py-2.5 pr-4"><StatusBadge active={n.is_active} /></td>
                                                    <td className="py-2.5 pr-4 text-on-surface-variant">{formatDate(n.created_at)}</td>
                                                    <td className="py-2.5 pr-4">
                                                        <div className="flex items-center gap-3">
                                                            <button
                                                                onClick={() => { setModalError(null); setModal({ mode: 'edit', nozzle: n }); }}
                                                                className="text-secondary hover:opacity-70"
                                                                title="Edit"
                                                            >
                                                                <span className="material-symbols-outlined text-[18px]">edit</span>
                                                            </button>
                                                            <button
                                                                onClick={() => setDeleteTarget({ id: n.id, label })}
                                                                className="text-error hover:opacity-70"
                                                                title="Remove"
                                                            >
                                                                <span className="material-symbols-outlined text-[18px]">delete</span>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {!loading && nozzles.length > 0 && (
                            <div className="flex items-center justify-between mt-4 pt-4 border-t border-outline-variant">
                                <p className="font-body-sm text-body-sm text-on-surface-variant">
                                    Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, nozzles.length)} of {nozzles.length} entries
                                </p>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        disabled={page === 1}
                                        className="p-1.5 rounded-lg border border-outline-variant text-on-surface-variant disabled:opacity-40"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                                    </button>
                                    <span className="w-7 h-7 flex items-center justify-center rounded-lg bg-secondary text-on-secondary font-label-md text-label-md">
                                        {page}
                                    </span>
                                    <button
                                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                        disabled={page === totalPages}
                                        className="p-1.5 rounded-lg border border-outline-variant text-on-surface-variant disabled:opacity-40"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Note */}
                    <div className="flex items-start gap-2 bg-secondary-container/20 border border-secondary/20 rounded-lg px-4 py-3">
                        <span className="material-symbols-outlined text-secondary text-[18px] mt-0.5">info</span>
                        <p className="font-body-sm text-body-sm text-on-surface-variant">
                            Initial meter reading is used as the opening reading for the first shift. You can update readings in Sales &amp; Reconciliation.
                        </p>
                    </div>
                </div>
            </main>

            {modal && (
                <NozzleModal
                    mode={modal.mode}
                    initial={modal.nozzle}
                    dispensingPumps={dispensingPumps}
                    tanks={tanks}
                    onClose={() => setModal(null)}
                    onSubmit={modal.mode === 'edit' ? handleEdit : handleAdd}
                    submitting={modalSubmitting}
                    error={modalError}
                />
            )}

            {deleteTarget && (
                <ConfirmDeleteModal
                    nozzleLabel={deleteTarget.label}
                    onCancel={() => setDeleteTarget(null)}
                    onConfirm={handleDelete}
                    submitting={deleteSubmitting}
                />
            )}
        </div>
    );
}