import { ArrowLeft, ArrowRight, ChevronRight, Mail, MapPin, ShieldCheck, Tag } from 'lucide-react';
import {
  applySiteCopyTemplate,
  getActiveCategories,
  getCategorySlug,
  resolveSiteCopy,
  type OfferCategoryInfo,
  type OfferItem,
  type SiteConfig,
} from '../types/cms';
import { OfferVisual } from './OfferVisual';

interface CategoryPageProps {
  category: OfferCategoryInfo;
  offers: OfferItem[];
  siteConfig?: SiteConfig;
  categories?: OfferCategoryInfo[];
  getOfferPath: (offerId: string) => string;
  getCategoryPath?: (slug: string) => string;
  resolvePagePath?: (pageKey: string, fallback: string) => string;
  onNavigatePath: (path: string) => void;
  onSelectOffer: (offerId: string) => void;
}

export function CategoryPage({
  category,
  offers,
  siteConfig,
  categories,
  getOfferPath,
  getCategoryPath,
  resolvePagePath,
  onNavigatePath,
  onSelectOffer,
}: CategoryPageProps) {
  const siteCopy = resolveSiteCopy(siteConfig);
  const visibleCategories =
    categories ?? getActiveCategories(offers, siteConfig?.categoryOverrides);
  const catPathFor = (slug: string) =>
    getCategoryPath ? getCategoryPath(slug) : `/category/${encodeURIComponent(slug)}`;
  const pagePathFor = (key: string, fallback: string) =>
    resolvePagePath ? resolvePagePath(key, fallback) : fallback;
  const aboutPath = pagePathFor('about', '/about');
  const disclosuresPath = pagePathFor('disclosures', '/disclosures');
  const contactPath = pagePathFor('contact', '/contact');

  return (
    <section className="max-w-7xl mx-auto px-4 py-12 space-y-10">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigatePath('/');
          }}
          className="hover:text-brand-blue"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
        <span className="text-slate-800 font-bold">{category.label}</span>
      </nav>

      <div className="bg-white rounded-[2rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-blue/10 text-brand-blue text-xs font-bold uppercase tracking-wider">
          <Tag className="w-3.5 h-3.5" /> {siteCopy.categoryBadgeLabel}
        </div>
        <h1 className="font-display text-3xl md:text-5xl font-black text-brand-blue tracking-tight">
          {category.label}
        </h1>
        <p className="text-slate-600 text-base md:text-lg max-w-3xl leading-relaxed">
          {category.description}
        </p>

        <nav aria-label="All categories" className="flex flex-wrap gap-2 pt-2">
          <a
            href="/#offers"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/#offers');
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:border-brand-blue hover:text-brand-blue transition-colors"
          >
            {siteCopy.categoryAllLabel}
          </a>
          {visibleCategories.map((cat) => {
            const active = cat.slug === category.slug;
            const path = catPathFor(cat.slug);
            return (
              <a
                key={cat.slug}
                href={path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath(path);
                }}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                  active
                    ? 'bg-brand-blue text-white border-brand-blue'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-blue hover:text-brand-blue'
                }`}
              >
                {cat.label}
              </a>
            );
          })}
        </nav>
      </div>

      {offers.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-800">{siteCopy.categoryEmptyHeading}</h2>
          <p className="text-sm text-slate-500">{siteCopy.categoryEmptyMessage}</p>
          <a
            href="/#offers"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/#offers');
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-blue text-white rounded-xl text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> {siteCopy.categoryBrowseAllLabel}
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {offers.map((offer, idx) => {
            const path = getOfferPath(offer.id);
            return (
              <article
                key={offer.id}
                className="group bg-white rounded-[2.25rem] overflow-hidden shadow-lg shadow-slate-200/50 border border-slate-100 flex flex-col hover:-translate-y-1 transition-all duration-300"
              >
                <a
                  href={path}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectOffer(offer.id);
                  }}
                  className="block"
                >
                  <OfferVisual
                    image={offer.image}
                    brand={offer.brand}
                    amount={offer.amount}
                    color={offer.color}
                    name={offer.name}
                    category={offer.category}
                    badgeText={offer.badgeText}
                    priority={idx === 0}
                  />
                </a>
                <div className="p-7 flex-1 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 mb-2">
                      <span>{offer.brand}</span>
                      <span className="text-brand-red font-black">{offer.amount}</span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 group-hover:text-brand-blue transition-colors">
                      <a
                        href={path}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectOffer(offer.id);
                        }}
                      >
                        {offer.name}
                      </a>
                    </h2>
                    <p className="text-slate-600 text-sm mt-2 line-clamp-3">{offer.desc}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
                    <a
                      href={path}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectOffer(offer.id);
                      }}
                      className="text-xs font-bold text-brand-blue hover:underline"
                    >
                      {siteCopy.categoryDetailsLabel}
                    </a>
                    <a
                      href={offer.url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-brand-blue text-white rounded-xl text-xs font-black hover:bg-brand-red transition-colors"
                    >
                      {offer.buttonText?.trim() || siteCopy.offerCardCtaFallback}{' '}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <aside className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 space-y-4">
        <h2 className="text-xl font-bold text-slate-900">
          {applySiteCopyTemplate(siteCopy.categoryReviewHeadingTemplate, {
            category: category.label,
          })}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-slate-600 leading-relaxed">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">{siteCopy.categoryReview1Title}</h3>
            <p>
              {applySiteCopyTemplate(siteCopy.categoryReview1DescTemplate, {
                category: category.label,
              })}
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">{siteCopy.categoryReview2Title}</h3>
            <p>
              {siteCopy.categoryReview2Prefix}{' '}
              <a
                href={aboutPath}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath(aboutPath);
                }}
                className="text-brand-blue font-semibold hover:underline"
              >
                {siteCopy.categoryReviewPolicyLink}
              </a>{' '}
              and{' '}
              <a
                href={disclosuresPath}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath(disclosuresPath);
                }}
                className="text-brand-blue font-semibold hover:underline"
              >
                {siteCopy.categoryReviewDisclosuresLink}
              </a>
              , or{' '}
              <a
                href={contactPath}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath(contactPath);
                }}
                className="text-brand-blue font-semibold hover:underline"
              >
                {siteCopy.categoryReviewReportLink}
              </a>
              .
            </p>
          </div>
        </div>
      </aside>
    </section>
  );
}

interface TrustPageProps {
  siteConfig: SiteConfig;
  resolvePagePath?: (pageKey: string, fallback: string) => string;
  onNavigatePath: (path: string) => void;
}

export function AboutPage({ siteConfig, resolvePagePath, onNavigatePath }: TrustPageProps) {
  const siteCopy = resolveSiteCopy(siteConfig);
  const brandName = siteConfig.brandName || 'Reward Radar US';
  const contactPath = resolvePagePath ? resolvePagePath('contact', '/contact') : '/contact';
  return (
    <article className="max-w-4xl mx-auto px-4 py-12 space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigatePath('/');
          }}
          className="hover:text-brand-blue"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
        <span className="text-slate-800 font-bold">{siteCopy.aboutBreadcrumbLabel}</span>
      </nav>

      <div className="bg-white rounded-[2rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-6">
        <h1 className="text-3xl md:text-5xl font-black text-brand-blue">
          {applySiteCopyTemplate(siteCopy.aboutPageHeadingTemplate, { site: brandName })}
        </h1>
        <div className="text-slate-700 text-base leading-relaxed whitespace-pre-line">
          {siteConfig.aboutFullContent}
        </div>
      </div>

      <section className="bg-white rounded-[2rem] p-8 border border-slate-200/80 shadow-sm space-y-4">
        <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-green-600" />
          {siteCopy.aboutDeskHeading}
        </h2>
        <p className="text-sm font-bold text-brand-blue">
          {siteConfig.editorialName} — {siteConfig.editorialRole}
        </p>
        <p className="text-sm text-slate-600 leading-relaxed">{siteConfig.editorialNote}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 mb-1">{siteCopy.aboutStep1Title}</h3>
            <p className="text-xs text-slate-600">{siteCopy.aboutStep1Desc}</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 mb-1">{siteCopy.aboutStep2Title}</h3>
            <p className="text-xs text-slate-600">{siteCopy.aboutStep2Desc}</p>
          </div>
        </div>
        <div className="pt-2 flex flex-wrap gap-3">
          <a
            href={contactPath}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(contactPath);
            }}
            className="px-5 py-2.5 bg-brand-blue text-white rounded-xl text-xs font-bold hover:bg-brand-red transition-colors"
          >
            {siteCopy.aboutContactButtonLabel}
          </a>
          <a
            href="/#offers"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/#offers');
            }}
            className="px-5 py-2.5 bg-slate-100 text-slate-800 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors"
          >
            {siteCopy.aboutBrowseButtonLabel}
          </a>
        </div>
      </section>
    </article>
  );
}

export function ContactPage({ siteConfig, resolvePagePath, onNavigatePath }: TrustPageProps) {
  const siteCopy = resolveSiteCopy(siteConfig);
  const aboutPath = resolvePagePath ? resolvePagePath('about', '/about') : '/about';
  const disclosuresPath = resolvePagePath
    ? resolvePagePath('disclosures', '/disclosures')
    : '/disclosures';
  return (
    <section className="max-w-4xl mx-auto px-4 py-12 space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigatePath('/');
          }}
          className="hover:text-brand-blue"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
        <span className="text-slate-800 font-bold">{siteCopy.contactBreadcrumbLabel}</span>
      </nav>

      <div className="bg-white rounded-[2rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-6">
        <h1 className="text-3xl md:text-5xl font-black text-brand-blue">
          {siteCopy.contactPageHeading}
        </h1>
        <p className="text-slate-600 text-base leading-relaxed">{siteCopy.contactIntroText}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <h2 className="text-xs font-black uppercase tracking-wider text-brand-blue flex items-center gap-1.5">
              <Mail className="w-4 h-4" aria-hidden="true" /> {siteCopy.contactEmailLabel}
            </h2>
            <a
              href={`mailto:${siteConfig.contactEmail}`}
              className="text-sm font-bold text-slate-900 hover:text-brand-blue underline break-all"
            >
              {siteConfig.contactEmail}
            </a>
          </div>
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <h2 className="text-xs font-black uppercase tracking-wider text-brand-blue flex items-center gap-1.5">
              <MapPin className="w-4 h-4" aria-hidden="true" /> {siteCopy.contactLocationLabel}
            </h2>
            <p className="text-sm font-semibold text-slate-800">{siteConfig.contactLocation}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">{siteCopy.contactExpiredTitle}</h3>
            <p>{siteCopy.contactExpiredDesc}</p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">{siteCopy.contactComplianceTitle}</h3>
            <p>
              {siteCopy.contactCompliancePrefix}{' '}
              <a
                href={disclosuresPath}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath(disclosuresPath);
                }}
                className="text-brand-blue font-semibold hover:underline"
              >
                {siteCopy.contactComplianceLinkLabel}
              </a>
              .
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap gap-3">
          <a
            href={aboutPath}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(aboutPath);
            }}
            className="px-5 py-2.5 bg-slate-100 text-slate-800 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors"
          >
            {siteCopy.contactPolicyButtonLabel}
          </a>
          <a
            href="/#offers"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/#offers');
            }}
            className="px-5 py-2.5 bg-brand-blue text-white rounded-xl text-xs font-bold hover:bg-brand-red transition-colors"
          >
            {siteCopy.contactBrowseButtonLabel}
          </a>
        </div>
      </div>
    </section>
  );
}

interface LegalPageProps {
  mode: 'privacy' | 'terms';
  siteConfig: SiteConfig;
  resolvePagePath?: (pageKey: string, fallback: string) => string;
  onNavigatePath: (path: string) => void;
}

export function LegalPage({ mode, siteConfig, resolvePagePath, onNavigatePath }: LegalPageProps) {
  const siteCopy = resolveSiteCopy(siteConfig);
  const title =
    mode === 'privacy'
      ? siteConfig.privacyPolicyLabel || 'Privacy Policy'
      : siteConfig.termsOfServiceLabel || 'Terms of Service';
  const content =
    mode === 'privacy' ? siteConfig.privacyPolicyContent : siteConfig.termsOfServiceContent;
  const pagePathFor = (key: string, fallback: string) =>
    resolvePagePath ? resolvePagePath(key, fallback) : fallback;
  const aboutPath = pagePathFor('about', '/about');
  const contactPath = pagePathFor('contact', '/contact');
  const otherLegalPath =
    mode === 'privacy'
      ? pagePathFor('terms', '/terms')
      : pagePathFor('privacy', '/privacy-policy');

  return (
    <article className="max-w-4xl mx-auto px-4 py-12 space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigatePath('/');
          }}
          className="hover:text-brand-blue"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
        <span className="text-slate-800 font-bold">{title}</span>
      </nav>

      <div className="bg-white rounded-[2rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-6">
        <h1 className="text-3xl md:text-5xl font-black text-brand-blue">{title}</h1>
        <h2 className="text-lg font-bold text-slate-900">
          {mode === 'privacy' ? siteCopy.privacySubheading : siteCopy.termsSubheading}
        </h2>
        <div className="text-slate-700 text-base leading-relaxed whitespace-pre-line">{content}</div>
        <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs font-bold">
          <a
            href={aboutPath}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(aboutPath);
            }}
            className="text-brand-blue hover:underline"
          >
            {siteCopy.footerAboutLabel}
          </a>
          <a
            href={contactPath}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(contactPath);
            }}
            className="text-brand-blue hover:underline"
          >
            {siteCopy.footerContactLabel}
          </a>
          <a
            href={otherLegalPath}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(otherLegalPath);
            }}
            className="text-brand-blue hover:underline"
          >
            {mode === 'privacy'
              ? siteConfig.termsOfServiceLabel || 'Terms of Service'
              : siteConfig.privacyPolicyLabel || 'Privacy Policy'}
          </a>
        </div>
      </div>
    </article>
  );
}

export function DisclosuresPage({ siteConfig, resolvePagePath, onNavigatePath }: TrustPageProps) {
  const siteCopy = resolveSiteCopy(siteConfig);
  const brandName = siteConfig.brandName || 'Reward Radar US';
  const pagePathFor = (key: string, fallback: string) =>
    resolvePagePath ? resolvePagePath(key, fallback) : fallback;
  const aboutPath = pagePathFor('about', '/about');
  const contactPath = pagePathFor('contact', '/contact');
  const termsPath = pagePathFor('terms', '/terms');

  return (
    <article className="max-w-4xl mx-auto px-4 py-12 space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigatePath('/');
          }}
          className="hover:text-brand-blue"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
        <span className="text-slate-800 font-bold">{siteCopy.disclosuresBreadcrumbLabel}</span>
      </nav>

      <div className="bg-white rounded-[2rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl md:text-5xl font-black text-brand-blue">
            {siteCopy.disclosuresPageHeading}
          </h1>
          <p className="text-sm text-slate-500">{siteCopy.disclosuresPageSubtitle}</p>
        </div>

        <section
          id="offer-disclosure"
          className="p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 scroll-mt-24"
        >
          <h2 className="text-lg font-black text-slate-900">{siteCopy.offerDisclosureTitle}</h2>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {applySiteCopyTemplate(siteCopy.offerDisclosureBody, { site: brandName })}
          </p>
        </section>

        <section
          id="advertising-disclosure"
          className="p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 scroll-mt-24"
        >
          <h2 className="text-lg font-black text-slate-900">
            {siteCopy.advertisingDisclosureTitle}
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {applySiteCopyTemplate(siteCopy.advertisingDisclosureBody, { site: brandName })}
          </p>
        </section>

        <section
          id="brand-disclaimer"
          className="p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 scroll-mt-24"
        >
          <h2 className="text-lg font-black text-slate-900">{siteCopy.brandDisclaimerTitle}</h2>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {applySiteCopyTemplate(siteCopy.brandDisclaimerBody, { site: brandName })}
          </p>
        </section>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs font-bold">
          <a
            href={aboutPath}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(aboutPath);
            }}
            className="text-brand-blue hover:underline"
          >
            {siteCopy.footerAboutLabel}
          </a>
          <a
            href={contactPath}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(contactPath);
            }}
            className="text-brand-blue hover:underline"
          >
            {siteCopy.disclosuresReportLinkLabel}
          </a>
          <a
            href={termsPath}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(termsPath);
            }}
            className="text-brand-blue hover:underline"
          >
            {siteConfig.termsOfServiceLabel || 'Terms of Service'}
          </a>
        </div>
      </div>
    </article>
  );
}

export function getOfferCategoryPath(category: string): string {
  return `/category/${encodeURIComponent(getCategorySlug(category))}`;
}
