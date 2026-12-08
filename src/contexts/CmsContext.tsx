import {
  useCallback,
  useContext,
  createContext,
  useEffect,
  useMemo,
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
  type OfferSeoSuggestion,
  type ReviewItem,
  type SiteConfig,
  type WinnerItem,
} from '../types/cms';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
}

export interface OfferPreviewResult {
  offer: OfferItem;
  previewPath: string;
  previewHtml: string;
  meta: {
    title: string;
    description: string;
    robots: string;
  };
  savedToProd?: boolean;
}

interface CmsContextValue {
  authReady: boolean;
  user: AuthUser | null;
  isAdmin: boolean;
  needsAdminSetup: boolean;
  ownerEmailHint: string;
  databaseMode: 'cloudflare-d1' | 'local-sqlite';
  databaseConfigured: boolean;
  previewIsolated: boolean;
  loadingData: boolean;
  hasLoadedContent: boolean;
  contentError: string | null;
  isDatabaseSeeded: boolean;
  siteConfig: SiteConfig;
  offers: OfferItem[];
  winners: WinnerItem[];
  reviews: ReviewItem[];
  faqs: FaqItem[];
  refreshAll: () => Promise<void>;
  checkDatabaseHealth: () => Promise<{
    ok: boolean;
    database: string;
    databaseConfigured: boolean;
    previewIsolated: boolean;
    error?: string;
  }>;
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
  publishSiteChanges: () => Promise<SiteConfig>;
  upsertOffer: (offer: OfferItem) => Promise<OfferItem>;
  generateOfferSeo: (offer: Partial<OfferItem>) => Promise<{
    suggestion: OfferSeoSuggestion;
    groundedFactsOnly: boolean;
    autoPublished: boolean;
  }>;
  previewOffer: (offer: OfferItem) => Promise<OfferPreviewResult>;
  publishOffer: (id: string) => Promise<OfferItem>;
  unpublishOffer: (id: string) => Promise<OfferItem | null>;
  deleteOffer: (id: string) => Promise<void>;
  upsertWinner: (winner: WinnerItem) => Promise<void>;
  deleteWinner: (id: string) => Promise<void>;
  upsertReview: (review: ReviewItem) => Promise<void>;
  deleteReview: (id: string) => Promise<void>;
  upsertFaq: (faq: FaqItem) => Promise<void>;
  deleteFaq: (id: string) => Promise<void>;
  seedDefaultsToDatabase: () => Promise<void>;
  grantAdminRole: (email: string) => Promise<void>;
  uploadMedia: (dataUrl: string) => Promise<string>;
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
};

interface InitialCmsPayload {
  siteConfig?: SiteConfig;
  offers?: OfferItem[];
  faqs?: FaqItem[];
  isDatabaseSeeded?: boolean;
  previewMode?: boolean;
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
  if (!payload || typeof payload !== 'object' || !payload.siteConfig?.brandName) {
    return null;
  }
  return payload;
}

const CmsContext = createContext<CmsContextValue | null>(null);

