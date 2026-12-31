import {
  useCallback,
  useContext,
  createContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  sanitizeFaq,
  sanitizeOffer,
  sanitizeReview,
  sanitizeSiteConfig,
  sanitizeWinner,
  type FaqItem,
  type OfferItem,
  type ReviewItem,
  type SiteConfig,
  type WinnerItem,
} from '../types/cms';
import {
  DEFAULT_SEO_SETTINGS,
  type SeoHealthReport,
  type SeoPageOverride,
  type SeoPageSummary,
  type SeoRedirect,
  type SeoSchemaConfig,
  type SeoSettings,
} from '../types/seo';

export interface AdminSeoBundle {
  origin: string;
  seoSettings: SeoSettings;
  pages: SeoPageSummary[];
  redirects: SeoRedirect[];
  robotsPreview: string;
  sitemapPreview: string;
  sitemapUrlCount: number;
  health: SeoHealthReport;
}

export interface SaveSeoRobotsResult {
  saved: boolean;
  requiresConfirmation?: boolean;
  blockReason?: string;
  warning?: string;
  seoSettings?: SeoSettings;
  robotsPreview?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
}

export type AiOfferProvider = 'auto' | 'gemini' | 'openai' | 'grok' | 'claude';

export interface GeneratedOfferDraft {
  name: string;
  brand: string;
  amount: string;
  category: string;
  desc: string;
  buttonText: string;
  badgeText: string;
  metaDescription: string;
  details: string;
  howItWorks: string;
  eligibility: string;
  terms: string;
  verifiedSource: string;
}

export interface GenerateOfferResult {
  suggestion: GeneratedOfferDraft;
  providerUsed: 'gemini' | 'openai' | 'grok' | 'claude';
  geminiKeySlot?: number;
  geminiTotalKeys?: number;
}

export type ApiKeyPingStatus = 'ok' | 'rate_limited' | 'invalid' | 'error';

export interface ApiKeyPingResult {
  id: string;
  provider: 'gemini' | 'openai' | 'grok' | 'claude';
  label: string;
  envName: string;
  maskedKey: string;
  status: ApiKeyPingStatus;
  httpStatus: number;
  latencyMs: number;
  cooldownActive: boolean;
  message: string;
}

export interface ApiKeyPingResponse {
  checkedAt: string;
  summary: {
    totalConfigured: number;
    working: number;
    rateLimited: number;
    invalid: number;
    error: number;
    geminiTotal: number;
    geminiWorking: number;
  };
  results: ApiKeyPingResult[];
}

