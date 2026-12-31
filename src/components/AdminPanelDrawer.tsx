import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUp,
  ArrowUpToLine,
  Check,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Gift,
  Globe,
  GripVertical,
  HelpCircle,
  LayoutTemplate,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  UserPlus,
  Wand2,
  X,
} from 'lucide-react';
import {
  useCms,
  type AiOfferProvider,
  type ApiKeyPingResponse,
} from '../contexts/CmsContext';
import { PRESET_IMAGES } from '../data/defaultContent';
import { ImageUploadField } from './ImageUploadField';
import {
  LandingCopyEditorTab,
  OfferLandingOverrideCard,
  OfferLandingStyleControls,
} from './LandingCopyEditorTab';
import { OfferDetailPage, type LandingCopySectionKey } from './OfferDetailPage';
import { SeoManagerTab } from './SeoManagerTab';
import { SiteCopyEditorTab } from './SiteCopyEditorTab';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_OFFER_CATEGORY,
  OFFER_CATEGORIES,
  RESERVED_ROOT_SEGMENTS,
  buildAutoOfferSlug,
  buildOfferMetaDescription,
  buildOfferMetaTitle,
  buildOfferSlugMaps,
  extractOfferKeywords,
  getActiveCategories,
  getBannerAspectMeta,
  resolveLandingCopy,
  resolveOfferLandingTheme,
  sanitizeOfferLandingOverride,
  slugifyOfferTitle,
  splitLandingHeadline,
  type FaqItem,
  type OfferItem,
  type OfferLandingOverride,
  type SiteConfig,
} from '../types/cms';

export type AdminTab =
  | 'offers'
  | 'landing'
  | 'site-copy'
  | 'hero'
  | 'seo'
  | 'sections'
  | 'faqs'
  | 'api-health'
  | 'settings';

