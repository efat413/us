import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  BarChart3,
  Bot,
  Check,
  Code2,
  ExternalLink,
  FileCode2,
  Globe,
  Info,
  Loader2,
  Map as MapIcon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useCms } from '../contexts/CmsContext';
import { ImageUploadField } from './ImageUploadField';
import {
  ALLOWED_SCHEMA_ORG_TYPES,
  DEFAULT_SEO_SCHEMA,
  detectWholeSiteRobotsBlock,
  finalizeJsonLd,
  isValidGaMeasurementId,
  resolveCanonicalAssetUrl,
  sanitizeGaMeasurementId,
  sanitizeSeoPageSlug,
  validateRedirectNoLoop,
  validateSeoSchema,
  type SeoHealthCategory,
  type SeoHealthReport,
  type SeoHealthSeverity,
  type SeoPageSummary,
  type SeoRedirect,
  type SeoSchemaConfig,
  type SeoSettings,
} from '../types/seo';

type SeoSection =
  | 'global'
  | 'pages'
  | 'robots'
  | 'sitemap'
  | 'redirects'
  | 'tracking'
  | 'schema'
  | 'health';

interface SeoManagerTabProps {
  onNotify: (type: 'ok' | 'err', text: string) => void;
}

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-colors';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1.5';

const SECTION_CARD = 'bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5';

const SEO_SECTIONS: Array<{
  id: SeoSection;
  label: string;
  icon: typeof Globe;
}> = [
  { id: 'global', label: 'Global SEO', icon: Globe },
  { id: 'pages', label: 'Page SEO', icon: FileCode2 },
  { id: 'robots', label: 'robots.txt', icon: Bot },
  { id: 'sitemap', label: 'sitemap.xml', icon: MapIcon },
  { id: 'redirects', label: 'Redirects', icon: ArrowRightLeft },
  { id: 'tracking', label: 'Verification & Tracking', icon: BarChart3 },
  { id: 'schema', label: 'Schema', icon: Code2 },
  { id: 'health', label: 'SEO Health', icon: Activity },
];

function extractGscPreview(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  return (match ? match[1] : trimmed).replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 120);
}

function getCategoryLabel(cat: SeoHealthCategory): string {
  switch (cat) {
    case 'missing-title':
      return 'Missing title';
    case 'duplicate-title':
      return 'Duplicate title';
    case 'missing-description':
      return 'Missing description';
    case 'duplicate-description':
      return 'Duplicate description';
    case 'missing-alt':
      return 'Missing alt text';
    case 'broken-link':
      return 'Broken internal link';
  }
}