interface CmsContextValue {
  authReady: boolean;
  user: AuthUser | null;
  isAdmin: boolean;
  needsAdminSetup: boolean;
  ownerEmailHint: string;
  databaseMode: 'cloudflare-d1' | 'local-sqlite';
  loadingData: boolean;
  hasLoadedContent: boolean;
  contentError: string | null;
  isDatabaseSeeded: boolean;
  siteConfig: SiteConfig;
  seoSettings: SeoSettings;
  offers: OfferItem[];
  winners: WinnerItem[];
  reviews: ReviewItem[];
  faqs: FaqItem[];
  refreshAll: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  setupOwnerAccount: (email: string, password: string, displayName: string) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<string>;
  confirmPasswordReset: (params: {
    email?: string;
    code?: string;
    token?: string;
    newPassword: string;
  }) => Promise<boolean>;
  logout: () => Promise<void>;
  saveSiteConfig: (nextConfig: SiteConfig) => Promise<SiteConfig>;
  upsertOffer: (offer: OfferItem) => Promise<OfferItem>;
  deleteOffer: (id: string) => Promise<void>;
  reorderOffers: (orderedIds: string[]) => Promise<void>;
  generateOfferWithAi: (input: {
    name: string;
    brand?: string;
    amount?: string;
    category?: string;
    url?: string;
    provider?: AiOfferProvider;
    instructions?: string;
  }) => Promise<GenerateOfferResult>;
  pingAiKeys: (provider?: 'all' | 'gemini' | 'openai' | 'grok' | 'claude') => Promise<ApiKeyPingResponse>;
  upsertWinner: (winner: WinnerItem) => Promise<void>;
  deleteWinner: (id: string) => Promise<void>;
  upsertReview: (review: ReviewItem) => Promise<void>;
  deleteReview: (id: string) => Promise<void>;
  upsertFaq: (faq: FaqItem) => Promise<void>;
  deleteFaq: (id: string) => Promise<void>;
  seedDefaultsToDatabase: () => Promise<void>;
  grantAdminRole: (email: string) => Promise<void>;
  uploadMedia: (dataUrl: string) => Promise<string>;
  fetchAdminSeo: () => Promise<AdminSeoBundle>;
  saveSeoGlobal: (payload: {
    siteName: string;
    defaultMetaTitle: string;
    defaultMetaDescription: string;
    defaultSocialImage: string;
    faviconUrl: string;
  }) => Promise<{ seoSettings: SeoSettings; siteConfig: SiteConfig }>;
  saveSeoPage: (
    pageKey: string,
    payload: Partial<SeoPageOverride> & { slug?: string },
  ) => Promise<{
    seoSettings: SeoSettings;
    pages: SeoPageSummary[];
    sitemapPreview: string;
    sitemapUrlCount: number;
  }>;
  saveSeoRobots: (robotsTxt: string, confirmBlockAll?: boolean) => Promise<SaveSeoRobotsResult>;
  restoreDefaultRobots: () => Promise<{ seoSettings: SeoSettings; robotsPreview: string }>;
  regenerateSitemap: () => Promise<{
    seoSettings: SeoSettings;
    sitemapPreview: string;
    sitemapUrlCount: number;
    urls: string[];
    generatedAt: string;
  }>;
  toggleSitemapPage: (
    pageKey: string,
    includeInSitemap: boolean,
  ) => Promise<{
    seoSettings: SeoSettings;
    pages: SeoPageSummary[];
    sitemapPreview: string;
    sitemapUrlCount: number;
  }>;
  createSeoRedirect: (payload: {
    sourcePath: string;
    destinationUrl: string;
    active?: boolean;
  }) => Promise<{ redirect?: SeoRedirect; redirects: SeoRedirect[]; warning?: string }>;
  updateSeoRedirect: (
    id: string,
    payload: { sourcePath?: string; destinationUrl?: string; active?: boolean },
  ) => Promise<{ redirect?: SeoRedirect; redirects: SeoRedirect[]; warning?: string }>;
  deleteSeoRedirect: (id: string) => Promise<{ deleted: string; redirects: SeoRedirect[] }>;
  saveSeoTracking: (payload: {
    googleSiteVerification: string;
    googleAnalyticsId: string;
  }) => Promise<{ seoSettings: SeoSettings; siteConfig: SiteConfig }>;
  saveSeoSchema: (
    payload: Partial<SeoSchemaConfig>,
  ) => Promise<{ seoSettings: SeoSettings }>;
  runSeoHealthAudit: () => Promise<{ health: SeoHealthReport }>;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
}

const EMPTY_SITE_CONFIG: SiteConfig = {
  brandName: '',
  brandAccent: '',
  brandTagline: '',
  logoUrl: '',
  faviconUrl: '',
  footerIconUrl: '',
  topBannerPrefix: '',
  topBannerBadge: '',
  bannerAnnouncements: [],
  heroEyebrow: '',
  heroTitleLine1: '',
  heroTitleLine2: '',
  heroSubtitle: '',
  heroCtaLabel: '',
  heroImageUrl: '',
  trustBadges: [],
  offersHeading: '',
  offersSubheading: '',
  aboutHeading: '',
  aboutSubheading: '',
  aboutFeature1Title: '',
  aboutFeature1Desc: '',
  aboutFeature2Title: '',
  aboutFeature2Desc: '',
  winnersHeading: '',
  winnersSubheading: '',
  reviewsHeading: '',
  reviewsSubheading: '',
  ratingScore: '',
  totalReviewsText: '',
  faqHeading: '',
  footerDisclaimer: '',
  footerCopyright: '',
  footerRegion: '',
  footerLinksHeading: '',
  privacyPolicyLabel: '',
  privacyPolicyUrl: '',
  privacyPolicyContent: '',
  termsOfServiceLabel: '',
  termsOfServiceUrl: '',
  termsOfServiceContent: '',
  editorialName: '',
  editorialRole: '',
  editorialNote: '',
  contactEmail: '',
  contactLocation: '',
  aboutFullContent: '',
  googleSiteVerification: '',
};

interface InitialCmsPayload {
  siteConfig?: SiteConfig;
  seoSettings?: SeoSettings;
  offers?: OfferItem[];
  faqs?: FaqItem[];
  isDatabaseSeeded?: boolean;
  fromDatabase?: boolean;
}