interface AdminPanelDrawerProps {
  open: boolean;
  initialTab?: AdminTab;
  initialEditOfferId?: string | null;
  initialLandingSection?: LandingCopySectionKey | null;
  onOfferSaved?: (offer: OfferItem) => void;
  onPreviewOffer?: (offerId: string) => void;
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
  badgeText: 'Verified listing',
  buttonText: '',
  slug: '',
  category: DEFAULT_OFFER_CATEGORY,
  metaDescription: '',
  details: '',
  eligibility: '',
  howItWorks: '',
  terms: '',
  verifiedSource: '',
  lastVerifiedAt: new Date().toISOString().slice(0, 10),
  active: true,
  sortOrder: 11,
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
  'w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-colors';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1.5';

const SECTION_CARD = 'bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5';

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
        className="fixed inset-0 bg-slate-950/30 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={onSubmit}
        className="relative z-10 w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-950 truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="p-2 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">{children}</div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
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
  initialLandingSection = null,
  onOfferSaved,
  onPreviewOffer,
  onClose,
}: AdminPanelDrawerProps) {
  const {
    user,
    isAdmin,
    databaseMode,
    isDatabaseSeeded,
    siteConfig,
    offers,
    faqs,
    saveSiteConfig,
    upsertOffer,
    deleteOffer,
    reorderOffers,
    generateOfferWithAi,
    upsertFaq,
    deleteFaq,
    seedDefaultsToDatabase,
    grantAdminRole,
    uploadMedia,
    pingAiKeys,
    logout,
  } = useCms();

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [dragOfferId, setDragOfferId] = useState<string | null>(null);
  const [dragOverOfferId, setDragOverOfferId] = useState<string | null>(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiProvider, setAiProvider] = useState<AiOfferProvider>('auto');
  const [aiInstructions, setAiInstructions] = useState('');
  const [pingingAi, setPingingAi] = useState(false);
  const [pingReport, setPingReport] = useState<ApiKeyPingResponse | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Search & Filters
  const [offerQuery, setOfferQuery] = useState('');
  const [offerFilter, setOfferFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [faqQuery, setFaqQuery] = useState('');

  // Safe two-step delete confirmations
  const [confirmDeleteOfferId, setConfirmDeleteOfferId] = useState<string | null>(null);
  const [confirmDeleteFaqId, setConfirmDeleteFaqId] = useState<string | null>(null);

  // Draft SiteConfig
  const [configDraft, setConfigDraft] = useState<SiteConfig>(siteConfig);
  const [previewImgFailed, setPreviewImgFailed] = useState(false);
  const [sidebarLogoFailed, setSidebarLogoFailed] = useState(false);

  // Entity editors
  const [offerEditorOpen, setOfferEditorOpen] = useState(false);
  const [faqEditorOpen, setFaqEditorOpen] = useState(false);
  const [offerDraft, setOfferDraft] = useState<OfferItem>(EMPTY_OFFER);
  const [offerOverrideDraft, setOfferOverrideDraft] = useState<OfferLandingOverride>({});
  const [offerOverrideDirty, setOfferOverrideDirty] = useState(false);
  const [faqDraft, setFaqDraft] = useState<FaqItem>(EMPTY_FAQ);

  // Grant admin form
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [previewOfferTarget, setPreviewOfferTarget] = useState<OfferItem | null>(null);
  const wasOpenRef = useRef(false);
  const mainViewportRef = useRef<HTMLElement | null>(null);
  const previewBodyRef = useRef<HTMLDivElement | null>(null);

  const closeAllEditors = () => {
    setOfferEditorOpen(false);
    setFaqEditorOpen(false);
    setConfirmDeleteOfferId(null);
    setConfirmDeleteFaqId(null);
    setPreviewOfferTarget(null);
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
          setOfferDraft(match);
          setOfferOverrideDraft(siteConfig.offerLandingOverrides?.[match.id] ?? {});
          setOfferOverrideDirty(false);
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
        setOfferDraft(match);
        setOfferOverrideDraft(siteConfig.offerLandingOverrides?.[match.id] ?? {});
        setOfferOverrideDirty(false);
        setOfferEditorOpen(true);
      }
    }
    // Only respond to explicit external tab/offer selection changes while open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab, initialEditOfferId, initialLandingSection]);

  useEffect(() => {
    setPreviewImgFailed(false);
  }, [offerDraft.image]);

  useEffect(() => {
    setSidebarLogoFailed(false);
  }, [siteConfig.logoUrl]);

  useEffect(() => {
    if (!open || !isAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (previewOfferTarget) {
        setPreviewOfferTarget(null);
      } else if (confirmDeleteOfferId || confirmDeleteFaqId) {
        setConfirmDeleteOfferId(null);
        setConfirmDeleteFaqId(null);
      } else if (offerEditorOpen || faqEditorOpen) {
        closeAllEditors();
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    open,
    isAdmin,
    previewOfferTarget,
    offerEditorOpen,
    faqEditorOpen,
    confirmDeleteOfferId,
    confirmDeleteFaqId,
    onClose,
  ]);

  const { offerSlugById } = useMemo(() => buildOfferSlugMaps(offers), [offers]);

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
        item.amount.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q)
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

  // Live SEO + Headline Preview derived from current offerDraft
  const liveSlugPreview = useMemo(() => {
    const baseSlug =
      slugifyOfferTitle(offerDraft.slug ?? '') ||
      buildAutoOfferSlug(offerDraft) ||
      'offer-guide';
    const draftId = offerDraft.id || '__new_offer_preview__';
    const simulatedList = [
      ...offers.filter((o) => o.id !== draftId),
      { ...offerDraft, id: draftId },
    ].sort((a, b) => a.sortOrder - b.sortOrder);
    const { offerSlugById: simMap } = buildOfferSlugMaps(simulatedList);
    const finalSlug = simMap.get(draftId) || baseSlug;
    const reserved = RESERVED_ROOT_SEGMENTS.has(baseSlug);
    const collided = !reserved && finalSlug !== baseSlug;
    return { baseSlug, finalSlug, reserved, collided };
  }, [offerDraft, offers]);

  const brandName = siteConfig.brandName || 'Reward Radar US';
  const liveSeoTitle = useMemo(
    () =>
      buildOfferMetaTitle(
        {
          name: offerDraft.name || 'Your Offer Headline',
          brand: offerDraft.brand || 'Brand',
          amount: offerDraft.amount || '$100',
        },
        brandName,
      ),
    [offerDraft.name, offerDraft.brand, offerDraft.amount, brandName],
  );
  const liveSeoDesc = useMemo(
    () =>
      buildOfferMetaDescription(
        {
          name: offerDraft.name || 'Your Offer Headline',
          brand: offerDraft.brand || 'Brand',
          amount: offerDraft.amount || '$100',
          desc: offerDraft.desc || 'Enter your offer description to see your live Google snippet.',
          metaDescription: offerDraft.metaDescription || '',
          eligibility: offerDraft.eligibility || '',
        },
        brandName,
      ),
    [
      offerDraft.name,
      offerDraft.brand,
      offerDraft.amount,
      offerDraft.desc,
      offerDraft.metaDescription,
      offerDraft.eligibility,
      brandName,
    ],
  );
  const liveKeywords = useMemo(
    () =>
      offerDraft.name || offerDraft.desc
        ? extractOfferKeywords(offerDraft, 10)
        : [],
    [offerDraft],
  );
  const liveHeadline = useMemo(
    () =>
      splitLandingHeadline(
        {
          name: offerDraft.name || 'Your Offer Landing Headline',
          amount: offerDraft.amount || '$100',
        },
        offerOverrideDraft.headlineHighlightText,
      ),
    [offerDraft.name, offerDraft.amount, offerOverrideDraft.headlineHighlightText],
  );
  const liveLandingTheme = useMemo(
    () => resolveOfferLandingTheme(offerOverrideDraft),
    [offerOverrideDraft],
  );

  if (!open || !isAdmin) return null;

  const notify = (type: 'ok' | 'err', text: string) => {
    setStatusBanner({ type, text });
  };

  const openOfferPreview = (offer: OfferItem) => {
    setPreviewOfferTarget(offer);
    requestAnimationFrame(() => {
      previewBodyRef.current?.scrollTo({ top: 0 });
    });
  };

  const handleSelectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    closeAllEditors();
  };

  const openNewOffer = () => {
    setActiveTab('offers');
    setOfferDraft({
      ...EMPTY_OFFER,
      lastVerifiedAt: new Date().toISOString().slice(0, 10),
      sortOrder: offers.length + 1,
    });
    setOfferOverrideDraft({});
    setOfferOverrideDirty(false);
    setAiInstructions('');
    setOfferEditorOpen(true);
    setConfirmDeleteOfferId(null);
    mainViewportRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditOffer = (offer: OfferItem) => {
    setActiveTab('offers');
    setOfferDraft(offer);
    setOfferOverrideDraft(
      configDraft.offerLandingOverrides?.[offer.id] ??
        siteConfig.offerLandingOverrides?.[offer.id] ??
        {},
    );
    setOfferOverrideDirty(false);
    setAiInstructions('');
    setOfferEditorOpen(true);
    setConfirmDeleteOfferId(null);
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

  const handleAutoFillMetaDesc = () => {
    const generated = buildOfferMetaDescription(
      {
        name: offerDraft.name,
        brand: offerDraft.brand,
        amount: offerDraft.amount,
        desc: offerDraft.desc,
        metaDescription: '',
        eligibility: offerDraft.eligibility,
      },
      brandName,
    );
    setOfferDraft({ ...offerDraft, metaDescription: generated });
  };

  const handleGenerateWithAi = async () => {
    const trimmedName = offerDraft.name.trim();
    if (trimmedName.length < 2) {
      notify('err', 'Enter an offer name first, then click Generate with AI.');
      return;
    }
    setGeneratingAi(true);
    setStatusBanner(null);
    try {
      const { suggestion, providerUsed, geminiKeySlot, geminiTotalKeys } = await generateOfferWithAi({
        name: trimmedName,
        brand: offerDraft.brand,
        amount: offerDraft.amount,
        category: offerDraft.category,
        url: offerDraft.url,
        provider: aiProvider,
        instructions: aiInstructions,
      });
      setOfferDraft((prev) => ({
        ...prev,
        name: suggestion.name || prev.name,
        brand: suggestion.brand || prev.brand,
        amount: suggestion.amount || prev.amount,
        category: suggestion.category || prev.category,
        desc: suggestion.desc || prev.desc,
        buttonText: suggestion.buttonText || prev.buttonText,
        badgeText: suggestion.badgeText || prev.badgeText,
        metaDescription: suggestion.metaDescription || prev.metaDescription,
        details: suggestion.details || prev.details,
        howItWorks: suggestion.howItWorks || prev.howItWorks,
        eligibility: suggestion.eligibility || prev.eligibility,
        terms: suggestion.terms || prev.terms,
        verifiedSource: suggestion.verifiedSource || prev.verifiedSource,
        lastVerifiedAt: prev.lastVerifiedAt || new Date().toISOString().slice(0, 10),
      }));
      const providerLabel =
        providerUsed === 'openai'
          ? 'ChatGPT (OpenAI)'
          : providerUsed === 'grok'
            ? 'Grok AI'
            : providerUsed === 'claude'
              ? 'Claude AI'
              : geminiTotalKeys && geminiTotalKeys > 1 && geminiKeySlot
                ? `Gemini (Key ${geminiKeySlot}/${geminiTotalKeys})`
                : 'Gemini';
      notify(
        'ok',
        `${providerLabel} filled all offer fields with trustworthy US copy. Review and save when ready.`,
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to generate offer fields with AI.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleRunPingTest = async (providerFilter: 'all' | 'gemini' = 'all') => {
    setPingingAi(true);
    setStatusBanner(null);
    try {
      const report = await pingAiKeys(providerFilter);
      setPingReport(report);
      if (report.summary.totalConfigured === 0) {
        notify(
          'err',
          'No AI API keys found on the server. Add GEMINI_API_KEY in Cloudflare Variables & Secrets.',
        );
      } else if (report.summary.working === report.summary.totalConfigured) {
        notify(
          'ok',
          `All ${report.summary.working}/${report.summary.totalConfigured} configured API key(s) passed the ping test.`,
        );
      } else if (report.summary.working > 0) {
        notify(
          'ok',
          `${report.summary.working}/${report.summary.totalConfigured} API key(s) working. Auto-failover will use active keys.`,
        );
      } else {
        notify(
          'err',
          `0/${report.summary.totalConfigured} API keys passed. Check rate limits or secret values below.`,
        );
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to run API ping test.');
    } finally {
      setPingingAi(false);
    }
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      const saved = await saveSiteConfig(configDraft);
      setConfigDraft(saved);
      notify('ok', 'Site settings saved successfully.');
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
      const savedOffer = await upsertOffer(offerDraft);
      if (offerOverrideDirty) {
        const cleanedOverride = sanitizeOfferLandingOverride(offerOverrideDraft);
        const nextOverrides = { ...(siteConfig.offerLandingOverrides ?? {}) };
        if (cleanedOverride) {
          nextOverrides[savedOffer.id] = cleanedOverride;
        } else {
          delete nextOverrides[savedOffer.id];
        }
        const savedCfg = await saveSiteConfig({
          ...siteConfig,
          offerLandingOverrides: nextOverrides,
        });
        setConfigDraft(savedCfg);
      }
      onOfferSaved?.(savedOffer);
      setOfferDraft({ ...EMPTY_OFFER, sortOrder: offers.length + 1 });
      setOfferOverrideDraft({});
      setOfferOverrideDirty(false);
      setOfferEditorOpen(false);
      notify('ok', `"${savedOffer.name}" saved and indexed for search.`);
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
      notify(
        'ok',
        offer.active ? `"${offer.name}" hidden from public site.` : `"${offer.name}" is now live.`,
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update offer visibility.');
    } finally {
      setSaving(false);
    }
  };

  const commitOfferOrder = async (nextOrderedIds: string[], successMessage: string) => {
    setReordering(true);
    setStatusBanner(null);
    try {
      await reorderOffers(nextOrderedIds);
      notify('ok', successMessage);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save offer order.');
    } finally {
      setReordering(false);
    }
  };

  const handleMoveOffer = async (
    offer: OfferItem,
    direction: 'top' | 'up' | 'down' | 'bottom',
  ) => {
    const currentIdx = offers.findIndex((o) => o.id === offer.id);
    if (currentIdx === -1) return;

    const nextIds = offers.map((o) => o.id);
    let targetIdx = currentIdx;
    if (direction === 'top') targetIdx = 0;
    else if (direction === 'up') targetIdx = Math.max(0, currentIdx - 1);
    else if (direction === 'down') targetIdx = Math.min(nextIds.length - 1, currentIdx + 1);
    else if (direction === 'bottom') targetIdx = nextIds.length - 1;

    if (targetIdx === currentIdx) return;

    const [moved] = nextIds.splice(currentIdx, 1);
    nextIds.splice(targetIdx, 0, moved);

    const msg =
      direction === 'top'
        ? `"${offer.name}" moved to top (#1).`
        : direction === 'bottom'
          ? `"${offer.name}" moved to bottom (#${nextIds.length}).`
          : `"${offer.name}" moved to position #${targetIdx + 1}.`;
    await commitOfferOrder(nextIds, msg);
  };

  const handleDropReorder = async (targetOfferId: string) => {
    const sourceId = dragOfferId;
    setDragOfferId(null);
    setDragOverOfferId(null);
    if (!sourceId || sourceId === targetOfferId) return;

    const fromIdx = offers.findIndex((o) => o.id === sourceId);
    const toIdx = offers.findIndex((o) => o.id === targetOfferId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const nextIds = offers.map((o) => o.id);
    const [moved] = nextIds.splice(fromIdx, 1);
    nextIds.splice(toIdx, 0, moved);
    const movedOffer = offers[fromIdx];
    await commitOfferOrder(
      nextIds,
      `"${movedOffer?.name || 'Offer'}" moved to position #${toIdx + 1}.`,
    );
  };

  const handleDeleteOffer = async (id: string) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      await deleteOffer(id);
      setConfirmDeleteOfferId(null);
      if (offerDraft.id === id) {
        setOfferDraft(EMPTY_OFFER);
        setOfferEditorOpen(false);
      }
      notify('ok', 'Offer deleted.');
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
      setConfirmDeleteFaqId(null);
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
      notify('ok', 'All current content synced to database.');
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
      group: 'Content',
      items: [
        { id: 'offers', label: 'Offers', count: offers.length, icon: Gift },
        { id: 'faqs', label: 'FAQs', count: faqs.length, icon: HelpCircle },
      ],
    },
    {
      group: 'Site & SEO',
      items: [
        { id: 'site-copy', label: 'All Site Text', icon: Type },
        { id: 'landing', label: 'Landing Page', icon: SlidersHorizontal },
        { id: 'hero', label: 'Brand & Hero', icon: LayoutTemplate },
        { id: 'seo', label: 'SEO', icon: Globe },
        { id: 'sections', label: 'Trust, SEO & Legal', icon: FileText },
      ],
    },
    {
      group: 'Workspace',
      items: [
        { id: 'api-health', label: 'API Ping Test', icon: Activity },
        { id: 'settings', label: 'Database & Access', icon: Settings },
      ],
    },
  ];

  const allTabs = navGroups.flatMap((g) => g.items);
  const currentMeta = allTabs.find((t) => t.id === activeTab) || allTabs[0];

  const sectionSubtitle: Record<AdminTab, string> = {
    offers: 'Create and manage offer landing pages, headlines, descriptions, and SEO.',
    'site-copy': 'Customize every header, homepage, footer, trust page, disclosure, and category label directly in the database.',
    landing: 'Edit every single-offer landing page label, heading, list, and banner crop/ratio.',
    hero: 'Update your brand identity, favicon, homepage headline, and hero visual.',
    seo: 'Manage global SEO, page metadata, robots.txt, sitemap.xml, 301 redirects, tracking, schema, and SEO health.',
    sections: 'Configure Google Search Console, editorial disclosures, contact info, and legal pages.',
    faqs: 'Manage homepage questions published to visitors and FAQPage schema.',
    'api-health': 'Ping all configured Gemini and AI provider API keys live to check quota and status.',
    settings: 'Sync database snapshots and manage team administrator accounts.',
  };

  const activeLandingCopy = resolveLandingCopy(configDraft);
  const activeBannerMeta = getBannerAspectMeta(activeLandingCopy.bannerAspect);
  const previewBannerFit = offerOverrideDraft.bannerFit || activeLandingCopy.bannerFit;
  const previewBannerPos = offerOverrideDraft.bannerPosition || activeLandingCopy.bannerPosition;
  const previewPosClass =
    previewBannerPos === 'top'
      ? 'object-top'
      : previewBannerPos === 'bottom'
        ? 'object-bottom'
        : 'object-center';

  const userInitial = (user?.displayName || user?.email || 'A').charAt(0).toUpperCase();
  const originLabel = typeof window !== 'undefined' ? window.location.origin : '';
  const metaDescLen = (offerDraft.metaDescription || '').trim().length;
  const effectiveAccent = BLUEPRINT_LIMITS.hexColorRegex.test(offerDraft.color)
    ? offerDraft.color
    : '#002868';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#F8FAFC] text-slate-900 flex flex-col font-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Console"
    >
      <div className="flex-1 flex min-h-0">
        {/* Clean Light Neutral Sidebar */}
        <aside className="hidden md:flex md:w-[248px] shrink-0 flex-col justify-between bg-white border-r border-slate-200">
          <div className="flex flex-col min-h-0">
            {/* Brand Header */}
            <div className="h-14 px-4 border-b border-slate-200 flex items-center gap-2.5 shrink-0">
              {siteConfig.logoUrl && !sidebarLogoFailed ? (
                <img
                  src={siteConfig.logoUrl}
                  alt={brandName}
                  onError={() => setSidebarLogoFailed(true)}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-md object-cover border border-slate-200 bg-white shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-md bg-brand-blue text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[13px] font-bold tracking-tight text-slate-950 truncate">
                  {brandName}
                </div>
                <div className="text-[11px] text-slate-500 leading-none mt-0.5 truncate">
                  Admin console
                </div>
              </div>
            </div>

            {/* Sidebar Navigation */}
            <nav className="p-3 space-y-6 overflow-y-auto" aria-label="Admin sections">
              {navGroups.map((group) => (
                <div key={group.group} className="space-y-1">
                  <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-400">
                    {group.group}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        className={`w-full px-2.5 py-2 rounded-lg text-[13px] flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-slate-100 text-slate-950 font-semibold'
                            : 'text-slate-600 font-medium hover:text-slate-950 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-brand-blue' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.count !== undefined && (
                          <span
                            className={`text-[11px] font-mono tabular-nums ${
                              active ? 'text-slate-900 font-semibold' : 'text-slate-400'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          {/* Account Footer */}
          <div className="p-3 border-t border-slate-200 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {user?.displayName || 'Administrator'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
            </div>
          </div>
        </aside>

        {/* Right Workspace Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Top Breadcrumb Bar */}
          <header className="h-14 px-4 sm:px-6 lg:px-8 border-b border-slate-200 bg-white flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 font-medium text-slate-500 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Site</span>
              </button>
              <span className="text-slate-300" aria-hidden="true">/</span>
              {activeTab === 'offers' && offerEditorOpen ? (
                <>
                  <button
                    type="button"
                    onClick={() => setOfferEditorOpen(false)}
                    className="font-medium text-slate-500 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
                  >
                    Offers
                  </button>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <span className="text-[13px] font-semibold text-slate-950 truncate">
                    {offerDraft.id ? offerDraft.name || 'Edit offer' : 'New offer'}
                  </span>
                </>
              ) : (
                <span className="text-[13px] font-semibold text-slate-950 truncate">
                  {currentMeta.label}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeTab === 'offers' && offerEditorOpen && (
                <button
                  type="button"
                  onClick={() =>
                    openOfferPreview({
                      ...offerDraft,
                      id: offerDraft.id || '__draft_preview__',
                    })
                  }
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  <span>Preview page</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void logout().then(onClose)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 hover:text-brand-red hover:border-red-200 hover:bg-red-50/40 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-brand-blue rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Done
              </button>
            </div>
          </header>

          {/* Mobile Tab Strip */}
          <div className="md:hidden px-4 border-b border-slate-200 bg-white overflow-x-auto shrink-0">
            <div className="flex items-center gap-1 py-2 min-w-max">
              {allTabs.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Scrollable Viewport */}
          <main ref={mainViewportRef} className="flex-1 overflow-y-auto">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-8 space-y-6">
              {/* Page Heading Row */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
                    {activeTab === 'offers' && offerEditorOpen
                      ? offerDraft.id
                        ? 'Edit offer landing page'
                        : 'Create new offer'
                      : currentMeta.label}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500">
                    {activeTab === 'offers' && offerEditorOpen
                      ? 'Your headline and description automatically generate SEO title, snippet, and search keywords.'
                      : sectionSubtitle[activeTab]}
                  </p>
                </div>

                {activeTab === 'offers' && !offerEditorOpen && (
                  <button
                    type="button"
                    onClick={openNewOffer}
                    className="px-4 py-2 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New offer</span>
                  </button>
                )}

                {activeTab === 'offers' && offerEditorOpen && (
                  <button
                    type="button"
                    onClick={() => setOfferEditorOpen(false)}
                    className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All offers</span>
                  </button>
                )}

                {activeTab === 'faqs' && (
                  <button
                    type="button"
                    onClick={openNewFaq}
                    className="px-4 py-2 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New FAQ</span>
                  </button>
                )}
              </div>

              {/* Unseeded DB Notice */}
              {!isDatabaseSeeded && (
                <div className="px-4 py-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs text-slate-700">
                    <Database className="w-4 h-4 text-brand-blue shrink-0" />
                    <span>
                      Starter catalog is active. Sync this snapshot to save all default offers into
                      your database.
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSeedAll}
                    className="px-3.5 py-1.5 bg-slate-900 text-white hover:bg-brand-blue text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto disabled:opacity-50"
                  >
                    Sync to database
                  </button>
                </div>
              )}

              {/* Toast / Status Feedback */}
              {statusBanner && (
                <div
                  role="status"
                  className={`px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between gap-3 border ${
                    statusBanner.type === 'ok'
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                      : 'bg-red-50/80 border-red-200 text-brand-red'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {statusBanner.type === 'ok' && (
                      <Check className="w-4 h-4 shrink-0 text-emerald-700" />
                    )}
                    <span>{statusBanner.text}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setStatusBanner(null)}
                    aria-label="Dismiss notification"
                    className="opacity-60 hover:opacity-100 p-0.5"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* ============================================================
                  2-COLUMN OFFER EDITOR WITH LIVE LANDING & GOOGLE SERP PREVIEW
                 ============================================================ */}
              {activeTab === 'offers' && offerEditorOpen && (
                <form
                  onSubmit={handleSaveOffer}
                  className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start pb-8"
                >
                  {/* Left: Form Sections */}
                  <div className="xl:col-span-8 space-y-6">
                    {/* 1. Headline, Description & Core Details */}
                    <section className={SECTION_CARD}>
                      <div className="pb-3.5 border-b border-slate-100">
                        <h2 className="text-sm font-bold text-slate-950">
                          Headline &amp; core details
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Displayed as the landing page H1 headline and used as primary Google search
                          keywords.
                        </p>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-semibold text-slate-700">
                            Offer Landing Headline (H1 &amp; primary keyword)
                          </label>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            {offerDraft.name.length}/{BLUEPRINT_LIMITS.offerNameMax}
                          </span>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.offerNameMax}
                            value={offerDraft.name}
                            onChange={(e) => setOfferDraft({ ...offerDraft, name: e.target.value })}
                            placeholder="CashApp $850 Gift"
                            className={`${INPUT_CLASS} font-medium flex-1`}
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              aria-label="AI provider"
                              disabled={generatingAi || saving}
                              value={aiProvider}
                              onChange={(e) => setAiProvider(e.target.value as AiOfferProvider)}
                              className="px-3 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:opacity-50"
                            >
                              <option value="auto">Auto AI</option>
                              <option value="gemini">Gemini</option>
                              <option value="openai">ChatGPT</option>
                              <option value="grok">Grok AI</option>
                              <option value="claude">Claude AI</option>
                            </select>
                            <button
                              type="button"
                              disabled={generatingAi || saving}
                              onClick={() => void handleGenerateWithAi()}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-brand-blue hover:bg-slate-900 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              {generatingAi ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Generating...</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>Generate with AI</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1.5">
                          Enter an offer name, optionally choose Gemini, ChatGPT, Grok AI, or
                          Claude AI, and click <strong>Generate with AI</strong> to auto-fill
                          trustworthy US copy across every field.
                        </p>

                        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <label
                              htmlFor="ai-custom-instructions"
                              className="text-xs font-semibold text-slate-700"
                            >
                              Custom AI Instructions (Optional)
                            </label>
                            <div className="flex items-center gap-2">
                              {aiInstructions.trim() && (
                                <button
                                  type="button"
                                  disabled={generatingAi || saving}
                                  onClick={() => setAiInstructions('')}
                                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 disabled:opacity-50"
                                >
                                  Clear
                                </button>
                              )}
                              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                                {aiInstructions.length}/1200
                              </span>
                            </div>
                          </div>
                          <textarea
                            id="ai-custom-instructions"
                            rows={3}
                            maxLength={1200}
                            disabled={generatingAi || saving}
                            value={aiInstructions}
                            onChange={(e) => setAiInstructions(e.target.value)}
                            placeholder="Optional: Write specific instructions for AI—for example: mention PayPal payout, explain zip-code + email submission in Step 2, use a friendly US tone, or include target keywords..."
                            className={`${INPUT_CLASS} resize-y text-xs bg-white`}
                          />
                          <p className="text-[11px] text-slate-500 mt-1">
                            Leave blank for default formatting, or add custom directions—all fields
                            above and below will generate following your instructions.
                          </p>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-semibold text-slate-700">
                            Lead Description (sub-headline &amp; search keywords)
                          </label>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            {offerDraft.desc.length}/{BLUEPRINT_LIMITS.offerDescMax}
                          </span>
                        </div>
                        <textarea
                          required
                          rows={3}
                          maxLength={BLUEPRINT_LIMITS.offerDescMax}
                          value={offerDraft.desc}
                          onChange={(e) => setOfferDraft({ ...offerDraft, desc: e.target.value })}
                          placeholder="Write a clear summary with natural search terms users look for..."
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className={LABEL_CLASS}>Brand name</label>
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.offerBrandMax}
                            value={offerDraft.brand}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, brand: e.target.value })
                            }
                            placeholder="CashApp"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Reward value</label>
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.offerAmountMax}
                            value={offerDraft.amount}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, amount: e.target.value })
                            }
                            placeholder="$850"
                            className={`${INPUT_CLASS} font-mono tabular-nums`}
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
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className={LABEL_CLASS}>Destination claim URL</label>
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
                          <label className={LABEL_CLASS}>CTA button text (optional)</label>
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.offerButtonTextMax}
                            value={offerDraft.buttonText ?? ''}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, buttonText: e.target.value })
                            }
                            placeholder={`Claim ${offerDraft.amount || '$100'} Offer`}
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className={LABEL_CLASS}>Custom URL slug (optional)</label>
                          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 overflow-hidden focus-within:border-slate-900 focus-within:ring-2 focus-within:ring-slate-900/10">
                            <span className="px-3 py-2.5 text-xs font-mono text-slate-500 border-r border-slate-200 select-none shrink-0">
                              /
                            </span>
                            <input
                              type="text"
                              maxLength={BLUEPRINT_LIMITS.offerSlugMax}
                              value={offerDraft.slug ?? ''}
                              onChange={(e) =>
                                setOfferDraft({ ...offerDraft, slug: e.target.value })
                              }
                              placeholder={buildAutoOfferSlug(offerDraft) || 'auto-from-title'}
                              className="w-full px-3 py-2.5 text-sm font-mono text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none"
                            />
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1">
                            {offerDraft.slug?.trim()
                              ? `Custom URL: /${liveSlugPreview.finalSlug}`
                              : `Auto clean URL: /${liveSlugPreview.finalSlug}`}
                          </p>
                          {(liveSlugPreview.reserved || liveSlugPreview.collided) && (
                            <p className="text-[11px] text-amber-700 mt-0.5">
                              {liveSlugPreview.reserved
                                ? 'Adjusted automatically because that word is reserved.'
                                : 'Adjusted automatically to avoid duplicating another offer URL.'}
                            </p>
                          )}
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Editorial caption (optional)</label>
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.offerBadgeMax}
                            value={offerDraft.badgeText}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, badgeText: e.target.value })
                            }
                            placeholder="Editorially verified listing"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </section>

                    {/* 2. SEO Metadata & Editorial Content */}
                    <section className={SECTION_CARD}>
                      <div className="pb-3.5 border-b border-slate-100">
                        <h2 className="text-sm font-bold text-slate-950">
                          SEO snippet &amp; landing content
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Control Google snippet text, overview prose, step-by-step instructions,
                          and eligibility terms.
                        </p>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <label className="text-xs font-semibold text-slate-700">
                            Custom Google Meta Description (optional · 150–160 chars)
                          </label>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={handleAutoFillMetaDesc}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-blue hover:text-brand-red transition-colors"
                            >
                              <Wand2 className="w-3 h-3" />
                              <span>Auto-fill</span>
                            </button>
                            <span
                              className={`text-[11px] font-mono tabular-nums ${
                                metaDescLen >= 145 && metaDescLen <= 160
                                  ? 'text-emerald-700 font-semibold'
                                  : metaDescLen > 160
                                    ? 'text-amber-700 font-semibold'
                                    : 'text-slate-400'
                              }`}
                            >
                              {metaDescLen}/160
                            </span>
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          maxLength={BLUEPRINT_LIMITS.offerMetaDescMax}
                          value={offerDraft.metaDescription ?? ''}
                          onChange={(e) =>
                            setOfferDraft({ ...offerDraft, metaDescription: e.target.value })
                          }
                          placeholder="Leave blank to auto-generate directly from your headline & lead description..."
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className={LABEL_CLASS}>Detailed overview</label>
                          <textarea
                            rows={4}
                            maxLength={BLUEPRINT_LIMITS.offerDetailsMax}
                            value={offerDraft.details ?? ''}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, details: e.target.value })
                            }
                            placeholder="Comprehensive explanation of what the offer includes..."
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>
                            How to claim steps (one per line)
                          </label>
                          <textarea
                            rows={4}
                            maxLength={BLUEPRINT_LIMITS.offerHowItWorksMax}
                            value={offerDraft.howItWorks ?? ''}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, howItWorks: e.target.value })
                            }
                            placeholder={
                              'Open the Offer Link: Click the action button to open the offer link.\nComplete Survey & Submit Email: Answer the short survey questions and submit your email at the end.\nSelection & Email Reward Delivery: Selected participants are contacted directly via email to receive the reward.'
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className={LABEL_CLASS}>Eligibility requirements</label>
                          <textarea
                            rows={3}
                            maxLength={BLUEPRINT_LIMITS.offerEligibilityMax}
                            value={offerDraft.eligibility ?? ''}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, eligibility: e.target.value })
                            }
                            placeholder="Legal residents of the United States aged 18+..."
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Terms &amp; disclosures</label>
                          <textarea
                            rows={3}
                            maxLength={BLUEPRINT_LIMITS.offerTermsMax}
                            value={offerDraft.terms ?? ''}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, terms: e.target.value })
                            }
                            placeholder="Limit one per household. Sponsor verification rules apply..."
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className={LABEL_CLASS}>Offer destination</label>
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.offerSourceMax}
                            value={offerDraft.verifiedSource ?? ''}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, verifiedSource: e.target.value })
                            }
                            placeholder="External Partner Portal"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Last verified date</label>
                          <input
                            type="date"
                            maxLength={BLUEPRINT_LIMITS.offerVerifiedAtMax}
                            value={offerDraft.lastVerifiedAt ?? ''}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, lastVerifiedAt: e.target.value })
                            }
                            className={`${INPUT_CLASS} font-mono tabular-nums`}
                          />
                        </div>
                      </div>
                    </section>

                    {/* 3. Visuals & Visibility */}
                    <section className={SECTION_CARD}>
                      <div className="pb-3.5 border-b border-slate-100">
                        <h2 className="text-sm font-bold text-slate-950">
                          Banner image &amp; publishing
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Recommended size for your current frame ({activeLandingCopy.bannerAspect}):{' '}
                          <span className="font-mono text-slate-700">
                            {activeBannerMeta.recommendedPx}
                          </span>
                          . ALT text is auto-generated from your headline.
                        </p>
                      </div>

                      <ImageUploadField
                        label="Offer Banner Image (optional — blank uses brand gradient)"
                        value={offerDraft.image}
                        onChange={(nextUrl) => setOfferDraft({ ...offerDraft, image: nextUrl })}
                        onUpload={uploadMedia}
                        maxDimension={1600}
                        presets={PRESET_IMAGES}
                        emptyLabel="Gradient"
                        hidePreview
                        targetAspectRatio={activeBannerMeta.ratio}
                        targetSizeLabel={activeBannerMeta.recommendedPx}
                        helperText={`Best size: ${activeBannerMeta.recommendedPx} (WebP, AVIF, JPG, PNG)`}
                      />

                      <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-5 items-end">
                        <div>
                          <label className={LABEL_CLASS}>Accent color</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={effectiveAccent}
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
                                      ? 'border-slate-950 scale-110 ring-2 ring-slate-900/20'
                                      : 'border-slate-300'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className={LABEL_CLASS}>Display position (1 = top)</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              value={offerDraft.sortOrder}
                              onChange={(e) =>
                                setOfferDraft({ ...offerDraft, sortOrder: Number(e.target.value) })
                              }
                              className={`${INPUT_CLASS} font-mono tabular-nums flex-1`}
                            />
                            <button
                              type="button"
                              onClick={() => setOfferDraft({ ...offerDraft, sortOrder: 0 })}
                              title="Place at top of list"
                              className="px-2.5 py-2.5 text-xs font-semibold text-brand-blue bg-blue-50/70 hover:bg-blue-100 border border-blue-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              Top (#1)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setOfferDraft({
                                  ...offerDraft,
                                  sortOrder:
                                    Math.max(
                                      offers.length,
                                      ...offers.map((o) => Number(o.sortOrder) || 0),
                                    ) + 1,
                                })
                              }
                              title="Place at bottom of list"
                              className="px-2.5 py-2.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              Bottom
                            </button>
                          </div>
                        </div>

                        <label className="flex items-center gap-2.5 pb-2.5 text-xs font-semibold text-slate-800 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={offerDraft.active}
                            onChange={(e) =>
                              setOfferDraft({ ...offerDraft, active: e.target.checked })
                            }
                            className="w-4 h-4 rounded border-slate-300 accent-brand-blue"
                          />
                          <span>Published on live site</span>
                        </label>
                      </div>

                      <OfferLandingStyleControls
                        override={offerOverrideDraft}
                        onChange={(next) => {
                          setOfferOverrideDraft(next);
                          setOfferOverrideDirty(true);
                        }}
                        offerName={offerDraft.name}
                        offerAmount={offerDraft.amount}
                      />
                    </section>

                    {/* 4. Optional Per-Offer Landing Page Text & FAQ Overrides */}
                    <OfferLandingOverrideCard
                      override={offerOverrideDraft}
                      onChange={(next) => {
                        setOfferOverrideDraft(next);
                        setOfferOverrideDirty(true);
                      }}
                      onOpenGlobalLandingTab={() => {
                        setOfferEditorOpen(false);
                        setActiveTab('landing');
                      }}
                    />

                    {/* Bottom Action Bar */}
                    <div className="flex items-center justify-end gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setOfferEditorOpen(false)}
                        className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-6 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
                      >
                        {saving
                          ? 'Saving...'
                          : offerDraft.id
                            ? 'Save changes'
                            : 'Publish offer'}
                      </button>
                    </div>
                  </div>

                  {/* Right Sticky Column: Live Landing Headline + Google Search Preview */}
                  <aside className="xl:col-span-4 space-y-5 xl:sticky xl:top-6">
                    {/* Quick Publish Card */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">Landing page preview</span>
                        <span
                          className={`font-medium ${
                            offerDraft.active ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {offerDraft.active ? 'Published' : 'Hidden draft'}
                        </span>
                      </div>

                      {/* Mini Landing Hero Visual */}
                      <div
                        className={`rounded-lg overflow-hidden border border-slate-200 ${
                          activeLandingCopy.bannerAspect === 'auto'
                            ? 'bg-slate-50'
                            : activeBannerMeta.aspectClass
                        } ${
                          previewBannerFit === 'contain' ? 'bg-slate-50' : ''
                        } flex items-center justify-center text-white relative`}
                        style={
                          offerDraft.image && !previewImgFailed
                            ? undefined
                            : {
                                background: `linear-gradient(135deg, ${effectiveAccent} 0%, #0F172A 100%)`,
                                minHeight: '140px',
                              }
                        }
                      >
                        {offerDraft.image && !previewImgFailed ? (
                          <img
                            src={offerDraft.image}
                            alt={offerDraft.name || 'Offer banner preview'}
                            referrerPolicy="no-referrer"
                            onError={() => setPreviewImgFailed(true)}
                            className={
                              activeLandingCopy.bannerAspect === 'auto'
                                ? 'w-full h-auto max-h-48 object-contain block'
                                : previewBannerFit === 'contain'
                                  ? 'w-full h-full object-contain block'
                                  : `w-full h-full object-cover ${previewPosClass} block`
                            }
                          />
                        ) : (
                          <span className="font-mono text-2xl font-extrabold tabular-nums">
                            {offerDraft.amount || '$100'}
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        <p className="text-[11px] text-slate-500">
                          <span className="font-semibold text-brand-blue">
                            {offerDraft.brand || 'Brand'}
                          </span>{' '}
                          · {offerDraft.category || DEFAULT_OFFER_CATEGORY}
                        </p>
                        <div className="font-display text-lg font-black text-slate-950 leading-[1.12] tracking-tight [text-wrap:balance]">
                          {liveHeadline.segments.map((seg, i) =>
                            seg.accent ? (
                              <span
                                key={i}
                                className="underline underline-offset-4 decoration-2"
                                style={{
                                  color: liveLandingTheme.highlightColor,
                                  textDecorationColor: liveLandingTheme.highlightUnderlineRgba,
                                }}
                              >
                                {seg.text}
                              </span>
                            ) : (
                              <span key={i}>{seg.text}</span>
                            ),
                          )}
                        </div>
                        <div
                          className="w-8 h-0.5 rounded-full"
                          style={{ backgroundColor: liveLandingTheme.highlightColor }}
                        />
                        <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                          {offerDraft.desc || 'Your lead description will appear right below the headline.'}
                        </p>
                        <div className="pt-1">
                          <span
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold shadow-xs"
                            style={{
                              backgroundColor: liveLandingTheme.ctaColor,
                              color: liveLandingTheme.ctaTextColor,
                            }}
                          >
                            <span>
                              {offerDraft.buttonText?.trim() ||
                                `Claim ${offerDraft.amount || '$100'} Offer`}
                            </span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openOfferPreview({
                              ...offerDraft,
                              id: offerDraft.id || '__draft_preview__',
                            })
                          }
                          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 text-xs font-semibold text-brand-blue bg-blue-50/70 hover:bg-blue-100 border border-blue-200/80 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="submit"
                          disabled={saving || generatingAi}
                          className="flex-1 py-2.5 px-4 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
                        >
                          {saving
                            ? 'Saving...'
                            : offerDraft.id
                              ? 'Save changes'
                              : 'Publish offer'}
                        </button>
                      </div>
                    </div>

                    {/* Live Google Search Snippet Preview */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                          <Globe className="w-3.5 h-3.5 text-slate-400" />
                          <span>Google search preview</span>
                        </span>
                        <span
                          className={`text-[11px] font-mono tabular-nums ${
                            liveSeoTitle.length >= 48 && liveSeoTitle.length <= 60
                              ? 'text-emerald-700 font-semibold'
                              : 'text-slate-500'
                          }`}
                        >
                          {liveSeoTitle.length} chars
                        </span>
                      </div>

                      <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200/80 space-y-1">
                        <div className="text-[11px] text-slate-500 truncate font-mono">
                          {originLabel}/{liveSlugPreview.finalSlug}
                        </div>
                        <div className="text-sm font-semibold text-[#1A0DAB] leading-snug line-clamp-2">
                          {liveSeoTitle}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {liveSeoDesc}
                        </p>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                        <span>Title: {liveSeoTitle.length}/60</span>
                        <span>Desc: {liveSeoDesc.length}/160</span>
                      </div>

                      {/* Auto-Indexed Keywords */}
                      <div className="pt-3 border-t border-slate-100 space-y-1.5">
                        <div className="text-[11px] font-semibold text-slate-700">
                          Auto-indexed search keywords
                        </div>
                        {liveKeywords.length > 0 ? (
                          <p className="text-[11px] text-slate-500 leading-relaxed">
                            {liveKeywords.join(' · ')}
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-400">
                            Enter a headline and description to generate ranking keywords
                            automatically.
                          </p>
                        )}
                      </div>
                    </div>
                  </aside>
                </form>
              )}

              {/* ============================================================
                  OFFERS DIRECTORY TABLE
                 ============================================================ */}
              {activeTab === 'offers' && !offerEditorOpen && (
                <div className="space-y-5">
                  {/* Flat 3-Column Metric Row (Real database counts only) */}
                  <dl className="grid grid-cols-3 bg-white border border-slate-200 rounded-xl divide-x divide-slate-200 overflow-hidden">
                    <div className="px-4 sm:px-6 py-4">
                      <dt className="text-xs text-slate-500">Total offers</dt>
                      <dd className="mt-1 text-xl sm:text-2xl font-bold text-slate-950 font-mono tabular-nums">
                        {offerCounts.all}
                      </dd>
                    </div>
                    <div className="px-4 sm:px-6 py-4">
                      <dt className="text-xs text-slate-500">Active live</dt>
                      <dd className="mt-1 text-xl sm:text-2xl font-bold text-emerald-700 font-mono tabular-nums">
                        {offerCounts.active}
                      </dd>
                    </div>
                    <div className="px-4 sm:px-6 py-4">
                      <dt className="text-xs text-slate-500">Hidden drafts</dt>
                      <dd className="mt-1 text-xl sm:text-2xl font-bold text-slate-600 font-mono tabular-nums">
                        {offerCounts.hidden}
                      </dd>
                    </div>
                  </dl>

                  {/* Search & Segmented Status Filter */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={offerQuery}
                        onChange={(e) => setOfferQuery(e.target.value)}
                        placeholder="Search by headline, brand, or value..."
                        className="w-full pl-9 pr-3.5 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                      />
                    </div>
                    <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-lg self-start sm:self-auto">
                      {(['all', 'active', 'hidden'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setOfferFilter(status)}
                          className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                            offerFilter === status
                              ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                              : 'text-slate-600 hover:text-slate-950'
                          }`}
                        >
                          <span>{status}</span>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            {offerCounts[status]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Table / Empty State */}
                  {filteredOffers.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center space-y-3">
                      <p className="text-sm font-semibold text-slate-950">No matching offers</p>
                      <p className="text-xs text-slate-500 max-w-xs mx-auto">
                        {offerQuery || offerFilter !== 'all'
                          ? 'Try clearing your search term or switching the status filter.'
                          : 'Create your first offer to publish a dedicated SEO landing page.'}
                      </p>
                      <div className="pt-2 flex items-center justify-center gap-2">
                        {(offerQuery || offerFilter !== 'all') && (
                          <button
                            type="button"
                            onClick={() => {
                              setOfferQuery('');
                              setOfferFilter('all');
                            }}
                            className="px-3.5 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50"
                          >
                            Reset filters
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={openNewOffer}
                          className="px-4 py-2 text-xs font-semibold bg-brand-blue text-white rounded-lg hover:bg-slate-900 transition-colors"
                        >
                          New offer
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="hidden md:flex items-center justify-between gap-3 px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                        <div className="flex-1 min-w-0">
                          Order &amp; Offer headline
                          {!offerQuery.trim() && offerFilter === 'all' && offers.length > 1 && (
                            <span className="ml-2 text-[11px] font-normal text-slate-400">
                              (Drag rows or use Top / Up / Down / Bottom)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="hidden lg:block w-14 text-right">Value</span>
                          <span className="w-[116px] text-center">Display order</span>
                          <span className="w-[84px] text-center">Visibility</span>
                          <span className="w-[152px] text-right">Preview &amp; Actions</span>
                        </div>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {filteredOffers.map((offer) => {
                          const slug = offerSlugById.get(offer.id) || buildAutoOfferSlug(offer);
                          const isConfirming = confirmDeleteOfferId === offer.id;
                          const fullIndex = offers.findIndex((o) => o.id === offer.id);
                          const isFirst = fullIndex <= 0;
                          const isLast = fullIndex === -1 || fullIndex >= offers.length - 1;
                          const canDrag =
                            !offerQuery.trim() &&
                            offerFilter === 'all' &&
                            offers.length > 1 &&
                            !reordering &&
                            !saving;
                          const isDragging = dragOfferId === offer.id;
                          const isDragTarget =
                            dragOverOfferId === offer.id &&
                            dragOfferId !== null &&
                            dragOfferId !== offer.id;

                          return (
                            <div
                              key={offer.id}
                              draggable={canDrag}
                              onDragStart={(e) => {
                                if (!canDrag) return;
                                setDragOfferId(offer.id);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', offer.id);
                              }}
                              onDragOver={(e) => {
                                if (!canDrag || !dragOfferId || dragOfferId === offer.id) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                if (dragOverOfferId !== offer.id) {
                                  setDragOverOfferId(offer.id);
                                }
                              }}
                              onDragLeave={() => {
                                if (dragOverOfferId === offer.id) {
                                  setDragOverOfferId(null);
                                }
                              }}
                              onDrop={(e) => {
                                if (!canDrag) return;
                                e.preventDefault();
                                void handleDropReorder(offer.id);
                              }}
                              onDragEnd={() => {
                                setDragOfferId(null);
                                setDragOverOfferId(null);
                              }}
                              className={`px-4 sm:px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
                                isDragging
                                  ? 'opacity-50 bg-slate-100'
                                  : isDragTarget
                                    ? 'bg-blue-50/80 ring-2 ring-inset ring-brand-blue/40'
                                    : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {canDrag && (
                                    <span
                                      title="Drag to reorder"
                                      aria-hidden="true"
                                      className="p-1 text-slate-300 hover:text-slate-600 cursor-grab active:cursor-grabbing"
                                    >
                                      <GripVertical className="w-4 h-4" />
                                    </span>
                                  )}
                                  <span
                                    title={`Display position #${fullIndex + 1}`}
                                    className={`inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold tabular-nums ${
                                      isFirst
                                        ? 'bg-brand-blue text-white'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    #{fullIndex + 1}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => openEditOffer(offer)}
                                  className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                                >
                                  <div
                                    className="w-10 h-10 rounded-lg border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center text-white text-xs font-bold"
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
                                    <div className="text-sm font-semibold text-slate-950 group-hover:text-brand-blue transition-colors truncate">
                                      {offer.name}
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate mt-0.5">
                                      <span>{offer.brand}</span>
                                      <span className="text-slate-300" aria-hidden="true">·</span>
                                      <span>{offer.category || DEFAULT_OFFER_CATEGORY}</span>
                                      <span className="hidden lg:inline text-slate-300" aria-hidden="true">
                                        ·
                                      </span>
                                      <span className="hidden lg:inline font-mono text-[11px] text-slate-400 truncate">
                                        /{slug}
                                      </span>
                                    </div>
                                  </div>
                                </button>
                              </div>

                              <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5 shrink-0">
                                <div className="hidden lg:block w-14 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                  {offer.amount}
                                </div>

                                {/* Compact Segmented Position Controls (Top / Up / Down / Bottom) */}
                                <div
                                  className="inline-flex items-center rounded-lg border border-slate-200 bg-white divide-x divide-slate-200 overflow-hidden shrink-0"
                                  role="group"
                                  aria-label={`Reorder ${offer.name}`}
                                >
                                  <button
                                    type="button"
                                    disabled={isFirst || reordering || saving}
                                    onClick={() => void handleMoveOffer(offer, 'top')}
                                    title="Move to top (#1)"
                                    aria-label={`Move ${offer.name} to top`}
                                    className="p-1.5 text-slate-600 hover:bg-blue-50 hover:text-brand-blue disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                  >
                                    <ArrowUpToLine className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isFirst || reordering || saving}
                                    onClick={() => void handleMoveOffer(offer, 'up')}
                                    title="Move up"
                                    aria-label={`Move ${offer.name} up`}
                                    className="p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-950 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isLast || reordering || saving}
                                    onClick={() => void handleMoveOffer(offer, 'down')}
                                    title="Move down"
                                    aria-label={`Move ${offer.name} down`}
                                    className="p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-950 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isLast || reordering || saving}
                                    onClick={() => void handleMoveOffer(offer, 'bottom')}
                                    title="Move to bottom"
                                    aria-label={`Move ${offer.name} to bottom`}
                                    className="p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-950 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                  >
                                    <ArrowDownToLine className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className="lg:hidden font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                    {offer.amount}
                                  </span>
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={offer.active}
                                    disabled={saving}
                                    onClick={() => void handleToggleOfferActive(offer)}
                                    title={
                                      offer.active
                                        ? 'Visible on live site — click to hide'
                                        : 'Hidden draft — click to make live'
                                    }
                                    aria-label={
                                      offer.active
                                        ? `Hide ${offer.name} from public site`
                                        : `Publish ${offer.name} to public site`
                                    }
                                    className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
                                      offer.active
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/80'
                                    }`}
                                  >
                                    <span
                                      className={`w-6 h-3.5 rounded-full relative transition-colors shrink-0 ${
                                        offer.active ? 'bg-emerald-600' : 'bg-slate-400'
                                      }`}
                                    >
                                      <span
                                        className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white transition-all ${
                                          offer.active ? 'left-3' : 'left-0.5'
                                        }`}
                                      />
                                    </span>
                                    <span>{offer.active ? 'Active' : 'Hidden'}</span>
                                  </button>
                                </div>

                                {isConfirming ? (
                                  <div className="flex items-center gap-1.5 min-w-[152px] justify-end">
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => void handleDeleteOffer(offer.id)}
                                      className="px-2.5 py-1 text-[11px] font-semibold bg-brand-red text-white rounded-md hover:bg-[#9E0827] transition-colors whitespace-nowrap"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteOfferId(null)}
                                      className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-950 rounded-md hover:bg-slate-200/70 transition-colors"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-end gap-1 min-w-[152px]">
                                    <button
                                      type="button"
                                      onClick={() => openOfferPreview(offer)}
                                      title="Preview landing page"
                                      aria-label={`Preview ${offer.name}`}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-brand-blue bg-blue-50/70 hover:bg-brand-blue hover:text-white border border-blue-200/80 rounded-lg transition-colors whitespace-nowrap"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Preview</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditOffer(offer)}
                                      title="Edit offer"
                                      aria-label={`Edit ${offer.name}`}
                                      className="p-2 text-slate-500 hover:text-brand-blue rounded-lg hover:bg-slate-100 transition-colors"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => setConfirmDeleteOfferId(offer.id)}
                                      title="Delete offer"
                                      aria-label={`Delete ${offer.name}`}
                                      className="p-2 text-slate-400 hover:text-brand-red rounded-lg hover:bg-red-50 transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================
                  FAQS LIST
                 ============================================================ */}
              {activeTab === 'faqs' && (
                <div className="space-y-4">
                  <div className="relative max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={faqQuery}
                      onChange={(e) => setFaqQuery(e.target.value)}
                      placeholder="Search FAQs..."
                      className="w-full pl-9 pr-3.5 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                    />
                  </div>

                  {filteredFaqs.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center space-y-3">
                      <p className="text-sm font-semibold text-slate-950">No FAQs found</p>
                      <p className="text-xs text-slate-500">
                        Add a frequently asked question for visitors and Google FAQ schema.
                      </p>
                      <button
                        type="button"
                        onClick={openNewFaq}
                        className="px-4 py-2 text-xs font-semibold bg-brand-blue text-white rounded-lg hover:bg-slate-900 transition-colors"
                      >
                        Add FAQ
                      </button>
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                      {filteredFaqs.map((faq) => {
                        const isConfirming = confirmDeleteFaqId === faq.id;
                        return (
                          <div
                            key={faq.id}
                            className="px-4 sm:px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => openEditFaq(faq)}
                              className="min-w-0 flex-1 text-left space-y-1 group"
                            >
                              <div className="text-sm font-semibold text-slate-950 group-hover:text-brand-blue transition-colors">
                                {faq.question}
                              </div>
                              <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                                {faq.answer}
                              </p>
                              <div className="text-[11px] text-slate-400 flex items-center gap-1.5 font-mono tabular-nums pt-0.5">
                                <span>#{faq.sortOrder}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-sans font-medium ${
                                    faq.active ? 'text-emerald-700' : 'text-amber-700'
                                  }`}
                                >
                                  {faq.active ? 'Visible' : 'Hidden'}
                                </span>
                              </div>
                            </button>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {isConfirming ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => void handleDeleteFaq(faq.id)}
                                    className="px-2.5 py-1 text-[11px] font-semibold bg-brand-red text-white rounded-md hover:bg-[#9E0827]"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteFaqId(null)}
                                    className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200/70 rounded-md"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => void handleToggleFaqActive(faq)}
                                    aria-label={
                                      faq.active
                                        ? `Hide FAQ ${faq.question}`
                                        : `Show FAQ ${faq.question}`
                                    }
                                    className="p-2 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
                                  >
                                    {faq.active ? (
                                      <Eye className="w-3.5 h-3.5" />
                                    ) : (
                                      <EyeOff className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditFaq(faq)}
                                    aria-label={`Edit FAQ ${faq.question}`}
                                    className="p-2 text-slate-500 hover:text-brand-blue rounded-lg hover:bg-slate-100 transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => setConfirmDeleteFaqId(faq.id)}
                                    aria-label={`Delete FAQ ${faq.question}`}
                                    className="p-2 text-slate-400 hover:text-brand-red rounded-lg hover:bg-red-50 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================
                  BRAND & HERO TAB
                 ============================================================ */}
              {activeTab === 'hero' && (
                <form onSubmit={handleSaveConfig} className="max-w-3xl space-y-6 pb-8">
                  <section className={SECTION_CARD}>
                    <div className="pb-3.5 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-slate-950">Brand identity</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Site name, accent word, logo, and browser favicon.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Brand name</label>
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
                        <label className={LABEL_CLASS}>Highlight word</label>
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
                        <label className={LABEL_CLASS}>Tagline</label>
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
                        onChange={(nextUrl) =>
                          setConfigDraft({ ...configDraft, logoUrl: nextUrl })
                        }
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
                        helperText="Syncs browser tab, /favicon.ico, manifest & Google Search site icon (192×192 square)"
                      />
                    </div>

                    <ImageUploadField
                      label="Footer Brand Icon (optional)"
                      value={configDraft.footerIconUrl}
                      onChange={(nextUrl) =>
                        setConfigDraft({ ...configDraft, footerIconUrl: nextUrl })
                      }
                      onUpload={uploadMedia}
                      maxDimension={256}
                      preserveTransparency
                      previewShape="square"
                      helperText="Shown next to the footer brand name (leave empty to hide)"
                    />
                  </section>

                  <section className={SECTION_CARD}>
                    <div className="pb-3.5 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-slate-950">Homepage hero</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Primary headline, subtitle, and optional 16:9 showcase banner.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-semibold text-slate-700">
                            Top Hero Badge Text (optional)
                          </label>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            {(configDraft.heroEyebrow || '').length}/{BLUEPRINT_LIMITS.heroEyebrowMax}
                          </span>
                        </div>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.heroEyebrowMax}
                          value={configDraft.heroEyebrow}
                          onChange={(e) =>
                            setConfigDraft({ ...configDraft, heroEyebrow: e.target.value })
                          }
                          placeholder="Reward Radar US · Latest US Online Offers 2026"
                          className={INPUT_CLASS}
                        />
                        <p className="text-[11px] text-slate-500 mt-1.5">
                          Shown in the badge right above your main homepage headline. Leave empty to
                          hide it.
                        </p>
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Headline line 1</label>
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
                        <label className={LABEL_CLASS}>Headline line 2</label>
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
                      <label className={LABEL_CLASS}>Hero subtitle</label>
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
                      targetAspectRatio={16 / 9}
                      targetSizeLabel="1600×900 or 1200×675 px (16:9)"
                      helperText="Recommended 1600×900 or 1200×675 px (16:9 widescreen)"
                    />
                  </section>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-6 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save brand & hero'}
                    </button>
                  </div>
                </form>
              )}

              {/* ============================================================
                  TRUST, SEO & LEGAL TAB
                 ============================================================ */}
              {activeTab === 'sections' && (
                <form onSubmit={handleSaveConfig} className="max-w-3xl space-y-6 pb-8">
                  {/* Technical SEO & Google Search Console (placed first for fast access) */}
                  <section className={SECTION_CARD}>
                    <div className="pb-3.5 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-slate-950">
                        Technical SEO &amp; Google Search Console
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Verify ownership in Google Search Console and submit your dynamic XML
                        sitemap.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>
                        Google Search Console verification code (HTML tag)
                      </label>
                      <input
                        type="text"
                        maxLength={220}
                        placeholder='Paste token or full <meta name="google-site-verification" content="..." /> tag'
                        value={configDraft.googleSiteVerification ?? ''}
                        onChange={(e) =>
                          setConfigDraft({
                            ...configDraft,
                            googleSiteVerification: e.target.value,
                          })
                        }
                        className={`${INPUT_CLASS} font-mono text-xs`}
                      />
                      <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                        In Search Console choose <strong>URL prefix → HTML tag</strong> and paste
                        the token or full tag above. You can also set{' '}
                        <code className="font-mono text-[10px] bg-slate-100 px-1 py-0.5 rounded">
                          GOOGLE_SITE_VERIFICATION
                        </code>{' '}
                        as an environment variable.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                      <a
                        href="/sitemap.xml"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 hover:border-slate-300 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">XML Sitemap</div>
                          <div className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                            {originLabel}/sitemap.xml
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </a>
                      <a
                        href="/robots.txt"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 hover:border-slate-300 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">Robots.txt</div>
                          <div className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                            {originLabel}/robots.txt
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </a>
                    </div>
                  </section>

                  <section className={SECTION_CARD}>
                    <div className="pb-3.5 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-slate-950">Homepage sections</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Headings and trust pillars displayed on the homepage.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Offers heading</label>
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
                        <label className={LABEL_CLASS}>Offers subheading</label>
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
                        <label className={LABEL_CLASS}>About heading</label>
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
                        <label className={LABEL_CLASS}>About subheading</label>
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
                        <label className={LABEL_CLASS}>Pillar 1 title</label>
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
                        <label className={LABEL_CLASS}>Pillar 1 description</label>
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
                        <label className={LABEL_CLASS}>Pillar 2 title</label>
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
                        <label className={LABEL_CLASS}>Pillar 2 description</label>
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

                  <section className={SECTION_CARD}>
                    <div className="pb-3.5 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-slate-950">
                        Editorial identity &amp; contact (E-E-A-T)
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Shown on the About page, Contact page, and offer verification disclosures.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={LABEL_CLASS}>Editorial team / author</label>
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
                        <label className={LABEL_CLASS}>Editorial role / desk</label>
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
                        <label className={LABEL_CLASS}>Support email</label>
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
                        <label className={LABEL_CLASS}>Desk location</label>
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
                        <label className={LABEL_CLASS}>Editorial verification note</label>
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
                        <label className={LABEL_CLASS}>About page content</label>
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
                        <label className={LABEL_CLASS}>FAQ section heading</label>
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
                        <label className={LABEL_CLASS}>Footer region</label>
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

                  <section className={SECTION_CARD}>
                    <div className="pb-3.5 border-b border-slate-100">
                      <h2 className="text-sm font-bold text-slate-950">Footer &amp; legal pages</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Disclaimers, copyright notice, Privacy Policy, and Terms of Service.
                      </p>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Footer disclaimer</label>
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
                        <label className={LABEL_CLASS}>Footer copyright</label>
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
                        <label className={LABEL_CLASS}>Legal column heading</label>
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

                    <div className="border-t border-slate-100 pt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <h3 className="text-xs font-bold text-slate-900">
                          Privacy Policy <span className="font-mono text-slate-400 font-normal">/privacy-policy</span>
                        </h3>
                        <div>
                          <label className={LABEL_CLASS}>Link label</label>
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
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Content</label>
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
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <h3 className="text-xs font-bold text-slate-900">
                          Terms of Service <span className="font-mono text-slate-400 font-normal">/terms</span>
                        </h3>
                        <div>
                          <label className={LABEL_CLASS}>Link label</label>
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
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Content</label>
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
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-6 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save trust, SEO & legal'}
                    </button>
                  </div>
                </form>
              )}

              {/* ============================================================
                  LANDING PAGE TEXT & BANNER FRAMING TAB
                 ============================================================ */}
              {activeTab === 'landing' && (
                <div className="max-w-3xl pb-8">
                  <LandingCopyEditorTab
                    landingCopy={configDraft.landingCopy}
                    onChange={(nextLandingCopy) =>
                      setConfigDraft({ ...configDraft, landingCopy: nextLandingCopy })
                    }
                    onSubmit={handleSaveConfig}
                    saving={saving}
                    initialSection={initialLandingSection}
                  />
                </div>
              )}

              {/* ============================================================
                  ALL SITE TEXT & CATEGORIES EDITOR TAB
                 ============================================================ */}
              {activeTab === 'site-copy' && (
                <div className="max-w-4xl">
                  <SiteCopyEditorTab
                    siteConfig={configDraft}
                    onChange={setConfigDraft}
                    onSubmit={handleSaveConfig}
                    saving={saving}
                  />
                </div>
              )}

              {/* ============================================================
                  SEO MANAGER TAB (8 SECTIONS)
                 ============================================================ */}
              {activeTab === 'seo' && <SeoManagerTab onNotify={notify} />}

              {/* ============================================================
                  API PING TEST TAB
                 ============================================================ */}
              {activeTab === 'api-health' && (
                <div className="max-w-4xl space-y-6 pb-8">
                  <section className={SECTION_CARD}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Activity className="w-4 h-4 text-brand-blue" />
                          <h2 className="text-sm font-bold text-slate-950">
                            Live AI API Key Ping Test
                          </h2>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Send a lightweight test request to every configured Gemini and AI provider
                          API key to verify whether each key is active, valid, and has remaining quota.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={pingingAi}
                          onClick={() => void handleRunPingTest('gemini')}
                          className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          Test Gemini Only
                        </button>
                        <button
                          type="button"
                          disabled={pingingAi}
                          onClick={() => void handleRunPingTest('all')}
                          className="px-4 py-2 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          {pingingAi ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Pinging keys...</span>
                            </>
                          ) : (
                            <>
                              <Activity className="w-3.5 h-3.5" />
                              <span>Run Ping Test</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {pingReport && (
                      <div className="space-y-4 pt-2 border-t border-slate-100">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                            <div className="text-[11px] font-medium text-slate-500">
                              Total Keys
                            </div>
                            <div className="text-lg font-bold font-mono tabular-nums text-slate-950 mt-0.5">
                              {pingReport.summary.totalConfigured}
                            </div>
                          </div>
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                            <div className="text-[11px] font-medium text-emerald-700">
                              Working
                            </div>
                            <div className="text-lg font-bold font-mono tabular-nums text-emerald-800 mt-0.5">
                              {pingReport.summary.working}
                            </div>
                          </div>
                          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
                            <div className="text-[11px] font-medium text-amber-700">
                              Rate Limited
                            </div>
                            <div className="text-lg font-bold font-mono tabular-nums text-amber-800 mt-0.5">
                              {pingReport.summary.rateLimited}
                            </div>
                          </div>
                          <div className="rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5">
                            <div className="text-[11px] font-medium text-red-700">
                              Invalid / Error
                            </div>
                            <div className="text-lg font-bold font-mono tabular-nums text-red-800 mt-0.5">
                              {pingReport.summary.invalid + pingReport.summary.error}
                            </div>
                          </div>
                        </div>

                        {pingReport.results.length === 0 ? (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                            No AI API keys are currently detected on the server. Add{' '}
                            <code className="font-mono font-semibold">GEMINI_API_KEY</code>,{' '}
                            <code className="font-mono font-semibold">GEMINI_API_KEY_2</code>, or{' '}
                            <code className="font-mono font-semibold">GEMINI_API_KEYS</code> in
                            Cloudflare Variables &amp; Secrets, then redeploy and run this test
                            again.
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 overflow-hidden bg-white">
                            {pingReport.results.map((item) => {
                              const badgeClasses =
                                item.status === 'ok'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : item.status === 'rate_limited'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-red-50 text-red-700 border-red-200';
                              const badgeLabel =
                                item.status === 'ok'
                                  ? 'Working'
                                  : item.status === 'rate_limited'
                                    ? 'Rate Limited'
                                    : item.status === 'invalid'
                                      ? 'Invalid Key'
                                      : 'Error';
                              return (
                                <div
                                  key={item.id}
                                  className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                  <div className="space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-xs font-bold text-slate-950">
                                        {item.label}
                                      </span>
                                      <code className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                        {item.envName}
                                      </code>
                                      <code className="text-[11px] font-mono text-slate-500">
                                        {item.maskedKey}
                                      </code>
                                    </div>
                                    <p className="text-xs text-slate-600 break-words">
                                      {item.message}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2.5 shrink-0">
                                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                                      {item.latencyMs} ms
                                    </span>
                                    <span
                                      className={`inline-flex items-center px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${badgeClasses}`}
                                    >
                                      {badgeLabel}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="text-[11px] text-slate-400 font-mono">
                          Last checked: {new Date(pingReport.checkedAt).toLocaleString()}
                        </div>
                      </div>
                    )}
                  </section>

                  <section className={SECTION_CARD}>
                    <h3 className="text-xs font-bold text-slate-900">
                      How to configure multiple Gemini API keys in Cloudflare
                    </h3>
                    <div className="text-xs text-slate-600 space-y-2 leading-relaxed">
                      <p>
                        In Cloudflare Dashboard → <strong>Settings → Variables and Secrets</strong>,
                        add keys as <strong>Secret</strong> using either:
                      </p>
                      <ul className="list-disc pl-5 space-y-1">
                        <li>
                          Separate numbered secrets:{' '}
                          <code className="font-mono text-slate-800">GEMINI_API_KEY</code>,{' '}
                          <code className="font-mono text-slate-800">GEMINI_API_KEY_2</code>,{' '}
                          <code className="font-mono text-slate-800">GEMINI_API_KEY_3</code>, etc.
                        </li>
                        <li>
                          Or one comma-separated secret:{' '}
                          <code className="font-mono text-slate-800">GEMINI_API_KEYS</code> with{' '}
                          <code className="font-mono text-slate-800">key1,key2,key3</code>.
                        </li>
                      </ul>
                    </div>
                  </section>
                </div>
              )}

              {/* ============================================================
                  DATABASE & ACCESS TAB
                 ============================================================ */}
              {activeTab === 'settings' && (
                <div className="max-w-2xl space-y-6 pb-8">
                  <section className={SECTION_CARD}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Database className="w-4 h-4 text-brand-blue" />
                        <h2 className="text-sm font-bold text-slate-950">
                          Database synchronization
                        </h2>
                      </div>
                      <span className="text-xs font-mono text-slate-500">
                        {databaseMode === 'cloudflare-d1' ? 'Cloudflare D1' : 'Local SQLite'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {databaseMode === 'cloudflare-d1'
                        ? 'Connected to Cloudflare D1. All offer, SEO, favicon, logo, and FAQ updates are read from and written directly to D1.'
                        : 'Running on local SQLite storage because Cloudflare D1 environment variables are not configured in this preview environment.'}
                    </p>
                    <div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSeedAll}
                        className="px-4 py-2 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 transition-colors disabled:opacity-50"
                      >
                        <Database className="w-3.5 h-3.5" />
                        <span>
                          {databaseMode === 'cloudflare-d1'
                            ? 'Sync snapshot to Cloudflare D1'
                            : 'Sync snapshot to database'}
                        </span>
                      </button>
                    </div>
                  </section>

                  <form onSubmit={handleGrantAdmin} className={SECTION_CARD}>
                    <div className="flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-slate-700" />
                      <h2 className="text-sm font-bold text-slate-950">
                        Authorize additional admin
                      </h2>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Signed in as{' '}
                      <span className="font-mono font-medium text-slate-900">{user?.email}</span>.
                      Enter the email of an existing registered account to grant admin permissions.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="email"
                        required
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="colleague@example.com"
                        className={`${INPUT_CLASS} flex-1`}
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2.5 bg-slate-900 hover:bg-brand-blue text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        Grant access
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
        subtitle="Published on the homepage and inside FAQPage structured data"
        onClose={() => setFaqEditorOpen(false)}
        onSubmit={handleSaveFaq}
        submitLabel={faqDraft.id ? 'Save changes' : 'Add FAQ'}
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
            placeholder="Clear, accurate answer for visitors..."
            className={INPUT_CLASS}
          />
        </div>
        <div className="grid grid-cols-2 gap-4 items-end">
          <div>
            <label className={LABEL_CLASS}>Sort order</label>
            <input
              type="number"
              min={0}
              max={10000}
              value={faqDraft.sortOrder}
              onChange={(e) => setFaqDraft({ ...faqDraft, sortOrder: Number(e.target.value) })}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>
          <label className="flex items-center gap-2 pb-2.5 text-xs font-semibold text-slate-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={faqDraft.active}
              onChange={(e) => setFaqDraft({ ...faqDraft, active: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 accent-brand-blue"
            />
            <span>Visible on site</span>
          </label>
        </div>
      </EditorSlideOver>

      {/* In-Admin Offer Landing Page Preview Modal */}
      {previewOfferTarget && (() => {
        const isDraftPreview = previewOfferTarget.id === '__draft_preview__';
        const isLiveEditingTarget =
          offerEditorOpen &&
          (isDraftPreview || previewOfferTarget.id === offerDraft.id);
        const modalConfig: SiteConfig = {
          ...configDraft,
          offerLandingOverrides: isLiveEditingTarget
            ? {
                ...(configDraft.offerLandingOverrides ?? {}),
                [previewOfferTarget.id]: offerOverrideDraft,
              }
            : configDraft.offerLandingOverrides,
        };
        const previewSlug =
          (isLiveEditingTarget ? liveSlugPreview.finalSlug : offerSlugById.get(previewOfferTarget.id)) ||
          buildAutoOfferSlug(previewOfferTarget);
        const activeCategories = getActiveCategories(offers, configDraft.categoryOverrides);
        const sameCategory = offers.filter(
          (o) =>
            o.active &&
            o.id !== previewOfferTarget.id &&
            o.category === previewOfferTarget.category,
        );
        const otherCategory = offers.filter(
          (o) =>
            o.active &&
            o.id !== previewOfferTarget.id &&
            o.category !== previewOfferTarget.category,
        );
        const previewRelatedOffers = [...sameCategory, ...otherCategory].slice(0, 3);
        const previewLogoUrl = modalConfig.logoUrl || siteConfig.logoUrl;

        return (
          <div
            className="fixed inset-0 z-80 flex items-center justify-center p-2 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label={`Preview landing page: ${previewOfferTarget.name || 'Offer'}`}
          >
            <div
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
              onClick={() => setPreviewOfferTarget(null)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-6xl h-[92vh] bg-[#F8FAFC] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
              {/* Popup Preview Top Bar */}
              <div className="h-14 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  {previewLogoUrl ? (
                    <img
                      src={previewLogoUrl}
                      alt={brandName}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-md object-cover border border-slate-200 bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-md bg-brand-blue text-white flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  )}
                  <span className="text-xs sm:text-sm font-bold text-slate-950 truncate shrink-0">
                    {brandName}
                  </span>
                  <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="hidden sm:inline font-mono text-xs text-slate-500 truncate">
                    /{previewSlug}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      isDraftPreview
                        ? 'bg-blue-50 text-brand-blue border border-blue-200/80'
                        : previewOfferTarget.active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {isDraftPreview
                      ? 'Unsaved draft'
                      : previewOfferTarget.active
                        ? 'Active live'
                        : 'Hidden draft'}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!offerEditorOpen && !isDraftPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = previewOfferTarget;
                        setPreviewOfferTarget(null);
                        openEditOffer(target);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-brand-blue hover:text-brand-blue rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Edit offer</span>
                    </button>
                  )}
                  {onPreviewOffer && !isDraftPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = previewOfferTarget.id;
                        setPreviewOfferTarget(null);
                        onPreviewOffer(targetId);
                      }}
                      className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                      <span>Open full page</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewOfferTarget(null)}
                    aria-label="Close preview"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-brand-blue rounded-lg transition-colors whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Close</span>
                  </button>
                </div>
              </div>

              {/* Scrollable Landing Page Body */}
              <div
                ref={previewBodyRef}
                className="flex-1 overflow-y-auto overscroll-contain bg-[#F8FAFC]"
              >
                <OfferDetailPage
                  offer={previewOfferTarget}
                  relatedOffers={previewRelatedOffers}
                  categories={activeCategories}
                  siteConfig={modalConfig}
                  loading={false}
                  isAdmin={false}
                  isPreview
                  getOfferPath={(id) =>
                    `/${offerSlugById.get(id) || buildAutoOfferSlug(offers.find((o) => o.id === id) || previewOfferTarget)}`
                  }
                  onNavigatePath={(path) => {
                    if (path === '/' || path === '/#offers') {
                      setPreviewOfferTarget(null);
                    } else if (onPreviewOffer && !isDraftPreview) {
                      setPreviewOfferTarget(null);
                    }
                  }}
                  onSelectOffer={(nextId) => {
                    const next = offers.find((o) => o.id === nextId);
                    if (next) openOfferPreview(next);
                  }}
                  onEditOffer={(editId) => {
                    const target = offers.find((o) => o.id === editId);
                    setPreviewOfferTarget(null);
                    if (target) openEditOffer(target);
                  }}
                />
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
