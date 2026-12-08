import { ArrowLeft, ArrowRight, ChevronRight, Mail, MapPin, ShieldCheck, Tag } from 'lucide-react';
import {
  getActiveCategories,
  getCategorySlug,
  type OfferCategoryInfo,
  type OfferItem,
  type SiteConfig,
} from '../types/cms';
import { OfferVisual } from './OfferVisual';

interface CategoryPageProps {
  category: OfferCategoryInfo;
  offers: OfferItem[];
  categories?: OfferCategoryInfo[];
  getOfferPath: (offerId: string) => string;
  onNavigatePath: (path: string) => void;
  onSelectOffer: (offerId: string) => void;
}

export function CategoryPage({
  category,
  offers,
  categories,
  getOfferPath,
  onNavigatePath,
  onSelectOffer,
}: CategoryPageProps) {
  const visibleCategories = categories ?? getActiveCategories(offers);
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
          <Tag className="w-3.5 h-3.5" /> US Offer Category
        </div>
        <h1 className="font-display text-3xl md:text-5xl font-black text-brand-blue tracking-tight">{category.label}</h1>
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
            All Categories
          </a>
          {visibleCategories.map((cat) => {
            const active = cat.slug === category.slug;
            const path = `/category/${encodeURIComponent(cat.slug)}`;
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
          <h2 className="text-xl font-bold text-slate-800">No active listings in this category right now</h2>
          <p className="text-sm text-slate-500">Explore all verified US rewards on our main directory.</p>
          <a
            href="/#offers"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/#offers');
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-blue text-white rounded-xl text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Browse All Offers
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
                      Details &amp; Steps
                    </a>
                    <a
                      href={offer.url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-brand-blue text-white rounded-xl text-xs font-black hover:bg-brand-red transition-colors"
                    >
                      {offer.buttonText?.trim() || 'CLAIM REWARD'} <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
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
          How We Review {category.label} Listings
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-slate-600 leading-relaxed">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">Manual Link &amp; HTTPS Verification</h3>
            <p>
              Every listing in {category.label} is checked for active destination availability, HTTPS
              encryption, and clear US 18+ eligibility requirements before appearing in this directory.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">Transparent Sponsor Disclosures</h3>
            <p>
              Read our{' '}
              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath('/about');
                }}
                className="text-brand-blue font-semibold hover:underline"
              >
                Editorial Policy
              </a>{' '}
              and{' '}
              <a
                href="/disclosures"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath('/disclosures');
                }}
                className="text-brand-blue font-semibold hover:underline"
              >
                Offer &amp; Advertising Disclosures
              </a>
              , or{' '}
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath('/contact');
                }}
                className="text-brand-blue font-semibold hover:underline"
              >
                report an expired link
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
  onNavigatePath: (path: string) => void;
}

export function AboutPage({ siteConfig, onNavigatePath }: TrustPageProps) {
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
        <span className="text-slate-800 font-bold">About &amp; Editorial Policy</span>
      </nav>

      <div className="bg-white rounded-[2rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-6">
        <h1 className="text-3xl md:text-5xl font-black text-brand-blue">
          About {siteConfig.brandName || 'Reward Radar US'}
        </h1>
        <div className="text-slate-700 text-base leading-relaxed whitespace-pre-line">
          {siteConfig.aboutFullContent}
        </div>
      </div>

      <section className="bg-white rounded-[2rem] p-8 border border-slate-200/80 shadow-sm space-y-4">
        <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-green-600" />
          Editorial Verification Desk
        </h2>
        <p className="text-sm font-bold text-brand-blue">
          {siteConfig.editorialName} — {siteConfig.editorialRole}
        </p>
        <p className="text-sm text-slate-600 leading-relaxed">{siteConfig.editorialNote}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 mb-1">1. Destination &amp; HTTPS Check</h3>
            <p className="text-xs text-slate-600">
              Every partner portal or official registry URL is manually checked for active status and HTTPS security.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 mb-1">2. Clear US 18+ Terms</h3>
            <p className="text-xs text-slate-600">
              Each offer page summarizes eligibility rules, required verification steps, and independent source attribution.
            </p>
          </div>
        </div>
        <div className="pt-2 flex flex-wrap gap-3">
          <a
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/contact');
            }}
            className="px-5 py-2.5 bg-brand-blue text-white rounded-xl text-xs font-bold hover:bg-brand-red transition-colors"
          >
            Contact Editorial Team
          </a>
          <a
            href="/#offers"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/#offers');
            }}
            className="px-5 py-2.5 bg-slate-100 text-slate-800 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors"
          >
            Browse Active Offers
          </a>
        </div>
      </section>
    </article>
  );
}

