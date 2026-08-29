// frontend/src/pages/Dashboard.jsx
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';

export default function Dashboard() {
  const navigate = useNavigate();

  return (
    <div className="bg-background text-on-background font-body-md h-screen flex overflow-hidden">
      <Sidebar active="dashboard" />

      {/* Main Content Area */}
      <main className="ml-[260px] flex-1 flex flex-col h-screen relative bg-[#F8FAFC]">
        <header className="bg-surface dark:bg-inverse-surface border-b border-outline-variant dark:border-outline flex justify-between items-center px-8 h-16 w-full shrink-0 z-10 sticky top-0">
          <div className="flex items-center gap-8 flex-1">
            <h2 className="font-headline-md text-headline-md text-on-surface truncate">Dashboard</h2>
            <div className="relative w-96 hidden lg:block">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
              <input
                className="w-full bg-[#F1F5F9] border-none rounded-lg pl-10 pr-4 py-2 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-2 focus:ring-secondary focus:bg-white transition-all"
                placeholder="Search invoices, suppliers..."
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

        <div className="flex-1 overflow-auto p-8 flex items-center justify-center">
          <div className="max-w-md w-full bg-surface-container-lowest rounded-xl border border-outline-variant p-10 flex flex-col items-center text-center shadow-[0_10px_15px_-3px_rgba(15,23,42,0.08)]">
            <div className="w-32 h-32 bg-surface-container-highest rounded-full flex items-center justify-center mb-6 relative">
              <span className="material-symbols-outlined text-[64px] text-secondary absolute z-10" style={{ fontVariationSettings: "'FILL' 1" }}>monitoring</span>
              <div className="absolute inset-0 border-[3px] border-secondary-fixed rounded-full animate-ping opacity-20"></div>
              <div className="absolute -inset-4 border border-secondary-fixed-dim rounded-full"></div>
            </div>
            <h3 className="font-headline-lg text-headline-lg text-on-surface mb-3">Dashboard Coming Soon</h3>
            <p className="font-body-lg text-body-lg text-on-surface-variant mb-8 leading-relaxed">
              We are currently building your analytics view. Check back soon for real-time insights, purchasing trends, and supplier performance metrics.
            </p>
            <button className="bg-secondary text-on-secondary font-label-md text-label-md px-6 py-3 rounded-lg hover:bg-on-secondary-fixed-variant transition-colors flex items-center gap-2">
              <span className="material-symbols-outlined text-sm">refresh</span>
              Refresh Status
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}