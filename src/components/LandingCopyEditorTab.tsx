import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronDown, Image as ImageIcon, RotateCcw } from 'lucide-react';
import {
  BANNER_ASPECT_OPTIONS,
  CTA_COLOR_SWATCHES,
  DEFAULT_LANDING_COPY,
  DEFAULT_LANDING_CTA_COLOR,
  getBannerAspectMeta,
  normalizeHexColor,
  resolveOfferLandingTheme,
  splitLandingHeadline,
  type BannerFitMode,
  type BannerFocusPosition,
  type LandingPageCopy,
  type OfferLandingOverride,
} from '../types/cms';
import type { LandingCopySectionKey } from './OfferDetailPage';

const INPUT_CLASS =
  'w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-colors';
const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1.5';

interface AccordionCardProps {
  id: LandingCopySectionKey;
  title: string;
  description: string;
  isOpen: boolean;
  onToggle: (id: LandingCopySectionKey) => void;
  children: ReactNode;
}

function AccordionCard({
  id,
  title,
  description,
  isOpen,
  onToggle,
  children,
}: AccordionCardProps) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={isOpen}
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 transition-colors"
      >
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-950">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{description}</p>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-slate-900' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      {isOpen && (
        <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-slate-100 space-y-4">{children}</div>
      )}
    </section>
  );
}

interface LandingCopyEditorTabProps {
  landingCopy?: LandingPageCopy;
  onChange: (next: LandingPageCopy) => void;
  onSubmit: (e: FormEvent) => void;
  saving: boolean;
  initialSection?: LandingCopySectionKey | null;
}