export function SeoManagerTab({ onNotify }: SeoManagerTabProps) {
  const {
    uploadMedia,
    fetchAdminSeo,
    saveSeoGlobal,
    saveSeoPage,
    saveSeoRobots,
    restoreDefaultRobots,
    regenerateSitemap,
    toggleSitemapPage,
    createSeoRedirect,
    updateSeoRedirect,
    deleteSeoRedirect,
    saveSeoTracking,
    saveSeoSchema,
    runSeoHealthAudit,
  } = useCms();

  const [section, setSection] = useState<SeoSection>('global');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [origin, setOrigin] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : '',
  );
  const [seoData, setSeoData] = useState<SeoSettings | null>(null);
  const [pages, setPages] = useState<SeoPageSummary[]>([]);
  const [redirects, setRedirects] = useState<SeoRedirect[]>([]);
  const [robotsPreview, setRobotsPreview] = useState('');
  const [sitemapPreview, setSitemapPreview] = useState('');
  const [sitemapUrlCount, setSitemapUrlCount] = useState(0);
  const [health, setHealth] = useState<SeoHealthReport | null>(null);

  // 1. Global SEO draft
  const [globalDraft, setGlobalDraft] = useState({
    siteName: '',
    defaultMetaTitle: '',
    defaultMetaDescription: '',
    defaultSocialImage: '',
    faviconUrl: '',
  });

  // 2. Page SEO state
  const [pageQuery, setPageQuery] = useState('');
  const [pageKindFilter, setPageKindFilter] = useState<'all' | 'home' | 'static' | 'category' | 'offer'>('all');
  const [editingPageKey, setEditingPageKey] = useState<string | null>(null);
  const [pageDraft, setPageDraft] = useState({
    metaTitle: '',
    metaDescription: '',
    slug: '',
    canonicalUrl: '',
    noIndex: false,
    socialTitle: '',
    socialImage: '',
    imageAlt: '',
    includeInSitemap: true,
  });

  // 3. robots.txt state
  const [robotsDraft, setRobotsDraft] = useState('');
  const [robotsConfirmPending, setRobotsConfirmPending] = useState<{ reason: string } | null>(null);

  // 5. Redirects state
  const [editingRedirectId, setEditingRedirectId] = useState<string | null>(null);
  const [redirectDraft, setRedirectDraft] = useState({
    sourcePath: '',
    destinationUrl: '',
    active: true,
  });
  const [confirmDeleteRedirectId, setConfirmDeleteRedirectId] = useState<string | null>(null);
  const [redirectWarning, setRedirectWarning] = useState<string | null>(null);

  // 6. Verification & Tracking draft
  const [trackingDraft, setTrackingDraft] = useState({
    googleSiteVerification: '',
    googleAnalyticsId: '',
  });

  // 7. Schema draft
  const [schemaDraft, setSchemaDraft] = useState<SeoSchemaConfig>(DEFAULT_SEO_SCHEMA);
  const [altNamesText, setAltNamesText] = useState('');
  const [sameAsText, setSameAsText] = useState('');
  const [schemaFieldErrors, setSchemaFieldErrors] = useState<Record<string, string>>({});

  // 8. Health filters
  const [healthCatFilter, setHealthCatFilter] = useState<'all' | SeoHealthCategory>('all');
  const [healthSeverityFilter, setHealthSeverityFilter] = useState<'all' | SeoHealthSeverity>('all');

  const hydrateFromSettings = useCallback((settings: SeoSettings) => {
    setSeoData(settings);
    setGlobalDraft({
      siteName: settings.siteName || '',
      defaultMetaTitle: settings.defaultMetaTitle || '',
      defaultMetaDescription: settings.defaultMetaDescription || '',
      defaultSocialImage: settings.defaultSocialImage || '',
      faviconUrl: settings.faviconUrl || '',
    });
    setRobotsDraft(settings.robotsTxt || '');
    setTrackingDraft({
      googleSiteVerification: settings.googleSiteVerification || '',
      googleAnalyticsId: settings.googleAnalyticsId || '',
    });
    const schema = { ...DEFAULT_SEO_SCHEMA, ...(settings.schema || {}) };
    setSchemaDraft(schema);
    setAltNamesText((schema.alternateNames || []).join(', '));
    setSameAsText((schema.sameAs || []).join('\n'));
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const bundle = await fetchAdminSeo();
      setOrigin(bundle.origin || window.location.origin);
      hydrateFromSettings(bundle.seoSettings);
      setPages(bundle.pages || []);
      setRedirects(bundle.redirects || []);
      setRobotsPreview(bundle.robotsPreview || '');
      setSitemapPreview(bundle.sitemapPreview || '');
      setSitemapUrlCount(bundle.sitemapUrlCount || 0);
      setHealth(bundle.health || null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load SEO settings.');
    } finally {
      setLoading(false);
    }
  }, [fetchAdminSeo, hydrateFromSettings]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openPageEditor = useCallback(
    (page: SeoPageSummary) => {
      setEditingPageKey(page.pageKey);
      setPageDraft({
        metaTitle: page.override?.metaTitle || '',
        metaDescription: page.override?.metaDescription || '',
        slug: page.slug || '',
        canonicalUrl: page.override?.canonicalUrl || '',
        noIndex: typeof page.override?.noIndex === 'boolean' ? page.override.noIndex : page.effectiveNoIndex,
        socialTitle: page.override?.socialTitle || '',
        socialImage: page.override?.socialImage || '',
        imageAlt: page.override?.imageAlt || '',
        includeInSitemap: page.includeInSitemap,
      });
    },
    [],
  );

  const editingPage = useMemo(
    () => (editingPageKey ? pages.find((p) => p.pageKey === editingPageKey) ?? null : null),
    [editingPageKey, pages],
  );

  const filteredPages = useMemo(() => {
    const q = pageQuery.trim().toLowerCase();
    return pages.filter((p) => {
      if (pageKindFilter !== 'all' && p.kind !== pageKindFilter) return false;
      if (!q) return true;
      return (
        p.label.toLowerCase().includes(q) ||
        p.effectivePath.toLowerCase().includes(q) ||
        p.effectiveTitle.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [pageKindFilter, pageQuery, pages]);

  const robotsLiveBlockCheck = useMemo(
    () => detectWholeSiteRobotsBlock(robotsDraft),
    [robotsDraft],
  );

  const liveSchemaValidation = useMemo(() => {
    const alternateNames = altNamesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const sameAs = sameAsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    return validateSeoSchema({
      ...schemaDraft,
      alternateNames,
      sameAs,
    });
  }, [altNamesText, sameAsText, schemaDraft]);

  const schemaJsonPreview = useMemo(() => {
    const s = liveSchemaValidation.sanitized;
    if (!s.enabled) return '// Structured data output is currently disabled.';
    const baseOrigin = (s.siteUrl || origin || 'https://example.com').replace(/\/+$/, '');
    const logoAbsolute = resolveCanonicalAssetUrl(s.logoUrl, baseOrigin);
    const graph: Array<Record<string, unknown>> = [
      {
        '@type': 'WebSite',
        '@id': `${baseOrigin}/#website`,
        name: s.orgName,
        alternateName: s.alternateNames,
        url: `${baseOrigin}/`,
        description: s.description,
        inLanguage: 'en-US',
      },
      {
        '@type': s.orgType,
        '@id': `${baseOrigin}/#organization`,
        name: s.orgName,
        alternateName: s.alternateNames,
        url: `${baseOrigin}/`,
        areaServed: s.areaServed,
        description: s.description,
        ...(logoAbsolute ? { logo: { '@type': 'ImageObject', url: logoAbsolute } } : {}),
        ...(s.contactEmail
          ? {
              contactPoint: {
                '@type': 'ContactPoint',
                contactType: s.contactType || 'editorial support',
                email: s.contactEmail,
                areaServed: s.areaServed,
              },
            }
          : {}),
        sameAs: s.sameAs,
      },
    ];
    if (s.customJsonLd) {
      try {
        const parsed = JSON.parse(s.customJsonLd) as unknown;
        const nodes = Array.isArray(parsed) ? parsed : [parsed];
        for (const node of nodes) {
          if (node && typeof node === 'object' && !Array.isArray(node)) {
            graph.push(node as Record<string, unknown>);
          }
        }
      } catch {
        // Invalid preview ignored
      }
    }
    return JSON.stringify(
      finalizeJsonLd({ '@context': 'https://schema.org', '@graph': graph }, baseOrigin),
      null,
      2,
    );
  }, [liveSchemaValidation.sanitized, origin]);

  const filteredIssues = useMemo(() => {
    if (!health) return [];
    return health.issues.filter((issue) => {
      if (healthCatFilter !== 'all' && issue.category !== healthCatFilter) return false;
      if (healthSeverityFilter !== 'all' && issue.severity !== healthSeverityFilter) return false;
      return true;
    });
  }, [health, healthCatFilter, healthSeverityFilter]);

  const handleSaveGlobal = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await saveSeoGlobal(globalDraft);
      hydrateFromSettings(res.seoSettings);
      onNotify('ok', 'Global SEO settings saved and live immediately.');
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to save global SEO.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePage = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    setBusy(true);
    try {
      const res = await saveSeoPage(editingPage.pageKey, {
        metaTitle: pageDraft.metaTitle.trim(),
        metaDescription: pageDraft.metaDescription.trim(),
        slug:
          editingPage.kind === 'home' || editingPage.kind === 'static'
            ? undefined
            : sanitizeSeoPageSlug(pageDraft.slug) || undefined,
        canonicalUrl: pageDraft.canonicalUrl.trim(),
        noIndex: pageDraft.noIndex,
        socialTitle: pageDraft.socialTitle.trim(),
        socialImage: pageDraft.socialImage.trim(),
        imageAlt: pageDraft.imageAlt.trim(),
        includeInSitemap: pageDraft.includeInSitemap,
      });
      setSeoData(res.seoSettings);
      setPages(res.pages);
      setSitemapPreview(res.sitemapPreview);
      setSitemapUrlCount(res.sitemapUrlCount);
      setEditingPageKey(null);
      onNotify('ok', `SEO saved for "${editingPage.label}".`);
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to save page SEO.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRobots = async (confirmBlockAll = false) => {
    setBusy(true);
    try {
      const res = await saveSeoRobots(robotsDraft, confirmBlockAll);
      if (res.requiresConfirmation) {
        setRobotsConfirmPending({
          reason: res.blockReason || 'This rule blocks search engines from crawling the entire site.',
        });
        return;
      }
      setRobotsConfirmPending(null);
      if (res.seoSettings) setSeoData(res.seoSettings);
      if (res.robotsPreview) setRobotsPreview(res.robotsPreview);
      onNotify(
        res.warning ? 'ok' : 'ok',
        res.warning
          ? `robots.txt saved with warning: ${res.warning}`
          : 'robots.txt saved and live at /robots.txt.',
      );
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to save robots.txt.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreRobots = async () => {
    setBusy(true);
    try {
      const res = await restoreDefaultRobots();
      setRobotsConfirmPending(null);
      setSeoData(res.seoSettings);
      setRobotsDraft(res.seoSettings.robotsTxt);
      setRobotsPreview(res.robotsPreview);
      onNotify('ok', 'Default robots.txt restored and live immediately.');
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to restore robots.txt.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateSitemap = async () => {
    setBusy(true);
    try {
      const res = await regenerateSitemap();
      setSeoData(res.seoSettings);
      setSitemapPreview(res.sitemapPreview);
      setSitemapUrlCount(res.sitemapUrlCount);
      onNotify('ok', `Sitemap regenerated with ${res.sitemapUrlCount} live URLs.`);
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to regenerate sitemap.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSitemap = async (page: SeoPageSummary) => {
    setBusy(true);
    try {
      const res = await toggleSitemapPage(page.pageKey, !page.includeInSitemap);
      setSeoData(res.seoSettings);
      setPages(res.pages);
      setSitemapPreview(res.sitemapPreview);
      setSitemapUrlCount(res.sitemapUrlCount);
      onNotify(
        'ok',
        `"${page.label}" ${!page.includeInSitemap ? 'included in' : 'excluded from'} sitemap.xml.`,
      );
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to update sitemap setting.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRedirect = async (e: FormEvent) => {
    e.preventDefault();
    setRedirectWarning(null);
    const localCheck = validateRedirectNoLoop(
      {
        id: editingRedirectId ?? undefined,
        sourcePath: redirectDraft.sourcePath,
        destinationUrl: redirectDraft.destinationUrl,
        active: redirectDraft.active,
      },
      redirects,
      origin,
    );
    if (!localCheck.ok) {
      onNotify('err', localCheck.error || 'Invalid redirect rule.');
      return;
    }

    setBusy(true);
    try {
      const res = editingRedirectId
        ? await updateSeoRedirect(editingRedirectId, redirectDraft)
        : await createSeoRedirect(redirectDraft);
      setRedirects(res.redirects);
      setEditingRedirectId(null);
      setRedirectDraft({ sourcePath: '', destinationUrl: '', active: true });
      setRedirectWarning(res.warning || localCheck.warning || null);
      onNotify('ok', editingRedirectId ? '301 redirect updated.' : '301 redirect created.');
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to save redirect.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleRedirectActive = async (item: SeoRedirect) => {
    setBusy(true);
    try {
      const res = await updateSeoRedirect(item.id, { active: !item.active });
      setRedirects(res.redirects);
      onNotify('ok', `Redirect "${item.sourcePath}" ${!item.active ? 'enabled' : 'paused'}.`);
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to toggle redirect.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRedirect = async (id: string) => {
    setBusy(true);
    try {
      const res = await deleteSeoRedirect(id);
      setRedirects(res.redirects);
      setConfirmDeleteRedirectId(null);
      if (editingRedirectId === id) {
        setEditingRedirectId(null);
        setRedirectDraft({ sourcePath: '', destinationUrl: '', active: true });
      }
      onNotify('ok', 'Redirect deleted.');
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to delete redirect.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTracking = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidGaMeasurementId(trackingDraft.googleAnalyticsId)) {
      onNotify('err', 'Enter a valid Google Analytics ID (G-XXXXXXXXXX or UA-XXXXXX-X), or leave blank to disable.');
      return;
    }
    setBusy(true);
    try {
      const res = await saveSeoTracking(trackingDraft);
      hydrateFromSettings(res.seoSettings);
      onNotify('ok', 'Verification & tracking tags saved and live.');
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to save tracking settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSchema = async (e: FormEvent) => {
    e.preventDefault();
    if (!liveSchemaValidation.ok) {
      setSchemaFieldErrors(liveSchemaValidation.errors);
      const firstErr = Object.values(liveSchemaValidation.errors)[0];
      onNotify('err', firstErr || 'Fix validation errors before saving schema.');
      return;
    }
    setSchemaFieldErrors({});
    setBusy(true);
    try {
      const res = await saveSeoSchema(liveSchemaValidation.sanitized);
      hydrateFromSettings(res.seoSettings);
      onNotify('ok', 'Structured data schema validated and saved.');
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to save schema.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunHealthAudit = async () => {
    setBusy(true);
    try {
      const res = await runSeoHealthAudit();
      setHealth(res.health);
      onNotify('ok', `SEO health audit complete. Score: ${res.health.score}/100.`);
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Failed to run SEO health audit.');
    } finally {
      setBusy(false);
    }
  };

  const handleJumpToPageKey = (pageKey: string) => {
    const target = pages.find((p) => p.pageKey === pageKey);
    if (!target) return;
    setSection('pages');
    openPageEditor(target);
  };

  if (loading) {
    return (
      <div className="max-w-5xl py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-brand-blue" />
        <p className="text-xs font-medium">Loading live SEO configuration...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-2xl bg-red-50 border border-red-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-red-800">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <h3 className="text-sm font-bold">Could not load SEO settings</h3>
        </div>
        <p className="text-xs text-red-700">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg"
        >
          Retry
        </button>
      </div>
    );
  }

  const issueBadgeCount = health ? health.issues.length : 0;

  return (
    <div className="max-w-5xl space-y-6 pb-10">
      {/* Section Sub-Navigation */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap gap-1.5">
        {SEO_SECTIONS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                if (item.id !== 'pages') setEditingPageKey(null);
              }}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-brand-blue text-white'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
              {item.id === 'health' && issueBadgeCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                    active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {issueBadgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          1. GLOBAL SEO
          ===================================================================== */}
      {section === 'global' && (
        <form onSubmit={handleSaveGlobal} className={SECTION_CARD}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-950">Global SEO Defaults</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Applied across the site and used as fallbacks whenever a page has no custom override.
              </p>
            </div>
            {seoData?.updatedAt && (
              <span className="text-[11px] text-slate-400">
                Updated {new Date(seoData.updatedAt).toLocaleString()}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5">
            <div>
              <label className={LABEL_CLASS} htmlFor="seo-site-name">
                Site Name
              </label>
              <input
                id="seo-site-name"
                type="text"
                maxLength={60}
                value={globalDraft.siteName}
                onChange={(e) => setGlobalDraft({ ...globalDraft, siteName: e.target.value })}
                className={INPUT_CLASS}
                placeholder="Reward Radar US"
                required
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Used in og:site_name, titles, and brand branding across the site.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700" htmlFor="seo-default-title">
                  Default Meta Title
                </label>
                <span
                  className={`text-[11px] font-medium ${
                    globalDraft.defaultMetaTitle.length > 65 ? 'text-amber-600' : 'text-slate-400'
                  }`}
                >
                  {globalDraft.defaultMetaTitle.length} / 60 recommended
                </span>
              </div>
              <input
                id="seo-default-title"
                type="text"
                maxLength={160}
                value={globalDraft.defaultMetaTitle}
                onChange={(e) =>
                  setGlobalDraft({ ...globalDraft, defaultMetaTitle: e.target.value })
                }
                className={INPUT_CLASS}
                placeholder="Reward Radar US – Verified US Online Offers & Free Rewards"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700" htmlFor="seo-default-desc">
                  Default Meta Description
                </label>
                <span
                  className={`text-[11px] font-medium ${
                    globalDraft.defaultMetaDescription.length > 165
                      ? 'text-amber-600'
                      : 'text-slate-400'
                  }`}
                >
                  {globalDraft.defaultMetaDescription.length} / 160 recommended
                </span>
              </div>
              <textarea
                id="seo-default-desc"
                rows={3}
                maxLength={320}
                value={globalDraft.defaultMetaDescription}
                onChange={(e) =>
                  setGlobalDraft({ ...globalDraft, defaultMetaDescription: e.target.value })
                }
                className={INPUT_CLASS}
                placeholder="Discover verified US online offers, free promotional offers, and online rewards USA..."
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <ImageUploadField
                label="Default Social Share Image (OpenGraph / Twitter)"
                value={globalDraft.defaultSocialImage}
                onChange={(url) => setGlobalDraft({ ...globalDraft, defaultSocialImage: url })}
                onUpload={uploadMedia}
                previewShape="wide"
                maxDimension={1200}
                helperText="Recommended 1200 × 630px JPG/PNG/WebP. Upload from your computer or device."
              />
              <ImageUploadField
                label="Favicon"
                value={globalDraft.faviconUrl}
                onChange={(url) => setGlobalDraft({ ...globalDraft, faviconUrl: url })}
                onUpload={uploadMedia}
                previewShape="favicon"
                preserveTransparency
                maxDimension={512}
                helperText="Square PNG, SVG, or ICO uploaded from your device. Updates the live browser tab icon immediately."
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-2"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Save Global SEO
            </button>
          </div>
        </form>
      )}

      {/* =====================================================================
          2. PAGE SEO
          ===================================================================== */}
      {section === 'pages' && !editingPage && (
        <div className={SECTION_CARD}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-950">Page SEO Manager ({pages.length})</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize titles, descriptions, slugs, canonicals, indexing, and social previews for every page.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 self-start"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={pageQuery}
                onChange={(e) => setPageQuery(e.target.value)}
                placeholder="Search by page name, path, slug, or meta title..."
                className={`${INPUT_CLASS} pl-9`}
              />
            </div>
            <select
              value={pageKindFilter}
              onChange={(e) =>
                setPageKindFilter(
                  e.target.value as 'all' | 'home' | 'static' | 'category' | 'offer',
                )
              }
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            >
              <option value="all">All types ({pages.length})</option>
              <option value="home">Homepage</option>
              <option value="static">Static pages</option>
              <option value="category">Categories</option>
              <option value="offer">Offers</option>
            </select>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase tracking-wide text-[10px]">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Page</th>
                  <th className="py-2.5 px-3 font-semibold">Path</th>
                  <th className="py-2.5 px-3 font-semibold">Effective Title</th>
                  <th className="py-2.5 px-3 font-semibold">Indexing</th>
                  <th className="py-2.5 px-3 font-semibold">Sitemap</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPages.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-slate-400">
                      No matching pages found.
                    </td>
                  </tr>
                ) : (
                  filteredPages.map((p) => {
                    const hasCustomOverride = Boolean(
                      p.override?.metaTitle ||
                        p.override?.metaDescription ||
                        p.override?.canonicalUrl ||
                        p.override?.socialTitle ||
                        p.override?.socialImage ||
                        p.override?.customSlug ||
                        typeof p.override?.noIndex === 'boolean',
                    );
                    return (
                      <tr key={p.pageKey} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{p.label}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] uppercase font-bold text-slate-400">
                              {p.kind}
                            </span>
                            {hasCustomOverride && (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-blue-50 text-brand-blue rounded">
                                Custom
                              </span>
                            )}
                            {!p.active && (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-500 rounded">
                                Inactive
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 max-w-[180px] truncate">
                          {p.effectivePath}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 max-w-[260px] truncate">
                          {p.effectiveTitle || <span className="text-red-600 font-semibold">Missing</span>}
                        </td>
                        <td className="py-2.5 px-3">
                          {p.effectiveNoIndex ? (
                            <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-amber-50 text-amber-800 border border-amber-200">
                              noindex
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              index
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {p.includeInSitemap && p.active && !p.effectiveNoIndex ? (
                            <span className="text-emerald-700 font-semibold">Included</span>
                          ) : (
                            <span className="text-slate-400">Excluded</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => openPageEditor(p)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-brand-blue hover:bg-blue-50 rounded-md inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'pages' && editingPage && (
        <form onSubmit={handleSavePage} className={SECTION_CARD}>
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setEditingPageKey(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                aria-label="Back to page list"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-950 truncate">{editingPage.label}</h2>
                <p className="text-[11px] text-slate-500 font-mono truncate">
                  {editingPage.effectivePath}
                </p>
              </div>
            </div>
            <a
              href={editingPage.effectivePath}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 shrink-0"
            >
              View Live
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Live Google SERP Preview */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Search Preview
            </div>
            <div className="text-[11px] text-emerald-700 font-mono truncate">
              {pageDraft.canonicalUrl.trim() || `${origin}${editingPage.effectivePath}`}
            </div>
            <div className="text-sm font-semibold text-blue-800 line-clamp-1">
              {pageDraft.metaTitle.trim() || editingPage.autoTitle}
            </div>
            <div className="text-xs text-slate-600 line-clamp-2">
              {pageDraft.metaDescription.trim() || editingPage.autoDescription}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700" htmlFor="pg-meta-title">
                  Meta Title
                </label>
                <span className="text-[11px] text-slate-400">
                  {(pageDraft.metaTitle || editingPage.autoTitle).length} chars
                </span>
              </div>
              <input
                id="pg-meta-title"
                type="text"
                maxLength={160}
                value={pageDraft.metaTitle}
                onChange={(e) => setPageDraft({ ...pageDraft, metaTitle: e.target.value })}
                className={INPUT_CLASS}
                placeholder={editingPage.autoTitle || 'Leave blank for auto-generated title'}
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700" htmlFor="pg-meta-desc">
                  Meta Description
                </label>
                <span className="text-[11px] text-slate-400">
                  {(pageDraft.metaDescription || editingPage.autoDescription).length} chars
                </span>
              </div>
              <textarea
                id="pg-meta-desc"
                rows={3}
                maxLength={320}
                value={pageDraft.metaDescription}
                onChange={(e) => setPageDraft({ ...pageDraft, metaDescription: e.target.value })}
                className={INPUT_CLASS}
                placeholder={editingPage.autoDescription || 'Leave blank for auto-generated description'}
              />
            </div>

            {editingPage.kind !== 'home' && (
              <div>
                <label className={LABEL_CLASS} htmlFor="pg-slug">
                  URL Slug
                  {editingPage.kind === 'static' && (
                    <span className="ml-1.5 text-[10px] font-medium text-slate-400">
                      (Read-only)
                    </span>
                  )}
                </label>
                <input
                  id="pg-slug"
                  type="text"
                  maxLength={120}
                  value={pageDraft.slug}
                  readOnly={editingPage.kind === 'static'}
                  aria-readonly={editingPage.kind === 'static'}
                  onChange={(e) => {
                    if (editingPage.kind === 'static') return;
                    setPageDraft({ ...pageDraft, slug: e.target.value });
                  }}
                  className={`${INPUT_CLASS} font-mono text-xs ${
                    editingPage.kind === 'static'
                      ? 'bg-slate-50 text-slate-500 cursor-not-allowed'
                      : ''
                  }`}
                  placeholder={editingPage.slug}
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {editingPage.kind === 'static'
                    ? `Built-in page slug is fixed to preserve its live URL: /${editingPage.slug}`
                    : editingPage.kind === 'category'
                      ? `Live URL: /category/${sanitizeSeoPageSlug(pageDraft.slug) || editingPage.slug}`
                      : `Live URL: /${sanitizeSeoPageSlug(pageDraft.slug) || editingPage.slug}`}
                </p>
              </div>
            )}

            <div className={editingPage.kind === 'home' ? 'md:col-span-2' : ''}>
              <label className={LABEL_CLASS} htmlFor="pg-canonical">
                Canonical URL
              </label>
              <input
                id="pg-canonical"
                type="text"
                maxLength={500}
                value={pageDraft.canonicalUrl}
                onChange={(e) => setPageDraft({ ...pageDraft, canonicalUrl: e.target.value })}
                className={INPUT_CLASS}
                placeholder={`${origin}${editingPage.effectivePath}`}
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Leave blank to auto-canonicalize to the page&apos;s own URL.
              </p>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="pg-social-title">
                Social Title (og:title / twitter:title)
              </label>
              <input
                id="pg-social-title"
                type="text"
                maxLength={160}
                value={pageDraft.socialTitle}
                onChange={(e) => setPageDraft({ ...pageDraft, socialTitle: e.target.value })}
                className={INPUT_CLASS}
                placeholder="Defaults to Meta Title"
              />
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="pg-img-alt">
                Social / Primary Image Alt Text
              </label>
              <input
                id="pg-img-alt"
                type="text"
                maxLength={200}
                value={pageDraft.imageAlt}
                onChange={(e) => setPageDraft({ ...pageDraft, imageAlt: e.target.value })}
                className={INPUT_CLASS}
                placeholder="Describe the page image for accessibility and SEO"
              />
            </div>

            <div className="md:col-span-2">
              <ImageUploadField
                label="Social Share Image"
                value={pageDraft.socialImage}
                onChange={(url) => setPageDraft({ ...pageDraft, socialImage: url })}
                onUpload={uploadMedia}
                previewShape="wide"
                maxDimension={1200}
                helperText="Upload an image from your device to override the global social share image for this page."
              />
            </div>

            <div className="flex items-center justify-between p-3.5 border border-slate-200 rounded-lg bg-slate-50/70">
              <div>
                <div className="text-xs font-semibold text-slate-900">Search Engine Indexing</div>
                <div className="text-[11px] text-slate-500">
                  {pageDraft.noIndex
                    ? 'noindex, follow — hidden from search results.'
                    : 'index, follow — eligible to rank in search results.'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPageDraft({ ...pageDraft, noIndex: !pageDraft.noIndex })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  pageDraft.noIndex
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {pageDraft.noIndex ? 'noindex' : 'index'}
              </button>
            </div>

            <div className="flex items-center justify-between p-3.5 border border-slate-200 rounded-lg bg-slate-50/70">
              <div>
                <div className="text-xs font-semibold text-slate-900">Include in sitemap.xml</div>
                <div className="text-[11px] text-slate-500">
                  noindex or inactive pages are automatically excluded.
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPageDraft({ ...pageDraft, includeInSitemap: !pageDraft.includeInSitemap })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  pageDraft.includeInSitemap
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-300'
                }`}
              >
                {pageDraft.includeInSitemap ? 'Included' : 'Excluded'}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setEditingPageKey(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
            >
              Back to list
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-2"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Save Page SEO
            </button>
          </div>
        </form>
      )}

      {/* =====================================================================
          3. ROBOTS.TXT
          ===================================================================== */}
      {section === 'robots' && (
        <div className="space-y-5">
          <div className={SECTION_CARD}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-950">robots.txt Editor</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Changes apply immediately at <span className="font-mono">/robots.txt</span> without redeploying.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/robots.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5"
                >
                  Open Live
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRestoreRobots()}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Default
                </button>
              </div>
            </div>

            {robotsLiveBlockCheck.blocked && (
              <div className="bg-amber-50 border border-amber-300 rounded-lg p-3.5 flex items-start gap-2.5 text-amber-900">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <div className="font-bold">Warning: Whole-site block detected</div>
                  <p>{robotsLiveBlockCheck.reason}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div>
                <label className={LABEL_CLASS} htmlFor="robots-editor">
                  Editable robots.txt
                </label>
                <textarea
                  id="robots-editor"
                  rows={12}
                  value={robotsDraft}
                  onChange={(e) => {
                    setRobotsDraft(e.target.value);
                    setRobotsConfirmPending(null);
                  }}
                  spellCheck={false}
                  className={`${INPUT_CLASS} font-mono text-xs leading-relaxed`}
                />
              </div>
              <div>
                <div className={LABEL_CLASS}>Live Served Preview (/robots.txt)</div>
                <pre className="w-full min-h-[258px] p-3.5 text-xs font-mono leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg overflow-x-auto whitespace-pre-wrap">
                  {robotsPreview || robotsDraft}
                </pre>
                {seoData?.robotsTxtUpdatedAt && (
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Last saved: {new Date(seoData.robotsTxtUpdatedAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>

            {robotsConfirmPending ? (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-red-900">
                  <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <div className="font-bold">Confirm blocking the entire site?</div>
                    <p>{robotsConfirmPending.reason}</p>
                    <p className="text-red-700">
                      Search engines will be instructed not to crawl any page on this site.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setRobotsConfirmPending(null)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveRobots(true)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-50"
                  >
                    Confirm &amp; Save
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveRobots(false)}
                  className="px-5 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  Save robots.txt
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          4. SITEMAP.XML
          ===================================================================== */}
      {section === 'sitemap' && (
        <div className="space-y-5">
          <div className={SECTION_CARD}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-950">XML Sitemap Generator</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically served at <span className="font-mono">/sitemap.xml</span> with{' '}
                  <strong className="text-slate-900">{sitemapUrlCount}</strong> included URLs.
                  {seoData?.sitemapLastGeneratedAt && (
                    <> Last generated {new Date(seoData.sitemapLastGeneratedAt).toLocaleString()}.</>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5"
                >
                  Open Live
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRegenerateSitemap()}
                  className="px-4 py-2 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {busy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  Regenerate
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase tracking-wide text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Page</th>
                    <th className="py-2.5 px-3 font-semibold">URL Path</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Include</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pages.map((p) => {
                    const autoExcluded = !p.active || p.effectiveNoIndex;
                    return (
                      <tr key={p.pageKey} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{p.label}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                          {p.effectivePath}
                        </td>
                        <td className="py-2.5 px-3">
                          {!p.active ? (
                            <span className="text-[11px] text-slate-400">Inactive (auto-excluded)</span>
                          ) : p.effectiveNoIndex ? (
                            <span className="text-[11px] text-amber-700">noindex (auto-excluded)</span>
                          ) : p.includeInSitemap ? (
                            <span className="text-[11px] font-semibold text-emerald-700">In sitemap</span>
                          ) : (
                            <span className="text-[11px] text-slate-500">Manually excluded</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleSitemap(p)}
                            className={`px-3 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                              p.includeInSitemap && !autoExcluded
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                : p.includeInSitemap
                                  ? 'bg-slate-100 text-slate-500 border-slate-200'
                                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {p.includeInSitemap ? 'Included' : 'Excluded'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div>
              <div className={LABEL_CLASS}>Live XML Preview (/sitemap.xml)</div>
              <pre className="w-full max-h-72 p-3.5 text-[11px] font-mono leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg overflow-auto">
                {sitemapPreview}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          5. REDIRECTS (301)
          ===================================================================== */}
      {section === 'redirects' && (
        <div className="space-y-5">
          <form onSubmit={handleSubmitRedirect} className={SECTION_CARD}>
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  {editingRedirectId ? 'Edit 301 Redirect' : 'Add 301 Redirect'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Permanent redirects executed live on the server. Self-loops and cycles are blocked automatically.
                </p>
              </div>
              {editingRedirectId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRedirectId(null);
                    setRedirectDraft({ sourcePath: '', destinationUrl: '', active: true });
                    setRedirectWarning(null);
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS} htmlFor="redir-src">
                  From Path (Source)
                </label>
                <input
                  id="redir-src"
                  type="text"
                  value={redirectDraft.sourcePath}
                  onChange={(e) =>
                    setRedirectDraft({ ...redirectDraft, sourcePath: e.target.value })
                  }
                  placeholder="/old-offer-slug"
                  className={`${INPUT_CLASS} font-mono text-xs`}
                  required
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="redir-dst">
                  To URL (Destination)
                </label>
                <input
                  id="redir-dst"
                  type="text"
                  value={redirectDraft.destinationUrl}
                  onChange={(e) =>
                    setRedirectDraft({ ...redirectDraft, destinationUrl: e.target.value })
                  }
                  placeholder="/new-offer-slug or https://..."
                  className={`${INPUT_CLASS} font-mono text-xs`}
                  required
                />
              </div>
            </div>

            {redirectWarning && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{redirectWarning}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={redirectDraft.active}
                  onChange={(e) =>
                    setRedirectDraft({ ...redirectDraft, active: e.target.checked })
                  }
                  className="rounded border-slate-300 text-brand-blue focus:ring-brand-blue"
                />
                Active immediately
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : editingRedirectId ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                {editingRedirectId ? 'Save Changes' : 'Add 301 Redirect'}
              </button>
            </div>
          </form>

          <div className={SECTION_CARD}>
            <h3 className="text-sm font-bold text-slate-950">
              Configured Redirects ({redirects.length})
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase tracking-wide text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">From</th>
                    <th className="py-2.5 px-3 font-semibold">To</th>
                    <th className="py-2.5 px-3 font-semibold">Code</th>
                    <th className="py-2.5 px-3 font-semibold">Hits</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {redirects.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-4 text-center text-slate-400">
                        No 301 redirects configured yet.
                      </td>
                    </tr>
                  ) : (
                    redirects.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-slate-900">
                          {r.sourcePath}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 max-w-[260px] truncate">
                          {r.destinationUrl}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">301</td>
                        <td className="py-2.5 px-3 text-slate-600">{r.hitCount ?? 0}</td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleRedirectActive(r)}
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${
                              r.active
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {r.active ? 'Active' : 'Paused'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRedirectId(r.id);
                                setRedirectDraft({
                                  sourcePath: r.sourcePath,
                                  destinationUrl: r.destinationUrl,
                                  active: r.active,
                                });
                                setRedirectWarning(null);
                              }}
                              className="p-1.5 text-slate-600 hover:text-brand-blue hover:bg-blue-50 rounded"
                              aria-label={`Edit redirect ${r.sourcePath}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteRedirectId === r.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeleteRedirect(r.id)}
                                  className="px-2 py-1 text-[10px] font-bold bg-red-700 text-white rounded hover:bg-red-800"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteRedirectId(null)}
                                  className="px-1.5 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 rounded"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRedirectId(r.id)}
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded"
                                aria-label={`Delete redirect ${r.sourcePath}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          6. VERIFICATION & TRACKING
          ===================================================================== */}
      {section === 'tracking' && (
        <form onSubmit={handleSaveTracking} className={SECTION_CARD}>
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-950">Verification &amp; Tracking</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Injected directly into the HTML head of every live page without redeploying.
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <label className={LABEL_CLASS} htmlFor="seo-gsc">
                Google Search Console Verification Tag
              </label>
              <input
                id="seo-gsc"
                type="text"
                value={trackingDraft.googleSiteVerification}
                onChange={(e) =>
                  setTrackingDraft({ ...trackingDraft, googleSiteVerification: e.target.value })
                }
                placeholder='Paste the token or full <meta name="google-site-verification" content="..." /> tag'
                className={`${INPUT_CLASS} font-mono text-xs`}
              />
              {trackingDraft.googleSiteVerification.trim() && (
                <p className="text-[11px] text-slate-500 mt-1.5 font-mono">
                  Output:{' '}
                  {`<meta name="google-site-verification" content="${extractGscPreview(trackingDraft.googleSiteVerification)}" />`}
                </p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="seo-ga">
                Google Analytics ID (GA4 / UA)
              </label>
              <input
                id="seo-ga"
                type="text"
                value={trackingDraft.googleAnalyticsId}
                onChange={(e) =>
                  setTrackingDraft({ ...trackingDraft, googleAnalyticsId: e.target.value })
                }
                placeholder="G-XXXXXXXXXX"
                className={`${INPUT_CLASS} font-mono text-xs`}
              />
              {!isValidGaMeasurementId(trackingDraft.googleAnalyticsId) ? (
                <p className="text-[11px] text-red-600 mt-1.5">
                  Must match GA4 format (G-XXXXXXXXXX) or Universal Analytics (UA-XXXXXX-X).
                </p>
              ) : sanitizeGaMeasurementId(trackingDraft.googleAnalyticsId) ? (
                <p className="text-[11px] text-emerald-700 mt-1.5">
                  Live tracking active with ID:{' '}
                  <span className="font-mono font-semibold">
                    {sanitizeGaMeasurementId(trackingDraft.googleAnalyticsId)}
                  </span>
                </p>
              ) : (
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Leave empty to disable Google Analytics script injection.
                </p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
            <button
              type="submit"
              disabled={busy || !isValidGaMeasurementId(trackingDraft.googleAnalyticsId)}
              className="px-5 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-2"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Save Tracking Tags
            </button>
          </div>
        </form>
      )}

      {/* =====================================================================
          7. SCHEMA (STRUCTURED DATA)
          ===================================================================== */}
      {section === 'schema' && (
        <form onSubmit={handleSaveSchema} className={SECTION_CARD}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-950">Structured Data (JSON-LD Schema)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Validated before saving to prevent broken rich-result markup.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSchemaDraft({ ...schemaDraft, enabled: !schemaDraft.enabled })}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors self-start ${
                schemaDraft.enabled
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-300'
              }`}
            >
              {schemaDraft.enabled ? 'Schema Enabled' : 'Schema Disabled'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="sch-type">
                Organization Type
              </label>
              <select
                id="sch-type"
                value={schemaDraft.orgType}
                onChange={(e) =>
                  setSchemaDraft({
                    ...schemaDraft,
                    orgType: e.target.value as SeoSchemaConfig['orgType'],
                  })
                }
                className={INPUT_CLASS}
              >
                {ALLOWED_SCHEMA_ORG_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="sch-name">
                Organization Name
              </label>
              <input
                id="sch-name"
                type="text"
                value={schemaDraft.orgName}
                onChange={(e) => setSchemaDraft({ ...schemaDraft, orgName: e.target.value })}
                className={INPUT_CLASS}
              />
              {(schemaFieldErrors.orgName || liveSchemaValidation.errors.orgName) && (
                <p className="text-[11px] text-red-600 mt-1">
                  {schemaFieldErrors.orgName || liveSchemaValidation.errors.orgName}
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label className={LABEL_CLASS} htmlFor="sch-alt">
                Alternate Names (comma-separated)
              </label>
              <input
                id="sch-alt"
                type="text"
                value={altNamesText}
                onChange={(e) => setAltNamesText(e.target.value)}
                placeholder="Reward Radar, Reward Radar US Online Offers"
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2">
              <label className={LABEL_CLASS} htmlFor="sch-desc">
                Schema Description
              </label>
              <textarea
                id="sch-desc"
                rows={2}
                value={schemaDraft.description}
                onChange={(e) => setSchemaDraft({ ...schemaDraft, description: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="sch-url">
                Canonical Site URL (optional)
              </label>
              <input
                id="sch-url"
                type="text"
                value={schemaDraft.siteUrl}
                onChange={(e) => setSchemaDraft({ ...schemaDraft, siteUrl: e.target.value })}
                placeholder="https://example.com"
                className={INPUT_CLASS}
              />
              {(schemaFieldErrors.siteUrl || liveSchemaValidation.errors.siteUrl) && (
                <p className="text-[11px] text-red-600 mt-1">
                  {schemaFieldErrors.siteUrl || liveSchemaValidation.errors.siteUrl}
                </p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="sch-area">
                Area Served
              </label>
              <input
                id="sch-area"
                type="text"
                value={schemaDraft.areaServed}
                onChange={(e) => setSchemaDraft({ ...schemaDraft, areaServed: e.target.value })}
                placeholder="US"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="sch-email">
                Contact Email
              </label>
              <input
                id="sch-email"
                type="email"
                value={schemaDraft.contactEmail}
                onChange={(e) => setSchemaDraft({ ...schemaDraft, contactEmail: e.target.value })}
                placeholder="editorial@rewardradarus.com"
                className={INPUT_CLASS}
              />
              {(schemaFieldErrors.contactEmail || liveSchemaValidation.errors.contactEmail) && (
                <p className="text-[11px] text-red-600 mt-1">
                  {schemaFieldErrors.contactEmail || liveSchemaValidation.errors.contactEmail}
                </p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="sch-ctype">
                Contact Type
              </label>
              <input
                id="sch-ctype"
                type="text"
                value={schemaDraft.contactType}
                onChange={(e) => setSchemaDraft({ ...schemaDraft, contactType: e.target.value })}
                placeholder="editorial support"
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2">
              <ImageUploadField
                label="Organization Logo (upload from device)"
                value={schemaDraft.logoUrl}
                onChange={(url) => setSchemaDraft({ ...schemaDraft, logoUrl: url })}
                onUpload={uploadMedia}
                previewShape="square"
                maxDimension={512}
                helperText="Upload a square PNG, JPG, or WebP logo file from your computer or device."
              />
              {(schemaFieldErrors.logoUrl || liveSchemaValidation.errors.logoUrl) && (
                <p className="text-[11px] text-red-600 mt-1">
                  {schemaFieldErrors.logoUrl || liveSchemaValidation.errors.logoUrl}
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label className={LABEL_CLASS} htmlFor="sch-sameas">
                Social / Profile URLs (sameAs, one URL per line)
              </label>
              <textarea
                id="sch-sameas"
                rows={3}
                value={sameAsText}
                onChange={(e) => setSameAsText(e.target.value)}
                placeholder={'https://twitter.com/...\nhttps://facebook.com/...'}
                className={`${INPUT_CLASS} font-mono text-xs`}
              />
              {(schemaFieldErrors.sameAs || liveSchemaValidation.errors.sameAs) && (
                <p className="text-[11px] text-red-600 mt-1">
                  {schemaFieldErrors.sameAs || liveSchemaValidation.errors.sameAs}
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label className={LABEL_CLASS} htmlFor="sch-custom">
                Custom JSON-LD Nodes (optional object or array)
              </label>
              <textarea
                id="sch-custom"
                rows={6}
                spellCheck={false}
                value={schemaDraft.customJsonLd}
                onChange={(e) => setSchemaDraft({ ...schemaDraft, customJsonLd: e.target.value })}
                placeholder={'{\n  "@type": "SpecialAnnouncement",\n  "name": "Example"\n}'}
                className={`${INPUT_CLASS} font-mono text-xs leading-relaxed`}
              />
              {(schemaFieldErrors.customJsonLd || liveSchemaValidation.errors.customJsonLd) && (
                <p className="text-[11px] text-red-600 mt-1">
                  {schemaFieldErrors.customJsonLd || liveSchemaValidation.errors.customJsonLd}
                </p>
              )}
            </div>
          </div>

          <div>
            <div className={LABEL_CLASS}>Live JSON-LD Output Preview</div>
            <pre className="w-full max-h-64 p-3.5 text-[11px] font-mono leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg overflow-auto">
              {schemaJsonPreview}
            </pre>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
            <button
              type="submit"
              disabled={busy || !liveSchemaValidation.ok}
              className="px-5 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-2"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Validate &amp; Save Schema
            </button>
          </div>
        </form>
      )}

      {/* =====================================================================
          8. SEO HEALTH AUDIT
          ===================================================================== */}
      {section === 'health' && (
        <div className="space-y-5">
          <div className={SECTION_CARD}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-950">SEO Health Audit</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Checks missing or duplicate titles &amp; descriptions, missing image alt text, and broken internal links.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRunHealthAudit()}
                className="px-4 py-2 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center gap-1.5 self-start"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Re-run Audit
              </button>
            </div>

            {health ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                  <div className="col-span-2 sm:col-span-1 bg-slate-50 border border-slate-200 rounded-lg p-3 text-center">
                    <div
                      className={`text-2xl font-black ${
                        health.score >= 90
                          ? 'text-emerald-700'
                          : health.score >= 70
                            ? 'text-amber-600'
                            : 'text-red-700'
                      }`}
                    >
                      {health.score}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-slate-500 mt-0.5">
                      Health Score
                    </div>
                  </div>
                  {[
                    { label: 'Missing Titles', value: health.counts.missingTitles, cat: 'missing-title' as const },
                    { label: 'Dup. Titles', value: health.counts.duplicateTitles, cat: 'duplicate-title' as const },
                    { label: 'Missing Desc.', value: health.counts.missingDescriptions, cat: 'missing-description' as const },
                    { label: 'Dup. Desc.', value: health.counts.duplicateDescriptions, cat: 'duplicate-description' as const },
                    { label: 'Missing Alt', value: health.counts.missingAltText, cat: 'missing-alt' as const },
                    { label: 'Broken Links', value: health.counts.brokenInternalLinks, cat: 'broken-link' as const },
                  ].map((card) => (
                    <button
                      key={card.cat}
                      type="button"
                      onClick={() =>
                        setHealthCatFilter((prev) => (prev === card.cat ? 'all' : card.cat))
                      }
                      className={`border rounded-lg p-3 text-center transition-colors ${
                        healthCatFilter === card.cat
                          ? 'border-brand-blue bg-blue-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`text-xl font-bold ${
                          card.value > 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {card.value}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-600 mt-0.5">
                        {card.label}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-slate-500">
                    Checked {health.totalPagesChecked} pages, {health.totalImagesChecked} images,{' '}
                    {health.totalLinksChecked} internal links.
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={healthCatFilter}
                      onChange={(e) =>
                        setHealthCatFilter(e.target.value as 'all' | SeoHealthCategory)
                      }
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="all">All categories</option>
                      <option value="missing-title">Missing titles</option>
                      <option value="duplicate-title">Duplicate titles</option>
                      <option value="missing-description">Missing descriptions</option>
                      <option value="duplicate-description">Duplicate descriptions</option>
                      <option value="missing-alt">Missing alt text</option>
                      <option value="broken-link">Broken internal links</option>
                    </select>
                    <select
                      value={healthSeverityFilter}
                      onChange={(e) =>
                        setHealthSeverityFilter(e.target.value as 'all' | SeoHealthSeverity)
                      }
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="all">All severities</option>
                      <option value="critical">Critical</option>
                      <option value="warning">Warning</option>
                      <option value="info">Info</option>
                    </select>
                  </div>
                </div>

                {filteredIssues.length === 0 ? (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-6 text-center space-y-1">
                    <Check className="w-6 h-6 text-emerald-700 mx-auto" />
                    <div className="text-sm font-bold text-emerald-900">No issues found</div>
                    <p className="text-xs text-emerald-700">
                      {health.issues.length === 0
                        ? 'Your titles, descriptions, alt text, and internal links look healthy.'
                        : 'No issues match the selected filter.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredIssues.map((issue) => (
                      <div
                        key={issue.id}
                        className={`border rounded-lg p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                          issue.severity === 'critical'
                            ? 'bg-red-50/60 border-red-200'
                            : issue.severity === 'warning'
                              ? 'bg-amber-50/60 border-amber-200'
                              : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {issue.severity === 'critical' ? (
                            <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                          ) : issue.severity === 'warning' ? (
                            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                          ) : (
                            <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          )}
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900">{issue.title}</span>
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded bg-white border border-slate-200 text-slate-600">
                                {getCategoryLabel(issue.category)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700">{issue.detail}</p>
                            <p className="text-[11px] text-slate-500">{issue.recommendation}</p>
                          </div>
                        </div>
                        {issue.pageKey && (
                          <button
                            type="button"
                            onClick={() => handleJumpToPageKey(issue.pageKey!)}
                            className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 rounded-lg shrink-0 self-start"
                          >
                            Fix in Page SEO
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">
                Click &ldquo;Re-run Audit&rdquo; to scan your site.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
