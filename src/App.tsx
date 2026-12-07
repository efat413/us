import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Edit3,
  Gift,
  Plus,
  Settings2,
  ShieldCheck,
  Star,
  User as UserIcon,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthModal } from './components/AuthModal';
import { AdminPanelDrawer, type AdminTab } from './components/AdminPanelDrawer';
import { OfferDetailPage } from './components/OfferDetailPage';
import { OfferVisual } from './components/OfferVisual';
import { useCms } from './contexts/CmsContext';
import {
  RESERVED_ROOT_SEGMENTS,
  buildOfferSlugMaps,
  slugifyOfferTitle,
} from './types/cms';

function parseOfferKeyFromPath(pathname: string): string | null {
  const legacyMatch = pathname.match(/^\/offers\/([^/]+)\/?$/);
  if (legacyMatch) {
    try {
      return decodeURIComponent(legacyMatch[1]);
    } catch {
      return legacyMatch[1];
    }
  }

  const rootMatch = pathname.match(/^\/([^/]+)\/?$/);
  if (!rootMatch) return null;

  let segment = rootMatch[1];
  try {
    segment = decodeURIComponent(segment);
  } catch {
    // Keep raw segment if malformed
  }

  const lower = segment.toLowerCase();
  if (
    !segment ||
    RESERVED_ROOT_SEGMENTS.has(lower) ||
    segment.startsWith('@') ||
    segment.includes('.')
  ) {
    return null;
  }

  return segment;
}

function getShortDescription(text: string, wordLimit = 4): { preview: string; truncated: boolean } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= wordLimit) {
    return { preview: words.join(' '), truncated: false };
  }
  return { preview: words.slice(0, wordLimit).join(' '), truncated: true };
}

