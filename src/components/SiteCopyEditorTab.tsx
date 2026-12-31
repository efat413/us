import { useState, type FormEvent } from 'react';
import {
  FileText,
  FolderKanban,
  Home,
  Info,
  Mail,
  PanelBottom,
  RotateCcw,
  Save,
  Scale,
} from 'lucide-react';
import {
  DEFAULT_SITE_COPY,
  OFFER_CATEGORIES,
  resolveSiteCopy,
  type CategoryOverride,
  type SiteConfig,
  type SiteCopyConfig,
} from '../types/cms';

type SiteCopySectionId =
  | 'header'
  | 'homepage'
  | 'footer'
  | 'about'
  | 'contact'
  | 'disclosures'
  | 'categories';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-colors';
const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1.5';
const CARD_CLASS = 'bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5';

const SECTIONS: ReadonlyArray<{
  id: SiteCopySectionId;
  label: string;
  description: string;
  icon: typeof Home;
  keys: ReadonlyArray<keyof SiteCopyConfig>;
}> = [
  {
    id: 'header',
    label: 'Header & Buttons',
    description: 'Navigation bar labels, skip link, and account action buttons.',
    icon: FileText,
    keys: [
      'skipToContentLabel',
      'headerSignInLabel',
      'headerAccountLabel',
      'headerCustomizeLabel',
      'footerSignInLabel',
      'footerAccountLabel',
      'footerCustomizeLabel',
    ],
  },
  {
    id: 'homepage',
    label: 'Homepage',
    description: 'Hero image alt text, category labels, offer cards, empty states, and SEO summary.',
    icon: Home,
    keys: [
      'heroImageAltTemplate',
      'categoriesLabel',
      'offerCardCtaFallback',
      'offerCardDetailsLabel',
      'offerCardHiddenLabel',
      'emptyOffersHeading',
      'emptyOffersMessage',
      'aboutSeoParagraph',
      'aboutPolicyLinkLabel',
      'aboutContactLinkLabel',
    ],
  },
  {
    id: 'footer',
    label: 'Footer',
    description: 'Footer headings, link labels, disclosure labels, and bottom region tag.',
    icon: PanelBottom,
    keys: [
      'footerCategoriesHeading',
      'footerEmptyCategoriesLabel',
      'footerAboutLabel',
      'footerContactLabel',
      'footerOfferDisclosureLabel',
      'footerAdvertisingDisclosureLabel',
      'footerBrandDisclaimerLabel',
      'footerRegionPrimary',
    ],
  },
  {
    id: 'about',
    label: 'About Page',
    description: 'About & editorial policy page headings, verification steps, and buttons.',
    icon: Info,
    keys: [
      'aboutBreadcrumbLabel',
      'aboutPageHeadingTemplate',
      'aboutDeskHeading',
      'aboutStep1Title',
      'aboutStep1Desc',
      'aboutStep2Title',
      'aboutStep2Desc',
      'aboutContactButtonLabel',
      'aboutBrowseButtonLabel',
    ],
  },
  {
    id: 'contact',
    label: 'Contact Page',
    description: 'Contact page heading, intro text, support boxes, and CTA buttons.',
    icon: Mail,
    keys: [
      'contactBreadcrumbLabel',
      'contactPageHeading',
      'contactIntroText',
      'contactEmailLabel',
      'contactLocationLabel',
      'contactExpiredTitle',
      'contactExpiredDesc',
      'contactComplianceTitle',
      'contactCompliancePrefix',
      'contactComplianceLinkLabel',
      'contactPolicyButtonLabel',
      'contactBrowseButtonLabel',
    ],
  },
  {
    id: 'disclosures',
    label: 'Disclosures & Legal',
    description: 'Privacy/Terms subheadings, sponsorship disclosures, and brand disclaimer copy.',
    icon: Scale,
    keys: [
      'privacySubheading',
      'termsSubheading',
      'disclosuresBreadcrumbLabel',
      'disclosuresPageHeading',
      'disclosuresPageSubtitle',
      'offerDisclosureTitle',
      'offerDisclosureBody',
      'advertisingDisclosureTitle',
      'advertisingDisclosureBody',
      'brandDisclaimerTitle',
      'brandDisclaimerBody',
      'disclosuresReportLinkLabel',
    ],
  },
  {
    id: 'categories',
    label: 'Offer Categories',
    description: 'Customize category titles, SEO descriptions, and category page labels.',
    icon: FolderKanban,
    keys: [
      'categoryBadgeLabel',
      'categoryAllLabel',
      'categoryEmptyHeading',
      'categoryEmptyMessage',
      'categoryBrowseAllLabel',
      'categoryDetailsLabel',
      'categoryReviewHeadingTemplate',
      'categoryReview1Title',
      'categoryReview1DescTemplate',
      'categoryReview2Title',
      'categoryReview2Prefix',
      'categoryReviewPolicyLink',
      'categoryReviewDisclosuresLink',
      'categoryReviewReportLink',
    ],
  },
];

