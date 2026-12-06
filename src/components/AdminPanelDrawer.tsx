import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Database,
  Eye,
  EyeOff,
  FileText,
  Gift,
  HelpCircle,
  LayoutTemplate,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { useCms } from '../contexts/CmsContext';
import { PRESET_IMAGES } from '../data/defaultContent';
import {
  BLUEPRINT_LIMITS,
  type FaqItem,
  type OfferItem,
  type ReviewItem,
  type SiteConfig,
  type WinnerItem,
  type WinnerStatus,
} from '../types/cms';

export type AdminTab =
  | 'offers'
  | 'hero'
  | 'sections'
  | 'winners'
  | 'reviews'
  | 'faqs'
  | 'settings';

interface AdminPanelDrawerProps {
  open: boolean;
  initialTab?: AdminTab;
  initialEditOfferId?: string | null;
  onClose: () => void;
}

const EMPTY_OFFER: OfferItem = {
  id: '',
  name: '',
  brand: '',
  url: 'https://',
  amount: '$100',
  color: '#0A0A0A',
  image: '',
  desc: '',
  claimed: '1.0k+',
  badgeText: 'Featured',
  active: true,
  sortOrder: 11,
};

const EMPTY_WINNER: WinnerItem = {
  id: '',
  name: '',
  location: '',
  item: '',
  status: 'Verified',
  avatarUrl: '',
  sortOrder: 10,
};

const EMPTY_REVIEW: ReviewItem = {
  id: '',
  name: '',
  city: '',
  comment: '',
  rating: 5,
  approved: true,
  authorId: 'admin',
};

const EMPTY_FAQ: FaqItem = {
  id: '',
  question: '',
  answer: '',
  active: true,
  sortOrder: 10,
};

const COLOR_SWATCHES = ['#0A0A0A', '#262626', '#525252', '#002868', '#BF0A30'];

const INPUT_CLASS =
  'w-full px-3.5 py-2 text-sm text-neutral-950 bg-white border border-neutral-200 rounded-lg placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-neutral-700 mb-1.5';