const HEADER_NAME_REGEX = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function sanitizeClientHeaderValue(value: unknown): string {
  return String(value ?? '')
    .replace(/[\r\n\0\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')
    .replace(/[^\x00-\xff]/g, '')
    .trim();
}

function buildSafeRequestHeaders(
  rawHeaders?: HeadersInit,
  hasBody?: boolean,
  token?: string | null,
): Record<string, string> {
  const out: Record<string, string> = {};
  const assignEntry = (rawKey: string, rawVal: unknown) => {
    const cleanKey = rawKey.trim();
    if (!HEADER_NAME_REGEX.test(cleanKey)) return;
    if (rawVal === undefined || rawVal === null) return;
    const cleanVal = sanitizeClientHeaderValue(rawVal);
    if (!cleanVal) return;
    out[cleanKey] = cleanVal;
  };

  if (rawHeaders instanceof Headers) {
    rawHeaders.forEach((v, k) => assignEntry(k, v));
  } else if (Array.isArray(rawHeaders)) {
    for (const entry of rawHeaders) {
      if (Array.isArray(entry) && entry.length >= 2) {
        assignEntry(String(entry[0]), entry[1]);
      }
    }
  } else if (rawHeaders && typeof rawHeaders === 'object') {
    for (const [k, v] of Object.entries(rawHeaders)) {
      assignEntry(k, v);
    }
  }

  out['Cache-Control'] = 'no-cache';
  out.Pragma = 'no-cache';

  const hasContentType = Object.keys(out).some((k) => k.toLowerCase() === 'content-type');
  if (hasBody && !hasContentType) {
    out['Content-Type'] = 'application/json';
  }

  if (token) {
    const cleanToken = sanitizeClientHeaderValue(token)
      .replace(/^bearer\s+/i, '')
      .replace(/\s+/g, '');
    if (cleanToken) {
      out.Authorization = `Bearer ${cleanToken}`;
    }
  }

  return out;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
  onUnauthorized?: () => void,
): Promise<T> {
  const headers = buildSafeRequestHeaders(options.headers, Boolean(options.body), token);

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
  const [databaseConfigured, setDatabaseConfigured] = useState(true);
  const [previewIsolated, setPreviewIsolated] = useState(false);
  const [loadingData, setLoadingData] = useState(!initialPayload);
  const [hasLoadedContent, setHasLoadedContent] = useState(Boolean(initialPayload));
  const [contentError, setContentError] = useState<string | null>(null);
  const [isDatabaseSeeded, setIsDatabaseSeeded] = useState(
    initialPayload?.isDatabaseSeeded ?? true,
  );

  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() =>
    initialPayload?.siteConfig ? sanitizeSiteConfig(initialPayload.siteConfig) : EMPTY_SITE_CONFIG,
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

  const loadSiteContent = useCallback(
    async (tokenOverride?: string | null, options?: { silentError?: boolean }) => {
      if (!options?.silentError) {
        setContentError(null);
      }
      try {
        const isPreviewRoute =
          typeof window !== 'undefined' &&
          (window.location.pathname === '/preview' ||
            window.location.pathname.startsWith('/preview/') ||
            Boolean(initialPayload?.previewMode));
        const previewQuery = isPreviewRoute ? '&preview=1' : '';
        const data = await apiRequest<{
          siteConfig: SiteConfig;
          offers: OfferItem[];
          winners: WinnerItem[];
          reviews: ReviewItem[];
          faqs: FaqItem[];
          isDatabaseSeeded: boolean;
          databaseConfigured?: boolean;
          previewIsolated?: boolean;
        }>(`/api/content?_t=${Date.now()}${previewQuery}`, { method: 'GET' }, tokenOverride);

        if (data.siteConfig) {
          setSiteConfig(sanitizeSiteConfig(data.siteConfig));
        }
        setOffers(Array.isArray(data.offers) ? data.offers : []);
        setWinners(Array.isArray(data.winners) ? data.winners : []);
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setFaqs(Array.isArray(data.faqs) ? data.faqs : []);
        setIsDatabaseSeeded(Boolean(data.isDatabaseSeeded));
        if (typeof data.databaseConfigured === 'boolean') {
          setDatabaseConfigured(data.databaseConfigured);
        }
        if (typeof data.previewIsolated === 'boolean') {
          setPreviewIsolated(data.previewIsolated);
        }
        setContentError(null);
        setHasLoadedContent(true);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load site content from database.';
        console.error('Failed to load site content:', err);
        if (!options?.silentError) {
          setContentError(message);
        }
      } finally {
        setLoadingData(false);
      }
    },
    [initialPayload?.previewMode],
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
            databaseConfigured?: boolean;
            previewIsolated?: boolean;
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
          if (typeof authInfo.databaseConfigured === 'boolean') {
            setDatabaseConfigured(authInfo.databaseConfigured);
          }
          if (typeof authInfo.previewIsolated === 'boolean') {
            setPreviewIsolated(authInfo.previewIsolated);
          }
        } catch (err) {
          console.error('Failed to check auth state:', err);
        } finally {
          if (active) {
            setAuthReady(true);
          }
        }
      };
      await Promise.all([
        checkAuth(),
        loadSiteContent(null, { silentError: Boolean(initialPayload) }),
      ]);
    };
    void init();
    return () => {
      active = false;
    };
  }, [initialPayload, loadSiteContent]);

  const refreshAll = useCallback(async () => {
    await loadSiteContent(authToken);
  }, [authToken, loadSiteContent]);

  const checkDatabaseHealth = useCallback(async () => {
    try {
      const response = await fetch(`/api/health?_t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        headers: buildSafeRequestHeaders(undefined, false, authToken),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        database?: string;
        databaseConfigured?: boolean;
        previewIsolated?: boolean;
        error?: string;
      };
      if (payload.database === 'cloudflare-d1' || payload.database === 'local-sqlite') {
        setDatabaseMode(payload.database);
      }
      if (typeof payload.databaseConfigured === 'boolean') {
        setDatabaseConfigured(payload.databaseConfigured);
      }
      if (typeof payload.previewIsolated === 'boolean') {
        setPreviewIsolated(payload.previewIsolated);
      }
      return {
        ok: Boolean(response.ok && payload.ok),
        database: payload.database || databaseMode,
        databaseConfigured:
          typeof payload.databaseConfigured === 'boolean' ? payload.databaseConfigured : databaseConfigured,
        previewIsolated:
          typeof payload.previewIsolated === 'boolean' ? payload.previewIsolated : previewIsolated,
        error: payload.error || (!response.ok ? `Health check failed (${response.status})` : undefined),
      };
    } catch (err) {
      return {
        ok: false,
        database: databaseMode,
        databaseConfigured,
        previewIsolated,
        error: err instanceof Error ? err.message : 'Database connectivity check failed.',
      };
    }
  }, [authToken, databaseConfigured, databaseMode, previewIsolated]);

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
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    setUser(null);
    await loadSiteContent(null);
  }, [loadSiteContent]);

  const saveSiteConfig = useCallback(
    async (nextConfig: SiteConfig): Promise<SiteConfig> => {
      const sanitized = sanitizeSiteConfig(nextConfig);
      const res = await apiRequest<{ siteConfig: SiteConfig }>(
        '/api/admin/site-config',
        {
          method: 'PUT',
          body: JSON.stringify(sanitized),
        },
        authToken,
        handleUnauthorized,
      );
      setSiteConfig(res.siteConfig);
      setIsDatabaseSeeded(true);
      return res.siteConfig;
    },
    [authToken, handleUnauthorized],
  );

  const publishSiteChanges = useCallback(async (): Promise<SiteConfig> => {
    const res = await apiRequest<{ siteConfig: SiteConfig }>(
      '/api/admin/site/publish',
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
      authToken,
      handleUnauthorized,
    );
    setSiteConfig(res.siteConfig);
    setIsDatabaseSeeded(true);
    await loadSiteContent(authToken);
    return res.siteConfig;
  }, [authToken, handleUnauthorized, loadSiteContent]);

  const upsertOffer = useCallback(
    async (offer: OfferItem): Promise<OfferItem> => {
      const sanitized = sanitizeOffer(offer);
      const isEdit = Boolean(offer.id);
      const endpoint = isEdit
        ? `/api/admin/offers/${encodeURIComponent(offer.id)}/draft`
        : '/api/admin/offers/draft';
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

  const generateOfferSeo = useCallback(
    async (
      offer: Partial<OfferItem>,
    ): Promise<{
      suggestion: OfferSeoSuggestion;
      groundedFactsOnly: boolean;
      autoPublished: boolean;
    }> => {
      return apiRequest<{
        suggestion: OfferSeoSuggestion;
        groundedFactsOnly: boolean;
        autoPublished: boolean;
      }>(
        '/api/admin/offers/seo-suggest',
        {
          method: 'POST',
          body: JSON.stringify({ offer }),
        },
        authToken,
        handleUnauthorized,
      );
    },
    [authToken, handleUnauthorized],
  );

  const previewOffer = useCallback(
    async (offer: OfferItem): Promise<OfferPreviewResult> => {
      const sanitized = sanitizeOffer(offer);
      return apiRequest<OfferPreviewResult>(
        '/api/admin/offers/preview',
        {
          method: 'POST',
          body: JSON.stringify({ offer: { ...sanitized, id: offer.id } }),
        },
        authToken,
        handleUnauthorized,
      );
    },
    [authToken, handleUnauthorized],
  );

  const publishOffer = useCallback(
    async (id: string): Promise<OfferItem> => {
      const res = await apiRequest<{ offer: OfferItem }>(
        `/api/admin/offers/${encodeURIComponent(id)}/publish`,
        {
          method: 'POST',
          body: JSON.stringify({}),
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

  const unpublishOffer = useCallback(
    async (id: string): Promise<OfferItem | null> => {
      const res = await apiRequest<{ offer: OfferItem | null }>(
        `/api/admin/offers/${encodeURIComponent(id)}/unpublish`,
        {
          method: 'POST',
          body: JSON.stringify({}),
        },
        authToken,
        handleUnauthorized,
      );
      if (res.offer) {
        const updatedOffer = res.offer;
        setOffers((prev) => {
          const filtered = prev.filter((item) => item.id !== updatedOffer.id);
          return [...filtered, updatedOffer].sort((a, b) => a.sortOrder - b.sortOrder);
        });
      }
      return res.offer;
    },
    [authToken, handleUnauthorized],
  );

  const deleteOffer = useCallback(
    async (id: string) => {
      await apiRequest(
        `/api/admin/offers/${encodeURIComponent(id)}?confirm=true`,
        {
          method: 'DELETE',
          headers: { 'X-Confirm-Delete': 'true' },
        },
        authToken,
        handleUnauthorized,
      );
      setOffers((prev) => prev.filter((item) => item.id !== id));
    },
    [authToken, handleUnauthorized],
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

  const value = useMemo<CmsContextValue>(
    () => ({
      authReady,
      user,
      isAdmin,
      needsAdminSetup,
      ownerEmailHint,
      databaseMode,
      databaseConfigured,
      previewIsolated,
      loadingData,
      hasLoadedContent,
      contentError,
      isDatabaseSeeded,
      siteConfig,
      offers,
      winners,
      reviews,
      faqs,
      refreshAll,
      checkDatabaseHealth,
      signInWithEmail,
      registerWithEmail,
      setupOwnerAccount,
      requestPasswordReset,
      confirmPasswordReset,
      logout,
      saveSiteConfig,
      publishSiteChanges,
      upsertOffer,
      generateOfferSeo,
      previewOffer,
      publishOffer,
      unpublishOffer,
      deleteOffer,
      upsertWinner,
      deleteWinner,
      upsertReview,
      deleteReview,
      upsertFaq,
      deleteFaq,
      seedDefaultsToDatabase,
      grantAdminRole,
      uploadMedia,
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
      databaseConfigured,
      previewIsolated,
      loadingData,
      hasLoadedContent,
      contentError,
      isDatabaseSeeded,
      siteConfig,
      offers,
      winners,
      reviews,
      faqs,
      refreshAll,
      checkDatabaseHealth,
      signInWithEmail,
      registerWithEmail,
      setupOwnerAccount,
      requestPasswordReset,
      confirmPasswordReset,
      logout,
      saveSiteConfig,
      publishSiteChanges,
      upsertOffer,
      generateOfferSeo,
      previewOffer,
      publishOffer,
      unpublishOffer,
      deleteOffer,
      upsertWinner,
      deleteWinner,
      upsertReview,
      deleteReview,
      upsertFaq,
      deleteFaq,
      seedDefaultsToDatabase,
      grantAdminRole,
      uploadMedia,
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
