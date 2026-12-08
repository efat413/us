import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  Check,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Gift,
  HelpCircle,
  LayoutTemplate,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useCms, type OfferPreviewResult } from '../contexts/CmsContext';
import { PRESET_IMAGES } from '../data/defaultContent';
import { ImageUploadField } from './ImageUploadField';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_OFFER_CATEGORY,
  OFFER_CATEGORIES,
  RESERVED_ROOT_SEGMENTS,
  buildOfferSlugMaps,
  sanitizeOfferFaqs,
  slugifyOfferTitle,
  type FaqItem,
  type OfferFaqItem,
  type OfferItem,
  type SiteConfig,
} from '../types/cms';

export type AdminTab =
  | 'offers'
  | 'hero'
  | 'sections'
  | 'faqs'
  | 'settings';

interface AdminPanelDrawerProps {
  open: boolean;
  initialTab?: AdminTab;
  initialEditOfferId?: string | null;
  onOfferSaved?: (offer: OfferItem) => void;
  onClose: () => void;
}

const EMPTY_OFFER: OfferItem = {
  id: '',
  name: '',
  brand: '',
  url: 'https://',
  amount: '$100',
  color: '#002868',
  image: '',
  desc: '',
  claimed: '',
  badgeText: 'VERIFIED LISTING',
  buttonText: '',
  slug: '',
  seoTitle: '',
  category: DEFAULT_OFFER_CATEGORY,
  metaDescription: '',
  primaryKeyword: '',
  secondaryKeywords: '',
  h1Heading: '',
  seoIntro: '',
  detailedContent: '',
  offerDetails: '',
  details: '',
  eligibility: '',
  howItWorks: '',
  terms: '',
  faqs: [],
  verifiedSource: '',
  verificationSource: '',
  lastVerifiedAt: new Date().toISOString().slice(0, 10),
  lastVerifiedDate: new Date().toISOString().slice(0, 10),
  featuredImage: '',
  imageAlt: '',
  active: true,
  sortOrder: 11,
  replacementSlug: '',
};

const EMPTY_FAQ: FaqItem = {
  id: '',
  question: '',
  answer: '',
  active: true,
  sortOrder: 10,
};

const COLOR_SWATCHES = ['#002868', '#BF0A30', '#0F172A', '#1D4ED8', '#047857'];

const INPUT_CLASS =
  'w-full px-3.5 py-2 text-sm text-slate-950 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-[#002868] focus:ring-2 focus:ring-[#002868]/15 transition-colors';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-600 mb-1.5';

interface EditorSlideOverProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  submitLabel: string;
  saving: boolean;
  children: ReactNode;
}