export function ContactPage({ siteConfig, onNavigatePath }: TrustPageProps) {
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
        <span className="text-slate-800 font-bold">Contact Us</span>
      </nav>

      <div className="bg-white rounded-[2rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-6">
        <h1 className="text-3xl md:text-5xl font-black text-brand-blue">Contact Us</h1>
        <p className="text-slate-600 text-base leading-relaxed">
          Have a question about an offer listing, want to report an expired link, or need clarification on our editorial review standards? Reach our US editorial desk directly.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <h2 className="text-xs font-black uppercase tracking-wider text-brand-blue flex items-center gap-1.5">
              <Mail className="w-4 h-4" aria-hidden="true" /> Editorial Email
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
              <MapPin className="w-4 h-4" aria-hidden="true" /> Desk Coverage
            </h2>
            <p className="text-sm font-semibold text-slate-800">{siteConfig.contactLocation}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">Report an Expired Offer</h3>
            <p>Include the offer URL and what you observed so our desk can review or archive the listing promptly.</p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">Editorial &amp; Trademark Inquiries</h3>
            <p>
              For listing corrections or compliance questions, also see our{' '}
              <a
                href="/disclosures"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath('/disclosures');
                }}
                className="text-brand-blue font-semibold hover:underline"
              >
                Disclosures &amp; Brand Disclaimers
              </a>
              .
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap gap-3">
          <a
            href="/about"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/about');
            }}
            className="px-5 py-2.5 bg-slate-100 text-slate-800 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors"
          >
            Editorial Policy
          </a>
          <a
            href="/#offers"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/#offers');
            }}
            className="px-5 py-2.5 bg-brand-blue text-white rounded-xl text-xs font-bold hover:bg-brand-red transition-colors"
          >
            Browse Active Offers
          </a>
        </div>
      </div>
    </section>
  );
}

interface LegalPageProps {
  mode: 'privacy' | 'terms';
  siteConfig: SiteConfig;
  onNavigatePath: (path: string) => void;
}

export function LegalPage({ mode, siteConfig, onNavigatePath }: LegalPageProps) {
  const title =
    mode === 'privacy'
      ? siteConfig.privacyPolicyLabel || 'Privacy Policy'
      : siteConfig.termsOfServiceLabel || 'Terms of Service';
  const content =
    mode === 'privacy' ? siteConfig.privacyPolicyContent : siteConfig.termsOfServiceContent;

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
          {mode === 'privacy' ? 'Overview & Data Protection' : 'Directory Usage & US Eligibility'}
        </h2>
        <div className="text-slate-700 text-base leading-relaxed whitespace-pre-line">{content}</div>
        <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs font-bold">
          <a
            href="/about"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/about');
            }}
            className="text-brand-blue hover:underline"
          >
            About &amp; Editorial Policy
          </a>
          <a
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/contact');
            }}
            className="text-brand-blue hover:underline"
          >
            Contact Us
          </a>
          <a
            href={mode === 'privacy' ? '/terms' : '/privacy-policy'}
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath(mode === 'privacy' ? '/terms' : '/privacy-policy');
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

export function DisclosuresPage({ onNavigatePath }: TrustPageProps) {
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
        <span className="text-slate-800 font-bold">Disclosures &amp; Disclaimers</span>
      </nav>

      <div className="bg-white rounded-[2rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl md:text-5xl font-black text-brand-blue">
            Disclosures &amp; Brand Disclaimers
          </h1>
          <p className="text-sm text-slate-500">
            Program sponsorship, advertising compensation, and independent trademark notices.
          </p>
        </div>

        <section id="offer-disclosure" className="p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 scroll-mt-24">
          <h2 className="text-lg font-black text-slate-900">Offer Disclosure</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            This offer is sponsored by a third-party partner. Participation may require completing
            additional steps and meeting the offer&apos;s eligibility requirements. Rewards are
            subject to the partner&apos;s terms, verification, and approval.
          </p>
        </section>

        <section id="advertising-disclosure" className="p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 scroll-mt-24">
          <h2 className="text-lg font-black text-slate-900">Advertising Disclosure</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Reward Radar may receive compensation when visitors participate in offers through links
            on this website. This does not affect the terms or eligibility requirements of
            individual offers.
          </p>
        </section>

        <section id="brand-disclaimer" className="p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 scroll-mt-24">
          <h2 className="text-lg font-black text-slate-900">Brand Disclaimer</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            All trademarks and brand names belong to their respective owners. Reward Radar is an
            independent promotional website and is not affiliated with or endorsed by the brands
            featured unless expressly stated.
          </p>
        </section>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs font-bold">
          <a
            href="/about"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/about');
            }}
            className="text-brand-blue hover:underline"
          >
            About &amp; Editorial Policy
          </a>
          <a
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/contact');
            }}
            className="text-brand-blue hover:underline"
          >
            Report an Issue / Contact Us
          </a>
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/terms');
            }}
            className="text-brand-blue hover:underline"
          >
            Terms of Service
          </a>
        </div>
      </div>
    </article>
  );
}

export function getOfferCategoryPath(category: string): string {
  return `/category/${encodeURIComponent(getCategorySlug(category))}`;
}
