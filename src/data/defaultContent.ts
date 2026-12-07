import heroRewardsBanner from '../assets/images/hero_rewards_banner_1796534567031.jpg';
import offerCashReward from '../assets/images/offer_cash_reward_1796534567297.jpg';
import offerShoppingGift from '../assets/images/offer_shopping_gift_1796534568763.jpg';
import offerStreamingPass from '../assets/images/offer_streaming_pass_1796534568918.jpg';
import offerUnclaimedFunds from '../assets/images/offer_unclaimed_funds_1796534582268.jpg';
import {
  DEFAULT_SEED_FAQS,
  DEFAULT_SEED_OFFERS,
  DEFAULT_SEED_REVIEWS,
  DEFAULT_SEED_SITE_CONFIG,
  DEFAULT_SEED_WINNERS,
} from '../../shared/backend/defaultSeed';
import type { FaqItem, OfferItem, ReviewItem, SiteConfig, WinnerItem } from '../types/cms';

export const PRESET_IMAGES = [
  { label: 'Hero Showcase Card', url: heroRewardsBanner },
  { label: 'Cash Payment Card', url: offerCashReward },
  { label: 'Retail Gift Sleeve', url: offerShoppingGift },
  { label: 'Entertainment Pass', url: offerStreamingPass },
  { label: 'Archival Funds Folio', url: offerUnclaimedFunds },
];

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  ...DEFAULT_SEED_SITE_CONFIG,
  heroImageUrl: heroRewardsBanner,
};

export const DEFAULT_OFFERS: OfferItem[] = DEFAULT_SEED_OFFERS;
export const DEFAULT_WINNERS: WinnerItem[] = DEFAULT_SEED_WINNERS;
export const DEFAULT_REVIEWS: ReviewItem[] = DEFAULT_SEED_REVIEWS;
export const DEFAULT_FAQS: FaqItem[] = DEFAULT_SEED_FAQS;