function EditorSlideOver({
  open,
  title,
  subtitle,
  onClose,
  onSubmit,
  submitLabel,
  saving,
  children,
}: EditorSlideOverProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-60 flex justify-end">
      <div
        className="fixed inset-0 bg-[#001438]/35 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={onSubmit}
        className="relative z-10 w-full max-w-lg bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#002868] via-[#1D4ED8] to-[#BF0A30] shrink-0" />
        <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-50/90 to-white flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#002868] truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="p-1.5 text-slate-400 hover:text-[#BF0A30] rounded-lg hover:bg-red-50 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">{children}</div>

        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-950 rounded-lg hover:bg-slate-200/60 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-gradient-to-r from-[#002868] to-[#0B3B8C] hover:from-[#BF0A30] hover:to-[#990826] text-white text-xs font-bold rounded-lg shadow-sm transition-all disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {saving ? 'Saving...' : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminPanelDrawer({
  open,
  initialTab = 'offers',
  initialEditOfferId = null,
  onOfferSaved,
  onClose,
}: AdminPanelDrawerProps) {
  const {
    user,
    isAdmin,
    databaseMode,
    databaseConfigured,
    previewIsolated,
    isDatabaseSeeded,
    siteConfig,
    offers,
    faqs,
    refreshAll,
    checkDatabaseHealth,
    saveSiteConfig,
    publishSiteChanges,
    upsertOffer,
    generateOfferSeo,
    previewOffer,
    publishOffer,
    unpublishOffer,
    deleteOffer,
    upsertFaq,
    deleteFaq,
    seedDefaultsToDatabase,
    grantAdminRole,
    uploadMedia,
    logout,
  } = useCms();

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [saving, setSaving] = useState(false);
  const [syncChecking, setSyncChecking] = useState(false);
  const [dbHealthStatus, setDbHealthStatus] = useState<{
    ok: boolean;
    database: string;
    databaseConfigured: boolean;
    previewIsolated: boolean;
    error?: string;
    checkedAt: string;
  } | null>(null);
  const [generatingSeo, setGeneratingSeo] = useState(false);
  const [seoNotice, setSeoNotice] = useState<string | null>(null);
  const [showFaqJson, setShowFaqJson] = useState(false);
  const [faqJsonInput, setFaqJsonInput] = useState('[]');
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Search & Filters
  const [offerQuery, setOfferQuery] = useState('');
  const [offerFilter, setOfferFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [faqQuery, setFaqQuery] = useState('');

  // Draft SiteConfig
  const [configDraft, setConfigDraft] = useState<SiteConfig>(siteConfig);
  const [previewImgFailed, setPreviewImgFailed] = useState(false);
  const [sidebarLogoFailed, setSidebarLogoFailed] = useState(false);

  // Slide-over entity editors (open on demand so list stays clean & uncluttered)
  const [offerEditorOpen, setOfferEditorOpen] = useState(false);
  const [faqEditorOpen, setFaqEditorOpen] = useState(false);

  // Workflow Modals (Preview without Prod write & Delete Confirmation)
  const [previewModal, setPreviewModal] = useState<OfferPreviewResult | null>(null);
  const [confirmDeleteOffer, setConfirmDeleteOffer] = useState<{ id: string; name: string } | null>(
    null,
  );

  // Draft Entities
  const [offerDraft, setOfferDraft] = useState<OfferItem>(EMPTY_OFFER);
  const [faqDraft, setFaqDraft] = useState<FaqItem>(EMPTY_FAQ);

  // Grant admin form
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const wasOpenRef = useRef(false);
  const mainViewportRef = useRef<HTMLElement | null>(null);

  const closeAllEditors = () => {
    setOfferEditorOpen(false);
    setFaqEditorOpen(false);
    setPreviewModal(null);
    setConfirmDeleteOffer(null);
  };

  const loadOfferIntoDraft = (offer: OfferItem) => {
    const normalizedFaqs = sanitizeOfferFaqs(offer.faqs ?? []);
    const mergedVerificationSource = offer.verificationSource ?? offer.verifiedSource ?? '';
    const mergedLastVerifiedDate = offer.lastVerifiedDate ?? offer.lastVerifiedAt ?? '';
    const mergedDetailedContent = offer.detailedContent ?? offer.details ?? '';
    setOfferDraft({
      ...EMPTY_OFFER,
      ...offer,
      seoTitle: offer.seoTitle ?? '',
      primaryKeyword: offer.primaryKeyword ?? '',
      secondaryKeywords: offer.secondaryKeywords ?? '',
      h1Heading: offer.h1Heading ?? '',
      seoIntro: offer.seoIntro ?? '',
      detailedContent: mergedDetailedContent,
      offerDetails: offer.offerDetails ?? '',
      details: offer.details ?? mergedDetailedContent.slice(0, BLUEPRINT_LIMITS.offerDetailsMax),
      faqs: normalizedFaqs,
      verificationSource: mergedVerificationSource,
      verifiedSource: mergedVerificationSource,
      lastVerifiedDate: mergedLastVerifiedDate,
      lastVerifiedAt: mergedLastVerifiedDate,
      featuredImage: offer.featuredImage ?? offer.image ?? '',
      imageAlt: offer.imageAlt ?? '',
      replacementSlug: offer.replacementSlug ?? '',
    });
    setFaqJsonInput(JSON.stringify(normalizedFaqs, null, 2));
    setSeoNotice(null);
    setShowFaqJson(false);
  };

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!open) return;

    if (justOpened) {
      setActiveTab(initialTab);
      setConfigDraft(siteConfig);
      setStatusBanner(null);
      closeAllEditors();
      if (initialEditOfferId) {
        const match = offers.find((o) => o.id === initialEditOfferId);
        if (match) {
          loadOfferIntoDraft(match);
          setOfferEditorOpen(true);
        }
      }
    }
  }, [open, initialTab, initialEditOfferId, siteConfig, offers]);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    closeAllEditors();
    if (initialEditOfferId) {
      const match = offers.find((o) => o.id === initialEditOfferId);
      if (match) {
        loadOfferIntoDraft(match);
        setOfferEditorOpen(true);
      }
    }
    // Only respond to explicit external tab/offer selection changes while open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab, initialEditOfferId]);

  useEffect(() => {
    setPreviewImgFailed(false);
  }, [offerDraft.image, offerDraft.featuredImage]);

  useEffect(() => {
    setSidebarLogoFailed(false);
  }, [siteConfig.logoUrl]);

  useEffect(() => {
    if (!open || !isAdmin || activeTab !== 'settings') return;
    let active = true;
    void checkDatabaseHealth().then((res) => {
      if (!active) return;
      setDbHealthStatus({ ...res, checkedAt: new Date().toLocaleTimeString() });
    });
    return () => {
      active = false;
    };
  }, [open, isAdmin, activeTab, checkDatabaseHealth]);

  useEffect(() => {
    if (!open || !isAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (offerEditorOpen || faqEditorOpen) {
        closeAllEditors();
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isAdmin, offerEditorOpen, faqEditorOpen, onClose]);

  const offerCounts = useMemo(() => {
    const active = offers.filter((o) => o.active).length;
    return { all: offers.length, active, hidden: offers.length - active };
  }, [offers]);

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

  const handleSelectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    closeAllEditors();
  };

  const openNewOffer = () => {
    setActiveTab('offers');
    loadOfferIntoDraft({ ...EMPTY_OFFER, sortOrder: offers.length + 1 });
    setOfferEditorOpen(true);
    mainViewportRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditOffer = (offer: OfferItem) => {
    setActiveTab('offers');
    loadOfferIntoDraft(offer);
    setOfferEditorOpen(true);
    mainViewportRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openNewFaq = () => {
    setFaqDraft({ ...EMPTY_FAQ, sortOrder: faqs.length + 1 });
    setFaqEditorOpen(true);
  };

  const openEditFaq = (faq: FaqItem) => {
    setFaqDraft(faq);
    setFaqEditorOpen(true);
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      const saved = await saveSiteConfig(configDraft);
      setConfigDraft(saved);
      notify(
        'ok',
        previewIsolated
          ? 'Site copy saved to Preview database. Click "Publish Site to Prod" when ready to go live.'
          : `Site copy saved directly to ${databaseMode === 'cloudflare-d1' ? 'Cloudflare D1' : 'database'} and synced live.`,
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save site settings.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishSite = async () => {
    setSaving(true);
    setStatusBanner(null);
    try {
      const published = await publishSiteChanges();
      setConfigDraft(published);
      notify('ok', 'Brand copy, media, FAQs, winners, and reviews synced to Production.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to publish site changes.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewOffer = async (targetOffer: OfferItem) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      const result = await previewOffer(targetOffer);
      setPreviewModal(result);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to render offer preview.');
    } finally {
      setSaving(false);
    }
  };

  const handleAutoGenerateSeo = async () => {
    if (!offerDraft.name.trim() && !offerDraft.brand.trim()) {
      notify('err', 'Enter at least an Offer Title or Brand Name before generating SEO.');
      return;
    }
    setGeneratingSeo(true);
    setStatusBanner(null);
    setSeoNotice(null);
    try {
      const res = await generateOfferSeo(offerDraft);
      const s = res.suggestion;
      const nextFaqs = sanitizeOfferFaqs(s.faqs ?? []);
      setOfferDraft((prev) => ({
        ...prev,
        slug: s.slug || prev.slug,
        seoTitle: s.seoTitle || prev.seoTitle,
        metaDescription: s.metaDescription || prev.metaDescription,
        primaryKeyword: s.primaryKeyword || prev.primaryKeyword,
        secondaryKeywords: s.secondaryKeywords || prev.secondaryKeywords,
        h1Heading: s.h1Heading || prev.h1Heading,
        seoIntro: s.seoIntro || prev.seoIntro,
        offerDetails: s.offerDetails || prev.offerDetails,
        detailedContent: s.detailedContent || prev.detailedContent,
        details: (s.detailedContent || prev.details || '').slice(
          0,
          BLUEPRINT_LIMITS.offerDetailsMax,
        ),
        eligibility: s.eligibility || prev.eligibility,
        howItWorks: s.howItWorks || prev.howItWorks,
        terms: s.terms || prev.terms,
        faqs: nextFaqs.length > 0 ? nextFaqs : prev.faqs,
        imageAlt: s.imageAlt || prev.imageAlt,
      }));
      if (nextFaqs.length > 0) {
        setFaqJsonInput(JSON.stringify(nextFaqs, null, 2));
      }
      setSeoNotice(
        'Suggested SEO copy populated into editable draft fields only (never auto-published). Review all claims and click "Save Draft" when ready.',
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to generate SEO suggestions.');
    } finally {
      setGeneratingSeo(false);
    }
  };

  const updateOfferFaqs = (nextFaqs: OfferFaqItem[]) => {
    setOfferDraft((prev) => ({ ...prev, faqs: nextFaqs }));
    setFaqJsonInput(JSON.stringify(nextFaqs, null, 2));
  };

  const handleSaveOffer = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      const savedDraft = await upsertOffer(offerDraft);
      loadOfferIntoDraft(savedDraft);
      onOfferSaved?.(savedDraft);
      notify(
        'ok',
        previewIsolated
          ? `Draft "${savedDraft.name}" saved to Preview D1 only (Production unchanged).`
          : `Draft "${savedDraft.name}" saved to ${databaseMode === 'cloudflare-d1' ? 'Cloudflare D1' : 'database'}. Click "Publish to Prod" to show it live.`,
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save offer draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishOffer = async (targetOffer: OfferItem, fromEditor = false) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      const savedDraft = fromEditor || !targetOffer.id ? await upsertOffer(targetOffer) : targetOffer;
      const published = await publishOffer(savedDraft.id);
      if (fromEditor) {
        setOfferDraft(published);
        setOfferEditorOpen(false);
      }
      onOfferSaved?.(published);
      notify('ok', `"${published.name}" published live to ${databaseMode === 'cloudflare-d1' ? 'Cloudflare D1' : 'Production'} & sitemap.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to publish offer to Production.');
    } finally {
      setSaving(false);
    }
  };

  const handleUnpublishOffer = async (targetOffer: OfferItem, fromEditor = false) => {
    if (!targetOffer.id) return;
    setSaving(true);
    setStatusBanner(null);
    try {
      const updated = await unpublishOffer(targetOffer.id);
      if (fromEditor && updated) {
        setOfferDraft(updated);
      }
      notify('ok', `"${targetOffer.name}" unpublished and removed from Production visibility & sitemap.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to unpublish offer.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteOffer = async () => {
    if (!confirmDeleteOffer) return;
    const { id, name } = confirmDeleteOffer;
    setSaving(true);
    setStatusBanner(null);
    try {
      await deleteOffer(id);
      if (offerDraft.id === id) {
        setOfferDraft(EMPTY_OFFER);
        setOfferEditorOpen(false);
      }
      setConfirmDeleteOffer(null);
      notify('ok', `"${name}" permanently deleted.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete offer.');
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
      setFaqEditorOpen(false);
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
      if (faqDraft.id === id) {
        setFaqDraft(EMPTY_FAQ);
        setFaqEditorOpen(false);
      }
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
      notify(
        'ok',
        `All current content synced to ${databaseMode === 'cloudflare-d1' ? 'Cloudflare D1' : 'local database'}.`,
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to sync content.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestAndSyncD1 = async () => {
    setSyncChecking(true);
    setStatusBanner(null);
    try {
      const health = await checkDatabaseHealth();
      setDbHealthStatus({ ...health, checkedAt: new Date().toLocaleTimeString() });
      await refreshAll();
      if (health.ok) {
        notify(
          'ok',
          health.database === 'cloudflare-d1'
            ? 'Cloudflare D1 connection verified and all site data refreshed.'
            : 'Local SQLite verified and refreshed. Add CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, and CLOUDFLARE_D1_DATABASE_ID in Secrets to sync with Cloudflare D1.',
        );
      } else {
        notify('err', health.error || 'Database connectivity check failed.');
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to verify database sync.');
    } finally {
      setSyncChecking(false);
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
      group: 'Catalog',
      items: [
        { id: 'offers', label: 'Offers', count: offers.length, icon: Gift },
        { id: 'faqs', label: 'FAQs', count: faqs.length, icon: HelpCircle },
      ],
    },
    {
      group: 'Appearance & Trust',
      items: [
        { id: 'hero', label: 'Hero & Brand', icon: LayoutTemplate },
        { id: 'sections', label: 'Trust, Editorial & Legal', icon: FileText },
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
    offers: 'Manage verified reward cards, SEO metadata, eligibility, and terms.',
    hero: 'Customize your wordmark, favicon, hero copy, and banner media.',
    sections: 'Update About Us, Editorial Policy, Contact desk, FAQs heading, and legal pages.',
    faqs: 'Maintain questions and answers shown to visitors and FAQPage schema.',
    settings: 'Synchronize snapshots to Cloudflare D1 and authorize team admins.',
  };

  const renderPrimaryAction = () => {
    if (activeTab === 'offers') {
      if (offerEditorOpen) {
        return (
          <button
            type="button"
            onClick={() => setOfferEditorOpen(false)}
            className="px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:border-[#002868] hover:text-[#002868] text-xs font-bold rounded-lg shadow-xs transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Offers</span>
          </button>
        );
      }
      return (
        <button
          type="button"
          onClick={openNewOffer}
          className="px-4 py-2 bg-gradient-to-r from-[#002868] to-[#0E3F91] hover:from-[#BF0A30] hover:to-[#990826] text-white text-xs font-bold rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Offer</span>
        </button>
      );
    }
    if (activeTab === 'faqs') {
      return (
        <button
          type="button"
          onClick={openNewFaq}
          className="px-4 py-2 bg-gradient-to-r from-[#002868] to-[#0E3F91] hover:from-[#BF0A30] hover:to-[#990826] text-white text-xs font-bold rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New FAQ</span>
        </button>
      );
    }
    return null;
  };

  const userInitial = (user?.displayName || user?.email || 'A').charAt(0).toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 bg-[#F8FAFC] text-slate-900 flex flex-col font-['Plus_Jakarta_Sans',sans-serif]"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Dashboard"
    >
      {/* Top Brand Accent Strip */}
      <div className="h-1 w-full bg-gradient-to-r from-[#002868] via-[#1D4ED8] to-[#BF0A30] shrink-0" />

      {/* Main Layout */}
      <div className="flex-1 flex min-h-0">
        {/* Royal Navy Brand Sidebar */}
        <aside className="hidden md:flex md:w-64 shrink-0 flex-col justify-between bg-gradient-to-b from-[#002868] via-[#001D4E] to-[#001233] text-white border-r border-[#00163B]">
          <div className="flex flex-col min-h-0">
            {/* Brand Lockup */}
            <div className="px-4 py-4 border-b border-white/10 flex items-center gap-3">
              {siteConfig.logoUrl && !sidebarLogoFailed ? (
                <img
                  src={siteConfig.logoUrl}
                  alt={siteConfig.brandName}
                  onError={() => setSidebarLogoFailed(true)}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-cover bg-white shadow-md shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#BF0A30] to-[#8C0622] text-white flex items-center justify-center shadow-md shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-extrabold tracking-tight text-white truncate">
                  {siteConfig.brandName || 'Reward Radar US'}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-200/75 truncate">
                  Admin Studio
                </div>
              </div>
            </div>

            {/* Sidebar Navigation */}
            <nav className="p-3.5 space-y-6 overflow-y-auto" aria-label="Admin sections">
              {navGroups.map((group) => (
                <div key={group.group} className="space-y-1.5">
                  <div className="px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-blue-200/55">
                    {group.group}
                  </div>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectTab(item.id)}
                          className={`w-full px-3 py-2 rounded-lg text-[13px] flex items-center justify-between gap-2 transition-all whitespace-nowrap ${
                            active
                              ? 'bg-white text-[#002868] font-bold shadow-md shadow-black/15'
                              : 'text-blue-100/80 font-medium hover:text-white hover:bg-white/10'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active ? 'text-[#BF0A30]' : 'text-blue-200/75'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.count !== undefined && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[11px] font-['JetBrains_Mono',monospace] tabular-nums ${
                                active
                                  ? 'bg-[#002868]/10 text-[#002868] font-semibold'
                                  : 'bg-white/10 text-blue-100/80'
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
          </div>

          {/* Account Footer */}
          <div className="p-3.5 border-t border-white/10 bg-black/15 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#BF0A30] to-[#8C0622] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {user?.displayName || 'Site Owner'}
              </div>
              <div className="text-[11px] text-blue-200/70 truncate">{user?.email}</div>
            </div>
          </div>
        </aside>

        {/* Right Workspace Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Top Bar */}
          <header className="h-14 px-4 sm:px-6 lg:px-8 border-b border-slate-200/80 bg-white flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#002868] transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Live Site</span>
              </button>
              <span className="text-slate-300 text-xs" aria-hidden="true">
                /
              </span>
              {activeTab === 'offers' && offerEditorOpen ? (
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setOfferEditorOpen(false)}
                    className="text-xs font-semibold text-slate-500 hover:text-[#002868] transition-colors truncate"
                  >
                    {currentMeta.label}
                  </button>
                  <span className="text-slate-300 text-xs" aria-hidden="true">
                    /
                  </span>
                  <span className="text-sm font-bold text-[#002868] truncate">
                    {offerDraft.id ? offerDraft.name || 'Edit Offer' : 'New Offer'}
                  </span>
                </div>
              ) : (
                <span className="text-sm font-bold text-[#002868] truncate">
                  {currentMeta.label}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void logout().then(onClose)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 border border-slate-200 hover:text-[#BF0A30] hover:border-red-200 hover:bg-red-50/40 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-bold text-white bg-[#002868] hover:bg-[#BF0A30] rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                Done
              </button>
            </div>
          </header>

          {/* Mobile Navigation Strip */}
          <div className="md:hidden px-4 border-b border-slate-200/80 bg-[#002868] text-white overflow-x-auto shrink-0">
            <div className="flex items-center gap-2 py-2 min-w-max">
              {allTabs.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#002868]'
                        : 'text-blue-100/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Scrollable Content Viewport */}
          <main ref={mainViewportRef} className="flex-1 overflow-y-auto">
            <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-10 py-7 space-y-6">
              {/* Section Banner Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                    {activeTab === 'offers' && offerEditorOpen
                      ? offerDraft.id
                        ? 'Edit Offer'
                        : 'New Offer'
                      : currentMeta.label}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500">
                    {activeTab === 'offers' && offerEditorOpen
                      ? offerDraft.id
                        ? `Editing ${offerDraft.name || 'offer'} — full workspace view`
                        : 'Add a verified reward listing to your catalog'
                      : sectionSubtitle[activeTab]}
                  </p>
                </div>
                {renderPrimaryAction()}
              </div>

              {!isDatabaseSeeded && (
                <div className="px-4 py-3 rounded-xl border border-blue-200/80 bg-gradient-to-r from-blue-50/90 to-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs text-[#002868] font-medium">
                    <Sparkles className="w-4 h-4 text-[#BF0A30] shrink-0" />
                    <span>
                      Starter catalog loaded. Sync this snapshot to your database when ready.
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSeedAll}
                    className="px-3.5 py-1.5 bg-[#002868] text-white hover:bg-[#BF0A30] text-xs font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto disabled:opacity-50"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>Sync to Database</span>
                  </button>
                </div>
              )}

              {statusBanner && (
                <div
                  className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 border shadow-xs ${
                    statusBanner.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-[#BF0A30]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {statusBanner.type === 'ok' && (
                      <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                    )}
                    <span>{statusBanner.text}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setStatusBanner(null)}
                    aria-label="Dismiss notification"
                    className="opacity-65 hover:opacity-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* INLINE FULL-WORKSPACE OFFER EDITOR */}
              {activeTab === 'offers' && offerEditorOpen && (
                <form onSubmit={handleSaveOffer} className="space-y-6">
                  {/* Live Preview Strip */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-blue-200/70 bg-gradient-to-r from-blue-50/70 via-white to-red-50/40 shadow-xs">
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className="w-14 h-14 rounded-xl overflow-hidden shrink-0 flex items-center justify-center text-white text-xs font-bold shadow-xs"
                        style={{
                          background: `linear-gradient(135deg, ${
                            BLUEPRINT_LIMITS.hexColorRegex.test(offerDraft.color)
                              ? offerDraft.color
                              : '#002868'
                          } 0%, #0F172A 100%)`,
                        }}
                      >
                        {(offerDraft.featuredImage || offerDraft.image) && !previewImgFailed ? (
                          <img
                            src={offerDraft.featuredImage || offerDraft.image}
                            alt={offerDraft.imageAlt || offerDraft.name || 'Offer preview'}
                            referrerPolicy="no-referrer"
                            onError={() => setPreviewImgFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{offerDraft.amount || '$100'}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-extrabold text-slate-900 truncate">
                            {offerDraft.name || 'Offer Title'}
                          </span>
                          {offerDraft.badgeText && (
                            <span className="px-2 py-0.5 rounded bg-red-50 text-[#BF0A30] text-[10px] font-bold uppercase tracking-wider shrink-0">
                              {offerDraft.badgeText}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                              offerDraft.active
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {offerDraft.active ? 'Active' : 'Hidden'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-['JetBrains_Mono',monospace] tabular-nums truncate mt-1">
                          <span className="font-sans font-semibold text-[#002868]">
                            {offerDraft.brand || 'Brand'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{offerDraft.amount || '$100'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">
                            {offerDraft.category || DEFAULT_OFFER_CATEGORY}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={saving || generatingSeo}
                        onClick={() => void handleAutoGenerateSeo()}
                        className="px-3.5 py-2 text-xs font-bold text-[#002868] bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#BF0A30]" />
                        <span>{generatingSeo ? 'Generating SEO...' : 'Auto-Generate SEO'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving || generatingSeo}
                        onClick={() => void handlePreviewOffer(offerDraft)}
                        className="px-3.5 py-2 text-xs font-bold text-[#002868] bg-white border border-slate-200 hover:border-[#002868] rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="submit"
                        disabled={saving || generatingSeo}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs transition-all disabled:opacity-50 whitespace-nowrap"
                      >
                        {saving ? 'Saving...' : 'Save Draft'}
                      </button>
                      <button
                        type="button"
                        disabled={saving || generatingSeo}
                        onClick={() => void handlePublishOffer(offerDraft, true)}
                        className="px-4 py-2 bg-gradient-to-r from-[#002868] to-[#0B3B8C] hover:from-[#BF0A30] hover:to-[#990826] text-white text-xs font-bold rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Rocket className="w-3.5 h-3.5" />
                        <span>Publish to Prod</span>
                      </button>
                      {offerDraft.id &&
                        (offerDraft.publishedInProd || offerDraft.workflowStatus === 'published') && (
                          <button
                            type="button"
                            disabled={saving || generatingSeo}
                            onClick={() => void handleUnpublishOffer(offerDraft, true)}
                            className="px-3.5 py-2 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Unpublish</span>
                          </button>
                        )}
                    </div>
                  </div>

                  {seoNotice && (
                    <div className="px-4 py-3 rounded-xl bg-blue-50 border border-blue-200 text-xs font-semibold text-[#002868] flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#BF0A30] shrink-0" />
                        <span>{seoNotice}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSeoNotice(null)}
                        aria-label="Dismiss SEO suggestion notice"
                        className="text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Card 1: Basic Info & URLs */}
                  <section className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-5">
                    <div className="pb-3 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-[#002868]">Core Offer Details &amp; Links</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Primary title, reward amount, category, custom slug, and action button label.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                        <label className={LABEL_CLASS}>Category</label>
                        <select
                          value={offerDraft.category || DEFAULT_OFFER_CATEGORY}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, category: e.target.value })
                          }
                          className={INPUT_CLASS}
                        >
                          {OFFER_CATEGORIES.map((cat) => (
                            <option key={cat.slug} value={cat.label}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Badge Label</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerBadgeMax}
                          value={offerDraft.badgeText}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, badgeText: e.target.value })
                          }
                          placeholder="VERIFIED LISTING"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                        <label className={LABEL_CLASS}>Action Button Text (optional)</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerButtonTextMax}
                          value={offerDraft.buttonText ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, buttonText: e.target.value })
                          }
                          placeholder="CLAIM REWARD (leave blank for default)"
                          className={INPUT_CLASS}
                        />
                        <p className="text-[11px] text-slate-400 mt-1">
                          Customizes the action button label on offer cards and the detail page.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Custom URL Slug (optional)</label>
                      <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 overflow-hidden focus-within:border-[#002868] focus-within:ring-2 focus-within:ring-[#002868]/15">
                        <span className="px-3 py-2 text-xs font-['JetBrains_Mono',monospace] text-slate-500 border-r border-slate-200 select-none shrink-0">
                          /
                        </span>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerSlugMax}
                          value={offerDraft.slug ?? ''}
                          onChange={(e) => setOfferDraft({ ...offerDraft, slug: e.target.value })}
                          placeholder={slugifyOfferTitle(offerDraft.name) || 'auto-from-title'}
                          className="w-full px-3 py-2 text-sm font-['JetBrains_Mono',monospace] text-slate-950 bg-white placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>
                      {(() => {
                        const baseSlug =
                          slugifyOfferTitle(offerDraft.slug ?? '') ||
                          slugifyOfferTitle(offerDraft.name) ||
                          'offer-slug';
                        const draftId = offerDraft.id || '__new_offer_preview__';
                        const simulatedList = [
                          ...offers.filter((o) => o.id !== draftId),
                          { ...offerDraft, id: draftId },
                        ].sort((a, b) => a.sortOrder - b.sortOrder);
                        const { offerSlugById } = buildOfferSlugMaps(simulatedList);
                        const finalPreviewSlug = offerSlugById.get(draftId) || baseSlug;
                        const reserved = RESERVED_ROOT_SEGMENTS.has(baseSlug);
                        const collided = !reserved && finalPreviewSlug !== baseSlug;
                        return (
                          <p className="text-[11px] text-slate-500 mt-1 break-all">
                            Page URL:{' '}
                            <span className="font-['JetBrains_Mono',monospace] text-[#002868]">
                              {typeof window !== 'undefined' ? window.location.origin : ''}/
                              {finalPreviewSlug}
                            </span>
                            {reserved ? (
                              <span className="text-amber-700 font-medium">
                                {' '}
                                (adjusted because this word is reserved)
                              </span>
                            ) : collided ? (
                              <span className="text-amber-700 font-medium">
                                {' '}
                                (adjusted to avoid duplicating another offer&apos;s URL)
                              </span>
                            ) : null}
                          </p>
                        );
                      })()}
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>
                        Expired Replacement Slug (optional — 301 target if unpublished/expired)
                      </label>
                      <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 overflow-hidden focus-within:border-[#002868] focus-within:ring-2 focus-within:ring-[#002868]/15">
                        <span className="px-3 py-2 text-xs font-['JetBrains_Mono',monospace] text-slate-500 border-r border-slate-200 select-none shrink-0">
                          /
                        </span>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerSlugMax}
                          value={offerDraft.replacementSlug ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, replacementSlug: e.target.value })
                          }
                          placeholder="active-replacement-offer-slug (leave blank for HTTP 410 Gone)"
                          className="w-full px-3 py-2 text-sm font-['JetBrains_Mono',monospace] text-slate-950 bg-white placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Card Summary Description</label>
                      <textarea
                        required
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.offerDescMax}
                        value={offerDraft.desc}
                        onChange={(e) => setOfferDraft({ ...offerDraft, desc: e.target.value })}
                        placeholder="Short summary shown on offer cards..."
                        className={INPUT_CLASS}
                      />
                    </div>
                  </section>

                  {/* Card 2: Granular Offer SEO, Structured Content & Editorial Verification */}
                  <section className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-5">
                    <div className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-bold text-[#002868]">
                          Granular Offer SEO &amp; Editorial Verification
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Grounded SEO title, meta description, keywords, H1, structured sections, FAQs, and source verification.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saving || generatingSeo}
                        onClick={() => void handleAutoGenerateSeo()}
                        className="px-3.5 py-1.5 text-xs font-bold text-[#002868] bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto disabled:opacity-50 whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#BF0A30]" />
                        <span>{generatingSeo ? 'Generating...' : 'Auto-Generate SEO'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-semibold text-slate-600">
                            SEO Title (target 50–62 chars)
                          </label>
                          <span
                            className={`text-[11px] font-['JetBrains_Mono',monospace] tabular-nums ${
                              (offerDraft.seoTitle || '').length > 0 &&
                              (offerDraft.seoTitle || '').length <= 62
                                ? 'text-emerald-600 font-bold'
                                : 'text-slate-400'
                            }`}
                          >
                            {(offerDraft.seoTitle || '').length}/{BLUEPRINT_LIMITS.offerSeoTitleMax}
                          </span>
                        </div>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerSeoTitleMax}
                          value={offerDraft.seoTitle ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, seoTitle: e.target.value })
                          }
                          placeholder="CashApp $850 Gift – Verified US Offer | Reward Radar US"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>On-Page H1 Heading</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerH1HeadingMax}
                          value={offerDraft.h1Heading ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, h1Heading: e.target.value })
                          }
                          placeholder={offerDraft.name || 'Defaults to Offer Title if blank'}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-600">
                          SEO Meta Description (150–160 chars)
                        </label>
                        <span
                          className={`text-[11px] font-['JetBrains_Mono',monospace] tabular-nums ${
                            (offerDraft.metaDescription || '').length >= 150 &&
                            (offerDraft.metaDescription || '').length <= 160
                              ? 'text-emerald-600 font-bold'
                              : 'text-slate-400'
                          }`}
                        >
                          {(offerDraft.metaDescription || '').length}/160
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.offerMetaDescMax}
                        value={offerDraft.metaDescription ?? ''}
                        onChange={(e) =>
                          setOfferDraft({ ...offerDraft, metaDescription: e.target.value })
                        }
                        placeholder="Unique 150–160 character description for Google search results..."
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Primary Keyword</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerPrimaryKeywordMax}
                          value={offerDraft.primaryKeyword ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, primaryKeyword: e.target.value })
                          }
                          placeholder="e.g. cashapp $850 reward us"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Secondary Keywords (comma-separated)</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerSecondaryKeywordsMax}
                          value={offerDraft.secondaryKeywords ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, secondaryKeywords: e.target.value })
                          }
                          placeholder="us cash reward offer, verified partner reward, us eligibility"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>SEO Page Intro</label>
                      <textarea
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.offerSeoIntroMax}
                        value={offerDraft.seoIntro ?? ''}
                        onChange={(e) =>
                          setOfferDraft({ ...offerDraft, seoIntro: e.target.value })
                        }
                        placeholder="Clear introductory paragraph under the H1 heading (falls back to summary if blank)..."
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Offer Details</label>
                        <textarea
                          rows={4}
                          maxLength={BLUEPRINT_LIMITS.offerDetailsMax}
                          value={offerDraft.offerDetails ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, offerDetails: e.target.value })
                          }
                          placeholder="Key offer highlights, payout structure, and sponsor mechanics..."
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Detailed Content</label>
                        <textarea
                          rows={4}
                          maxLength={BLUEPRINT_LIMITS.offerDetailedContentMax}
                          value={offerDraft.detailedContent ?? offerDraft.details ?? ''}
                          onChange={(e) =>
                            setOfferDraft({
                              ...offerDraft,
                              detailedContent: e.target.value,
                              details: e.target.value.slice(0, BLUEPRINT_LIMITS.offerDetailsMax),
                            })
                          }
                          placeholder="Comprehensive editorial explanation shown in the Detailed Overview section..."
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Eligibility Rules</label>
                        <textarea
                          rows={3}
                          maxLength={BLUEPRINT_LIMITS.offerEligibilityMax}
                          value={offerDraft.eligibility ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, eligibility: e.target.value })
                          }
                          placeholder="Legal residents of the US aged 18+..."
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>How It Works (one step per line)</label>
                        <textarea
                          rows={3}
                          maxLength={BLUEPRINT_LIMITS.offerHowItWorksMax}
                          value={offerDraft.howItWorks ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, howItWorks: e.target.value })
                          }
                          placeholder={
                            'Visit the official portal.\nComplete verification.\nReceive confirmation.'
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Offer Terms &amp; Disclosures</label>
                      <textarea
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.offerTermsMax}
                        value={offerDraft.terms ?? ''}
                        onChange={(e) => setOfferDraft({ ...offerDraft, terms: e.target.value })}
                        placeholder="Limit one per household. Independent directory disclosure..."
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Verification Source</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.offerSourceMax}
                          value={offerDraft.verificationSource ?? offerDraft.verifiedSource ?? ''}
                          onChange={(e) =>
                            setOfferDraft({
                              ...offerDraft,
                              verificationSource: e.target.value,
                              verifiedSource: e.target.value,
                            })
                          }
                          placeholder="Official Partner Portal"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Last Verified Date</label>
                        <input
                          type="date"
                          maxLength={BLUEPRINT_LIMITS.offerVerifiedAtMax}
                          value={offerDraft.lastVerifiedDate ?? offerDraft.lastVerifiedAt ?? ''}
                          onChange={(e) =>
                            setOfferDraft({
                              ...offerDraft,
                              lastVerifiedDate: e.target.value,
                              lastVerifiedAt: e.target.value,
                            })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    {/* Per-Offer FAQs (JSON-backed) */}
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#002868]">
                            Offer-Specific FAQs (JSON)
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Rendered on the offer detail page and FAQPage schema (up to {BLUEPRINT_LIMITS.offerFaqMaxItems} items).
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowFaqJson((v) => !v);
                              setFaqJsonInput(JSON.stringify(offerDraft.faqs ?? [], null, 2));
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md"
                          >
                            {showFaqJson ? 'Visual Editor' : 'Edit JSON'}
                          </button>
                          {(offerDraft.faqs?.length ?? 0) < BLUEPRINT_LIMITS.offerFaqMaxItems && (
                            <button
                              type="button"
                              onClick={() =>
                                updateOfferFaqs([
                                  ...(offerDraft.faqs ?? []),
                                  { question: '', answer: '' },
                                ])
                              }
                              className="px-2.5 py-1 text-[11px] font-bold text-[#002868] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" /> Add FAQ
                            </button>
                          )}
                        </div>
                      </div>

                      {showFaqJson ? (
                        <div className="space-y-1.5">
                          <textarea
                            rows={6}
                            value={faqJsonInput}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setFaqJsonInput(nextVal);
                              try {
                                const parsed = JSON.parse(nextVal);
                                if (Array.isArray(parsed)) {
                                  setOfferDraft((prev) => ({
                                    ...prev,
                                    faqs: sanitizeOfferFaqs(parsed),
                                  }));
                                }
                              } catch {
                                // Keep raw input until valid JSON
                              }
                            }}
                            placeholder='[{"question":"...","answer":"..."}]'
                            className={`${INPUT_CLASS} font-['JetBrains_Mono',monospace] text-xs`}
                          />
                          <p className="text-[11px] text-slate-400">
                            JSON array of objects with <code>question</code> and <code>answer</code> strings.
                          </p>
                        </div>
                      ) : (offerDraft.faqs?.length ?? 0) === 0 ? (
                        <div className="text-xs text-slate-400 italic bg-slate-50 border border-dashed border-slate-200 rounded-lg px-3.5 py-3">
                          No offer-specific FAQs added yet. Click &quot;Add FAQ&quot; or &quot;Auto-Generate SEO&quot;.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {(offerDraft.faqs ?? []).map((item, idx) => (
                            <div
                              key={`offer-faq-row-${idx}`}
                              className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-slate-500 uppercase">
                                  FAQ #{idx + 1}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateOfferFaqs(
                                      (offerDraft.faqs ?? []).filter((_, i) => i !== idx),
                                    )
                                  }
                                  className="text-[11px] font-semibold text-[#BF0A30] hover:underline"
                                >
                                  Remove
                                </button>
                              </div>
                              <input
                                type="text"
                                maxLength={BLUEPRINT_LIMITS.offerFaqQuestionMax}
                                value={item.question}
                                onChange={(e) => {
                                  const next = [...(offerDraft.faqs ?? [])];
                                  next[idx] = { ...item, question: e.target.value };
                                  updateOfferFaqs(next);
                                }}
                                placeholder="Question..."
                                className={INPUT_CLASS}
                              />
                              <textarea
                                rows={2}
                                maxLength={BLUEPRINT_LIMITS.offerFaqAnswerMax}
                                value={item.answer}
                                onChange={(e) => {
                                  const next = [...(offerDraft.faqs ?? [])];
                                  next[idx] = { ...item, answer: e.target.value };
                                  updateOfferFaqs(next);
                                }}
                                placeholder="Concise grounded answer..."
                                className={INPUT_CLASS}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Card 3: Visuals, Styling & Visibility */}
                  <section className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-5">
                    <div className="pb-3 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-[#002868]">
                        Featured Visuals, Alt Text, Accent &amp; Visibility
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Upload card/featured images, set accessible image alt text, accent color, sort order, and status.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <ImageUploadField
                        label="Offer Card Image (blank uses gradient)"
                        value={offerDraft.image}
                        onChange={(nextUrl) =>
                          setOfferDraft((prev) => ({
                            ...prev,
                            image: nextUrl,
                            featuredImage:
                              !prev.featuredImage || prev.featuredImage === prev.image
                                ? nextUrl
                                : prev.featuredImage,
                          }))
                        }
                        onUpload={uploadMedia}
                        maxDimension={1200}
                        presets={PRESET_IMAGES}
                        emptyLabel="Card Style"
                        hidePreview
                        helperText="Upload banner image or pick a preset"
                      />
                      <ImageUploadField
                        label="Featured SEO Image (optional override)"
                        value={offerDraft.featuredImage ?? ''}
                        onChange={(nextUrl) =>
                          setOfferDraft({ ...offerDraft, featuredImage: nextUrl })
                        }
                        onUpload={uploadMedia}
                        maxDimension={1200}
                        presets={PRESET_IMAGES}
                        emptyLabel="Use Card Image"
                        hidePreview
                        helperText="Used for detail hero & OpenGraph social image"
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Image Alt Text (SEO &amp; Accessibility)</label>
                      <input
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.offerImageAltMax}
                        value={offerDraft.imageAlt ?? ''}
                        onChange={(e) =>
                          setOfferDraft({ ...offerDraft, imageAlt: e.target.value })
                        }
                        placeholder={`${offerDraft.name || 'Offer'} – ${offerDraft.brand || 'Brand'} ${offerDraft.amount || '$100'} verified US reward`}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="border-t border-slate-100 pt-4 grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
                      <div>
                        <label className={LABEL_CLASS}>Card Accent</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={
                              BLUEPRINT_LIMITS.hexColorRegex.test(offerDraft.color)
                                ? offerDraft.color
                                : '#002868'
                            }
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, color: e.target.value })
                            }
                            className="w-8 h-8 p-0.5 bg-white border border-slate-200 rounded-md cursor-pointer shrink-0"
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
                                    ? 'border-[#002868] scale-110 ring-2 ring-[#002868]/25'
                                    : 'border-slate-300'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 items-end">
                        <div>
                          <label className={LABEL_CLASS}>Sort Order</label>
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
                        <label className="flex items-center gap-2 pb-2 text-xs font-semibold text-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={offerDraft.active}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, active: e.target.checked })
                            }
                            className="rounded border-slate-300 accent-[#002868]"
                          />
                          <span>Active on Live Site</span>
                        </label>
                      </div>
                    </div>
                  </section>

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1 pb-4">
                    <button
                      type="button"
                      onClick={() => setOfferEditorOpen(false)}
                      className="px-4 py-2.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:text-slate-950 rounded-lg transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handlePreviewOffer(offerDraft)}
                      className="px-4 py-2.5 text-xs font-bold text-[#002868] bg-white border border-slate-200 hover:border-[#002868] rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs transition-all disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Draft'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handlePublishOffer(offerDraft, true)}
                      className="px-6 py-2.5 bg-gradient-to-r from-[#002868] to-[#0B3B8C] hover:from-[#BF0A30] hover:to-[#990826] text-white text-xs font-bold rounded-lg shadow-sm inline-flex items-center gap-1.5 transition-all disabled:opacity-50"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      <span>Publish to Prod</span>
                    </button>
                  </div>
                </form>
              )}

              {/* OFFERS LIST */}
              {activeTab === 'offers' && !offerEditorOpen && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={offerQuery}
                        onChange={(e) => setOfferQuery(e.target.value)}
                        placeholder="Search offers..."
                        className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#002868] focus:ring-2 focus:ring-[#002868]/10"
                      />
                    </div>
                    <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
                      {(['all', 'active', 'hidden'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setOfferFilter(status)}
                          className={`px-3 py-1 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                            offerFilter === status
                              ? 'bg-white text-[#002868] shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span>{status}</span>
                          <span className="text-[11px] font-['JetBrains_Mono',monospace] tabular-nums opacity-70">
                            {offerCounts[status]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredOffers.length === 0 ? (
                    <div className="bg-white border border-slate-200/80 rounded-xl py-12 px-6 text-center space-y-3 shadow-xs">
                      <p className="text-sm font-bold text-slate-900">No offers found</p>
                      <p className="text-xs text-slate-500">
                        {offerQuery || offerFilter !== 'all'
                          ? 'Try clearing your search or status filter.'
                          : 'Create your first reward offer to display it on the site.'}
                      </p>
                      <div className="pt-1 flex items-center justify-center gap-2">
                        {(offerQuery || offerFilter !== 'all') && (
                          <button
                            type="button"
                            onClick={() => {
                              setOfferQuery('');
                              setOfferFilter('all');
                            }}
                            className="px-3.5 py-1.5 text-xs font-semibold border border-slate-200 text-slate-700 rounded-lg hover:border-[#002868] hover:text-[#002868]"
                          >
                            Reset Filters
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={openNewOffer}
                          className="px-4 py-1.5 text-xs font-bold bg-[#002868] text-white rounded-lg hover:bg-[#BF0A30] transition-colors"
                        >
                          Create Offer
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_4px_rgba(0,40,104,0.05)] overflow-hidden">
                      <div className="hidden sm:grid sm:grid-cols-12 gap-4 px-5 py-2.5 bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <div className="col-span-6">Offer</div>
                        <div className="col-span-2">Reward</div>
                        <div className="col-span-2">Status</div>
                        <div className="col-span-2 text-right">Actions</div>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {filteredOffers.map((offer) => (
                          <div
                            key={offer.id}
                            className="px-4 sm:px-5 py-3.5 flex sm:grid sm:grid-cols-12 items-center justify-between gap-4 hover:bg-blue-50/35 transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => openEditOffer(offer)}
                              className="sm:col-span-6 flex items-center gap-3.5 min-w-0 flex-1 text-left"
                            >
                              <div
                                className="w-10 h-10 rounded-lg border border-slate-200/80 shrink-0 overflow-hidden flex items-center justify-center text-white text-xs font-bold shadow-xs"
                                style={{
                                  background: `linear-gradient(135deg, ${
                                    BLUEPRINT_LIMITS.hexColorRegex.test(offer.color)
                                      ? offer.color
                                      : '#002868'
                                  } 0%, #0F172A 100%)`,
                                }}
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
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-bold text-slate-900 truncate">
                                  {offer.name}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate mt-0.5">
                                  <span>{offer.brand}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{offer.category || DEFAULT_OFFER_CATEGORY}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-['JetBrains_Mono',monospace] tabular-nums">
                                    #{offer.sortOrder}
                                  </span>
                                </div>
                              </div>
                            </button>

                            <div className="hidden sm:flex sm:col-span-2 items-center">
                              <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#002868] border border-blue-200/60 text-xs font-bold font-['JetBrains_Mono',monospace] tabular-nums">
                                {offer.amount}
                              </span>
                            </div>

                            <div className="hidden sm:flex sm:col-span-2 items-center">
                              {offer.workflowStatus === 'draft' && offer.publishedInProd ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-[#002868] border border-blue-200/80">
                                  Draft Modified
                                </span>
                              ) : offer.workflowStatus === 'draft' ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                  Draft (Preview)
                                </span>
                              ) : offer.workflowStatus === 'unpublished' || !offer.active ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-[#D97706] border border-amber-200/70">
                                  Unpublished
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-[#16A34A] border border-emerald-200/70">
                                  Published
                                </span>
                              )}
                            </div>

                            <div className="sm:col-span-2 flex items-center justify-end gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handlePreviewOffer(offer)}
                                title="Preview offer (no Prod save)"
                                aria-label={`Preview ${offer.name}`}
                                className="p-2 text-slate-400 hover:text-[#002868] rounded-lg hover:bg-blue-50 transition-colors"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {offer.publishedInProd && offer.workflowStatus !== 'draft' ? (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => void handleUnpublishOffer(offer)}
                                  title="Unpublish from Production"
                                  aria-label={`Unpublish ${offer.name}`}
                                  className="p-2 text-amber-600 hover:text-amber-800 rounded-lg hover:bg-amber-50 transition-colors"
                                >
                                  <EyeOff className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => void handlePublishOffer(offer)}
                                  title="Publish to Production"
                                  aria-label={`Publish ${offer.name}`}
                                  className="p-2 text-emerald-600 hover:text-emerald-800 rounded-lg hover:bg-emerald-50 transition-colors"
                                >
                                  <Rocket className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditOffer(offer)}
                                aria-label={`Edit ${offer.name}`}
                                className="p-2 text-slate-500 hover:text-[#002868] rounded-lg hover:bg-blue-50 transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  setConfirmDeleteOffer({ id: offer.id, name: offer.name })
                                }
                                aria-label={`Delete ${offer.name}`}
                                className="p-2 text-slate-400 hover:text-[#BF0A30] rounded-lg hover:bg-red-50 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* FAQS LIST */}
              {activeTab === 'faqs' && (
                <div className="space-y-4">
                  <div className="relative max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={faqQuery}
                      onChange={(e) => setFaqQuery(e.target.value)}
                      placeholder="Search FAQs..."
                      className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#002868] focus:ring-2 focus:ring-[#002868]/10"
                    />
                  </div>

                  {filteredFaqs.length === 0 ? (
                    <div className="bg-white border border-slate-200/80 rounded-xl py-12 px-6 text-center space-y-3 shadow-xs">
                      <p className="text-sm font-bold text-slate-900">No FAQs found</p>
                      <p className="text-xs text-slate-500">
                        Add a frequently asked question for visitors.
                      </p>
                      <button
                        type="button"
                        onClick={openNewFaq}
                        className="px-4 py-1.5 text-xs font-bold bg-[#002868] text-white rounded-lg hover:bg-[#BF0A30] transition-colors"
                      >
                        Add FAQ
                      </button>
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_4px_rgba(0,40,104,0.05)] divide-y divide-slate-100 overflow-hidden">
                      {filteredFaqs.map((faq) => (
                        <div
                          key={faq.id}
                          className="px-4 sm:px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-blue-50/35 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => openEditFaq(faq)}
                            className="min-w-0 flex-1 text-left space-y-1"
                          >
                            <div className="text-sm font-bold text-slate-900">{faq.question}</div>
                            <p className="text-xs text-slate-600 line-clamp-2">{faq.answer}</p>
                            <div className="text-[11px] text-slate-400 flex items-center gap-2 font-['JetBrains_Mono',monospace] tabular-nums">
                              <span>#{faq.sortOrder}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-sans font-semibold ${
                                  faq.active ? 'text-[#16A34A]' : 'text-[#D97706]'
                                }`}
                              >
                                {faq.active ? 'Visible' : 'Hidden'}
                              </span>
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleToggleFaqActive(faq)}
                              aria-label={faq.active ? `Hide FAQ ${faq.question}` : `Show FAQ ${faq.question}`}
                              className="p-2 text-slate-400 hover:text-[#002868] rounded-lg hover:bg-blue-50 transition-colors"
                            >
                              {faq.active ? (
                                <Eye className="w-4 h-4" />
                              ) : (
                                <EyeOff className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditFaq(faq)}
                              aria-label={`Edit FAQ ${faq.question}`}
                              className="p-2 text-slate-500 hover:text-[#002868] rounded-lg hover:bg-blue-50 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleDeleteFaq(faq.id)}
                              aria-label={`Delete FAQ ${faq.question}`}
                              className="p-2 text-slate-400 hover:text-[#BF0A30] rounded-lg hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* HERO & BRAND TAB */}
              {activeTab === 'hero' && (
                <form onSubmit={handleSaveConfig} className="max-w-3xl space-y-6">
                  <section className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-5">
                    <div className="pb-3 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-[#002868]">Brand Identity</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Site name, browser icon, and brand visual assets.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Brand Name</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.brandNameMax}
                          value={configDraft.brandName}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, brandName: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Brand Highlight Word</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.brandAccentMax}
                          value={configDraft.brandAccent}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, brandAccent: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={LABEL_CLASS}>Brand Tagline</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.brandTaglineMax}
                          value={configDraft.brandTagline}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, brandTagline: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <ImageUploadField
                        label="Site Logo"
                        value={configDraft.logoUrl}
                        onChange={(nextUrl) => setConfigDraft({ ...configDraft, logoUrl: nextUrl })}
                        onUpload={uploadMedia}
                        maxDimension={512}
                        preserveTransparency
                        previewShape="square"
                        helperText="Square logo (PNG, WebP, JPG)"
                      />
                      <ImageUploadField
                        label="Browser Favicon"
                        value={configDraft.faviconUrl}
                        onChange={(nextUrl) =>
                          setConfigDraft({ ...configDraft, faviconUrl: nextUrl })
                        }
                        onUpload={uploadMedia}
                        maxDimension={192}
                        preserveTransparency
                        previewShape="favicon"
                        helperText="Browser tab icon (PNG, ICO, SVG — 192×192 or 48×48)"
                      />
                    </div>

                    <ImageUploadField
                      label="Footer Brand Icon (optional — next to footer brand name)"
                      value={configDraft.footerIconUrl}
                      onChange={(nextUrl) =>
                        setConfigDraft({ ...configDraft, footerIconUrl: nextUrl })
                      }
                      onUpload={uploadMedia}
                      maxDimension={256}
                      preserveTransparency
                      previewShape="square"
                      helperText="Custom image beside the footer brand name (leave empty to hide)"
                    />
                  </section>

                  <section className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-5">
                    <div className="pb-3 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-[#002868]">Hero Copy &amp; Banner</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Primary headline, subtitle, and optional showcase image.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className={LABEL_CLASS}>Hero Eyebrow</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.heroEyebrowMax}
                          value={configDraft.heroEyebrow}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, heroEyebrow: e.target.value })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, heroTitleLine1: e.target.value })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, heroTitleLine2: e.target.value })
                          }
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
                        onChange={(e) =>
                          setConfigDraft({ ...configDraft, heroSubtitle: e.target.value })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>

                    <ImageUploadField
                      label="Hero Banner Image (optional — 16:9 recommended)"
                      value={configDraft.heroImageUrl}
                      onChange={(nextUrl) =>
                        setConfigDraft({ ...configDraft, heroImageUrl: nextUrl })
                      }
                      onUpload={uploadMedia}
                      maxDimension={1600}
                      previewShape="wide"
                      presets={PRESET_IMAGES}
                      emptyLabel="No Banner"
                      helperText="Upload a wide hero banner or choose a preset"
                    />
                  </section>

                  <div className="flex flex-wrap justify-end gap-3">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs transition-all disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Draft to Preview'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handlePublishSite()}
                      className="px-6 py-2.5 bg-gradient-to-r from-[#002868] to-[#0E3F91] hover:from-[#BF0A30] hover:to-[#990826] text-white text-xs font-bold rounded-lg shadow-sm inline-flex items-center gap-1.5 transition-all disabled:opacity-50"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      <span>Publish Site to Prod</span>
                    </button>
                  </div>
                </form>
              )}

              {/* SECTIONS & FOOTER TAB */}
              {activeTab === 'sections' && (
                <form onSubmit={handleSaveConfig} className="max-w-3xl space-y-6">
                  <section className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-5">
                    <div className="pb-3 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-[#002868]">
                        Offers & About Sections
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Titles and verification pillars displayed on the homepage.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Offers Heading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.headingMax}
                          value={configDraft.offersHeading}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, offersHeading: e.target.value })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, offersSubheading: e.target.value })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, aboutHeading: e.target.value })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, aboutSubheading: e.target.value })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({
                              ...configDraft,
                              aboutFeature1Title: e.target.value,
                            })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, aboutFeature1Desc: e.target.value })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({
                              ...configDraft,
                              aboutFeature2Title: e.target.value,
                            })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, aboutFeature2Desc: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </section>

                  <section className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-5">
                    <div className="pb-3 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-[#002868]">
                        Editorial Trust, Contact &amp; About Us (E-E-A-T)
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Displayed on the About page, Contact page, and offer verification disclosures.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Editorial Team / Author Name</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.editorialNameMax}
                          value={configDraft.editorialName}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, editorialName: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Editorial Role / Desk</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.editorialRoleMax}
                          value={configDraft.editorialRole}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, editorialRole: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Support Contact Email</label>
                        <input
                          type="email"
                          required
                          maxLength={BLUEPRINT_LIMITS.contactEmailMax}
                          value={configDraft.contactEmail}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, contactEmail: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Contact Desk Location</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.contactLocationMax}
                          value={configDraft.contactLocation}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, contactLocation: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={LABEL_CLASS}>Editorial Verification Note</label>
                        <textarea
                          rows={2}
                          required
                          maxLength={BLUEPRINT_LIMITS.editorialNoteMax}
                          value={configDraft.editorialNote}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, editorialNote: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={LABEL_CLASS}>About Us Full Page Content</label>
                        <textarea
                          rows={4}
                          required
                          maxLength={BLUEPRINT_LIMITS.aboutFullContentMax}
                          value={configDraft.aboutFullContent}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, aboutFullContent: e.target.value })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, faqHeading: e.target.value })
                          }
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
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, footerRegion: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </section>

                  <section className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-5">
                    <div className="pb-3 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-[#002868]">
                        Footer Branding & Legal Copy
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Customize footer icon, disclaimers, copyright, and Trust &amp; Legal pages (/privacy-policy &amp; /terms).
                      </p>
                    </div>

                    <ImageUploadField
                      label="Footer Brand Icon (next to brand name)"
                      value={configDraft.footerIconUrl}
                      onChange={(nextUrl) =>
                        setConfigDraft({ ...configDraft, footerIconUrl: nextUrl })
                      }
                      onUpload={uploadMedia}
                      maxDimension={256}
                      preserveTransparency
                      previewShape="square"
                      helperText="Separate icon shown beside the footer brand name (PNG, WebP, JPG, ICO)"
                    />

                    <div>
                      <label className={LABEL_CLASS}>Footer Disclaimer</label>
                      <textarea
                        required
                        rows={3}
                        maxLength={BLUEPRINT_LIMITS.footerDisclaimerMax}
                        value={configDraft.footerDisclaimer}
                        onChange={(e) =>
                          setConfigDraft({ ...configDraft, footerDisclaimer: e.target.value })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Footer Copyright</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.footerCopyrightMax}
                          value={configDraft.footerCopyright}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, footerCopyright: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Legal Column Heading</label>
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.legalHeadingMax}
                          value={configDraft.footerLinksHeading}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, footerLinksHeading: e.target.value })
                          }
                          placeholder="Trust & Legal"
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-5 grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3">
                        <h3 className="text-xs font-bold text-[#002868] uppercase tracking-wider">
                          Privacy Policy (/privacy-policy)
                        </h3>
                        <div>
                          <label className={LABEL_CLASS}>Link Label</label>
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.legalLabelMax}
                            value={configDraft.privacyPolicyLabel}
                            onChange={(e) =>
                              setConfigDraft({
                                ...configDraft,
                                privacyPolicyLabel: e.target.value,
                              })
                            }
                            placeholder="Privacy Policy"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Privacy Policy Content</label>
                          <textarea
                            rows={5}
                            maxLength={BLUEPRINT_LIMITS.legalContentMax}
                            value={configDraft.privacyPolicyContent}
                            onChange={(e) =>
                              setConfigDraft({
                                ...configDraft,
                                privacyPolicyContent: e.target.value,
                              })
                            }
                            placeholder="Enter your privacy policy text..."
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <h3 className="text-xs font-bold text-[#BF0A30] uppercase tracking-wider">
                          Terms of Service (/terms)
                        </h3>
                        <div>
                          <label className={LABEL_CLASS}>Link Label</label>
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.legalLabelMax}
                            value={configDraft.termsOfServiceLabel}
                            onChange={(e) =>
                              setConfigDraft({
                                ...configDraft,
                                termsOfServiceLabel: e.target.value,
                              })
                            }
                            placeholder="Terms of Service"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Terms of Service Content</label>
                          <textarea
                            rows={5}
                            maxLength={BLUEPRINT_LIMITS.legalContentMax}
                            value={configDraft.termsOfServiceContent}
                            onChange={(e) =>
                              setConfigDraft({
                                ...configDraft,
                                termsOfServiceContent: e.target.value,
                              })
                            }
                            placeholder="Enter your terms of service text..."
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  <div className="flex flex-wrap justify-end gap-3">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs transition-all disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Draft to Preview'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handlePublishSite()}
                      className="px-6 py-2.5 bg-gradient-to-r from-[#002868] to-[#0E3F91] hover:from-[#BF0A30] hover:to-[#990826] text-white text-xs font-bold rounded-lg shadow-sm inline-flex items-center gap-1.5 transition-all disabled:opacity-50"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      <span>Publish Site to Prod</span>
                    </button>
                  </div>
                </form>
              )}

              {/* DATABASE & ACCESS TAB */}
              {activeTab === 'settings' && (
                <div className="max-w-2xl space-y-6">
                  <section className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Database className="w-4 h-4 text-[#002868]" />
                        <h2 className="text-sm font-bold text-[#002868]">
                          Cloudflare D1 Synchronization
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${
                            databaseMode === 'cloudflare-d1' && databaseConfigured
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {databaseMode === 'cloudflare-d1'
                            ? 'Cloudflare D1 Active'
                            : 'Local SQLite Fallback'}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {previewIsolated ? 'Isolated Preview + Prod' : 'Single Shared DB (Live Sync)'}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {databaseMode === 'cloudflare-d1'
                        ? previewIsolated
                          ? 'Connected to Cloudflare D1 with separate Preview and Production databases. Admin edits save to Preview D1 first and sync to Production on Publish.'
                          : 'Connected directly to your Cloudflare D1 database. Brand copy, FAQs, media, winners, and published offers sync immediately with Cloudflare D1.'
                        : 'Cloudflare D1 environment secrets (CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID) are not currently detected on this server, so it is using local SQLite (.data/local-d1.sqlite & .data/local-preview-d1.sqlite).'}
                    </p>
                    {dbHealthStatus && (
                      <div
                        className={`px-3.5 py-2.5 rounded-lg border text-xs ${
                          dbHealthStatus.ok
                            ? 'bg-slate-50 border-slate-200 text-slate-700'
                            : 'bg-red-50 border-red-200 text-[#BF0A30]'
                        }`}
                      >
                        <div className="font-semibold">
                          {dbHealthStatus.ok
                            ? `Live check passed (${dbHealthStatus.database}) · ${dbHealthStatus.checkedAt}`
                            : `Connection check failed: ${dbHealthStatus.error || 'Unknown error'}`}
                        </div>
                      </div>
                    )}
                    <div className="pt-1 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={saving || syncChecking}
                        onClick={() => void handleTestAndSyncD1()}
                        className="px-4 py-2 bg-white border border-slate-200 hover:border-[#002868] text-[#002868] text-xs font-bold rounded-lg shadow-xs inline-flex items-center gap-2 transition-all disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncChecking ? 'animate-spin' : ''}`} />
                        <span>{syncChecking ? 'Checking Sync...' : 'Test & Refresh D1 Sync'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving || syncChecking}
                        onClick={handleSeedAll}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs inline-flex items-center gap-2 transition-all disabled:opacity-50"
                      >
                        <Database className="w-3.5 h-3.5" />
                        <span>{previewIsolated ? 'Sync Snapshot to Preview D1' : 'Sync Snapshot to D1'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving || syncChecking}
                        onClick={() => void handlePublishSite()}
                        className="px-4 py-2 bg-gradient-to-r from-[#002868] to-[#0E3F91] hover:from-[#BF0A30] hover:to-[#990826] text-white text-xs font-bold rounded-lg shadow-sm inline-flex items-center gap-2 transition-all disabled:opacity-50"
                      >
                        <Rocket className="w-3.5 h-3.5" />
                        <span>
                          {previewIsolated ? 'Publish Brand & FAQs to Prod' : 'Sync Brand & FAQs Live'}
                        </span>
                      </button>
                    </div>
                  </section>

                  <form
                    onSubmit={handleGrantAdmin}
                    className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_4px_rgba(0,40,104,0.04)] space-y-4"
                  >
                    <div className="flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-[#BF0A30]" />
                      <h2 className="text-sm font-bold text-[#002868]">
                        Authorize Additional Admin
                      </h2>
                    </div>
                    <p className="text-xs text-slate-600">
                      Signed in as{' '}
                      <span className="font-['JetBrains_Mono',monospace] font-semibold text-[#002868]">
                        {user?.email}
                      </span>
                      . Enter the email of an existing registered user to grant customization access.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2.5">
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
                        className="px-5 py-2 bg-[#002868] hover:bg-[#BF0A30] text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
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

      {/* FAQ SLIDE-OVER EDITOR */}
      <EditorSlideOver
        open={faqEditorOpen}
        title={faqDraft.id ? 'Edit FAQ' : 'New FAQ'}
        subtitle="Answer common visitor questions"
        onClose={() => setFaqEditorOpen(false)}
        onSubmit={handleSaveFaq}
        submitLabel={faqDraft.id ? 'Save Changes' : 'Add FAQ'}
        saving={saving}
      >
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
            rows={5}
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
          <label className="flex items-center gap-2 pb-2 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={faqDraft.active}
              onChange={(e) => setFaqDraft({ ...faqDraft, active: e.target.checked })}
              className="rounded border-slate-300 accent-[#002868]"
            />
            <span>Active</span>
          </label>
        </div>
      </EditorSlideOver>
      {/* STANDALONE OFFER PREVIEW MODAL (no Prod write) */}
      {previewModal && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Isolated Offer Preview"
        >
          <div className="w-full max-w-4xl h-[85vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
                  Preview Only · {previewModal.meta.robots}
                </span>
                <span className="text-xs font-['JetBrains_Mono',monospace] text-slate-600 truncate">
                  {previewModal.previewPath}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewModal.previewPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 text-xs font-semibold text-[#002868] bg-white border border-slate-200 hover:border-[#002868] rounded-lg inline-flex items-center gap-1"
                >
                  <span>Open /preview Route</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  className="p-1.5 text-slate-400 hover:text-[#BF0A30] rounded-lg hover:bg-red-50 transition-colors"
                  aria-label="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe
              title="Isolated Offer Preview"
              sandbox="allow-same-origin"
              srcDoc={previewModal.previewHtml}
              className="w-full flex-1 border-0 bg-slate-50"
            />
          </div>
        </div>
      )}

      {/* EXPLICIT DELETE CONFIRMATION MODAL */}
      {confirmDeleteOffer && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm offer deletion"
        >
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">Delete Offer?</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                This will permanently remove{' '}
                <span className="font-bold text-slate-900">{confirmDeleteOffer.name}</span> from
                both Preview and Production databases.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDeleteOffer(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:text-slate-950 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmDeleteOffer()}
                className="px-4 py-2 text-xs font-bold text-white bg-[#BF0A30] hover:bg-[#990826] rounded-lg disabled:opacity-50"
              >
                {saving ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