export function AdminPanelDrawer({
  open,
  initialTab = 'offers',
  initialEditOfferId = null,
  onClose,
}: AdminPanelDrawerProps) {
  const {
    user,
    isAdmin,
    isDatabaseSeeded,
    siteConfig,
    offers,
    winners,
    reviews,
    faqs,
    saveSiteConfig,
    upsertOffer,
    deleteOffer,
    upsertWinner,
    deleteWinner,
    upsertReview,
    deleteReview,
    upsertFaq,
    deleteFaq,
    seedDefaultsToDatabase,
    grantAdminRole,
    logout,
  } = useCms();

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [saving, setSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Search & Filters
  const [offerQuery, setOfferQuery] = useState('');
  const [offerFilter, setOfferFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [winnerQuery, setWinnerQuery] = useState('');
  const [winnerFilter, setWinnerFilter] = useState<'all' | WinnerStatus>('all');
  const [reviewQuery, setReviewQuery] = useState('');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'approved' | 'pending'>('all');
  const [faqQuery, setFaqQuery] = useState('');

  // Draft SiteConfig
  const [configDraft, setConfigDraft] = useState<SiteConfig>(siteConfig);
  const [newAnnouncement, setNewAnnouncement] = useState('');
  const [newBadge, setNewBadge] = useState('');
  const [previewImgFailed, setPreviewImgFailed] = useState(false);

  // Draft Entities
  const [offerDraft, setOfferDraft] = useState<OfferItem>(EMPTY_OFFER);
  const [winnerDraft, setWinnerDraft] = useState<WinnerItem>(EMPTY_WINNER);
  const [reviewDraft, setReviewDraft] = useState<ReviewItem>(EMPTY_REVIEW);
  const [faqDraft, setFaqDraft] = useState<FaqItem>(EMPTY_FAQ);

  // Grant admin form
  const [newAdminEmail, setNewAdminEmail] = useState('');

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setConfigDraft(siteConfig);
      setStatusBanner(null);
      if (initialEditOfferId) {
        const match = offers.find((o) => o.id === initialEditOfferId);
        if (match) {
          setOfferDraft(match);
        }
      }
    }
  }, [open, initialTab, initialEditOfferId, siteConfig, offers]);

  useEffect(() => {
    setPreviewImgFailed(false);
  }, [offerDraft.image]);

  const filteredOffers = useMemo(() => {
    const q = offerQuery.trim().toLowerCase();
    return offers.filter((item) => {
      if (offerFilter === 'active' && !item.active) return false;
      if (offerFilter === 'hidden' && item.active) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.amount.toLowerCase().includes(q)
      );
    });
  }, [offers, offerQuery, offerFilter]);

  const filteredWinners = useMemo(() => {
    const q = winnerQuery.trim().toLowerCase();
    return winners.filter((item) => {
      if (winnerFilter !== 'all' && item.status !== winnerFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.item.toLowerCase().includes(q)
      );
    });
  }, [winners, winnerQuery, winnerFilter]);

  const filteredReviews = useMemo(() => {
    const q = reviewQuery.trim().toLowerCase();
    return reviews.filter((item) => {
      if (reviewFilter === 'approved' && !item.approved) return false;
      if (reviewFilter === 'pending' && item.approved) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q) ||
        item.comment.toLowerCase().includes(q)
      );
    });
  }, [reviews, reviewQuery, reviewFilter]);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter(
      (item) =>
        item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q),
    );
  }, [faqs, faqQuery]);

  if (!open || !isAdmin) return null;

  const notify = (type: 'ok' | 'err', text: string) => {
    setStatusBanner({ type, text });
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      await saveSiteConfig(configDraft);
      notify('ok', 'Website copy and theme configuration saved.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save site settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOffer = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      await upsertOffer(offerDraft);
      setOfferDraft({ ...EMPTY_OFFER, sortOrder: offers.length + 1 });
      notify('ok', 'Offer saved to Cloudflare D1.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save offer.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOfferActive = async (offer: OfferItem) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await upsertOffer({ ...offer, active: !offer.active });
      notify('ok', offer.active ? `"${offer.name}" hidden from public site.` : `"${offer.name}" is now active.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update offer visibility.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOffer = async (id: string) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await deleteOffer(id);
      if (offerDraft.id === id) setOfferDraft(EMPTY_OFFER);
      notify('ok', 'Offer deleted.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete offer.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWinner = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      await upsertWinner(winnerDraft);
      setWinnerDraft({ ...EMPTY_WINNER, sortOrder: winners.length + 1 });
      notify('ok', 'Winner entry saved.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save winner.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWinner = async (id: string) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await deleteWinner(id);
      if (winnerDraft.id === id) setWinnerDraft(EMPTY_WINNER);
      notify('ok', 'Winner entry removed.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to remove winner.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveReview = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      await upsertReview(reviewDraft);
      setReviewDraft(EMPTY_REVIEW);
      notify('ok', 'Review saved.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save review.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleReviewApproved = async (rev: ReviewItem) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await upsertReview({ ...rev, approved: !rev.approved });
      notify('ok', rev.approved ? 'Review moved to pending.' : 'Review approved and published.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update review.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReview = async (id: string) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await deleteReview(id);
      if (reviewDraft.id === id) setReviewDraft(EMPTY_REVIEW);
      notify('ok', 'Review deleted.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete review.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFaq = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      await upsertFaq(faqDraft);
      setFaqDraft({ ...EMPTY_FAQ, sortOrder: faqs.length + 1 });
      notify('ok', 'FAQ saved.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save FAQ.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFaqActive = async (faq: FaqItem) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await upsertFaq({ ...faq, active: !faq.active });
      notify('ok', faq.active ? 'FAQ hidden.' : 'FAQ published.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update FAQ.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFaq = async (id: string) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await deleteFaq(id);
      if (faqDraft.id === id) setFaqDraft(EMPTY_FAQ);
      notify('ok', 'FAQ deleted.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete FAQ.');
    } finally {
      setSaving(false);
    }
  };

  const handleSeedAll = async () => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await seedDefaultsToDatabase();
      notify('ok', 'All current content synced to Cloudflare D1.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to sync content.');
    } finally {
      setSaving(false);
    }
  };

  const handleGrantAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      await grantAdminRole(newAdminEmail);
      setNewAdminEmail('');
      notify('ok', 'Administrator access granted.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to grant admin role.');
    } finally {
      setSaving(false);
    }
  };

  const navGroups: {
    group: string;
    items: { id: AdminTab; label: string; count?: number; icon: typeof Gift }[];
  }[] = [
    {
      group: 'Catalog & Entries',
      items: [
        { id: 'offers', label: 'Offers', count: offers.length, icon: Gift },
        { id: 'winners', label: 'Winners', count: winners.length, icon: Trophy },
        { id: 'reviews', label: 'Reviews', count: reviews.length, icon: MessageSquare },
        { id: 'faqs', label: 'FAQs', count: faqs.length, icon: HelpCircle },
      ],
    },
    {
      group: 'Brand & Copy',
      items: [
        { id: 'hero', label: 'Hero & Brand', icon: LayoutTemplate },
        { id: 'sections', label: 'Sections & Footer', icon: FileText },
      ],
    },
    {
      group: 'System',
      items: [{ id: 'settings', label: 'Database & Access', icon: Settings }],
    },
  ];

  const allTabs = navGroups.flatMap((g) => g.items);
  const currentMeta = allTabs.find((t) => t.id === activeTab) || allTabs[0];

  const sectionSubtitle: Record<AdminTab, string> = {
    offers: 'Create, reorder, hide, or edit reward cards displayed on your site.',
    hero: 'Manage your wordmark, top announcement ticker, hero copy, and trust highlights.',
    sections: 'Edit section headings, verification pillars, rating summary, and footer legal copy.',
    winners: 'Curate recipient payouts and dispatch statuses in the Hall of Fame table.',
    reviews: 'Approve submitted participant testimonials or publish verified reviews.',
    faqs: 'Maintain expandable trust and program answers for visitors.',
    settings: 'Synchronize your full catalog snapshot to Cloudflare D1 and authorize team admins.',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/65 backdrop-blur-xs p-0 md:p-4 lg:p-6 flex items-center justify-center font-['Plus_Jakarta_Sans',sans-serif]"
      role="dialog"
      aria-modal="true"
      aria-label="Website Customization Studio"
    >
      <div className="bg-white text-neutral-950 w-full h-full max-w-[1380px] md:rounded-2xl border border-neutral-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 px-4 sm:px-6 border-b border-neutral-200 bg-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-neutral-950 text-white flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-neutral-950 whitespace-nowrap">Studio</span>
              <span className="text-neutral-300">/</span>
              <span className="text-neutral-600 font-medium truncate">{currentMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void logout().then(onClose)}
              className="px-3.5 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 hover:border-neutral-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
          </div>
        </header>

        {/* Mobile Nav Strip */}
        <div className="md:hidden px-4 py-2.5 border-b border-neutral-200 bg-neutral-50 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5 min-w-max">
            {allTabs.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-neutral-950 text-white'
                      : 'text-neutral-600 hover:text-neutral-950 hover:bg-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace Split */}
        <div className="flex-1 flex min-h-0">
          {/* Desktop Sidebar */}
          <aside className="hidden md:flex md:w-64 shrink-0 flex-col justify-between border-r border-neutral-200 bg-neutral-50/70">
            <nav className="p-4 space-y-6 overflow-y-auto" aria-label="Admin sections">
              {navGroups.map((group) => (
                <div key={group.group} className="space-y-1.5">
                  <div className="px-3 text-[11px] font-semibold text-neutral-400 tracking-wide">
                    {group.group}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className={`w-full px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-neutral-950 text-white'
                              : 'text-neutral-700 hover:text-neutral-950 hover:bg-neutral-200/50'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.count !== undefined && (
                            <span
                              className={`text-xs font-['JetBrains_Mono',monospace] tabular-nums ${
                                active ? 'text-neutral-300' : 'text-neutral-400'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="p-4 border-t border-neutral-200 bg-white/70">
              <div className="text-xs font-semibold text-neutral-950 truncate">
                {user?.displayName || 'Site Owner'}
              </div>
              <div className="text-xs text-neutral-500 truncate mt-0.5">{user?.email}</div>
            </div>
          </aside>

          {/* Main Content Viewport */}
          <main className="flex-1 overflow-y-auto bg-white">
            <div className="max-w-6xl mx-auto p-6 lg:p-8 space-y-6">
              {/* Section Title & Alerts */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-neutral-200">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold tracking-tight text-neutral-950">
                    {currentMeta.label}
                  </h2>
                  <p className="text-sm text-neutral-500">{sectionSubtitle[activeTab]}</p>
                </div>

                {activeTab === 'offers' && (
                  <button
                    type="button"
                    onClick={() => setOfferDraft({ ...EMPTY_OFFER, sortOrder: offers.length + 1 })}
                    className="px-4 py-2 bg-neutral-950 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Offer</span>
                  </button>
                )}
              </div>

              {!isDatabaseSeeded && (
                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs text-neutral-700 leading-relaxed">
                    Starter content is loaded. Sync your current snapshot to Cloudflare D1 or start editing any entry directly.
                  </p>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSeedAll}
                    className="px-4 py-2 bg-neutral-950 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>Sync Content to D1</span>
                  </button>
                </div>
              )}

              {statusBanner && (
                <div
                  className={`px-4 py-3 rounded-lg text-xs font-medium flex items-center justify-between gap-3 border ${
                    statusBanner.type === 'ok'
                      ? 'bg-neutral-950 border-neutral-950 text-white'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {statusBanner.type === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
                    <span>{statusBanner.text}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setStatusBanner(null)}
                    aria-label="Dismiss notification"
                    className="opacity-70 hover:opacity-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* OFFERS TAB */}
              {activeTab === 'offers' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Offer Form */}
                  <form
                    onSubmit={handleSaveOffer}
                    className="lg:col-span-5 bg-neutral-50/70 border border-neutral-200 rounded-xl p-6 space-y-5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-neutral-950">
                        {offerDraft.id ? 'Edit Offer' : 'Create Offer'}
                      </h3>
                      {offerDraft.id && (
                        <button
                          type="button"
                          onClick={() => setOfferDraft({ ...EMPTY_OFFER, sortOrder: offers.length + 1 })}
                          className="text-xs font-medium text-neutral-600 hover:text-neutral-950 underline"
                        >
                          Cancel edit
                        </button>
                      )}
                    </div>

                    {/* Live Preview */}
                    <div className="rounded-xl overflow-hidden border border-neutral-200 bg-white">
                      <div className="w-full relative overflow-hidden">
                        {offerDraft.image && !previewImgFailed ? (
                          <img
                            src={offerDraft.image}
                            alt={offerDraft.name || 'Offer preview'}
                            referrerPolicy="no-referrer"
                            onError={() => setPreviewImgFailed(true)}
                            className="w-full h-auto block"
                          />
                        ) : (
                          <div
                            className="w-full aspect-[16/9] p-4 flex flex-col justify-between text-white"
                            style={{
                              background: `linear-gradient(135deg, ${
                                BLUEPRINT_LIMITS.hexColorRegex.test(offerDraft.color)
                                  ? offerDraft.color
                                  : '#0A0A0A'
                              } 0%, #0A0A0A 100%)`,
                            }}
                          >
                            <span className="text-[11px] font-medium uppercase tracking-wider text-white/75">
                              {offerDraft.brand || 'Brand'}
                            </span>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xl font-bold tracking-tight">
                                {offerDraft.amount || '$100'}
                              </span>
                              <span className="text-xs text-white/75 truncate">
                                {offerDraft.badgeText || 'Featured'}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between gap-2 border-t border-neutral-200">
                        <span className="text-xs font-semibold text-neutral-950 truncate">
                          {offerDraft.name || 'Offer Title Preview'}
                        </span>
                        <span className="text-[11px] text-neutral-500 font-['JetBrains_Mono',monospace] tabular-nums shrink-0">
                          {offerDraft.claimed || '1.0k+'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className={LABEL_CLASS}>Offer Title</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.offerNameMax}
                          value={offerDraft.name}
                          onChange={(e) => setOfferDraft({ ...offerDraft, name: e.target.value })}
                          placeholder="CashApp $850 Gift"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Brand Name</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.offerBrandMax}
                          value={offerDraft.brand}
                          onChange={(e) => setOfferDraft({ ...offerDraft, brand: e.target.value })}
                          placeholder="CashApp"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className={LABEL_CLASS}>Value</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.offerAmountMax}
                          value={offerDraft.amount}
                          onChange={(e) => setOfferDraft({ ...offerDraft, amount: e.target.value })}
                          placeholder="$850"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Claimed</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.offerClaimedMax}
                          value={offerDraft.claimed}
                          onChange={(e) => setOfferDraft({ ...offerDraft, claimed: e.target.value })}
                          placeholder="12.4k+"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Label</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerBadgeMax}
                          value={offerDraft.badgeText}
                          onChange={(e) => setOfferDraft({ ...offerDraft, badgeText: e.target.value })}
                          placeholder="High Demand"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Destination Claim URL</label>
                      <input
                        type="url"
                        required
                        maxLength={BLUEPRINT_LIMITS.urlMax}
                        value={offerDraft.url}
                        onChange={(e) => setOfferDraft({ ...offerDraft, url: e.target.value })}
                        placeholder="https://your-offer-link.com"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Description</label>
                      <textarea
                        required
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.offerDescMax}
                        value={offerDraft.desc}
                        onChange={(e) => setOfferDraft({ ...offerDraft, desc: e.target.value })}
                        placeholder="Short description shown on the offer card..."
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-2">
                      <label className={LABEL_CLASS}>Image URL (leave blank for gradient card)</label>
                      <input
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.imageUrlMax}
                        value={offerDraft.image}
                        onChange={(e) => setOfferDraft({ ...offerDraft, image: e.target.value })}
                        placeholder="https://... or choose a preset"
                        className={INPUT_CLASS}
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setOfferDraft({ ...offerDraft, image: '' })}
                          className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                            !offerDraft.image
                              ? 'bg-neutral-950 text-white border-neutral-950'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          Card Style
                        </button>
                        {PRESET_IMAGES.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setOfferDraft({ ...offerDraft, image: preset.url })}
                            className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                              offerDraft.image === preset.url
                                ? 'bg-neutral-950 text-white border-neutral-950'
                                : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <label className={LABEL_CLASS}>Card Accent</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={BLUEPRINT_LIMITS.hexColorRegex.test(offerDraft.color) ? offerDraft.color : '#0A0A0A'}
                            onChange={(e) => setOfferDraft({ ...offerDraft, color: e.target.value })}
                            className="w-9 h-9 p-1 bg-white border border-neutral-200 rounded-lg cursor-pointer shrink-0"
                          />
                          <div className="flex items-center gap-1.5">
                            {COLOR_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                aria-label={`Select color ${hex}`}
                                onClick={() => setOfferDraft({ ...offerDraft, color: hex })}
                                className={`w-6 h-6 rounded-md border transition-transform ${
                                  offerDraft.color.toLowerCase() === hex.toLowerCase()
                                    ? 'border-neutral-950 scale-110'
                                    : 'border-neutral-300'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 items-end">
                        <div>
                          <label className={LABEL_CLASS}>Order</label>
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            value={offerDraft.sortOrder}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, sortOrder: Number(e.target.value) })
                            }
                            className={`${INPUT_CLASS} font-['JetBrains_Mono',monospace] tabular-nums`}
                          />
                        </div>
                        <label className="flex items-center gap-2 pb-2 text-xs font-medium text-neutral-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={offerDraft.active}
                            onChange={(e) => setOfferDraft({ ...offerDraft, active: e.target.checked })}
                            className="rounded border-neutral-300 accent-neutral-950"
                          />
                          <span>Active</span>
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full py-2.5 px-4 bg-neutral-950 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : offerDraft.id ? 'Save Changes' : 'Add Offer'}
                    </button>
                  </form>

                  {/* Offers Table List */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={offerQuery}
                          onChange={(e) => setOfferQuery(e.target.value)}
                          placeholder="Search offers..."
                          className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950"
                        />
                      </div>
                      <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg shrink-0 self-start sm:self-auto">
                        {(['all', 'active', 'hidden'] as const).map((status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => setOfferFilter(status)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                              offerFilter === status
                                ? 'bg-white text-neutral-950 shadow-xs'
                                : 'text-neutral-600 hover:text-neutral-950'
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredOffers.length === 0 ? (
                      <div className="border border-neutral-200 rounded-xl p-10 text-center space-y-3">
                        <p className="text-sm font-medium text-neutral-950">No offers match this filter</p>
                        <p className="text-xs text-neutral-500">
                          Try clearing your search or create a new reward offer on the left.
                        </p>
                        {(offerQuery || offerFilter !== 'all') && (
                          <button
                            type="button"
                            onClick={() => {
                              setOfferQuery('');
                              setOfferFilter('all');
                            }}
                            className="px-3.5 py-1.5 text-xs font-medium bg-neutral-950 text-white rounded-lg"
                          >
                            Reset Filters
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-200 bg-white overflow-hidden">
                        {filteredOffers.map((offer) => {
                          const isEditing = offerDraft.id === offer.id;
                          return (
                            <div
                              key={offer.id}
                              className={`px-4 py-3.5 flex items-center justify-between gap-4 transition-colors ${
                                isEditing ? 'bg-neutral-50' : 'hover:bg-neutral-50/60'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className="w-9 h-9 rounded-lg border border-neutral-200 shrink-0 overflow-hidden flex items-center justify-center text-white text-xs font-bold"
                                  style={{ backgroundColor: offer.color || '#0A0A0A' }}
                                >
                                  {offer.image ? (
                                    <img
                                      src={offer.image}
                                      alt={offer.name}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    offer.brand.charAt(0).toUpperCase()
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-neutral-950 truncate">
                                    {offer.name}
                                  </div>
                                  <div className="flex items-center gap-2 text-xs text-neutral-500 truncate font-['JetBrains_Mono',monospace] tabular-nums">
                                    <span className="font-sans">{offer.brand}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{offer.amount}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>#{offer.sortOrder}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className={`font-sans ${offer.active ? 'text-neutral-700' : 'text-amber-700'}`}>
                                      {offer.active ? 'Active' : 'Hidden'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => void handleToggleOfferActive(offer)}
                                  title={offer.active ? 'Hide offer' : 'Show offer'}
                                  aria-label={offer.active ? `Hide ${offer.name}` : `Show ${offer.name}`}
                                  className="p-2 text-neutral-500 hover:text-neutral-950 rounded-lg hover:bg-neutral-100 transition-colors"
                                >
                                  {offer.active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setOfferDraft(offer)}
                                  className="px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white border border-neutral-200 rounded-lg hover:border-neutral-400 transition-colors"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => void handleDeleteOffer(offer.id)}
                                  aria-label={`Delete ${offer.name}`}
                                  className="p-2 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* HERO & BRAND TAB */}
              {activeTab === 'hero' && (
                <form onSubmit={handleSaveConfig} className="space-y-8">
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-950">Brand Identity</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Brand Name</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.brandNameMax}
                          value={configDraft.brandName}
                          onChange={(e) => setConfigDraft({ ...configDraft, brandName: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Brand Highlight Word</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.brandAccentMax}
                          value={configDraft.brandAccent}
                          onChange={(e) => setConfigDraft({ ...configDraft, brandAccent: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Brand Tagline</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.brandTaglineMax}
                          value={configDraft.brandTagline}
                          onChange={(e) => setConfigDraft({ ...configDraft, brandTagline: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Logo Image URL</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.imageUrlMax}
                          value={configDraft.logoUrl}
                          onChange={(e) => setConfigDraft({ ...configDraft, logoUrl: e.target.value })}
                          placeholder="https://... or /assets/..."
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-neutral-200 pt-6 space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-950">Top Announcement Ticker</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Prefix Label</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.topBannerPrefixMax}
                          value={configDraft.topBannerPrefix}
                          onChange={(e) => setConfigDraft({ ...configDraft, topBannerPrefix: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Regional Label</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.topBannerBadgeMax}
                          value={configDraft.topBannerBadge}
                          onChange={(e) => setConfigDraft({ ...configDraft, topBannerBadge: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className={LABEL_CLASS}>
                        Rotating Messages ({configDraft.bannerAnnouncements.length}/10)
                      </label>
                      <div className="space-y-2">
                        {configDraft.bannerAnnouncements.map((item, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              maxLength={BLUEPRINT_LIMITS.bannerAnnouncementMaxLen}
                              value={item}
                              onChange={(e) => {
                                const updated = [...configDraft.bannerAnnouncements];
                                updated[idx] = e.target.value;
                                setConfigDraft({ ...configDraft, bannerAnnouncements: updated });
                              }}
                              className={INPUT_CLASS}
                            />
                            <button
                              type="button"
                              aria-label="Remove announcement"
                              onClick={() =>
                                setConfigDraft({
                                  ...configDraft,
                                  bannerAnnouncements: configDraft.bannerAnnouncements.filter((_, i) => i !== idx),
                                })
                              }
                              className="p-2 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                      {configDraft.bannerAnnouncements.length < BLUEPRINT_LIMITS.bannerAnnouncementsMaxItems && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={newAnnouncement}
                            maxLength={BLUEPRINT_LIMITS.bannerAnnouncementMaxLen}
                            onChange={(e) => setNewAnnouncement(e.target.value)}
                            placeholder="Add announcement message..."
                            className={INPUT_CLASS}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newAnnouncement.trim()) return;
                              setConfigDraft({
                                ...configDraft,
                                bannerAnnouncements: [...configDraft.bannerAnnouncements, newAnnouncement.trim()],
                              });
                              setNewAnnouncement('');
                            }}
                            className="px-4 py-2 text-xs font-semibold bg-neutral-100 text-neutral-900 border border-neutral-200 rounded-lg hover:bg-neutral-200 whitespace-nowrap shrink-0"
                          >
                            Add Line
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-neutral-200 pt-6 space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-950">Hero Copy & Trust Strip</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Hero Eyebrow</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.heroEyebrowMax}
                          value={configDraft.heroEyebrow}
                          onChange={(e) => setConfigDraft({ ...configDraft, heroEyebrow: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Primary Button Label</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.heroCtaLabelMax}
                          value={configDraft.heroCtaLabel}
                          onChange={(e) => setConfigDraft({ ...configDraft, heroCtaLabel: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Headline Line 1</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.heroTitleMax}
                          value={configDraft.heroTitleLine1}
                          onChange={(e) => setConfigDraft({ ...configDraft, heroTitleLine1: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Headline Line 2</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.heroTitleMax}
                          value={configDraft.heroTitleLine2}
                          onChange={(e) => setConfigDraft({ ...configDraft, heroTitleLine2: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Hero Subtitle</label>
                      <textarea
                        required
                        rows={3}
                        maxLength={BLUEPRINT_LIMITS.heroSubtitleMax}
                        value={configDraft.heroSubtitle}
                        onChange={(e) => setConfigDraft({ ...configDraft, heroSubtitle: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-2.5 pt-2">
                      <label className={LABEL_CLASS}>
                        Hero Banner Image URL (optional — recommended 1600×900 px 16:9 WebP/JPG/PNG)
                      </label>
                      <input
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.imageUrlMax}
                        value={configDraft.heroImageUrl}
                        onChange={(e) => setConfigDraft({ ...configDraft, heroImageUrl: e.target.value })}
                        placeholder="https://... (leave blank to hide hero banner)"
                        className={INPUT_CLASS}
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfigDraft({ ...configDraft, heroImageUrl: '' })}
                          className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                            !configDraft.heroImageUrl
                              ? 'bg-neutral-950 text-white border-neutral-950'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          No Banner
                        </button>
                        {PRESET_IMAGES.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setConfigDraft({ ...configDraft, heroImageUrl: preset.url })}
                            className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                              configDraft.heroImageUrl === preset.url
                                ? 'bg-neutral-950 text-white border-neutral-950'
                                : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      {configDraft.heroImageUrl && (
                        <div className="rounded-xl overflow-hidden border border-neutral-200 max-w-md">
                          <img
                            src={configDraft.heroImageUrl}
                            alt="Hero banner preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-auto block"
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 pt-2">
                      <label className={LABEL_CLASS}>
                        Trust Statements ({configDraft.trustBadges.length}/6)
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {configDraft.trustBadges.map((badge, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              maxLength={BLUEPRINT_LIMITS.trustBadgeMaxLen}
                              value={badge}
                              onChange={(e) => {
                                const updated = [...configDraft.trustBadges];
                                updated[idx] = e.target.value;
                                setConfigDraft({ ...configDraft, trustBadges: updated });
                              }}
                              className={INPUT_CLASS}
                            />
                            <button
                              type="button"
                              aria-label="Remove trust statement"
                              onClick={() =>
                                setConfigDraft({
                                  ...configDraft,
                                  trustBadges: configDraft.trustBadges.filter((_, i) => i !== idx),
                                })
                              }
                              className="p-2 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                      {configDraft.trustBadges.length < BLUEPRINT_LIMITS.trustBadgesMaxItems && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={newBadge}
                            maxLength={BLUEPRINT_LIMITS.trustBadgeMaxLen}
                            onChange={(e) => setNewBadge(e.target.value)}
                            placeholder="Add trust statement..."
                            className={INPUT_CLASS}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newBadge.trim()) return;
                              setConfigDraft({
                                ...configDraft,
                                trustBadges: [...configDraft.trustBadges, newBadge.trim()],
                              });
                              setNewBadge('');
                            }}
                            className="px-4 py-2 text-xs font-semibold bg-neutral-100 text-neutral-900 border border-neutral-200 rounded-lg hover:bg-neutral-200 whitespace-nowrap shrink-0"
                          >
                            Add Statement
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-neutral-200 pt-5 flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-6 py-2.5 bg-neutral-950 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Brand & Hero Changes'}
                    </button>
                  </div>
                </form>
              )}

              {/* SECTIONS & FOOTER TAB */}
              {activeTab === 'sections' && (
                <form onSubmit={handleSaveConfig} className="space-y-8">
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-950">Offers & About Sections</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Offers Heading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.headingMax}
                          value={configDraft.offersHeading}
                          onChange={(e) => setConfigDraft({ ...configDraft, offersHeading: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Offers Subheading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.subheadingMax}
                          value={configDraft.offersSubheading}
                          onChange={(e) => setConfigDraft({ ...configDraft, offersSubheading: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>About Heading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.longHeadingMax}
                          value={configDraft.aboutHeading}
                          onChange={(e) => setConfigDraft({ ...configDraft, aboutHeading: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>About Subheading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.longSubheadingMax}
                          value={configDraft.aboutSubheading}
                          onChange={(e) => setConfigDraft({ ...configDraft, aboutSubheading: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Pillar 1 Title</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.headingMax}
                          value={configDraft.aboutFeature1Title}
                          onChange={(e) => setConfigDraft({ ...configDraft, aboutFeature1Title: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Pillar 1 Description</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.featureDescMax}
                          value={configDraft.aboutFeature1Desc}
                          onChange={(e) => setConfigDraft({ ...configDraft, aboutFeature1Desc: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Pillar 2 Title</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.headingMax}
                          value={configDraft.aboutFeature2Title}
                          onChange={(e) => setConfigDraft({ ...configDraft, aboutFeature2Title: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Pillar 2 Description</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.featureDescMax}
                          value={configDraft.aboutFeature2Desc}
                          onChange={(e) => setConfigDraft({ ...configDraft, aboutFeature2Desc: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-neutral-200 pt-6 space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-950">Winners, Reviews & FAQ Headings</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Winners Heading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.headingMax}
                          value={configDraft.winnersHeading}
                          onChange={(e) => setConfigDraft({ ...configDraft, winnersHeading: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Winners Subheading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.subheadingMax}
                          value={configDraft.winnersSubheading}
                          onChange={(e) => setConfigDraft({ ...configDraft, winnersSubheading: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Reviews Heading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.headingMax}
                          value={configDraft.reviewsHeading}
                          onChange={(e) => setConfigDraft({ ...configDraft, reviewsHeading: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Reviews Subheading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.subheadingMax}
                          value={configDraft.reviewsSubheading}
                          onChange={(e) => setConfigDraft({ ...configDraft, reviewsSubheading: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Displayed Rating Score</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.ratingScoreMax}
                          value={configDraft.ratingScore}
                          onChange={(e) => setConfigDraft({ ...configDraft, ratingScore: e.target.value })}
                          className={`${INPUT_CLASS} font-['JetBrains_Mono',monospace] tabular-nums`}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Total Reviews Summary</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.totalReviewsTextMax}
                          value={configDraft.totalReviewsText}
                          onChange={(e) => setConfigDraft({ ...configDraft, totalReviewsText: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>FAQ Section Heading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.longHeadingMax}
                          value={configDraft.faqHeading}
                          onChange={(e) => setConfigDraft({ ...configDraft, faqHeading: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Footer Region Label</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.footerRegionMax}
                          value={configDraft.footerRegion}
                          onChange={(e) => setConfigDraft({ ...configDraft, footerRegion: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-neutral-200 pt-6 space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-950">Footer Legal Copy</h3>
                    <div>
                      <label className={LABEL_CLASS}>Footer Disclaimer</label>
                      <textarea
                        required
                        rows={3}
                        maxLength={BLUEPRINT_LIMITS.footerDisclaimerMax}
                        value={configDraft.footerDisclaimer}
                        onChange={(e) => setConfigDraft({ ...configDraft, footerDisclaimer: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Footer Copyright</label>
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.footerCopyrightMax}
                        value={configDraft.footerCopyright}
                        onChange={(e) => setConfigDraft({ ...configDraft, footerCopyright: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="border-t border-neutral-200 pt-5 flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-6 py-2.5 bg-neutral-950 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Section & Footer Copy'}
                    </button>
                  </div>
                </form>
              )}

              {/* WINNERS TAB */}
              {activeTab === 'winners' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <form
                    onSubmit={handleSaveWinner}
                    className="lg:col-span-5 bg-neutral-50/70 border border-neutral-200 rounded-xl p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-neutral-950">
                        {winnerDraft.id ? 'Edit Winner Entry' : 'Add Winner Entry'}
                      </h3>
                      {winnerDraft.id && (
                        <button
                          type="button"
                          onClick={() => setWinnerDraft(EMPTY_WINNER)}
                          className="text-xs font-medium text-neutral-600 hover:text-neutral-950 underline"
                        >
                          Cancel edit
                        </button>
                      )}
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Recipient Name</label>
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.winnerNameMax}
                        value={winnerDraft.name}
                        onChange={(e) => setWinnerDraft({ ...winnerDraft, name: e.target.value })}
                        placeholder="Sarah M."
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Location</label>
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.winnerLocationMax}
                        value={winnerDraft.location}
                        onChange={(e) => setWinnerDraft({ ...winnerDraft, location: e.target.value })}
                        placeholder="Texas"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Reward Item</label>
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.winnerItemMax}
                        value={winnerDraft.item}
                        onChange={(e) => setWinnerDraft({ ...winnerDraft, item: e.target.value })}
                        placeholder="$850 CashApp"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Avatar URL (optional)</label>
                      <input
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.imageUrlMax}
                        value={winnerDraft.avatarUrl}
                        onChange={(e) => setWinnerDraft({ ...winnerDraft, avatarUrl: e.target.value })}
                        placeholder="https://..."
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={LABEL_CLASS}>Status</label>
                        <select
                          value={winnerDraft.status}
                          onChange={(e) =>
                            setWinnerDraft({ ...winnerDraft, status: e.target.value as WinnerStatus })
                          }
                          className={INPUT_CLASS}
                        >
                          <option value="Verified">Verified</option>
                          <option value="Dispatched">Dispatched</option>
                          <option value="Pending">Pending</option>
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Sort Order</label>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={winnerDraft.sortOrder}
                          onChange={(e) =>
                            setWinnerDraft({ ...winnerDraft, sortOrder: Number(e.target.value) })
                          }
                          className={`${INPUT_CLASS} font-['JetBrains_Mono',monospace] tabular-nums`}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full py-2.5 bg-neutral-950 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors disabled:opacity-50"
                    >
                      {winnerDraft.id ? 'Update Winner' : 'Add Winner'}
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={winnerQuery}
                          onChange={(e) => setWinnerQuery(e.target.value)}
                          placeholder="Search winners..."
                          className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950"
                        />
                      </div>
                      <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg shrink-0">
                        {(['all', 'Verified', 'Dispatched', 'Pending'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setWinnerFilter(st)}
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              winnerFilter === st
                                ? 'bg-white text-neutral-950 shadow-xs'
                                : 'text-neutral-600 hover:text-neutral-950'
                            }`}
                          >
                            {st === 'all' ? 'All' : st}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredWinners.length === 0 ? (
                      <div className="border border-neutral-200 rounded-xl p-10 text-center space-y-2">
                        <p className="text-sm font-medium text-neutral-950">No winner entries found</p>
                        <p className="text-xs text-neutral-500">Adjust your search or add a new payout record.</p>
                      </div>
                    ) : (
                      <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-200 bg-white overflow-hidden">
                        {filteredWinners.map((w) => (
                          <div key={w.id} className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-neutral-50/60">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-neutral-950 truncate">
                                {w.name} — {w.item}
                              </div>
                              <div className="text-xs text-neutral-500 flex items-center gap-2">
                                <span>{w.location}</span>
                                <span aria-hidden="true">·</span>
                                <span className={w.status === 'Pending' ? 'text-amber-700' : 'text-neutral-700'}>
                                  {w.status}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-['JetBrains_Mono',monospace] tabular-nums">#{w.sortOrder}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setWinnerDraft(w)}
                                className="px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white border border-neutral-200 rounded-lg hover:border-neutral-400"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleDeleteWinner(w.id)}
                                aria-label={`Delete ${w.name}`}
                                className="p-2 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* REVIEWS TAB */}
              {activeTab === 'reviews' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <form
                    onSubmit={handleSaveReview}
                    className="lg:col-span-5 bg-neutral-50/70 border border-neutral-200 rounded-xl p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-neutral-950">
                        {reviewDraft.id ? 'Edit Review' : 'Add Review'}
                      </h3>
                      {reviewDraft.id && (
                        <button
                          type="button"
                          onClick={() => setReviewDraft(EMPTY_REVIEW)}
                          className="text-xs font-medium text-neutral-600 hover:text-neutral-950 underline"
                        >
                          Cancel edit
                        </button>
                      )}
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Reviewer Name</label>
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.reviewNameMax}
                        value={reviewDraft.name}
                        onChange={(e) => setReviewDraft({ ...reviewDraft, name: e.target.value })}
                        placeholder="Jordan K."
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>City & State</label>
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.reviewCityMax}
                        value={reviewDraft.city}
                        onChange={(e) => setReviewDraft({ ...reviewDraft, city: e.target.value })}
                        placeholder="Houston, TX"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Comment</label>
                      <textarea
                        required
                        rows={3}
                        maxLength={BLUEPRINT_LIMITS.reviewCommentMax}
                        value={reviewDraft.comment}
                        onChange={(e) => setReviewDraft({ ...reviewDraft, comment: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 items-end">
                      <div>
                        <label className={LABEL_CLASS}>Rating (1–5)</label>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={reviewDraft.rating}
                          onChange={(e) => setReviewDraft({ ...reviewDraft, rating: Number(e.target.value) })}
                          className={`${INPUT_CLASS} font-['JetBrains_Mono',monospace] tabular-nums`}
                        />
                      </div>
                      <label className="flex items-center gap-2 pb-2 text-xs font-medium text-neutral-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reviewDraft.approved}
                          onChange={(e) => setReviewDraft({ ...reviewDraft, approved: e.target.checked })}
                          className="rounded border-neutral-300 accent-neutral-950"
                        />
                        <span>Approved / Live</span>
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full py-2.5 bg-neutral-950 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors disabled:opacity-50"
                    >
                      {reviewDraft.id ? 'Update Review' : 'Add Review'}
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={reviewQuery}
                          onChange={(e) => setReviewQuery(e.target.value)}
                          placeholder="Search reviews..."
                          className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950"
                        />
                      </div>
                      <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg shrink-0">
                        {(['all', 'approved', 'pending'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setReviewFilter(st)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                              reviewFilter === st
                                ? 'bg-white text-neutral-950 shadow-xs'
                                : 'text-neutral-600 hover:text-neutral-950'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredReviews.length === 0 ? (
                      <div className="border border-neutral-200 rounded-xl p-10 text-center space-y-2">
                        <p className="text-sm font-medium text-neutral-950">No reviews match this filter</p>
                        <p className="text-xs text-neutral-500">Reviews submitted by users appear here for approval.</p>
                      </div>
                    ) : (
                      <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-200 bg-white overflow-hidden">
                        {filteredReviews.map((rev) => (
                          <div key={rev.id} className="px-4 py-3.5 flex items-start justify-between gap-4 hover:bg-neutral-50/60">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 text-xs text-neutral-500">
                                <span className="text-sm font-semibold text-neutral-950">{rev.name}</span>
                                <span aria-hidden="true">·</span>
                                <span>{rev.city}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-['JetBrains_Mono',monospace] tabular-nums">{rev.rating}/5</span>
                                <span aria-hidden="true">·</span>
                                <span className={rev.approved ? 'text-neutral-700' : 'text-amber-700'}>
                                  {rev.approved ? 'Approved' : 'Pending'}
                                </span>
                              </div>
                              <p className="text-xs text-neutral-600 line-clamp-2">{rev.comment}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleToggleReviewApproved(rev)}
                                className="px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 whitespace-nowrap"
                              >
                                {rev.approved ? 'Unapprove' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setReviewDraft(rev)}
                                className="px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white border border-neutral-200 rounded-lg hover:border-neutral-400"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleDeleteReview(rev.id)}
                                aria-label={`Delete review by ${rev.name}`}
                                className="p-2 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* FAQS TAB */}
              {activeTab === 'faqs' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <form
                    onSubmit={handleSaveFaq}
                    className="lg:col-span-5 bg-neutral-50/70 border border-neutral-200 rounded-xl p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-neutral-950">
                        {faqDraft.id ? 'Edit FAQ' : 'Add FAQ'}
                      </h3>
                      {faqDraft.id && (
                        <button
                          type="button"
                          onClick={() => setFaqDraft(EMPTY_FAQ)}
                          className="text-xs font-medium text-neutral-600 hover:text-neutral-950 underline"
                        >
                          Cancel edit
                        </button>
                      )}
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Question</label>
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.faqQuestionMax}
                        value={faqDraft.question}
                        onChange={(e) => setFaqDraft({ ...faqDraft, question: e.target.value })}
                        placeholder="How long does verification take?"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Answer</label>
                      <textarea
                        required
                        rows={4}
                        maxLength={BLUEPRINT_LIMITS.faqAnswerMax}
                        value={faqDraft.answer}
                        onChange={(e) => setFaqDraft({ ...faqDraft, answer: e.target.value })}
                        placeholder="Clear explanation for visitors..."
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 items-end">
                      <div>
                        <label className={LABEL_CLASS}>Sort Order</label>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={faqDraft.sortOrder}
                          onChange={(e) => setFaqDraft({ ...faqDraft, sortOrder: Number(e.target.value) })}
                          className={`${INPUT_CLASS} font-['JetBrains_Mono',monospace] tabular-nums`}
                        />
                      </div>
                      <label className="flex items-center gap-2 pb-2 text-xs font-medium text-neutral-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={faqDraft.active}
                          onChange={(e) => setFaqDraft({ ...faqDraft, active: e.target.checked })}
                          className="rounded border-neutral-300 accent-neutral-950"
                        />
                        <span>Active</span>
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full py-2.5 bg-neutral-950 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors disabled:opacity-50"
                    >
                      {faqDraft.id ? 'Update FAQ' : 'Add FAQ'}
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-4">
                    <div className="relative">
                      <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={faqQuery}
                        onChange={(e) => setFaqQuery(e.target.value)}
                        placeholder="Search FAQs..."
                        className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-950"
                      />
                    </div>

                    {filteredFaqs.length === 0 ? (
                      <div className="border border-neutral-200 rounded-xl p-10 text-center space-y-2">
                        <p className="text-sm font-medium text-neutral-950">No FAQs found</p>
                        <p className="text-xs text-neutral-500">Add a new question and answer using the form.</p>
                      </div>
                    ) : (
                      <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-200 bg-white overflow-hidden">
                        {filteredFaqs.map((faq) => (
                          <div key={faq.id} className="px-4 py-3.5 flex items-start justify-between gap-4 hover:bg-neutral-50/60">
                            <div className="min-w-0 space-y-1">
                              <div className="text-sm font-semibold text-neutral-950">{faq.question}</div>
                              <p className="text-xs text-neutral-600 line-clamp-2">{faq.answer}</p>
                              <div className="text-xs text-neutral-400 flex items-center gap-2 font-['JetBrains_Mono',monospace] tabular-nums">
                                <span>#{faq.sortOrder}</span>
                                <span aria-hidden="true">·</span>
                                <span className={`font-sans ${faq.active ? 'text-neutral-600' : 'text-amber-700'}`}>
                                  {faq.active ? 'Visible' : 'Hidden'}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleToggleFaqActive(faq)}
                                aria-label={faq.active ? `Hide FAQ ${faq.question}` : `Show FAQ ${faq.question}`}
                                className="p-2 text-neutral-500 hover:text-neutral-950 rounded-lg hover:bg-neutral-100"
                              >
                                {faq.active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => setFaqDraft(faq)}
                                className="px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white border border-neutral-200 rounded-lg hover:border-neutral-400"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleDeleteFaq(faq.id)}
                                aria-label={`Delete FAQ ${faq.question}`}
                                className="p-2 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* DATABASE & ACCESS TAB */}
              {activeTab === 'settings' && (
                <div className="space-y-8 max-w-2xl">
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-neutral-950">Cloudflare D1 Synchronization</h3>
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      Writes your current site configuration, offers, winners, reviews, and FAQs directly into Cloudflare D1 (`87f3086d-0654-45d5-ac7d-6a248c9c3b98`).
                    </p>
                    <div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSeedAll}
                        className="px-4 py-2.5 bg-neutral-950 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800 inline-flex items-center gap-2 disabled:opacity-50"
                      >
                        <Database className="w-4 h-4" />
                        <span>Sync Snapshot to Cloudflare D1</span>
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleGrantAdmin} className="border-t border-neutral-200 pt-6 space-y-4">
                    <div className="flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-neutral-950" />
                      <h3 className="text-sm font-semibold text-neutral-950">Authorize Additional Admin</h3>
                    </div>
                    <p className="text-xs text-neutral-600">
                      Signed in as <span className="font-['JetBrains_Mono',monospace] font-medium text-neutral-950">{user?.email}</span>. Enter the email of an existing registered user to grant customization access.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="email"
                        required
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="user@example.com"
                        className={`${INPUT_CLASS} flex-1`}
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2 bg-neutral-950 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        Grant Access
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