export default function App() {
  const {
    user,
    isAdmin,
    loadingData,
    hasLoadedContent,
    contentError,
    siteConfig,
    offers,
    winners,
    reviews,
    faqs,
    refreshAll,
    upsertReview,
  } = useCms();

  const [selectedOfferKey, setSelectedOfferKey] = useState<string | null>(() =>
    parseOfferKeyFromPath(window.location.pathname),
  );
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [resetTokenFromUrl, setResetTokenFromUrl] = useState<string | null>(null);
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>('offers');
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [footerIconFailed, setFooterIconFailed] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      setSelectedOfferKey(parseOfferKeyFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!legalModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLegalModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [legalModal]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset_token');
    if (token) {
      setResetTokenFromUrl(token);
      setLoginModalOpen(true);
      params.delete('reset_token');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  // Public Review Form State
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewName, setReviewName] = useState('');
  const [reviewCity, setReviewCity] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setLogoImgFailed(false);
  }, [siteConfig.logoUrl]);

  useEffect(() => {
    setFooterIconFailed(false);
  }, [siteConfig.footerIconUrl]);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [siteConfig.heroImageUrl]);

  const { offerSlugById, offerIdBySlug } = useMemo(
    () => buildOfferSlugMaps(offers),
    [offers],
  );

  const getOfferPath = useCallback(
    (offerId: string): string => {
      const slug = offerSlugById.get(offerId);
      if (slug) {
        return `/${encodeURIComponent(slug)}`;
      }
      const found = offers.find((o) => o.id === offerId);
      const fallbackSlug =
        (found ? slugifyOfferTitle(found.slug || found.name) : '') || offerId;
      return `/${encodeURIComponent(fallbackSlug)}`;
    },
    [offerSlugById, offers],
  );

  const visibleOffers = useMemo(
    () => (isAdmin ? offers : offers.filter((o) => o.active)),
    [isAdmin, offers],
  );
  const selectedOffer = useMemo(() => {
    if (!selectedOfferKey) return null;
    const normalizedKey = selectedOfferKey.toLowerCase();
    const matchedId = offerIdBySlug.get(normalizedKey);
    if (matchedId) {
      return visibleOffers.find((o) => o.id === matchedId) ?? null;
    }
    return (
      visibleOffers.find(
        (o) =>
          o.id === selectedOfferKey ||
          slugifyOfferTitle(o.slug || o.name) === normalizedKey ||
          slugifyOfferTitle(o.name) === normalizedKey,
      ) ?? null
    );
  }, [offerIdBySlug, selectedOfferKey, visibleOffers]);
  const relatedOffers = useMemo(
    () => visibleOffers.filter((o) => o.id !== selectedOffer?.id).slice(0, 3),
    [selectedOffer?.id, visibleOffers],
  );
  const visibleWinners = useMemo(
    () => (isAdmin ? winners : winners.filter((w) => w.status === 'Verified' || w.status === 'Dispatched')),
    [isAdmin, winners],
  );
  const visibleReviews = useMemo(
    () => (isAdmin ? reviews : reviews.filter((r) => r.approved)),
    [isAdmin, reviews],
  );
  const visibleFaqs = useMemo(
    () => (isAdmin ? faqs : faqs.filter((f) => f.active)),
    [isAdmin, faqs],
  );

  useEffect(() => {
    if (!hasLoadedContent) return;

    const origin = window.location.origin;
    const rawPathname = window.location.pathname || '/';
    const canonicalUrl = `${origin}${rawPathname === '' ? '/' : rawPathname}`;
    const brandName = siteConfig.brandName || 'Reward Radar US';
    const homeTitle = brandName.toLowerCase() === 'reward radar us'
      ? `Reward Radar US | Reward Radar – ${siteConfig.brandTagline}`
      : `${brandName} | ${siteConfig.brandTagline}`;
    const pageTitle = selectedOffer
      ? `${selectedOffer.name} (${selectedOffer.amount}) | ${brandName}`
      : homeTitle;

    const rawDesc = selectedOffer
      ? `${selectedOffer.name} (${selectedOffer.amount}) on ${brandName}. ${selectedOffer.desc}`
      : `${brandName} (Reward Radar) — ${siteConfig.heroSubtitle}`;
    const pageDescription = rawDesc.trim().slice(0, 160);

    document.title = pageTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!content) {
        if (el) el.remove();
        return;
      }
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    let canonicalLink = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    const toPublicImageUrl = (rawUrl: string): string => {
      const trimmed = rawUrl.trim();
      if (!trimmed || trimmed.startsWith('data:')) return '';
      try {
        return new URL(trimmed, origin).toString();
      } catch {
        return '';
      }
    };

    const socialImage =
      toPublicImageUrl(selectedOffer?.image || '') ||
      toPublicImageUrl(siteConfig.heroImageUrl) ||
      toPublicImageUrl(siteConfig.logoUrl) ||
      toPublicImageUrl(siteConfig.faviconUrl);

    const isNotFound = Boolean(selectedOfferKey && !selectedOffer);
    upsertMeta(
      'name',
      'robots',
      isNotFound
        ? 'noindex, follow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );
    upsertMeta('name', 'description', pageDescription);
    upsertMeta('name', 'application-name', brandName);
    upsertMeta('property', 'og:type', selectedOffer ? 'article' : 'website');
    upsertMeta('property', 'og:site_name', brandName);
    upsertMeta('property', 'og:title', pageTitle);
    upsertMeta('property', 'og:description', pageDescription);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', socialImage);
    upsertMeta('name', 'twitter:card', socialImage ? 'summary_large_image' : 'summary');
    upsertMeta('name', 'twitter:title', pageTitle);
    upsertMeta('name', 'twitter:description', pageDescription);
    upsertMeta('name', 'twitter:image', socialImage);

    const logoAbsolute = toPublicImageUrl(siteConfig.logoUrl || siteConfig.faviconUrl);
    const numericRating = Number.parseFloat(siteConfig.ratingScore);
    const ratingMatch = siteConfig.totalReviewsText.match(/[\d,]+/);
    const ratingCount = ratingMatch ? Number.parseInt(ratingMatch[0].replace(/,/g, ''), 10) : 0;

    const orgNode: Record<string, unknown> = {
      '@type': 'Organization',
      name: brandName,
      alternateName: ['Reward Radar', 'Reward Radar US', 'RewardRadar US'],
      url: `${origin}/`,
      areaServed: 'US',
    };
    if (logoAbsolute) {
      orgNode.logo = logoAbsolute;
    }

    const webAppNode: Record<string, unknown> = {
      '@type': 'WebApplication',
      name: brandName,
      alternateName: 'Reward Radar',
      url: `${origin}/`,
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'All',
      description: pageDescription,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    };

    if (Number.isFinite(numericRating) && numericRating > 0 && numericRating <= 5 && ratingCount > 0) {
      webAppNode.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: numericRating.toFixed(1),
        bestRating: '5',
        worstRating: '1',
        ratingCount,
      };
    }

    const graph: Array<Record<string, unknown>> = [
      {
        '@type': 'WebSite',
        name: brandName,
        alternateName: ['Reward Radar', 'Reward Radar US', 'RewardRadar US', 'RewardRadar'],
        url: `${origin}/`,
        description: pageDescription,
        inLanguage: 'en-US',
      },
      orgNode,
      webAppNode,
    ];

    if (selectedOffer) {
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: brandName,
            item: `${origin}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: selectedOffer.name,
            item: canonicalUrl,
          },
        ],
      });
      graph.push({
        '@type': 'WebPage',
        name: pageTitle,
        description: pageDescription,
        url: canonicalUrl,
        mainEntity: {
          '@type': 'Offer',
          name: selectedOffer.name,
          description: selectedOffer.desc,
          price: '0',
          priceCurrency: 'USD',
          availability: selectedOffer.active
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          offeredBy: {
            '@type': 'Organization',
            name: selectedOffer.brand,
          },
        },
      });
    } else {
      if (visibleOffers.length > 0) {
        graph.push({
          '@type': 'ItemList',
          name: siteConfig.offersHeading || 'Verified US Rewards',
          itemListElement: visibleOffers.slice(0, 20).map((item, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${item.name} (${item.amount})`,
            url: `${origin}${getOfferPath(item.id)}`,
          })),
        });
      }
      if (visibleFaqs.length > 0) {
        graph.push({
          '@type': 'FAQPage',
          mainEntity: visibleFaqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        });
      }
    }

    let jsonLdScript = document.getElementById('seo-jsonld') as HTMLScriptElement | null;
    if (!jsonLdScript) {
      jsonLdScript = document.createElement('script');
      jsonLdScript.id = 'seo-jsonld';
      jsonLdScript.type = 'application/ld+json';
      document.head.appendChild(jsonLdScript);
    }
    jsonLdScript.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    });
  }, [
    getOfferPath,
    hasLoadedContent,
    selectedOffer,
    siteConfig.brandName,
    siteConfig.brandTagline,
    siteConfig.faviconUrl,
    siteConfig.heroImageUrl,
    siteConfig.heroSubtitle,
    siteConfig.logoUrl,
    siteConfig.offersHeading,
    siteConfig.ratingScore,
    siteConfig.totalReviewsText,
    visibleFaqs,
    visibleOffers,
  ]);

  useEffect(() => {
    if (!hasLoadedContent) return;
    const iconHref = siteConfig.faviconUrl || siteConfig.logoUrl || '';
    const updateIconLink = (rel: string) => {
      let linkEl = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
      if (!iconHref) {
        if (linkEl) linkEl.remove();
        return;
      }
      if (!linkEl) {
        linkEl = document.createElement('link');
        linkEl.rel = rel;
        document.head.appendChild(linkEl);
      }
      linkEl.href = iconHref;
    };
    updateIconLink('icon');
    updateIconLink('shortcut icon');
    updateIconLink('apple-touch-icon');
  }, [hasLoadedContent, siteConfig.faviconUrl, siteConfig.logoUrl]);

  const navigateToOffer = (offerId: string) => {
    const targetPath = getOfferPath(offerId);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setSelectedOfferKey(offerSlugById.get(offerId) ?? offerId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToHome = (hash?: string) => {
    const targetUrl = hash ? `/${hash}` : '/';
    if (window.location.pathname !== '/' || window.location.hash !== (hash || '')) {
      window.history.pushState({}, '', targetUrl);
    }
    setSelectedOfferKey(null);
    if (hash) {
      const targetId = hash.replace(/^#/, '');
      setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openEditor = (tab: AdminTab, offerId: string | null = null) => {
    setAdminTab(tab);
    setEditingOfferId(offerId);
    setAdminDrawerOpen(true);
  };

  const handleHeaderAction = () => {
    if (isAdmin) {
      openEditor('offers', null);
    } else {
      setLoginModalOpen(true);
    }
  };

  const handlePublicReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReviewFeedback(null);

    if (!user) {
      setReviewFeedback('Please sign in to submit a review.');
      setLoginModalOpen(true);
      return;
    }

    setSubmittingReview(true);
    try {
      await upsertReview({
        id: '',
        name: reviewName,
        city: reviewCity || 'United States',
        comment: reviewComment,
        rating: reviewRating,
        approved: isAdmin,
        authorId: user.id,
      });
      setReviewName('');
      setReviewCity('');
      setReviewComment('');
      setReviewRating(5);
      setReviewFeedback(
        isAdmin
          ? 'Review published immediately.'
          : 'Submission received! Your review will be visible after verification.',
      );
    } catch (err) {
      setReviewFeedback(err instanceof Error ? err.message : 'Unable to submit review right now.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const renderBrandWordmark = () => {
    const accent = siteConfig.brandAccent.trim();
    if (!accent || !siteConfig.brandName.toLowerCase().includes(accent.toLowerCase())) {
      return <span>{siteConfig.brandName}</span>;
    }
    const idx = siteConfig.brandName.toLowerCase().indexOf(accent.toLowerCase());
    const before = siteConfig.brandName.slice(0, idx);
    const match = siteConfig.brandName.slice(idx, idx + accent.length);
    const after = siteConfig.brandName.slice(idx + accent.length);
    return (
      <>
        {before}
        <span className="text-brand-red">{match}</span>
        {after}
      </>
    );
  };

  const renderAboutHeading = () => {
    const text = siteConfig.aboutHeading;
    if (text === 'Why Americans Trust Reward Radar.') {
      return (
        <>
          Why Americans Trust <br />
          <span className="text-brand-red">Reward Radar.</span>
        </>
      );
    }
    return text;
  };

  if (!hasLoadedContent) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] text-slate-900 flex items-center justify-center p-6">
        {contentError ? (
          <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-xl border border-slate-200 text-center space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Unable to load site content</h2>
            <p className="text-sm text-slate-600">{contentError}</p>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="px-5 py-2.5 bg-brand-blue text-white text-xs font-bold rounded-xl hover:bg-brand-red transition-colors"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="w-8 h-8 border-4 border-slate-300 border-t-brand-blue rounded-full animate-spin" aria-label="Loading" />
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#F3F4F6] text-slate-900 selection:bg-red-100 overflow-x-hidden pt-0">
      {/* Navigation */}
      <nav className="bg-white sticky top-0 z-50 shadow-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 min-h-20 py-2 flex items-center justify-between gap-2 sm:gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateToHome();
            }}
            className="flex items-center gap-2.5 sm:gap-3.5 min-w-0"
          >
            {siteConfig.logoUrl && !logoImgFailed ? (
              <img
                src={siteConfig.logoUrl}
                alt="Logo"
                onError={() => setLogoImgFailed(true)}
                className="h-9 w-9 sm:h-12 sm:w-12 rounded-xl object-cover bg-white shadow-[3px_4px_10px_rgba(15,23,42,0.22)] shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="h-9 w-9 sm:h-12 sm:w-12 rounded-xl bg-gradient-to-br from-brand-blue to-slate-900 text-white flex items-center justify-center shadow-[3px_4px_10px_rgba(15,23,42,0.26)] shrink-0">
                <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-[15px] sm:text-xl md:text-2xl font-black tracking-tight text-brand-blue leading-tight break-words">
                {renderBrandWordmark()}
              </h1>
              <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 tracking-[0.14em] sm:tracking-[0.2em] uppercase leading-tight break-words">
                {siteConfig.brandTagline}
              </p>
            </div>
          </a>

          <div className="flex items-center gap-6 shrink-0">
            <div className="hidden lg:flex items-center gap-8 text-sm font-semibold text-slate-600">
              <a
                href="/#offers"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToHome('#offers');
                }}
                className="hover:text-brand-blue transition-colors whitespace-nowrap"
              >
                AVAILABLE OFFERS
              </a>
              <a
                href="/#about"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToHome('#about');
                }}
                className="hover:text-brand-blue transition-colors whitespace-nowrap"
              >
                HOW IT WORKS
              </a>
              <a
                href="/#winners"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToHome('#winners');
                }}
                className="hover:text-brand-blue transition-colors whitespace-nowrap"
              >
                WINNERS
              </a>
              <a
                href="/#reviews"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToHome('#reviews');
                }}
                className="hover:text-brand-blue transition-colors whitespace-nowrap"
              >
                REVIEWS
              </a>
            </div>

            <button
              type="button"
              onClick={handleHeaderAction}
              className="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-brand-blue text-white text-[11px] sm:text-xs font-bold rounded-xl hover:bg-brand-red transition-colors inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 shadow-sm"
            >
              {isAdmin ? (
                <>
                  <Settings2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>CUSTOMIZE</span>
                </>
              ) : user ? (
                <>
                  <UserIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>ACCOUNT</span>
                </>
              ) : (
                <>
                  <UserIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>SIGN IN</span>
                </>
              )}
            </button>
          </div>
        </div>
      </nav>

      {selectedOfferKey ? (
        <OfferDetailPage
          offer={selectedOffer}
          relatedOffers={relatedOffers}
          loading={loadingData}
          isAdmin={isAdmin}
          getOfferPath={getOfferPath}
          onBackToOffers={() => navigateToHome('#offers')}
          onSelectOffer={(offerId) => navigateToOffer(offerId)}
          onEditOffer={(offerId) => openEditor('offers', offerId)}
        />
      ) : (
      <>
      {/* Hero Section */}
      <section className="relative pt-12 pb-20 px-4 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-brand-blue/5 to-transparent -z-10"></div>
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-100 text-brand-red font-bold text-xs uppercase tracking-widest mb-6 border border-red-200">
              <Star className="w-3 h-3 fill-brand-red" /> {siteConfig.heroEyebrow}
            </span>
            <h2 className="text-4xl md:text-6xl lg:text-7xl font-black text-slate-900 leading-[1.1] tracking-tight">
              {siteConfig.heroTitleLine1} <br />
              <span className="animate-shimmer">{siteConfig.heroTitleLine2}</span>
            </h2>
            <p className="mt-6 text-lg md:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
              {siteConfig.heroSubtitle}
            </p>
            {isAdmin && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => openEditor('hero')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-brand-blue hover:bg-slate-50 shadow-xs"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Hero Text
                </button>
              </div>
            )}
          </motion.div>
        </div>

        {siteConfig.heroImageUrl && !heroImgFailed && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="max-w-5xl mx-auto mt-10"
          >
            <a
              href="/#offers"
              onClick={(e) => {
                e.preventDefault();
                navigateToHome('#offers');
              }}
              className="block rounded-2xl md:rounded-[2rem] overflow-hidden shadow-2xl shadow-slate-300/60 border border-slate-200/80"
            >
              <img
                src={siteConfig.heroImageUrl}
                alt={siteConfig.brandName}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-auto block"
              />
            </a>
          </motion.div>
        )}
      </section>

      {/* Offers Grid */}
      <section id="offers" className="max-w-7xl mx-auto px-4 py-20">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4"
        >
          <div>
            <h3 className="text-3xl font-black text-brand-blue flex items-center gap-3">
              <Gift className="w-8 h-8 text-brand-red" /> {siteConfig.offersHeading}
            </h3>
            <p className="text-slate-500 font-medium mt-2">
              Verified status:{' '}
              <span className="text-green-600 font-bold uppercase">{siteConfig.offersSubheading}</span>
            </p>
          </div>
          {isAdmin && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openEditor('offers', null)}
                className="px-4 py-2 bg-brand-blue text-white text-xs font-bold rounded-xl hover:bg-brand-red transition-colors inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> ADD OFFER
              </button>
              <button
                type="button"
                onClick={() => openEditor('sections')}
                className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50"
              >
                EDIT HEADING
              </button>
            </div>
          )}
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {visibleOffers.map((offer, idx) => {
            const offerPath = getOfferPath(offer.id);
            return (
              <motion.div
                key={offer.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: Math.min(idx * 0.08, 0.4) }}
                onClick={() => navigateToOffer(offer.id)}
                className={`group cursor-pointer bg-white rounded-[2.5rem] overflow-hidden shadow-xl shadow-slate-200/50 border border-slate-100 flex flex-col h-full hover:-translate-y-2 transition-all duration-300 ${
                  !offer.active ? 'opacity-65' : ''
                }`}
              >
                <a
                  href={offerPath}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigateToOffer(offer.id);
                  }}
                  className="block focus:outline-none"
                >
                  <OfferVisual
                    image={offer.image}
                    brand={offer.brand}
                    amount={offer.amount}
                    color={offer.color}
                    name={offer.name}
                    badgeText={offer.badgeText}
                  />
                </a>
                <div className="p-8 flex-grow flex flex-col justify-between space-y-6">
                  <a
                    href={offerPath}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      navigateToOffer(offer.id);
                    }}
                    className="block focus:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h5 className="text-xl font-bold text-slate-800 group-hover:text-brand-blue transition-colors">
                        {offer.name}
                      </h5>
                      {!offer.active && (
                        <span className="text-[10px] font-black uppercase text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                          HIDDEN
                        </span>
                      )}
                    </div>
                    {(() => {
                      const { preview, truncated } = getShortDescription(offer.desc);
                      return (
                        <p className="text-slate-500 text-sm leading-relaxed">
                          {preview}
                          {truncated ? '...' : ''}{' '}
                          <span className="font-semibold text-brand-blue group-hover:text-brand-red transition-colors">
                            See more
                          </span>
                        </p>
                      );
                    })()}
                  </a>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" /> {offer.claimed} claimed
                      </span>
                      <span className="text-green-500 flex items-center gap-1 uppercase">Available Now</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={offer.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 flex items-center justify-center gap-2 py-4 bg-brand-blue text-white rounded-2xl font-black tracking-wide shadow-lg hover:bg-brand-red transition-all"
                      >
                        {offer.buttonText?.trim() || 'CLAIM REWARD'} <ArrowRight className="w-5 h-5" />
                      </a>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditor('offers', offer.id);
                          }}
                          className="px-4 py-4 bg-slate-100 text-slate-700 rounded-2xl text-xs font-black hover:bg-slate-200 transition-colors"
                        >
                          EDIT
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Trust Section */}
      <section id="about" className="bg-brand-blue py-24 text-white overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-full opacity-5 pointer-events-none">
          <div className="absolute top-10 left-10 text-9xl font-black">USA</div>
          <div className="absolute bottom-10 right-10 text-9xl font-black">2026</div>
        </div>

        <div className="max-w-4xl mx-auto px-4 relative z-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="space-y-12 text-center"
          >
            <div className="space-y-4">
              <h3 className="text-4xl md:text-6xl font-black leading-tight">{renderAboutHeading()}</h3>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openEditor('sections')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs font-bold text-white hover:bg-white/20"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit About Section
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
              <div className="flex gap-4 p-6 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-sm">
                <div className="flex-shrink-0 w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center border border-white/20">
                  <ShieldCheck className="w-6 h-6 text-brand-red" />
                </div>
                <div>
                  <h4 className="text-xl font-bold mb-1">{siteConfig.aboutFeature1Title}</h4>
                  <p className="text-white/60 text-sm leading-relaxed">{siteConfig.aboutFeature1Desc}</p>
                </div>
              </div>
              <div className="flex gap-4 p-6 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-sm">
                <div className="flex-shrink-0 w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center border border-white/20">
                  <Zap className="w-6 h-6 text-yellow-400" />
                </div>
                <div>
                  <h4 className="text-xl font-bold mb-1">{siteConfig.aboutFeature2Title}</h4>
                  <p className="text-white/60 text-sm leading-relaxed">{siteConfig.aboutFeature2Desc}</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Recent Winners Section */}
      <section id="winners" className="max-w-7xl mx-auto px-4 py-24 scroll-mt-20">
        <div className="text-center mb-16">
          <h3 className="text-4xl font-black text-brand-blue mb-4">{siteConfig.winnersHeading}</h3>
          <p className="text-slate-500 max-w-2xl mx-auto">{siteConfig.winnersSubheading}</p>
          {isAdmin && (
            <div className="mt-4">
              <button
                type="button"
                onClick={() => openEditor('winners')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-brand-blue hover:bg-slate-50"
              >
                <Edit3 className="w-3.5 h-3.5" /> Manage Winners
              </button>
            </div>
          )}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="bg-white rounded-[2.5rem] shadow-2xl shadow-slate-200/50 border border-slate-100 overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-8 py-5 text-sm font-black text-slate-400 uppercase tracking-widest">Winner</th>
                  <th className="px-8 py-5 text-sm font-black text-slate-400 uppercase tracking-widest">Location</th>
                  <th className="px-8 py-5 text-sm font-black text-slate-400 uppercase tracking-widest">
                    Reward Item
                  </th>
                  <th className="px-8 py-5 text-sm font-black text-slate-400 uppercase tracking-widest">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {visibleWinners.map((winner) => (
                  <tr key={winner.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-8 py-5 flex items-center gap-4">
                      {winner.avatarUrl ? (
                        <img
                          src={winner.avatarUrl}
                          className="w-10 h-10 rounded-full object-cover grayscale"
                          referrerPolicy="no-referrer"
                          alt={winner.name}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-brand-blue/10 text-brand-blue flex items-center justify-center font-black text-sm">
                          {winner.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span className="font-bold text-slate-800">{winner.name}</span>
                    </td>
                    <td className="px-8 py-5 text-sm font-semibold text-slate-500">{winner.location}</td>
                    <td className="px-8 py-5">
                      <span className="px-3 py-1 bg-slate-100 text-brand-blue rounded-full text-xs font-black tracking-tight">
                        {winner.item}
                      </span>
                    </td>
                    <td className="px-8 py-5">
                      <span className="flex items-center gap-1.5 text-green-600 font-bold text-xs uppercase">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span> {winner.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-6 bg-slate-50/50 text-center border-t border-slate-100 text-xs font-bold text-slate-400 flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 text-green-500" /> UPDATED SECONDS AGO • LIVE US DISPATCH
          </div>
        </motion.div>
      </section>

      {/* Reviews Section */}
      <section id="reviews" className="bg-slate-50 py-24 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-start">
            <div className="lg:col-span-4 space-y-8 lg:sticky lg:top-28">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="bg-white p-8 rounded-[2rem] shadow-lg border border-slate-100"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-3xl font-black text-brand-blue">{siteConfig.reviewsHeading}</h3>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openEditor('reviews')}
                      className="text-xs font-bold text-brand-blue hover:underline"
                    >
                      Manage
                    </button>
                  )}
                </div>
                <p className="text-slate-500 text-sm mb-6">{siteConfig.reviewsSubheading}</p>

                <div className="flex items-center gap-4 mb-8">
                  <span className="text-6xl font-black text-brand-blue">{siteConfig.ratingScore}</span>
                  <div>
                    <div className="flex text-yellow-500 mb-1">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-5 h-5 fill-current" />
                      ))}
                    </div>
                    <p className="text-xs font-bold text-slate-400 uppercase">{siteConfig.totalReviewsText}</p>
                  </div>
                </div>

                <div className="space-y-3 mb-8">
                  {[
                    { star: 5, width: '92%' },
                    { star: 4, width: '6%' },
                    { star: 3, width: '1%' },
                    { star: 2, width: '0.5%' },
                    { star: 1, width: '0.5%' },
                  ].map((rate) => (
                    <div key={rate.star} className="flex items-center gap-3 text-sm">
                      <span className="w-4 font-bold text-slate-400">{rate.star}</span>
                      <div className="flex-grow h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-yellow-400 rounded-full" style={{ width: rate.width }}></div>
                      </div>
                      <span className="w-10 text-right font-bold text-slate-300 tracking-tighter">{rate.width}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowReviewForm((prev) => !prev)}
                  className="w-full py-4 bg-brand-red text-white rounded-2xl font-black shadow-xl shadow-red-100 hover:bg-red-700 transition-all flex items-center justify-center gap-2"
                >
                  LEAVE A REVIEW <Edit3 className="w-5 h-5" />
                </button>
              </motion.div>

              <AnimatePresence>
                {showReviewForm && (
                  <motion.form
                    onSubmit={handlePublicReviewSubmit}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="bg-white p-8 rounded-[2rem] shadow-lg border-2 border-brand-blue"
                  >
                    <div className="flex justify-between items-center mb-6">
                      <h4 className="text-xl font-bold text-brand-blue">Write Review</h4>
                      <button
                        type="button"
                        onClick={() => setShowReviewForm(false)}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
                          Rating
                        </label>
                        <div className="flex gap-2">
                          {[1, 2, 3, 4, 5].map((starVal) => (
                            <button
                              key={starVal}
                              type="button"
                              onClick={() => setReviewRating(starVal)}
                              aria-label={`Rate ${starVal} stars`}
                              className={starVal <= reviewRating ? 'text-yellow-500' : 'text-slate-200'}
                            >
                              <Star className="w-8 h-8 fill-current" />
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="text"
                        required
                        value={reviewName}
                        onChange={(e) => setReviewName(e.target.value)}
                        placeholder="Your Name"
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-brand-blue"
                      />
                      <input
                        type="text"
                        required
                        value={reviewCity}
                        onChange={(e) => setReviewCity(e.target.value)}
                        placeholder="City, State (e.g. Houston, TX)"
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-brand-blue"
                      />
                      <textarea
                        required
                        rows={4}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Share your experience..."
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-brand-blue"
                      ></textarea>
                      {reviewFeedback && (
                        <p className="text-xs font-semibold text-brand-blue">{reviewFeedback}</p>
                      )}
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="w-full py-3 bg-brand-blue text-white rounded-xl font-bold hover:bg-slate-800 transition-all disabled:opacity-50"
                      >
                        {submittingReview ? 'Submitting...' : 'Submit Review'}
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-6">
              {visibleReviews.map((review, i) => (
                <motion.div
                  key={review.id}
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: Math.min(i * 0.1, 0.4) }}
                  className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 flex flex-col gap-4"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex gap-1 text-yellow-500">
                      {[...Array(Math.max(1, Math.min(5, Math.round(review.rating))))].map((_, j) => (
                        <Star key={j} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                    <span className="text-[10px] font-black text-brand-red px-2 py-1 bg-red-50 rounded-lg">
                      {review.approved ? 'VERIFIED WINNER' : 'PENDING REVIEW'}
                    </span>
                  </div>
                  <p className="text-slate-600 font-medium leading-relaxed italic">"{review.comment}"</p>
                  <div className="flex items-center gap-3 pt-4 border-t border-slate-50">
                    <div className="w-10 h-10 bg-brand-blue text-white flex items-center justify-center rounded-full font-black text-sm uppercase">
                      {review.name.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-black text-slate-800">{review.name}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">{review.city}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-4xl mx-auto px-4 py-24">
        <div className="flex flex-col items-center mb-12 gap-3">
          <h3 className="text-3xl font-black text-center text-slate-800">{siteConfig.faqHeading}</h3>
          {isAdmin && (
            <button
              type="button"
              onClick={() => openEditor('faqs')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-brand-blue hover:bg-slate-50"
            >
              <Edit3 className="w-3.5 h-3.5" /> Edit FAQs
            </button>
          )}
        </div>
        <div className="space-y-4">
          {visibleFaqs.map((faq) => (
            <details
              key={faq.id}
              className="group bg-white rounded-2xl border border-slate-200 overflow-hidden cursor-pointer"
            >
              <summary className="flex items-center justify-between p-6 font-bold text-slate-700 focus:outline-none list-none">
                {faq.question}
                <span className="group-open:rotate-180 transition-transform duration-300">
                  <ChevronDown className="w-5 h-5" />
                </span>
              </summary>
              <div className="px-6 pb-6 text-slate-500 text-sm leading-relaxed">{faq.answer}</div>
            </details>
          ))}
        </div>
      </section>
      </>
      )}

      {/* Footer */}
      <footer className="bg-slate-900 text-white pt-20 pb-10 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-20">
            <div className="md:col-span-2 space-y-6">
              <div className="flex items-center gap-3">
                {siteConfig.footerIconUrl && !footerIconFailed && (
                  <img
                    src={siteConfig.footerIconUrl}
                    alt={siteConfig.brandName}
                    onError={() => setFooterIconFailed(true)}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded-xl object-contain shrink-0"
                  />
                )}
                <h4 className="text-2xl font-black tracking-tight">{renderBrandWordmark()}</h4>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => openEditor('sections')}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-white transition-colors ml-1"
                  >
                    <Edit3 className="w-3 h-3" /> {siteConfig.footerIconUrl ? 'Edit' : 'Add Icon'}
                  </button>
                )}
              </div>
              <p className="text-slate-400 text-sm max-w-md leading-relaxed">{siteConfig.footerDisclaimer}</p>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h5 className="font-bold uppercase tracking-widest text-xs text-slate-500">
                  {siteConfig.footerLinksHeading}
                </h5>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => openEditor('sections')}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-white transition-colors"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                )}
              </div>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  {siteConfig.privacyPolicyUrl ? (
                    <a
                      href={siteConfig.privacyPolicyUrl}
                      target={/^https?:\/\//i.test(siteConfig.privacyPolicyUrl) ? '_blank' : undefined}
                      rel={/^https?:\/\//i.test(siteConfig.privacyPolicyUrl) ? 'noopener noreferrer' : undefined}
                      onClick={(e) => {
                        if (siteConfig.privacyPolicyUrl.startsWith('/#') || siteConfig.privacyPolicyUrl.startsWith('#')) {
                          e.preventDefault();
                          navigateToHome(siteConfig.privacyPolicyUrl.replace(/^\//, ''));
                        }
                      }}
                      className="hover:text-white underline decoration-slate-700"
                    >
                      {siteConfig.privacyPolicyLabel}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setLegalModal('privacy')}
                      className="hover:text-white underline decoration-slate-700 text-left"
                    >
                      {siteConfig.privacyPolicyLabel}
                    </button>
                  )}
                </li>
                <li>
                  {siteConfig.termsOfServiceUrl ? (
                    <a
                      href={siteConfig.termsOfServiceUrl}
                      target={/^https?:\/\//i.test(siteConfig.termsOfServiceUrl) ? '_blank' : undefined}
                      rel={/^https?:\/\//i.test(siteConfig.termsOfServiceUrl) ? 'noopener noreferrer' : undefined}
                      onClick={(e) => {
                        if (siteConfig.termsOfServiceUrl.startsWith('/#') || siteConfig.termsOfServiceUrl.startsWith('#')) {
                          e.preventDefault();
                          navigateToHome(siteConfig.termsOfServiceUrl.replace(/^\//, ''));
                        }
                      }}
                      className="hover:text-white underline decoration-slate-700"
                    >
                      {siteConfig.termsOfServiceLabel}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setLegalModal('terms')}
                      className="hover:text-white underline decoration-slate-700 text-left"
                    >
                      {siteConfig.termsOfServiceLabel}
                    </button>
                  )}
                </li>
                <li>
                  <button
                    type="button"
                    onClick={handleHeaderAction}
                    className="hover:text-white underline decoration-slate-700 text-left"
                  >
                    {isAdmin ? 'Customize Site' : user ? 'My Account' : 'Sign In / Register'}
                  </button>
                </li>
              </ul>
            </div>
            <div className="space-y-6">
              <a
                href="/#offers"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToHome('#offers');
                }}
                className="inline-flex items-center justify-center gap-2 w-full py-4 bg-brand-red text-white rounded-2xl font-black shadow-xl shadow-red-900/40 hover:bg-red-700 transition-all uppercase tracking-widest text-sm"
              >
                Goto Reward <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
          <div className="pt-10 border-t border-slate-800 flex flex-col md:flex-row justify-between items-center gap-6 text-xs text-slate-500 font-medium text-center">
            <p>© {siteConfig.footerCopyright}</p>
            <div className="flex gap-4">
              <span>UNITED STATES 🇺🇸</span>
              <span className="w-px h-3 bg-slate-700"></span>
              <span>{siteConfig.footerRegion}</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Action Button */}
      <a
        href="/#offers"
        onClick={(e) => {
          e.preventDefault();
          navigateToHome('#offers');
        }}
        className="fixed bottom-8 right-8 z-[40] flex items-center gap-3 px-6 py-4 bg-brand-red text-white rounded-full font-black shadow-2xl hover:bg-red-700 transition-all hover:scale-105 active:scale-95 lg:hidden"
      >
        GOTO REWARD <Gift className="w-6 h-6" />
      </a>

      {/* Account & Customization Modals */}
      <AuthModal
        open={loginModalOpen}
        initialResetToken={resetTokenFromUrl}
        onResetTokenConsumed={() => setResetTokenFromUrl(null)}
        onClose={() => setLoginModalOpen(false)}
        onAdminAuthenticated={() => {
          setLoginModalOpen(false);
          openEditor('offers', null);
        }}
      />

      <AdminPanelDrawer
        open={adminDrawerOpen}
        initialTab={adminTab}
        initialEditOfferId={editingOfferId}
        onOfferSaved={(savedOffer) => {
          if (selectedOfferKey && (selectedOffer?.id === savedOffer.id || editingOfferId === savedOffer.id)) {
            const nextOffers = [
              ...offers.filter((o) => o.id !== savedOffer.id),
              savedOffer,
            ].sort((a, b) => a.sortOrder - b.sortOrder);
            const { offerSlugById: nextSlugMap } = buildOfferSlugMaps(nextOffers);
            const nextSlug =
              nextSlugMap.get(savedOffer.id) ||
              slugifyOfferTitle(savedOffer.slug || savedOffer.name) ||
              savedOffer.id;
            const nextPath = `/${encodeURIComponent(nextSlug)}`;
            if (window.location.pathname !== nextPath) {
              window.history.replaceState({}, '', nextPath);
            }
            setSelectedOfferKey(nextSlug);
          }
        }}
        onClose={() => setAdminDrawerOpen(false)}
      />

      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={legalModal === 'privacy' ? siteConfig.privacyPolicyLabel : siteConfig.termsOfServiceLabel}
          onClick={() => setLegalModal(null)}
        >
          <div
            className="bg-white text-slate-900 rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <h3 className="text-lg font-black text-brand-blue">
                {legalModal === 'privacy' ? siteConfig.privacyPolicyLabel : siteConfig.termsOfServiceLabel}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close legal dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 max-h-[65vh] overflow-y-auto text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
              {legalModal === 'privacy' ? siteConfig.privacyPolicyContent : siteConfig.termsOfServiceContent}
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    setLegalModal(null);
                    openEditor('sections');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue hover:underline"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Legal Text
                </button>
              ) : (
                <span className="text-xs text-slate-400 font-medium">{siteConfig.brandName}</span>
              )}
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 bg-brand-blue text-white text-xs font-bold rounded-xl hover:bg-brand-red transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