declare global {
  interface Window {
    __INITIAL_CMS_DATA__?: InitialCmsPayload;
  }
}

function readInitialCmsPayload(): InitialCmsPayload | null {
  if (typeof window === 'undefined' || !window.__INITIAL_CMS_DATA__) {
    return null;
  }
  const payload = window.__INITIAL_CMS_DATA__;
  if (
    !payload ||
    typeof payload !== 'object' ||
    payload.fromDatabase !== true ||
    !payload.siteConfig?.brandName
  ) {
    return null;
  }
  return payload;
}

const CmsContext = createContext<CmsContextValue | null>(null);

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
  onUnauthorized?: () => void,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Cache-Control', 'no-cache');
  headers.set('Pragma', 'no-cache');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...options,
    cache: 'no-store',
    headers,
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    if (response.status === 401 && onUnauthorized) {
      onUnauthorized();
    }
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload;
}

export function CmsProvider({ children }: { children: ReactNode }) {
  const initialPayload = useMemo(() => readInitialCmsPayload(), []);
  const [authReady, setAuthReady] = useState(false);
  // Bearer token stored strictly in React state memory (never persisted to browser storage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [ownerEmailHint, setOwnerEmailHint] = useState('adnan76541ashik@gmail.com');
  const [databaseMode, setDatabaseMode] = useState<'cloudflare-d1' | 'local-sqlite'>('cloudflare-d1');
  const [loadingData, setLoadingData] = useState(!initialPayload);
  const [hasLoadedContent, setHasLoadedContent] = useState(Boolean(initialPayload));
  const [contentError, setContentError] = useState<string | null>(null);
  const [isDatabaseSeeded, setIsDatabaseSeeded] = useState(
    initialPayload?.isDatabaseSeeded ?? true,
  );

  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() =>
    initialPayload?.siteConfig ? sanitizeSiteConfig(initialPayload.siteConfig) : EMPTY_SITE_CONFIG,
  );
  const [seoSettings, setSeoSettings] = useState<SeoSettings>(() =>
    initialPayload?.seoSettings
      ? { ...DEFAULT_SEO_SETTINGS, ...initialPayload.seoSettings }
      : DEFAULT_SEO_SETTINGS,
  );
  const [offers, setOffers] = useState<OfferItem[]>(() =>
    Array.isArray(initialPayload?.offers) ? initialPayload.offers : [],
  );
  const [winners, setWinners] = useState<WinnerItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>(() =>
    Array.isArray(initialPayload?.faqs) ? initialPayload.faqs : [],
  );
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin';

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const handleUnauthorized = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setSessionExpiredMessage('Your session expired or the server restarted. Please sign in again.');
  }, []);

  const lastPublicSnapshotRef = useRef<string>(
    initialPayload?.siteConfig
      ? JSON.stringify({
          siteConfig: sanitizeSiteConfig(initialPayload.siteConfig),
          offers: Array.isArray(initialPayload.offers) ? initialPayload.offers : [],
          faqs: Array.isArray(initialPayload.faqs) ? initialPayload.faqs : [],
          isDatabaseSeeded: Boolean(initialPayload.isDatabaseSeeded ?? true),
        })
      : '',
  );

  const loadSiteContent = useCallback(
    async (tokenOverride?: string | null, opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      if (!silent) {
        setContentError(null);
      }
      try {
        const data = await apiRequest<{
          siteConfig: SiteConfig;
          seoSettings?: SeoSettings;
          offers: OfferItem[];
          winners: WinnerItem[];
          reviews: ReviewItem[];
          faqs: FaqItem[];
          isDatabaseSeeded: boolean;
          fromDatabase?: boolean;
        }>(`/api/content?_t=${Date.now()}`, { method: 'GET' }, tokenOverride);

        const nextConfig = data.siteConfig ? sanitizeSiteConfig(data.siteConfig) : null;
        const nextSeo = data.seoSettings
          ? { ...DEFAULT_SEO_SETTINGS, ...data.seoSettings }
          : null;
        const nextOffers = Array.isArray(data.offers) ? data.offers : [];
        const nextFaqs = Array.isArray(data.faqs) ? data.faqs : [];
        const nextSeeded = Boolean(data.isDatabaseSeeded);
        const nextSnapshot = JSON.stringify({
          siteConfig: nextConfig,
          seoSettings: nextSeo,
          offers: nextOffers,
          faqs: nextFaqs,
          isDatabaseSeeded: nextSeeded,
        });

        if (!silent || nextSnapshot !== lastPublicSnapshotRef.current) {
          if (nextConfig) {
            setSiteConfig(nextConfig);
          }
          if (nextSeo) {
            setSeoSettings(nextSeo);
          }
          setOffers(nextOffers);
          setFaqs(nextFaqs);
          setIsDatabaseSeeded(nextSeeded);
          lastPublicSnapshotRef.current = nextSnapshot;
        }

        const nextWinners = Array.isArray(data.winners) ? data.winners : [];
        const nextReviews = Array.isArray(data.reviews) ? data.reviews : [];
        if (nextWinners.length > 0 || !silent) {
          setWinners(nextWinners);
        }
        if (nextReviews.length > 0 || !silent) {
          setReviews(nextReviews);
        }
        setContentError(null);
        setHasLoadedContent(true);
      } catch (err) {
        if (!silent) {
          const message =
            err instanceof Error ? err.message : 'Failed to load site content from database.';
          console.error('Failed to load site content:', err);
          setContentError(message);
        }
      } finally {
        if (!silent) {
          setLoadingData(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      const checkAuth = async () => {
        try {
          const authInfo = await apiRequest<{
            user: AuthUser | null;
            needsAdminSetup: boolean;
            ownerEmailHint?: string;
            databaseMode?: 'cloudflare-d1' | 'local-sqlite';
          }>(`/api/auth/me?_t=${Date.now()}`, { method: 'GET' }, null);
          if (!active) return;
          setUser(authInfo.user ?? null);
          setNeedsAdminSetup(Boolean(authInfo.needsAdminSetup));
          if (authInfo.ownerEmailHint) {
            setOwnerEmailHint(authInfo.ownerEmailHint);
          }
          if (authInfo.databaseMode) {
            setDatabaseMode(authInfo.databaseMode);
          }
        } catch (err) {
          console.error('Failed to check auth state:', err);
        } finally {
          if (active) {
            setAuthReady(true);
          }
        }
      };
      if (initialPayload) {
        await Promise.all([checkAuth(), loadSiteContent(null, { silent: true })]);
      } else {
        await Promise.all([checkAuth(), loadSiteContent(null)]);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [initialPayload, loadSiteContent]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void loadSiteContent(authToken, { silent: true });
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [authToken, loadSiteContent]);

  const refreshAll = useCallback(async () => {
    await loadSiteContent(authToken);
  }, [authToken, loadSiteContent]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setSessionExpiredMessage(null);
      if (res.user.role === 'admin') {
        setNeedsAdminSetup(false);
      }
      await loadSiteContent(res.token);
      return res.user.role === 'admin';
    },
    [loadSiteContent],
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          displayName: displayName.trim(),
        }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await loadSiteContent(res.token);
    },
    [loadSiteContent],
  );

  const setupOwnerAccount = useCallback(
    async (email: string, password: string, displayName: string): Promise<boolean> => {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/setup-owner', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          displayName: displayName.trim(),
        }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setSessionExpiredMessage(null);
      setNeedsAdminSetup(false);
      await loadSiteContent(res.token);
      return res.user.role === 'admin';
    },
    [loadSiteContent],
  );

  const requestPasswordReset = useCallback(async (email: string): Promise<string> => {
    const res = await apiRequest<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim() }),
    });
    return res.message || 'If an account exists for that email, a reset code has been sent.';
  }, []);

  const confirmPasswordReset = useCallback(
    async (params: {
      email?: string;
      code?: string;
      token?: string;
      newPassword: string;
    }): Promise<boolean> => {
      const res = await apiRequest<{ ok: boolean; token: string; user: AuthUser }>(
        '/api/auth/reset-password',
        {
          method: 'POST',
          body: JSON.stringify({
            email: params.email?.trim(),
            code: params.code?.trim(),
            token: params.token?.trim(),
            newPassword: params.newPassword,
          }),
        },
      );
      setAuthToken(res.token);
      setUser(res.user);
      await loadSiteContent(res.token);
      return res.user.role === 'admin';
    },
    [loadSiteContent],
  );

  const logout = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await loadSiteContent(null);
  }, [loadSiteContent]);

  const saveSiteConfig = useCallback(
    async (nextConfig: SiteConfig): Promise<SiteConfig> => {
      const sanitized = sanitizeSiteConfig(nextConfig);
      const res = await apiRequest<{ siteConfig: SiteConfig; seoSettings?: SeoSettings }>(
        '/api/admin/site-config',
        {
          method: 'PUT',
          body: JSON.stringify(sanitized),
        },
        authToken,
        handleUnauthorized,
      );
      setSiteConfig(res.siteConfig);
      if (res.seoSettings) {
        setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...res.seoSettings });
      }
      setIsDatabaseSeeded(true);
      return res.siteConfig;
    },
    [authToken, handleUnauthorized],
  );

  const upsertOffer = useCallback(
    async (offer: OfferItem): Promise<OfferItem> => {
      const sanitized = sanitizeOffer(offer);
      const isEdit = Boolean(offer.id);
      const endpoint = isEdit ? `/api/admin/offers/${encodeURIComponent(offer.id)}` : '/api/admin/offers';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await apiRequest<{ offer: OfferItem }>(
        endpoint,
        {
          method,
          body: JSON.stringify({ ...sanitized, id: offer.id }),
        },
        authToken,
        handleUnauthorized,
      );

      setOffers((prev) => {
        const filtered = prev.filter((item) => item.id !== res.offer.id);
        return [...filtered, res.offer].sort((a, b) => a.sortOrder - b.sortOrder);
      });
      return res.offer;
    },
    [authToken, handleUnauthorized],
  );

  const deleteOffer = useCallback(
    async (id: string) => {
      await apiRequest(
        `/api/admin/offers/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        authToken,
        handleUnauthorized,
      );
      setOffers((prev) => prev.filter((item) => item.id !== id));
    },
    [authToken, handleUnauthorized],
  );

  const reorderOffers = useCallback(
    async (orderedIds: string[]) => {
      const previousOffers = offers;
      const positionMap = new Map<string, number>();
      orderedIds.forEach((id, idx) => positionMap.set(id, idx + 1));

      const nextOffers = [...offers]
        .map((item) => ({
          ...item,
          sortOrder: positionMap.get(item.id) ?? item.sortOrder + orderedIds.length,
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((item, idx) => ({ ...item, sortOrder: idx + 1 }));

      setOffers(nextOffers);

      try {
        await apiRequest<{ ok: boolean; orderedIds: string[] }>(
          '/api/admin/offers/reorder',
          {
            method: 'PUT',
            body: JSON.stringify({ orderedIds: nextOffers.map((item) => item.id) }),
          },
          authToken,
          handleUnauthorized,
        );
      } catch (err) {
        setOffers(previousOffers);
        throw err;
      }
    },
    [authToken, handleUnauthorized, offers],
  );

  const upsertWinner = useCallback(
    async (winner: WinnerItem) => {
      const sanitized = sanitizeWinner(winner);
      const isEdit = Boolean(winner.id);
      const endpoint = isEdit ? `/api/admin/winners/${encodeURIComponent(winner.id)}` : '/api/admin/winners';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await apiRequest<{ winner: WinnerItem }>(
        endpoint,
        {
          method,
          body: JSON.stringify({ ...sanitized, id: winner.id }),
        },
        authToken,
        handleUnauthorized,
      );

      setWinners((prev) => {
        const filtered = prev.filter((item) => item.id !== res.winner.id);
        return [...filtered, res.winner].sort((a, b) => a.sortOrder - b.sortOrder);
      });
    },
    [authToken, handleUnauthorized],
  );

  const deleteWinner = useCallback(
    async (id: string) => {
      await apiRequest(
        `/api/admin/winners/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        authToken,
        handleUnauthorized,
      );
      setWinners((prev) => prev.filter((item) => item.id !== id));
    },
    [authToken, handleUnauthorized],
  );

  const upsertReview = useCallback(
    async (review: ReviewItem) => {
      const sanitized = sanitizeReview({
        ...review,
        authorId: review.authorId || user?.id || 'user',
      });

      if (isAdmin) {
        const isEdit = Boolean(review.id);
        const endpoint = isEdit
          ? `/api/admin/reviews/${encodeURIComponent(review.id)}`
          : '/api/admin/reviews';
        const method = isEdit ? 'PUT' : 'POST';

        const res = await apiRequest<{ review: ReviewItem }>(
          endpoint,
          {
            method,
            body: JSON.stringify({ ...sanitized, id: review.id }),
          },
          authToken,
          handleUnauthorized,
        );

        setReviews((prev) => {
          const filtered = prev.filter((item) => item.id !== res.review.id);
          return [res.review, ...filtered];
        });
        return;
      }

      const res = await apiRequest<{ review: ReviewItem }>(
        '/api/reviews',
        {
          method: 'POST',
          body: JSON.stringify(sanitized),
        },
        authToken,
        handleUnauthorized,
      );
      if (res.review.approved) {
        setReviews((prev) => [res.review, ...prev]);
      }
    },
    [authToken, handleUnauthorized, isAdmin, user?.id],
  );

  const deleteReview = useCallback(
    async (id: string) => {
      await apiRequest(
        `/api/admin/reviews/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        authToken,
        handleUnauthorized,
      );
      setReviews((prev) => prev.filter((item) => item.id !== id));
    },
    [authToken, handleUnauthorized],
  );

  const upsertFaq = useCallback(
    async (faq: FaqItem) => {
      const sanitized = sanitizeFaq(faq);
      const isEdit = Boolean(faq.id);
      const endpoint = isEdit ? `/api/admin/faqs/${encodeURIComponent(faq.id)}` : '/api/admin/faqs';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await apiRequest<{ faq: FaqItem }>(
        endpoint,
        {
          method,
          body: JSON.stringify({ ...sanitized, id: faq.id }),
        },
        authToken,
        handleUnauthorized,
      );

      setFaqs((prev) => {
        const filtered = prev.filter((item) => item.id !== res.faq.id);
        return [...filtered, res.faq].sort((a, b) => a.sortOrder - b.sortOrder);
      });
    },
    [authToken, handleUnauthorized],
  );

  const deleteFaq = useCallback(
    async (id: string) => {
      await apiRequest(
        `/api/admin/faqs/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        authToken,
        handleUnauthorized,
      );
      setFaqs((prev) => prev.filter((item) => item.id !== id));
    },
    [authToken, handleUnauthorized],
  );

  const seedDefaultsToDatabase = useCallback(async () => {
    await apiRequest(
      '/api/admin/seed',
      {
        method: 'POST',
        body: JSON.stringify(
          hasLoadedContent && siteConfig.brandName
            ? {
                siteConfig,
                offers,
                winners,
                reviews,
                faqs,
              }
            : {},
        ),
      },
      authToken,
      handleUnauthorized,
    );
    await loadSiteContent(authToken);
  }, [authToken, faqs, handleUnauthorized, hasLoadedContent, loadSiteContent, offers, reviews, siteConfig, winners]);

  const grantAdminRole = useCallback(
    async (email: string) => {
      await apiRequest(
        '/api/admin/users/grant-admin',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        },
        authToken,
        handleUnauthorized,
      );
    },
    [authToken, handleUnauthorized],
  );

  const uploadMedia = useCallback(
    async (dataUrl: string): Promise<string> => {
      const res = await apiRequest<{ url: string }>(
        '/api/admin/media',
        {
          method: 'POST',
          body: JSON.stringify({ dataUrl }),
        },
        authToken,
        handleUnauthorized,
      );
      return res.url;
    },
    [authToken, handleUnauthorized],
  );

  const generateOfferWithAi = useCallback(
    async (input: {
      name: string;
      brand?: string;
      amount?: string;
      category?: string;
      url?: string;
      provider?: AiOfferProvider;
      instructions?: string;
    }): Promise<GenerateOfferResult> => {
      const res = await apiRequest<GenerateOfferResult>(
        '/api/admin/offers/generate',
        {
          method: 'POST',
          body: JSON.stringify({
            name: input.name,
            brand: input.brand,
            amount: input.amount,
            category: input.category,
            url: input.url,
            provider: input.provider || 'auto',
            instructions: input.instructions?.trim() || '',
          }),
        },
        authToken,
        handleUnauthorized,
      );
      return res;
    },
    [authToken, handleUnauthorized],
  );

  const pingAiKeys = useCallback(
    async (
      provider: 'all' | 'gemini' | 'openai' | 'grok' | 'claude' = 'all',
    ): Promise<ApiKeyPingResponse> => {
      return apiRequest<ApiKeyPingResponse>(
        '/api/admin/ai/ping',
        {
          method: 'POST',
          body: JSON.stringify({ provider }),
        },
        authToken,
        handleUnauthorized,
      );
    },
    [authToken, handleUnauthorized],
  );

  const fetchAdminSeo = useCallback(async (): Promise<AdminSeoBundle> => {
    const res = await apiRequest<AdminSeoBundle>(
      `/api/admin/seo?_t=${Date.now()}`,
      { method: 'GET' },
      authToken,
      handleUnauthorized,
    );
    if (res.seoSettings) {
      setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...res.seoSettings });
    }
    return res;
  }, [authToken, handleUnauthorized]);

  const saveSeoGlobal = useCallback(
    async (payload: {
      siteName: string;
      defaultMetaTitle: string;
      defaultMetaDescription: string;
      defaultSocialImage: string;
      faviconUrl: string;
    }) => {
      const res = await apiRequest<{ seoSettings: SeoSettings; siteConfig: SiteConfig }>(
        '/api/admin/seo/global',
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
        authToken,
        handleUnauthorized,
      );
      if (res.seoSettings) {
        setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...res.seoSettings });
      }
      if (res.siteConfig) {
        setSiteConfig(sanitizeSiteConfig(res.siteConfig));
      }
      return res;
    },
    [authToken, handleUnauthorized],
  );

  const saveSeoPage = useCallback(
    async (pageKey: string, payload: Partial<SeoPageOverride> & { slug?: string }) => {
      const res = await apiRequest<{
        seoSettings: SeoSettings;
        pages: SeoPageSummary[];
        sitemapPreview: string;
        sitemapUrlCount: number;
      }>(
        `/api/admin/seo/pages/${encodeURIComponent(pageKey)}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
        authToken,
        handleUnauthorized,
      );
      if (res.seoSettings) {
        setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...res.seoSettings });
      }
      if (pageKey.startsWith('offer:')) {
        await loadSiteContent(authToken, { silent: true });
      }
      return res;
    },
    [authToken, handleUnauthorized, loadSiteContent],
  );

  const saveSeoRobots = useCallback(
    async (robotsTxt: string, confirmBlockAll = false): Promise<SaveSeoRobotsResult> => {
      const headers = new Headers({
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      });
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      }
      const response = await fetch('/api/admin/seo/robots', {
        method: 'PUT',
        cache: 'no-store',
        headers,
        body: JSON.stringify({ robotsTxt, confirmBlockAll }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        requiresConfirmation?: boolean;
        blockReason?: string;
        warning?: string;
        seoSettings?: SeoSettings;
        robotsPreview?: string;
      };
      if (response.status === 409 && payload.requiresConfirmation) {
        return {
          saved: false,
          requiresConfirmation: true,
          blockReason: payload.blockReason || payload.error,
        };
      }
      if (!response.ok) {
        if (response.status === 401) {
          handleUnauthorized();
        }
        throw new Error(payload.error || `Failed to save robots.txt (${response.status})`);
      }
      if (payload.seoSettings) {
        setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...payload.seoSettings });
      }
      return {
        saved: true,
        seoSettings: payload.seoSettings,
        robotsPreview: payload.robotsPreview,
        warning: payload.warning,
      };
    },
    [authToken, handleUnauthorized],
  );

  const restoreDefaultRobots = useCallback(async () => {
    const res = await apiRequest<{ seoSettings: SeoSettings; robotsPreview: string }>(
      '/api/admin/seo/robots/restore',
      { method: 'POST' },
      authToken,
      handleUnauthorized,
    );
    if (res.seoSettings) {
      setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...res.seoSettings });
    }
    return res;
  }, [authToken, handleUnauthorized]);

  const regenerateSitemap = useCallback(async () => {
    const res = await apiRequest<{
      seoSettings: SeoSettings;
      sitemapPreview: string;
      sitemapUrlCount: number;
      urls: string[];
      generatedAt: string;
    }>('/api/admin/seo/sitemap/regenerate', { method: 'POST' }, authToken, handleUnauthorized);
    if (res.seoSettings) {
      setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...res.seoSettings });
    }
    return res;
  }, [authToken, handleUnauthorized]);

  const toggleSitemapPage = useCallback(
    async (pageKey: string, includeInSitemap: boolean) => {
      const res = await apiRequest<{
        seoSettings: SeoSettings;
        pages: SeoPageSummary[];
        sitemapPreview: string;
        sitemapUrlCount: number;
      }>(
        '/api/admin/seo/sitemap/page',
        {
          method: 'PUT',
          body: JSON.stringify({ pageKey, includeInSitemap }),
        },
        authToken,
        handleUnauthorized,
      );
      if (res.seoSettings) {
        setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...res.seoSettings });
      }
      return res;
    },
    [authToken, handleUnauthorized],
  );

  const createSeoRedirect = useCallback(
    async (payload: { sourcePath: string; destinationUrl: string; active?: boolean }) => {
      return apiRequest<{ redirect?: SeoRedirect; redirects: SeoRedirect[]; warning?: string }>(
        '/api/admin/seo/redirects',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
        authToken,
        handleUnauthorized,
      );
    },
    [authToken, handleUnauthorized],
  );

  const updateSeoRedirect = useCallback(
    async (
      id: string,
      payload: { sourcePath?: string; destinationUrl?: string; active?: boolean },
    ) => {
      return apiRequest<{ redirect?: SeoRedirect; redirects: SeoRedirect[]; warning?: string }>(
        `/api/admin/seo/redirects/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
        authToken,
        handleUnauthorized,
      );
    },
    [authToken, handleUnauthorized],
  );

  const deleteSeoRedirect = useCallback(
    async (id: string) => {
      return apiRequest<{ deleted: string; redirects: SeoRedirect[] }>(
        `/api/admin/seo/redirects/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        authToken,
        handleUnauthorized,
      );
    },
    [authToken, handleUnauthorized],
  );

  const saveSeoTracking = useCallback(
    async (payload: { googleSiteVerification: string; googleAnalyticsId: string }) => {
      const res = await apiRequest<{ seoSettings: SeoSettings; siteConfig: SiteConfig }>(
        '/api/admin/seo/tracking',
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
        authToken,
        handleUnauthorized,
      );
      if (res.seoSettings) {
        setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...res.seoSettings });
      }
      if (res.siteConfig) {
        setSiteConfig(sanitizeSiteConfig(res.siteConfig));
      }
      return res;
    },
    [authToken, handleUnauthorized],
  );

  const saveSeoSchema = useCallback(
    async (payload: Partial<SeoSchemaConfig>) => {
      const res = await apiRequest<{ seoSettings: SeoSettings }>(
        '/api/admin/seo/schema',
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
        authToken,
        handleUnauthorized,
      );
      if (res.seoSettings) {
        setSeoSettings({ ...DEFAULT_SEO_SETTINGS, ...res.seoSettings });
      }
      return res;
    },
    [authToken, handleUnauthorized],
  );

  const runSeoHealthAudit = useCallback(async () => {
    return apiRequest<{ health: SeoHealthReport }>(
      `/api/admin/seo/health?_t=${Date.now()}`,
      { method: 'GET' },
      authToken,
      handleUnauthorized,
    );
  }, [authToken, handleUnauthorized]);

  const value = useMemo<CmsContextValue>(
    () => ({
      authReady,
      user,
      isAdmin,
      needsAdminSetup,
      ownerEmailHint,
      databaseMode,
      loadingData,
      hasLoadedContent,
      contentError,
      isDatabaseSeeded,
      siteConfig,
      seoSettings,
      offers,
      winners,
      reviews,
      faqs,
      refreshAll,
      signInWithEmail,
      registerWithEmail,
      setupOwnerAccount,
      requestPasswordReset,
      confirmPasswordReset,
      logout,
      saveSiteConfig,
      upsertOffer,
      deleteOffer,
      reorderOffers,
      generateOfferWithAi,
      pingAiKeys,
      upsertWinner,
      deleteWinner,
      upsertReview,
      deleteReview,
      upsertFaq,
      deleteFaq,
      seedDefaultsToDatabase,
      grantAdminRole,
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
      sessionExpiredMessage,
      clearSessionExpiredMessage,
    }),
    [
      authReady,
      user,
      isAdmin,
      needsAdminSetup,
      ownerEmailHint,
      databaseMode,
      loadingData,
      hasLoadedContent,
      contentError,
      isDatabaseSeeded,
      siteConfig,
      seoSettings,
      offers,
      winners,
      reviews,
      faqs,
      refreshAll,
      signInWithEmail,
      registerWithEmail,
      setupOwnerAccount,
      requestPasswordReset,
      confirmPasswordReset,
      logout,
      saveSiteConfig,
      upsertOffer,
      deleteOffer,
      reorderOffers,
      generateOfferWithAi,
      pingAiKeys,
      upsertWinner,
      deleteWinner,
      upsertReview,
      deleteReview,
      upsertFaq,
      deleteFaq,
      seedDefaultsToDatabase,
      grantAdminRole,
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
      sessionExpiredMessage,
      clearSessionExpiredMessage,
    ],
  );

  return <CmsContext.Provider value={value}>{children}</CmsContext.Provider>;
}

export function useCms(): CmsContextValue {
  const ctx = useContext(CmsContext);
  if (!ctx) {
    throw new Error('useCms must be used inside CmsProvider');
  }
  return ctx;
}