export function LandingCopyEditorTab({
  landingCopy,
  onChange,
  onSubmit,
  saving,
  initialSection = null,
}: LandingCopyEditorTabProps) {
  const value: LandingPageCopy = { ...DEFAULT_LANDING_COPY, ...(landingCopy ?? {}) };
  const [openSections, setOpenSections] = useState<Set<LandingCopySectionKey>>(
    () => new Set<LandingCopySectionKey>(initialSection ? [initialSection] : ['banner', 'hero']),
  );
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (initialSection) {
      setOpenSections(new Set<LandingCopySectionKey>([initialSection]));
    }
  }, [initialSection]);

  const toggleSection = (key: LandingCopySectionKey) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => {
    setOpenSections(
      new Set<LandingCopySectionKey>([
        'banner',
        'hero',
        'overview',
        'steps',
        'eligibility',
        'table',
        'faq',
        'sidebar',
        'closing',
        'related',
      ]),
    );
  };

  const setField = <K extends keyof LandingPageCopy>(key: K, nextVal: LandingPageCopy[K]) => {
    onChange({ ...value, [key]: nextVal });
  };

  const renderText = (
    label: string,
    key: keyof LandingPageCopy,
    options?: { maxLength?: number; placeholder?: string; helper?: string },
  ) => (
    <div>
      <label className={LABEL_CLASS}>{label}</label>
      <input
        type="text"
        maxLength={options?.maxLength ?? 140}
        value={String(value[key] ?? '')}
        onChange={(e) => setField(key, e.target.value as LandingPageCopy[typeof key])}
        placeholder={options?.placeholder ?? String(DEFAULT_LANDING_COPY[key])}
        className={INPUT_CLASS}
      />
      {options?.helper && <p className="text-[11px] text-slate-400 mt-1">{options.helper}</p>}
    </div>
  );

  const renderTextarea = (
    label: string,
    key: keyof LandingPageCopy,
    rows = 3,
    helper?: string,
    maxLength = 800,
  ) => (
    <div>
      <label className={LABEL_CLASS}>{label}</label>
      <textarea
        rows={rows}
        maxLength={maxLength}
        value={String(value[key] ?? '')}
        onChange={(e) => setField(key, e.target.value as LandingPageCopy[typeof key])}
        placeholder={String(DEFAULT_LANDING_COPY[key])}
        className={INPUT_CLASS}
      />
      {helper && <p className="text-[11px] text-slate-400 mt-1">{helper}</p>}
    </div>
  );

  const activeMeta = getBannerAspectMeta(value.bannerAspect);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {/* Compact Helper & Actions Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600 leading-relaxed">
          Edit every section label, heading, bullet list, and banner size across all single-offer
          landing pages. Dynamic tags:{' '}
          <span className="font-mono text-[11px] text-slate-900">
            {'{name}'} · {'{brand}'} · {'{amount}'} · {'{category}'} · {'{site}'}
          </span>
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={expandAll}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 hover:text-slate-950 rounded-lg transition-colors"
          >
            Expand all
          </button>
          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onChange({ ...DEFAULT_LANDING_COPY });
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-brand-red hover:bg-[#9E0827] rounded-lg transition-colors"
              >
                Confirm reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:text-brand-red hover:border-red-200 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset defaults</span>
            </button>
          )}
        </div>
      </div>

      {/* 1. Banner Image Size & Crop Control */}
      <AccordionCard
        id="banner"
        title="Banner size, aspect ratio & crop control"
        description="Match the exact shape of your uploaded banners on both homepage cards and single offer landing pages."
        isOpen={openSections.has('banner')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {BANNER_ASPECT_OPTIONS.map((opt) => {
            const active = value.bannerAspect === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setField('bannerAspect', opt.value)}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  active
                    ? 'border-brand-blue bg-blue-50/40 ring-1 ring-brand-blue/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-950">{opt.label}</span>
                  <span
                    className={`text-[11px] font-mono font-semibold tabular-nums ${
                      active ? 'text-brand-blue' : 'text-slate-400'
                    }`}
                  >
                    {opt.value.toUpperCase()}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-700 mt-1.5">{opt.recommendedPx}</p>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{opt.hint}</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-4 py-3 flex items-start gap-3 text-xs text-slate-700">
          <ImageIcon className="w-4 h-4 text-brand-blue shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900">
              Recommended upload size: <span className="font-mono">{activeMeta.recommendedPx}</span>
            </p>
            <p className="text-[11px] text-slate-500">
              Minimum: <span className="font-mono">{activeMeta.minPx}</span> · Format: WebP, AVIF,
              or JPG under 500 KB. Using this size guarantees zero cropping across both homepage
              cards and single offer pages.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className={LABEL_CLASS}>Image fit mode</label>
            <select
              value={value.bannerFit}
              onChange={(e) => setField('bannerFit', e.target.value as BannerFitMode)}
              className={INPUT_CLASS}
            >
              <option value="cover">Fill frame neatly (edge-to-edge)</option>
              <option value="contain">Show full image — never crop edges</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Crop alignment (when filling frame)</label>
            <select
              value={value.bannerPosition}
              onChange={(e) => setField('bannerPosition', e.target.value as BannerFocusPosition)}
              className={INPUT_CLASS}
              disabled={value.bannerFit === 'contain' || value.bannerAspect === 'auto'}
            >
              <option value="center">Center (default)</option>
              <option value="top">Top (keep top text/logos visible)</option>
              <option value="bottom">Bottom (keep bottom text visible)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 border-t border-slate-100">
          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={value.syncCardAspect}
              onChange={(e) => setField('syncCardAspect', e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 accent-brand-blue"
            />
            <span>Match homepage &amp; related offer cards to the same ratio &amp; fit</span>
          </label>
          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={value.showBannerCaptionBar}
              onChange={(e) => setField('showBannerCaptionBar', e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 accent-brand-blue"
            />
            <span>Show clean caption bar below hero banner (never overlaps image)</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {renderText('Default banner caption', 'bannerCaptionFallback', { maxLength: 80 })}
          {renderText('Fallback card badge (no image)', 'bannerDefaultBadgeFallback', {
            maxLength: 60,
          })}
          {renderText('Date prefix', 'bannerCheckedPrefix', { maxLength: 40 })}
        </div>
      </AccordionCard>

      {/* 2. Top Navigation, Breadcrumb & Hero Section */}
      <AccordionCard
        id="hero"
        title="Header nav, breadcrumb, hero labels & quick facts"
        description="Edit anchor navigation links, utility buttons, metric labels, CTA microcopy, and the 4-column proof strip."
        isOpen={openSections.has('hero')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {renderText('Nav: Overview', 'navOverview', { maxLength: 36 })}
          {renderText('Nav: How to claim', 'navHowToClaim', { maxLength: 36 })}
          {renderText('Nav: Eligibility', 'navEligibility', { maxLength: 36 })}
          {renderText('Nav: FAQ', 'navFaq', { maxLength: 36 })}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          {renderText('Breadcrumb home', 'breadcrumbHome', { maxLength: 36 })}
          {renderText('Back link label', 'backToOffersLabel', { maxLength: 48 })}
          {renderText('Copy link button', 'copyLinkLabel', { maxLength: 40 })}
          {renderText('Copied feedback', 'copiedLinkLabel', { maxLength: 40 })}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          {renderText('Verified prefix', 'verifiedPrefix', { maxLength: 40 })}
          {renderText('Draft badge text', 'draftStatusLabel', { maxLength: 40 })}
          {renderText('Amount kicker suffix', 'amountKickerSuffix', {
            maxLength: 80,
            helper: 'Shown when headline omits amount (e.g. "$100 Reward Opportunity").',
          })}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          {renderText('Metric 1 label', 'metricRewardLabel', { maxLength: 48 })}
          {renderText('Metric 2 label', 'metricCostLabel', { maxLength: 48 })}
          {renderText('Metric 2 value', 'metricCostValue', { maxLength: 48 })}
          {renderText('Metric 3 label', 'metricAudienceLabel', { maxLength: 48 })}
          {renderText('Metric 3 value', 'metricAudienceValue', { maxLength: 60 })}
          {renderText('Secondary anchor CTA', 'secondaryCtaLabel', { maxLength: 60 })}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div className="sm:col-span-2">
            {renderText('Hero disclosure line', 'heroDisclosureText', { maxLength: 180 })}
          </div>
          {renderText('Disclosure link text', 'heroDisclosureLinkLabel', { maxLength: 60 })}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          {renderText('Fact 1 label', 'factValueLabel', { maxLength: 48 })}
          {renderText('Fact 2 label', 'factBrandLabel', { maxLength: 48 })}
          {renderText('Fact 3 label', 'factStatusLabel', { maxLength: 48 })}
          {renderText('Active status text', 'factStatusActive', { maxLength: 48 })}
          {renderText('Draft status text', 'factStatusDraft', { maxLength: 48 })}
          {renderText('Fact 4 label', 'factReviewedLabel', { maxLength: 48 })}
        </div>
      </AccordionCard>

      {/* 3. Section 01: Overview & Highlights */}
      <AccordionCard
        id="overview"
        title="01. Program overview & bullet lists"
        description="Control the overview section heading, verification note, highlights, and 'Before you begin' checklist."
        isOpen={openSections.has('overview')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {renderText('Section kicker', 'overviewKicker', { maxLength: 60 })}
          <div className="sm:col-span-2">
            {renderText('Heading template', 'overviewHeadingTemplate', {
              maxLength: 140,
              helper: 'Supports {name}, {brand}, {amount}, {category}, {site}',
            })}
          </div>
        </div>
        {renderTextarea(
          'Editorial verification note paragraph',
          'overviewVerifyNote',
          3,
          'Category and Editorial Policy links appear automatically right after this sentence.',
          420,
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-3">
            {renderText('Left column title', 'highlightsTitle', { maxLength: 80 })}
            {renderTextarea(
              'Left column bullets (one per line)',
              'highlightsLines',
              4,
              'Supports {amount}, {brand}, {name}, {site}',
            )}
          </div>
          <div className="space-y-3">
            {renderText('Right column title', 'beforeBeginTitle', { maxLength: 80 })}
            {renderTextarea(
              'Right column bullets (one per line)',
              'beforeBeginLines',
              4,
              'One item per line',
            )}
          </div>
        </div>
      </AccordionCard>

      {/* 4. Section 02: Step-by-Step Guide */}
      <AccordionCard
        id="steps"
        title="02. Step-by-step claim guide labels"
        description="Edit headings and checklist text around each offer's claim steps (edit individual steps inside each offer)."
        isOpen={openSections.has('steps')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {renderText('Section kicker', 'stepsKicker', { maxLength: 60 })}
          <div className="sm:col-span-2">
            {renderText('Heading template', 'stepsHeadingTemplate', { maxLength: 140 })}
          </div>
        </div>
        {renderText('Subheading instruction', 'stepsSubheading', { maxLength: 240 })}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {renderText('Progress suffix', 'stepsReviewedSuffix', {
            maxLength: 40,
            helper: 'Example: "2/3 reviewed"',
          })}
          <div className="sm:col-span-2">
            {renderText('All steps checked message', 'stepsCompleteMessage', { maxLength: 220 })}
          </div>
        </div>
      </AccordionCard>

      {/* 5. Section 03: Eligibility & Terms */}
      <AccordionCard
        id="eligibility"
        title="03. Eligibility requirements & conditions"
        description="Customize eligibility headings, fallback copy, 'Who can participate', and 'Important conditions' lists."
        isOpen={openSections.has('eligibility')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {renderText('Section kicker', 'eligibilityKicker', { maxLength: 60 })}
          <div className="sm:col-span-2">
            {renderText('Section heading', 'eligibilityHeading', { maxLength: 140 })}
          </div>
        </div>
        {renderTextarea(
          'Default eligibility paragraph (when an offer leaves Eligibility blank)',
          'eligibilityDefaultText',
          2,
          undefined,
          360,
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-3">
            {renderText('Left column title', 'whoCanJoinTitle', { maxLength: 80 })}
            {renderTextarea('Who can participate (one per line)', 'whoCanJoinLines', 4)}
          </div>
          <div className="space-y-3">
            {renderText('Right column title', 'conditionsTitle', { maxLength: 80 })}
            {renderTextarea('Important conditions (one per line)', 'conditionsLines', 4)}
          </div>
        </div>
        {renderText('Official terms subheading', 'termsSummaryTitle', { maxLength: 80 })}
      </AccordionCard>

      {/* 6. Section 04: Program Specifications Table */}
      <AccordionCard
        id="table"
        title="04. Quick reference specifications table"
        description="Edit every row label and default value in the Google-snippet program summary table."
        isOpen={openSections.has('table')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {renderText('Section kicker', 'factsKicker', { maxLength: 60 })}
          <div className="sm:col-span-2">
            {renderText('Heading template', 'factsHeadingTemplate', { maxLength: 140 })}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          {renderText('Row: Program Name label', 'tableProgramNameLabel', { maxLength: 60 })}
          {renderText('Row: Brand label', 'tableBrandLabel', { maxLength: 60 })}
          {renderText('Row: Reward Value label', 'tableValueLabel', { maxLength: 60 })}
          {renderText('Row: Category label', 'tableCategoryLabel', { maxLength: 60 })}
          {renderText('Row: Participation Fee label', 'tableFeeLabel', { maxLength: 60 })}
          {renderText('Row: Participation Fee value', 'tableFeeValue', { maxLength: 140 })}
          {renderText('Row: Eligible Region label', 'tableRegionLabel', { maxLength: 60 })}
          {renderText('Row: Eligible Region value', 'tableRegionValue', { maxLength: 100 })}
          {renderText('Row: Minimum Age label', 'tableAgeLabel', { maxLength: 60 })}
          {renderText('Row: Minimum Age value', 'tableAgeValue', { maxLength: 80 })}
          {renderText('Row: Destination Portal label', 'tablePortalLabel', { maxLength: 60 })}
          {renderText('Row: Destination Portal value', 'tablePortalValue', { maxLength: 120 })}
          {renderText('Row: Offer Destination label', 'tableSourceLabel', { maxLength: 60 })}
          {renderText('Row: Offer Destination fallback', 'tableSourceFallback', { maxLength: 100 })}
          {renderText('Row: Last Check label', 'tableCheckedLabel', { maxLength: 60 })}
          {renderText('Row: Reviewed By label', 'tableReviewedByLabel', { maxLength: 60 })}
        </div>
      </AccordionCard>

      {/* 7. Section 05: FAQ & Verification Box */}
      <AccordionCard
        id="faq"
        title="05. FAQ heading & editorial verification box"
        description="Edit FAQ headers, disclosure wording, related topics label, and trust link labels. (Custom Q&As can be edited inside each individual offer.)"
        isOpen={openSections.has('faq')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {renderText('FAQ kicker', 'faqKicker', { maxLength: 60 })}
          <div className="sm:col-span-2">
            {renderText('FAQ section heading', 'faqHeading', { maxLength: 140 })}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          {renderText('Verification box title', 'editorialBoxTitle', { maxLength: 100 })}
          {renderText('Reviewed by prefix', 'editorialReviewedByPrefix', { maxLength: 48 })}
          {renderText('Source label', 'editorialSourceLabel', { maxLength: 48 })}
        </div>
        {renderTextarea(
          'Independent directory disclosure note',
          'editorialIndependentNote',
          2,
          'Supports {site}',
          420,
        )}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          {renderText('Related topics label', 'relatedTopicsLabel', { maxLength: 60 })}
          {renderText('Editorial Policy link', 'linkEditorialPolicy', { maxLength: 60 })}
          {renderText('Offer Disclosure link', 'linkOfferDisclosure', { maxLength: 60 })}
          {renderText('Advertising Disclosure link', 'linkAdvertisingDisclosure', { maxLength: 60 })}
          {renderText('Brand Disclaimer link', 'linkBrandDisclaimer', { maxLength: 60 })}
          {renderText('Report expired link', 'linkReportExpired', { maxLength: 60 })}
        </div>
      </AccordionCard>

      {/* 8. Sticky Desktop Sidebar */}
      <AccordionCard
        id="sidebar"
        title="Sticky desktop action sidebar"
        description="Customize quick summary rows, share buttons, disclosure footer, and categories heading in the right sidebar."
        isOpen={openSections.has('sidebar')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {renderText('Entry fee label', 'sidebarFeeLabel', { maxLength: 48 })}
          {renderText('Residency label', 'sidebarResidencyLabel', { maxLength: 48 })}
          {renderText('Residency value', 'sidebarResidencyValue', { maxLength: 60 })}
          {renderText('Minimum age label', 'sidebarAgeLabel', { maxLength: 48 })}
          {renderText('Minimum age value', 'sidebarAgeValue', { maxLength: 60 })}
          {renderText('Last verified label', 'sidebarVerifiedLabel', { maxLength: 48 })}
          {renderText('Share button label', 'sidebarShareLabel', { maxLength: 36 })}
          {renderText('Short copied label', 'sidebarCopiedShortLabel', { maxLength: 36 })}
          {renderText('Categories card heading', 'sidebarCategoriesTitle', { maxLength: 80 })}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          {renderText('Disclosure prefix', 'sidebarDisclosurePrefix', { maxLength: 80 })}
          {renderText('Disclosures link label', 'sidebarDisclosuresLink', { maxLength: 48 })}
          {renderText('Report issue link label', 'sidebarReportLink', { maxLength: 48 })}
        </div>
      </AccordionCard>

      {/* 9. Closing Dark Conversion Band */}
      <AccordionCard
        id="closing"
        title="Closing conversion banner (bottom CTA)"
        description="Edit the dark full-width call-to-action banner shown at the bottom of every offer page."
        isOpen={openSections.has('closing')}
        onToggle={toggleSection}
      >
        {renderText('Eyebrow template', 'closingEyebrowTemplate', { maxLength: 140 })}
        {renderText('Headline template', 'closingHeadingTemplate', { maxLength: 160 })}
        {renderTextarea('Supporting subheading', 'closingSubheading', 2, undefined, 320)}
        {renderText('Footnote under CTA button', 'closingFootnote', { maxLength: 120 })}
      </AccordionCard>

      {/* 10. Related Offers & Expired / 404 States */}
      <AccordionCard
        id="related"
        title="Related offers & expired / 404 page text"
        description="Edit the related offers strip and fallback messages for retired or missing offer links."
        isOpen={openSections.has('related')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {renderText('Related heading template', 'relatedHeadingTemplate', { maxLength: 140 })}
          {renderText('Related subheading', 'relatedSubheading', { maxLength: 220 })}
          {renderText('View all link label', 'relatedViewAllLabel', { maxLength: 60 })}
          {renderText('Card action link label', 'relatedCardActionLabel', { maxLength: 60 })}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          {renderText('Expired offer title', 'expiredTitle', { maxLength: 100 })}
          {renderText('Not found (404) title', 'notFoundTitle', { maxLength: 100 })}
          {renderTextarea('Expired offer message', 'expiredMessage', 2, undefined, 320)}
          {renderTextarea('Not found (404) message', 'notFoundMessage', 2, undefined, 320)}
          {renderText('Browse active button', 'browseActiveLabel', { maxLength: 60 })}
          {renderText('Alternatives heading', 'alternativesHeading', { maxLength: 100 })}
        </div>
      </AccordionCard>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-brand-blue hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save landing page text & banner'}
        </button>
      </div>
    </form>
  );
}

export interface OfferLandingStyleControlsProps {
  override: OfferLandingOverride;
  onChange: (next: OfferLandingOverride) => void;
  offerName?: string;
  offerAmount?: string;
}

export function OfferLandingStyleControls({
  override,
  onChange,
  offerName = '',
  offerAmount = '',
}: OfferLandingStyleControlsProps) {
  const theme = resolveOfferLandingTheme(override);
  const [ctaHexInput, setCtaHexInput] = useState(theme.ctaColor);
  const [highlightHexInput, setHighlightHexInput] = useState(theme.highlightColor);

  useEffect(() => {
    setCtaHexInput(theme.ctaColor);
  }, [theme.ctaColor]);

  useEffect(() => {
    setHighlightHexInput(theme.highlightColor);
  }, [theme.highlightColor]);

  const previewHeadline = splitLandingHeadline(
    { name: offerName || 'Your Offer Landing Headline', amount: offerAmount || '$100' },
    override.headlineHighlightText,
  );
  const highlightedSegment = previewHeadline.segments.find((s) => s.accent)?.text;

  const updateCtaColor = (hex: string) => {
    const normalized = normalizeHexColor(hex);
    if (!normalized) return;
    const next: OfferLandingOverride = {
      ...override,
      ctaColor: normalized,
    };
    // Auto-match headline highlight when user selects a button color for the first time
    if (!override.headlineHighlightColor) {
      next.headlineHighlightColor = 'match';
    }
    onChange(next);
  };

  const resetCtaColor = () => {
    const next = { ...override };
    delete next.ctaColor;
    onChange(next);
  };

  const toggleMatchHeadline = (matched: boolean) => {
    if (matched) {
      onChange({ ...override, headlineHighlightColor: 'match' });
    } else {
      onChange({ ...override, headlineHighlightColor: theme.highlightColor });
    }
  };

  const updateHighlightColor = (hex: string) => {
    const normalized = normalizeHexColor(hex);
    if (!normalized) return;
    onChange({
      ...override,
      headlineHighlightColor: normalized,
    });
  };

  const resetHighlightColor = () => {
    const next = { ...override };
    delete next.headlineHighlightColor;
    onChange(next);
  };

  return (
    <div className="pt-4 border-t border-slate-100 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-slate-950">
            Landing page button &amp; headline highlight colors
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Choose the CTA button color for this offer&apos;s landing page and match or customize the highlighted text in the headline.
          </p>
        </div>
        {(theme.isCustomCta ||
          override.headlineHighlightColor ||
          override.headlineHighlightText) && (
          <button
            type="button"
            onClick={() => {
              const next = { ...override };
              delete next.ctaColor;
              delete next.headlineHighlightColor;
              delete next.headlineHighlightText;
              onChange(next);
            }}
            className="text-[11px] font-semibold text-slate-500 hover:text-brand-red underline"
          >
            Reset colors
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Button Color Picker */}
        <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Landing CTA button color
            </label>
            {theme.isCustomCta ? (
              <button
                type="button"
                onClick={resetCtaColor}
                className="text-[11px] font-medium text-slate-500 hover:text-brand-red"
              >
                Use default ({DEFAULT_LANDING_CTA_COLOR})
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">Default red</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Landing CTA button color picker"
              value={theme.ctaColor}
              onChange={(e) => updateCtaColor(e.target.value)}
              className="w-9 h-9 p-0.5 bg-white border border-slate-200 rounded-md cursor-pointer shrink-0"
            />
            <input
              type="text"
              aria-label="Landing CTA button hex color"
              maxLength={7}
              value={ctaHexInput}
              onChange={(e) => {
                const raw = e.target.value;
                setCtaHexInput(raw);
                const valid = normalizeHexColor(raw);
                if (valid) updateCtaColor(valid);
              }}
              onBlur={() => setCtaHexInput(theme.ctaColor)}
              placeholder="#BF0A30"
              className="w-24 px-2.5 py-1.5 text-xs font-mono uppercase bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {CTA_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select button color ${hex}`}
                  onClick={() => updateCtaColor(hex)}
                  className={`w-6 h-6 rounded-md border transition-transform ${
                    theme.ctaColor.toLowerCase() === hex.toLowerCase()
                      ? 'border-slate-950 scale-110 ring-2 ring-slate-900/20'
                      : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Headline Highlight Color Picker + Match Toggle */}
        <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Headline highlight color
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={theme.isMatchingHeadline}
                onChange={(e) => toggleMatchHeadline(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 accent-brand-blue"
              />
              <span>Match button color</span>
            </label>
          </div>

          {theme.isMatchingHeadline ? (
            <div className="flex items-center justify-between gap-3 py-1.5 px-3 bg-white border border-slate-200 rounded-lg text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-4 h-4 rounded border border-slate-300 shrink-0"
                  style={{ backgroundColor: theme.ctaColor }}
                />
                <span className="text-slate-700 truncate">
                  Synced with button color (<span className="font-mono">{theme.ctaColor}</span>)
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleMatchHeadline(false)}
                className="text-[11px] font-semibold text-brand-blue hover:underline shrink-0"
              >
                Pick custom
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Headline highlight color picker"
                value={theme.highlightColor}
                onChange={(e) => updateHighlightColor(e.target.value)}
                className="w-9 h-9 p-0.5 bg-white border border-slate-200 rounded-md cursor-pointer shrink-0"
              />
              <input
                type="text"
                aria-label="Headline highlight hex color"
                maxLength={7}
                value={highlightHexInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setHighlightHexInput(raw);
                  const valid = normalizeHexColor(raw);
                  if (valid) updateHighlightColor(valid);
                }}
                onBlur={() => setHighlightHexInput(theme.highlightColor)}
                placeholder="#BF0A30"
                className="w-24 px-2.5 py-1.5 text-xs font-mono uppercase bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {CTA_COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Select headline highlight color ${hex}`}
                    onClick={() => updateHighlightColor(hex)}
                    className={`w-6 h-6 rounded-md border transition-transform ${
                      theme.highlightColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-slate-950 scale-110 ring-2 ring-slate-900/20'
                        : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              {override.headlineHighlightColor && (
                <button
                  type="button"
                  onClick={resetHighlightColor}
                  className="text-[11px] font-medium text-slate-500 hover:text-brand-red ml-auto"
                >
                  Reset
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Custom Headline Highlight Text */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <label className="text-xs font-semibold text-slate-700">
            Headline text to highlight (optional)
          </label>
          {highlightedSegment && (
            <span className="text-[11px] text-slate-500">
              Active highlight:{' '}
              <strong
                className="font-semibold underline underline-offset-2"
                style={{
                  color: theme.highlightColor,
                  textDecorationColor: theme.highlightUnderlineRgba,
                }}
              >
                {highlightedSegment}
              </strong>
            </span>
          )}
        </div>
        <input
          type="text"
          maxLength={80}
          value={override.headlineHighlightText ?? ''}
          onChange={(e) =>
            onChange({
              ...override,
              headlineHighlightText: e.target.value,
            })
          }
          placeholder={`Auto-detects ${offerAmount || '$850'}, or type exact words from headline to highlight`}
          className={INPUT_CLASS}
        />
      </div>
    </div>
  );
}

interface OfferOverrideFieldsProps {
  override: OfferLandingOverride;
  onChange: (next: OfferLandingOverride) => void;
  onOpenGlobalLandingTab: () => void;
}

export function OfferLandingOverrideCard({
  override,
  onChange,
  onOpenGlobalLandingTab,
}: OfferOverrideFieldsProps) {
  const [expanded, setExpanded] = useState(false);
  const activeCount = Object.values(override).filter(
    (v) => typeof v === 'string' && v.trim().length > 0,
  ).length;

  const setVal = <K extends keyof OfferLandingOverride>(key: K, val: string) => {
    onChange({ ...override, [key]: val });
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 transition-colors"
      >
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-950">
            Custom landing text &amp; FAQs for this offer{' '}
            <span className="font-normal text-slate-400">
              ({activeCount > 0 ? `${activeCount} custom` : 'optional'})
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Leave blank to inherit your global Landing Page template. Override any section or add
            custom Q&amp;As just for this offer.
          </p>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            expanded ? 'rotate-180 text-slate-900' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-slate-100 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg px-3.5 py-2.5">
            <span>Want to change default labels across ALL offer pages at once?</span>
            <button
              type="button"
              onClick={onOpenGlobalLandingTab}
              className="font-semibold text-brand-blue hover:text-brand-red underline"
            >
              Open global Landing Page editor →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS}>Banner fit override</label>
              <select
                value={override.bannerFit ?? ''}
                onChange={(e) => setVal('bannerFit', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Use site default</option>
                <option value="cover">Fill frame neatly (edge-to-edge)</option>
                <option value="contain">Show full image — never crop edges</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Banner crop focus override</label>
              <select
                value={override.bannerPosition ?? ''}
                onChange={(e) => setVal('bannerPosition', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Use site default</option>
                <option value="center">Center</option>
                <option value="top">Top</option>
                <option value="bottom">Bottom</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Hero kicker above H1</label>
              <input
                type="text"
                maxLength={100}
                value={override.amountKicker ?? ''}
                onChange={(e) => setVal('amountKicker', e.target.value)}
                placeholder="e.g. Limited 2026 US Offer"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Cost value</label>
              <input
                type="text"
                maxLength={48}
                value={override.metricCostValue ?? ''}
                onChange={(e) => setVal('metricCostValue', e.target.value)}
                placeholder="No Fee to Access the Offer"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Audience value</label>
              <input
                type="text"
                maxLength={60}
                value={override.metricAudienceValue ?? ''}
                onChange={(e) => setVal('metricAudienceValue', e.target.value)}
                placeholder="US Residents 18+"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS}>Secondary CTA label</label>
              <input
                type="text"
                maxLength={60}
                value={override.secondaryCtaLabel ?? ''}
                onChange={(e) => setVal('secondaryCtaLabel', e.target.value)}
                placeholder="See how it works"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Hero disclosure note</label>
              <input
                type="text"
                maxLength={180}
                value={override.heroDisclosureText ?? ''}
                onChange={(e) => setVal('heroDisclosureText', e.target.value)}
                placeholder="Opens external HTTPS partner portal · Sponsored listing"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className={LABEL_CLASS}>Overview section heading</label>
              <input
                type="text"
                maxLength={140}
                value={override.overviewHeading ?? ''}
                onChange={(e) => setVal('overviewHeading', e.target.value)}
                placeholder="What to know about {name}"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Steps section heading</label>
              <input
                type="text"
                maxLength={140}
                value={override.stepsHeading ?? ''}
                onChange={(e) => setVal('stepsHeading', e.target.value)}
                placeholder="How to claim {name}"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Highlights bullets (one per line)</label>
              <textarea
                rows={3}
                maxLength={800}
                value={override.highlightsLines ?? ''}
                onChange={(e) => setVal('highlightsLines', e.target.value)}
                placeholder="Leave blank for default bullets..."
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Before you begin bullets (one per line)</label>
              <textarea
                rows={3}
                maxLength={800}
                value={override.beforeBeginLines ?? ''}
                onChange={(e) => setVal('beforeBeginLines', e.target.value)}
                placeholder="Leave blank for default checklist..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className={LABEL_CLASS}>Eligibility heading</label>
              <input
                type="text"
                maxLength={140}
                value={override.eligibilityHeading ?? ''}
                onChange={(e) => setVal('eligibilityHeading', e.target.value)}
                placeholder="Eligibility requirements & terms"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Summary table heading</label>
              <input
                type="text"
                maxLength={140}
                value={override.factsHeading ?? ''}
                onChange={(e) => setVal('factsHeading', e.target.value)}
                placeholder="{brand} {amount} program summary"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Who can participate (one per line)</label>
              <textarea
                rows={3}
                maxLength={800}
                value={override.whoCanJoinLines ?? ''}
                onChange={(e) => setVal('whoCanJoinLines', e.target.value)}
                placeholder="Leave blank for default lines..."
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Important conditions (one per line)</label>
              <textarea
                rows={3}
                maxLength={800}
                value={override.conditionsLines ?? ''}
                onChange={(e) => setVal('conditionsLines', e.target.value)}
                placeholder="Leave blank for default lines..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label className={LABEL_CLASS}>FAQ section heading</label>
              <input
                type="text"
                maxLength={140}
                value={override.faqHeading ?? ''}
                onChange={(e) => setVal('faqHeading', e.target.value)}
                placeholder="Frequently asked questions"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>
                Custom FAQs for this offer (format: Question | Answer, one per line)
              </label>
              <textarea
                rows={4}
                maxLength={3000}
                value={override.customFaqs ?? ''}
                onChange={(e) => setVal('customFaqs', e.target.value)}
                placeholder={
                  'How fast is delivery? | Digital rewards typically process within 24–72 hours after sponsor verification.\nIs there any sign-up fee? | No, starting on our directory is completely free.'
                }
                className={INPUT_CLASS}
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Automatically synced with Google FAQPage JSON-LD schema when filled.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className={LABEL_CLASS}>Bottom CTA eyebrow</label>
              <input
                type="text"
                maxLength={140}
                value={override.closingEyebrow ?? ''}
                onChange={(e) => setVal('closingEyebrow', e.target.value)}
                placeholder="{brand} · {amount} Reward · US Residents 18+"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Bottom CTA button label</label>
              <input
                type="text"
                maxLength={60}
                value={override.closingCtaLabel ?? ''}
                onChange={(e) => setVal('closingCtaLabel', e.target.value)}
                placeholder="Defaults to primary CTA button"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Bottom CTA headline</label>
              <input
                type="text"
                maxLength={160}
                value={override.closingHeading ?? ''}
                onChange={(e) => setVal('closingHeading', e.target.value)}
                placeholder="Ready to check eligibility for {name}?"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Bottom CTA supporting text</label>
              <textarea
                rows={2}
                maxLength={320}
                value={override.closingSubheading ?? ''}
                onChange={(e) => setVal('closingSubheading', e.target.value)}
                placeholder="Continue directly to the external HTTPS sponsor page..."
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Bottom CTA footnote</label>
              <input
                type="text"
                maxLength={120}
                value={override.closingFootnote ?? ''}
                onChange={(e) => setVal('closingFootnote', e.target.value)}
                placeholder="Free to open · Sponsored partner link"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