interface FieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  helper?: string;
  maxLength?: number;
  rows?: number;
}

function TextField({ label, value, onChange, placeholder, helper, maxLength }: FieldProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label className="text-xs font-semibold text-slate-700">{label}</label>
        {maxLength && (
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {value.length}/{maxLength}
          </span>
        )}
      </div>
      <input
        type="text"
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT_CLASS}
      />
      {helper && <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{helper}</p>}
    </div>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  helper,
  maxLength,
  rows = 3,
}: FieldProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label className="text-xs font-semibold text-slate-700">{label}</label>
        {maxLength && (
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {value.length}/{maxLength}
          </span>
        )}
      </div>
      <textarea
        rows={rows}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT_CLASS}
      />
      {helper && <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{helper}</p>}
    </div>
  );
}

interface SiteCopyEditorTabProps {
  siteConfig: SiteConfig;
  onChange: (next: SiteConfig) => void;
  onSubmit: (e: FormEvent) => void;
  saving: boolean;
}

export function SiteCopyEditorTab({
  siteConfig,
  onChange,
  onSubmit,
  saving,
}: SiteCopyEditorTabProps) {
  const [activeSection, setActiveSection] = useState<SiteCopySectionId>('header');
  const copy = resolveSiteCopy(siteConfig);
  const categoryOverrides = siteConfig.categoryOverrides ?? {};

  const sectionMeta = SECTIONS.find((s) => s.id === activeSection) ?? SECTIONS[0];

  const setCopyField = <K extends keyof SiteCopyConfig>(key: K, nextVal: SiteCopyConfig[K]) => {
    onChange({
      ...siteConfig,
      siteCopy: {
        ...copy,
        [key]: nextVal,
      },
    });
  };

  const setCategoryField = (slug: string, field: keyof CategoryOverride, nextVal: string) => {
    const current = categoryOverrides[slug] ?? {};
    const updated: CategoryOverride = { ...current, [field]: nextVal };
    const nextOverrides = { ...categoryOverrides };
    if (!updated.label?.trim() && !updated.description?.trim()) {
      delete nextOverrides[slug];
    } else {
      nextOverrides[slug] = updated;
    }
    onChange({
      ...siteConfig,
      categoryOverrides: nextOverrides,
    });
  };

  const resetActiveSection = () => {
    const nextCopy: SiteCopyConfig = { ...copy };
    for (const key of sectionMeta.keys) {
      nextCopy[key] = DEFAULT_SITE_COPY[key];
    }
    if (activeSection === 'categories') {
      onChange({
        ...siteConfig,
        siteCopy: nextCopy,
        categoryOverrides: {},
      });
      return;
    }
    onChange({
      ...siteConfig,
      siteCopy: nextCopy,
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6 pb-8">
      {/* Sub-section Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap gap-1.5">
        {SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{sec.label}</span>
            </button>
          );
        })}
      </div>

      {/* Header bar for active section */}
      <div className={CARD_CLASS}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-950">{sectionMeta.label}</h2>
            <p className="text-xs text-slate-500">{sectionMeta.description}</p>
          </div>
          <button
            type="button"
            onClick={resetActiveSection}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:text-brand-red hover:border-red-200 hover:bg-red-50/40 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset section to defaults</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg px-3.5 py-2 leading-relaxed">
          Changes save directly to your database and update both live pages and server-rendered SEO
          HTML automatically. Placeholders:{' '}
          <code className="font-mono font-semibold text-slate-800">{'{site}'}</code> inserts your
          site name, and{' '}
          <code className="font-mono font-semibold text-slate-800">{'{category}'}</code> inserts the
          active category title.
        </p>

        {/* 1. HEADER & BUTTONS */}
        {activeSection === 'header' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <TextField
                label="Skip to content accessibility label"
                value={copy.skipToContentLabel}
                maxLength={60}
                onChange={(v) => setCopyField('skipToContentLabel', v)}
              />
            </div>
            <TextField
              label="Header Sign In button"
              value={copy.headerSignInLabel}
              maxLength={32}
              onChange={(v) => setCopyField('headerSignInLabel', v)}
            />
            <TextField
              label="Header Account button"
              value={copy.headerAccountLabel}
              maxLength={32}
              onChange={(v) => setCopyField('headerAccountLabel', v)}
            />
            <TextField
              label="Header Admin Customize button"
              value={copy.headerCustomizeLabel}
              maxLength={32}
              onChange={(v) => setCopyField('headerCustomizeLabel', v)}
            />
            <TextField
              label="Footer Sign In / Register link"
              value={copy.footerSignInLabel}
              maxLength={48}
              onChange={(v) => setCopyField('footerSignInLabel', v)}
            />
            <TextField
              label="Footer My Account link"
              value={copy.footerAccountLabel}
              maxLength={48}
              onChange={(v) => setCopyField('footerAccountLabel', v)}
            />
            <TextField
              label="Footer Customize Site link"
              value={copy.footerCustomizeLabel}
              maxLength={48}
              onChange={(v) => setCopyField('footerCustomizeLabel', v)}
            />
          </div>
        )}

        {/* 2. HOMEPAGE */}
        {activeSection === 'homepage' && (
          <div className="space-y-4">
            <TextField
              label="Hero image alt text template"
              value={copy.heroImageAltTemplate}
              maxLength={160}
              helper="Supports {site} placeholder. Used for image SEO and screen readers."
              onChange={(v) => setCopyField('heroImageAltTemplate', v)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label="Categories bar label"
                value={copy.categoriesLabel}
                maxLength={40}
                onChange={(v) => setCopyField('categoriesLabel', v)}
              />
              <TextField
                label="Offer card CTA button fallback"
                value={copy.offerCardCtaFallback}
                maxLength={48}
                helper="Used when an individual offer does not specify custom button text."
                onChange={(v) => setCopyField('offerCardCtaFallback', v)}
              />
              <TextField
                label="Offer card details link"
                value={copy.offerCardDetailsLabel}
                maxLength={60}
                onChange={(v) => setCopyField('offerCardDetailsLabel', v)}
              />
              <TextField
                label="Hidden offer badge label (admin view)"
                value={copy.offerCardHiddenLabel}
                maxLength={24}
                onChange={(v) => setCopyField('offerCardHiddenLabel', v)}
              />
            </div>
            <TextField
              label="Empty offers state heading"
              value={copy.emptyOffersHeading}
              maxLength={120}
              onChange={(v) => setCopyField('emptyOffersHeading', v)}
            />
            <TextAreaField
              label="Empty offers state message"
              value={copy.emptyOffersMessage}
              maxLength={320}
              rows={2}
              onChange={(v) => setCopyField('emptyOffersMessage', v)}
            />
            <TextAreaField
              label="Homepage SEO summary paragraph (About section)"
              value={copy.aboutSeoParagraph}
              maxLength={600}
              rows={3}
              helper="Supports {site} placeholder. Rendered on both client and server HTML for search indexing."
              onChange={(v) => setCopyField('aboutSeoParagraph', v)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label="About section editorial policy link"
                value={copy.aboutPolicyLinkLabel}
                maxLength={60}
                onChange={(v) => setCopyField('aboutPolicyLinkLabel', v)}
              />
              <TextField
                label="About section contact link"
                value={copy.aboutContactLinkLabel}
                maxLength={60}
                onChange={(v) => setCopyField('aboutContactLinkLabel', v)}
              />
            </div>
          </div>
        )}

        {/* 3. FOOTER */}
        {activeSection === 'footer' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Categories column heading"
              value={copy.footerCategoriesHeading}
              maxLength={48}
              onChange={(v) => setCopyField('footerCategoriesHeading', v)}
            />
            <TextField
              label="Empty categories fallback link"
              value={copy.footerEmptyCategoriesLabel}
              maxLength={60}
              onChange={(v) => setCopyField('footerEmptyCategoriesLabel', v)}
            />
            <TextField
              label="About link label"
              value={copy.footerAboutLabel}
              maxLength={60}
              onChange={(v) => setCopyField('footerAboutLabel', v)}
            />
            <TextField
              label="Contact link label"
              value={copy.footerContactLabel}
              maxLength={60}
              onChange={(v) => setCopyField('footerContactLabel', v)}
            />
            <TextField
              label="Offer Disclosure link label"
              value={copy.footerOfferDisclosureLabel}
              maxLength={60}
              onChange={(v) => setCopyField('footerOfferDisclosureLabel', v)}
            />
            <TextField
              label="Advertising Disclosure link label"
              value={copy.footerAdvertisingDisclosureLabel}
              maxLength={60}
              onChange={(v) => setCopyField('footerAdvertisingDisclosureLabel', v)}
            />
            <TextField
              label="Brand Disclaimer link label"
              value={copy.footerBrandDisclaimerLabel}
              maxLength={60}
              onChange={(v) => setCopyField('footerBrandDisclaimerLabel', v)}
            />
            <TextField
              label="Primary region label (optional)"
              value={copy.footerRegionPrimary}
              maxLength={60}
              placeholder="Leave blank to avoid duplicating Footer Region"
              helper="Shown before your Footer Region setting only when filled and different."
              onChange={(v) => setCopyField('footerRegionPrimary', v)}
            />
          </div>
        )}

        {/* 4. ABOUT PAGE */}
        {activeSection === 'about' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label="Breadcrumb label"
                value={copy.aboutBreadcrumbLabel}
                maxLength={60}
                onChange={(v) => setCopyField('aboutBreadcrumbLabel', v)}
              />
              <TextField
                label="Page heading template"
                value={copy.aboutPageHeadingTemplate}
                maxLength={100}
                helper="Supports {site} placeholder."
                onChange={(v) => setCopyField('aboutPageHeadingTemplate', v)}
              />
            </div>
            <TextField
              label="Editorial verification desk heading"
              value={copy.aboutDeskHeading}
              maxLength={80}
              onChange={(v) => setCopyField('aboutDeskHeading', v)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                <TextField
                  label="Step 1 title"
                  value={copy.aboutStep1Title}
                  maxLength={80}
                  onChange={(v) => setCopyField('aboutStep1Title', v)}
                />
                <TextAreaField
                  label="Step 1 description"
                  value={copy.aboutStep1Desc}
                  maxLength={320}
                  rows={3}
                  onChange={(v) => setCopyField('aboutStep1Desc', v)}
                />
              </div>
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                <TextField
                  label="Step 2 title"
                  value={copy.aboutStep2Title}
                  maxLength={80}
                  onChange={(v) => setCopyField('aboutStep2Title', v)}
                />
                <TextAreaField
                  label="Step 2 description"
                  value={copy.aboutStep2Desc}
                  maxLength={320}
                  rows={3}
                  onChange={(v) => setCopyField('aboutStep2Desc', v)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label="Contact button label"
                value={copy.aboutContactButtonLabel}
                maxLength={48}
                onChange={(v) => setCopyField('aboutContactButtonLabel', v)}
              />
              <TextField
                label="Browse offers button label"
                value={copy.aboutBrowseButtonLabel}
                maxLength={48}
                onChange={(v) => setCopyField('aboutBrowseButtonLabel', v)}
              />
            </div>
          </div>
        )}

        {/* 5. CONTACT PAGE */}
        {activeSection === 'contact' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label="Breadcrumb label"
                value={copy.contactBreadcrumbLabel}
                maxLength={60}
                onChange={(v) => setCopyField('contactBreadcrumbLabel', v)}
              />
              <TextField
                label="Page heading"
                value={copy.contactPageHeading}
                maxLength={80}
                onChange={(v) => setCopyField('contactPageHeading', v)}
              />
            </div>
            <TextAreaField
              label="Intro paragraph"
              value={copy.contactIntroText}
              maxLength={400}
              rows={2}
              onChange={(v) => setCopyField('contactIntroText', v)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label="Email card label"
                value={copy.contactEmailLabel}
                maxLength={48}
                onChange={(v) => setCopyField('contactEmailLabel', v)}
              />
              <TextField
                label="Location card label"
                value={copy.contactLocationLabel}
                maxLength={48}
                onChange={(v) => setCopyField('contactLocationLabel', v)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                <TextField
                  label="Expired offer box title"
                  value={copy.contactExpiredTitle}
                  maxLength={80}
                  onChange={(v) => setCopyField('contactExpiredTitle', v)}
                />
                <TextAreaField
                  label="Expired offer box description"
                  value={copy.contactExpiredDesc}
                  maxLength={320}
                  rows={2}
                  onChange={(v) => setCopyField('contactExpiredDesc', v)}
                />
              </div>
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                <TextField
                  label="Compliance box title"
                  value={copy.contactComplianceTitle}
                  maxLength={80}
                  onChange={(v) => setCopyField('contactComplianceTitle', v)}
                />
                <TextField
                  label="Compliance text prefix"
                  value={copy.contactCompliancePrefix}
                  maxLength={160}
                  onChange={(v) => setCopyField('contactCompliancePrefix', v)}
                />
                <TextField
                  label="Compliance link label"
                  value={copy.contactComplianceLinkLabel}
                  maxLength={80}
                  onChange={(v) => setCopyField('contactComplianceLinkLabel', v)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label="Policy button label"
                value={copy.contactPolicyButtonLabel}
                maxLength={48}
                onChange={(v) => setCopyField('contactPolicyButtonLabel', v)}
              />
              <TextField
                label="Browse offers button label"
                value={copy.contactBrowseButtonLabel}
                maxLength={48}
                onChange={(v) => setCopyField('contactBrowseButtonLabel', v)}
              />
            </div>
          </div>
        )}

        {/* 6. DISCLOSURES & LEGAL */}
        {activeSection === 'disclosures' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label="Privacy Policy subheading"
                value={copy.privacySubheading}
                maxLength={100}
                onChange={(v) => setCopyField('privacySubheading', v)}
              />
              <TextField
                label="Terms of Service subheading"
                value={copy.termsSubheading}
                maxLength={100}
                onChange={(v) => setCopyField('termsSubheading', v)}
              />
              <TextField
                label="Disclosures breadcrumb label"
                value={copy.disclosuresBreadcrumbLabel}
                maxLength={60}
                onChange={(v) => setCopyField('disclosuresBreadcrumbLabel', v)}
              />
              <TextField
                label="Disclosures page heading"
                value={copy.disclosuresPageHeading}
                maxLength={100}
                onChange={(v) => setCopyField('disclosuresPageHeading', v)}
              />
            </div>
            <TextField
              label="Disclosures page subtitle"
              value={copy.disclosuresPageSubtitle}
              maxLength={240}
              onChange={(v) => setCopyField('disclosuresPageSubtitle', v)}
            />
            <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
              <TextField
                label="Offer Disclosure title"
                value={copy.offerDisclosureTitle}
                maxLength={80}
                onChange={(v) => setCopyField('offerDisclosureTitle', v)}
              />
              <TextAreaField
                label="Offer Disclosure body"
                value={copy.offerDisclosureBody}
                maxLength={1000}
                rows={3}
                helper="Supports {site} placeholder."
                onChange={(v) => setCopyField('offerDisclosureBody', v)}
              />
            </div>
            <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
              <TextField
                label="Advertising Disclosure title"
                value={copy.advertisingDisclosureTitle}
                maxLength={80}
                onChange={(v) => setCopyField('advertisingDisclosureTitle', v)}
              />
              <TextAreaField
                label="Advertising Disclosure body"
                value={copy.advertisingDisclosureBody}
                maxLength={1000}
                rows={3}
                helper="Supports {site} placeholder."
                onChange={(v) => setCopyField('advertisingDisclosureBody', v)}
              />
            </div>
            <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
              <TextField
                label="Brand Disclaimer title"
                value={copy.brandDisclaimerTitle}
                maxLength={80}
                onChange={(v) => setCopyField('brandDisclaimerTitle', v)}
              />
              <TextAreaField
                label="Brand Disclaimer body"
                value={copy.brandDisclaimerBody}
                maxLength={1000}
                rows={3}
                helper="Supports {site} placeholder."
                onChange={(v) => setCopyField('brandDisclaimerBody', v)}
              />
            </div>
            <TextField
              label="Report issue / contact link label"
              value={copy.disclosuresReportLinkLabel}
              maxLength={60}
              onChange={(v) => setCopyField('disclosuresReportLinkLabel', v)}
            />
          </div>
        )}

        {/* 7. OFFER CATEGORIES */}
        {activeSection === 'categories' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900">
                Category Names &amp; SEO Descriptions
              </h3>
              <div className="grid grid-cols-1 gap-4">
                {OFFER_CATEGORIES.map((cat) => {
                  const ov = categoryOverrides[cat.slug] ?? {};
                  return (
                    <div
                      key={cat.slug}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{cat.label}</span>
                        <code className="text-[11px] font-mono text-slate-500">
                          /category/{cat.slug}
                        </code>
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Display name</label>
                        <input
                          type="text"
                          maxLength={60}
                          value={ov.label ?? ''}
                          placeholder={cat.label}
                          onChange={(e) => setCategoryField(cat.slug, 'label', e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>SEO description</label>
                        <textarea
                          rows={2}
                          maxLength={320}
                          value={ov.description ?? ''}
                          placeholder={cat.description}
                          onChange={(e) =>
                            setCategoryField(cat.slug, 'description', e.target.value)
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-4">
              <h3 className="text-xs font-bold text-slate-900">Category Page Interface Labels</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  label="Top badge label"
                  value={copy.categoryBadgeLabel}
                  maxLength={60}
                  onChange={(v) => setCopyField('categoryBadgeLabel', v)}
                />
                <TextField
                  label="All categories nav label"
                  value={copy.categoryAllLabel}
                  maxLength={48}
                  onChange={(v) => setCopyField('categoryAllLabel', v)}
                />
                <TextField
                  label="Empty state heading"
                  value={copy.categoryEmptyHeading}
                  maxLength={120}
                  onChange={(v) => setCopyField('categoryEmptyHeading', v)}
                />
                <TextField
                  label="Empty state message"
                  value={copy.categoryEmptyMessage}
                  maxLength={240}
                  onChange={(v) => setCopyField('categoryEmptyMessage', v)}
                />
                <TextField
                  label="Browse all offers button"
                  value={copy.categoryBrowseAllLabel}
                  maxLength={48}
                  onChange={(v) => setCopyField('categoryBrowseAllLabel', v)}
                />
                <TextField
                  label="Offer card details link"
                  value={copy.categoryDetailsLabel}
                  maxLength={48}
                  onChange={(v) => setCopyField('categoryDetailsLabel', v)}
                />
              </div>
              <TextField
                label="Review section heading template"
                value={copy.categoryReviewHeadingTemplate}
                maxLength={100}
                helper="Supports {category} placeholder."
                onChange={(v) => setCopyField('categoryReviewHeadingTemplate', v)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  label="Review card 1 title"
                  value={copy.categoryReview1Title}
                  maxLength={80}
                  onChange={(v) => setCopyField('categoryReview1Title', v)}
                />
                <TextField
                  label="Review card 2 title"
                  value={copy.categoryReview2Title}
                  maxLength={80}
                  onChange={(v) => setCopyField('categoryReview2Title', v)}
                />
              </div>
              <TextAreaField
                label="Review card 1 description template"
                value={copy.categoryReview1DescTemplate}
                maxLength={360}
                rows={2}
                helper="Supports {category} placeholder."
                onChange={(v) => setCopyField('categoryReview1DescTemplate', v)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  label="Review card 2 text prefix"
                  value={copy.categoryReview2Prefix}
                  maxLength={60}
                  onChange={(v) => setCopyField('categoryReview2Prefix', v)}
                />
                <TextField
                  label="Editorial Policy link label"
                  value={copy.categoryReviewPolicyLink}
                  maxLength={60}
                  onChange={(v) => setCopyField('categoryReviewPolicyLink', v)}
                />
                <TextField
                  label="Disclosures link label"
                  value={copy.categoryReviewDisclosuresLink}
                  maxLength={60}
                  onChange={(v) => setCopyField('categoryReviewDisclosuresLink', v)}
                />
                <TextField
                  label="Report expired link label"
                  value={copy.categoryReviewReportLink}
                  maxLength={60}
                  onChange={(v) => setCopyField('categoryReviewReportLink', v)}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Save Bar */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save All Site Text'}</span>
        </button>
      </div>
    </form>
  );
}
