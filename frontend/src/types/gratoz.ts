export type UserRole =
  | 'member'
  | 'partner_owner'
  | 'partner_staff'
  | 'marketing'
  | 'management'
  | 'admin'
  | 'superadmin';

export function isAdminRole(role?: UserRole | string | null): boolean {
  return role === 'admin' || role === 'superadmin';
}

export interface PartnerSummary {
  id: number;
  owner_id?: number;
  name: string;
  slug: string;
  category_focus?: string;
  business_type: string;
  description?: string;
  phone?: string;
  rating: number;
  review_count: number;
  logo_url?: string | null;
  cover_url?: string;
  qr_logo_mode?: 'partner' | 'gratoz' | 'custom' | 'none' | null;
  qr_logo_shape?: 'circle' | 'rounded' | null;
  qr_logo_url?: string | null;
  status?: string;
  created_at?: string;
  updated_at?: string;
  offers_count?: number;
  vouchers_count?: number;
  owner?: { id: number; name: string; email?: string | null; phone?: string | null } | null;
  branches?: PartnerBranch[];
  offers?: Offer[];
  menu_items?: PartnerMenuItem[];
}

export interface PartnerMenuItem {
  id: number;
  partner_id: number;
  name: string;
  category_label: string;
  description: string | null;
  price: number;
  is_free: boolean;
  badge_text: string | null;
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface PartnerBranch {
  id: number;
  partner_id: number;
  name: string;
  branch_code: string;
  address: string;
  city: string;
  district?: string;
  latitude: number | null;
  longitude: number | null;
  distance_km: number;
  operating_hours: string;
  phone?: string;
  is_active: boolean;
  partner?: { id: number; name: string };
}

export interface StaffAssignment {
  id: number;
  partner_id: number;
  branch_id: number | null;
  role_label: string;
  can_manage_offers: boolean;
  can_verify_vouchers: boolean;
  partner?: { id: number; name: string };
  branch?: { id: number; name: string; branch_code: string };
}

export interface User {
  id: number;
  uid?: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  member_number?: string | null;
  city: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  avatar_url?: string | null;
  is_verified: boolean;
  email_verified?: boolean;
  email_verified_at?: string | null;
  has_password?: boolean;
  auth_provider?: string;
  google_linked?: boolean;
  google_email?: string | null;
  facebook_linked?: boolean;
  facebook_email?: string | null;
  microsoft_linked?: boolean;
  microsoft_email?: string | null;
  github_linked?: boolean;
  github_email?: string | null;
  account_status?: 'active' | 'restricted' | 'suspended' | 'banned' | 'deleted';
  suspended_until?: string | null;
  banned_at?: string | null;
  ban_reason?: string | null;
  is_superadmin?: boolean;
  wallet_balance?: number;
  privacy_consent_at?: string | null;
  terms_accepted_at?: string | null;
  privacy_consent_version?: string | null;
  terms_version?: string | null;
  owned_partners?: PartnerSummary[];
  staff_assignment?: StaffAssignment | null;
}

export type FluxPayMethodType = 'qris' | 'va' | 'ewallet' | 'retail' | 'payment_link';

export interface FluxPayFeeTier {
  min: number;
  max: number;
  percent: number;
  flat: number;
}

export interface FluxPayPaymentMethod {
  method: string;
  type: 'qris' | 'va' | 'ewallet' | 'retail';
  code: string;
  name: string;
  fee?: { percent: number; flat: number; tiers?: FluxPayFeeTier[] };
  fee_bearer?: string;
  min_amount?: number;
  max_amount?: number;
}

export interface WalletTopup {
  id: number;
  uid?: string;
  user_id: number;
  reference_id: string;
  fluxpay_transaction_id: string | null;
  receipt_number?: string;
  method_type: FluxPayMethodType;
  method_code: string | null;
  amount: number;
  fee: number;
  total_payment: number;
  net_amount: number;
  status: 'pending' | 'paid' | 'expired' | 'cancelled' | 'failed';
  attempt_count?: number;
  can_retry?: boolean;
  is_within_order_window?: boolean;
  payment_payload?: {
    qr_string?: string;
    bank?: string;
    bank_name?: string;
    va_number?: string;
    checkout_url?: string;
    retailer?: string;
    payment_code?: string;
    previous_transaction_ids?: string[];
    [key: string]: unknown;
  } | null;
  checkout_url?: string | null;
  expires_at?: string | null;
  order_expires_at?: string | null;
  last_renewed_at?: string | null;
  paid_at?: string | null;
  cancelled_at?: string | null;
  created_at: string;
}

export interface WalletTopupReceipt {
  receipt_number: string;
  order_id: string;
  gateway_transaction_id: string | null;
  environment: string;
  status: WalletTopup['status'];
  status_label: string;
  method_type: FluxPayMethodType;
  method_code: string | null;
  method_label: string;
  amount: number;
  fee: number;
  total_payment: number;
  net_amount: number;
  attempt_count: number;
  can_retry: boolean;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  issuer_name: string;
  gateway_name: string;
  created_at: string | null;
  expires_at: string | null;
  order_expires_at: string | null;
  last_renewed_at: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
}

export interface WalletTransaction {
  id: number;
  user_id: number;
  type: 'topup' | 'debit' | 'refund' | 'adjustment';
  amount: number;
  balance_before: number;
  balance_after: number;
  description: string;
  reference_type?: string | null;
  reference_id?: number | null;
  created_at: string;
}

export interface WalletSummaryResponse {
  wallet_balance: number;
  min_topup: number;
  max_topup: number;
  qris_only_below?: number;
  order_window_hours?: number;
  fluxpay_configured: boolean;
  fluxpay_env?: 'sandbox' | 'production';
  fluxpay_key_mismatch?: boolean;
  transactions: WalletTransaction[];
  topups: WalletTopup[];
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  icon_key: string;
  accent_color: string;
  status: 'active' | 'coming_soon';
  activation_note?: string | null;
  sort_order: number;
  active_offers_count?: number;
}

export interface OfferReview {
  id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  user?: { id: number; name: string };
}

export interface Offer {
  id: number;
  uid?: string;
  partner_id: number;
  category_id: number;
  subcategory: string;
  title: string;
  slug: string;
  benefit_type: 'free_product' | 'free_service' | 'bonus' | 'discount' | 'paid_voucher' | 'upgrade';
  benefit_label: string;
  badge_text: string;
  requires_purchase: boolean;
  purchase_requirement_note: string | null;
  admin_fee_amount: number;
  original_price?: number;
  optional_upsell_note: string | null;
  min_purchase_label: string;
  description: string;
  terms: string[];
  image_url: string;
  quota_total: number;
  quota_remaining: number;
  quota_new_customer: number;
  quota_returning_customer: number;
  claimed_new_count: number;
  claimed_returning_count: number;
  target_audience: 'all' | 'new_customer' | 'returning_customer';
  claim_limit_per_member: number;
  claim_limit_per_partner_period: number;
  reservation_mode: 'none' | 'auto' | 'approval';
  duration_minutes: number | null;
  slot_capacity: number | null;
  time_window_label: string | null;
  operating_days: string | null;
  available_slots: string[] | null;
  no_show_policy: string | null;
  cancellation_policy: string | null;
  starts_at: string | null;
  ends_at: string | null;
  created_at?: string;
  updated_at?: string;
  status: string;
  review_note: string | null;
  is_featured: boolean;
  is_favorited?: boolean;
  category: {
    id: number;
    slug: 'food' | 'fun' | string;
    name: string;
    accent_color: string;
    status: string;
  };
  partner: PartnerSummary;
  branches: PartnerBranch[];
  primary_branch?: PartnerBranch;
  reviews?: OfferReview[];
}

export interface EligibilityInfo {
  eligible: boolean;
  reason: string | null;
  customer_segment: 'new_customer' | 'returning_customer';
  requires_login?: boolean;
  claim_fee?: number;
}

export interface SlotAvailability {
  slot: string;
  capacity: number;
  booked: number;
  remaining: number;
}

export interface Voucher {
  id: number;
  uid?: string;
  offer_id: number;
  user_id: number;
  partner_id: number;
  branch_id: number;
  voucher_code: string;
  qr_token: string;
  qr_expires_at: string;
  customer_segment: 'new_customer' | 'returning_customer';
  status: 'pending' | 'active' | 'used' | 'expired' | 'cancelled' | 'no_show';
  reservation_date: string | null;
  reservation_slot: string | null;
  party_size: number;
  claimed_at: string;
  expires_at: string;
  verified_at: string | null;
  voluntary_upsell_amount: number;
  verification_note?: string | null;
  is_flagged?: boolean;
  flag_reason?: string | null;
  cancellation_reason: string | null;
  offer: Offer;
  partner: PartnerSummary;
  branch: PartnerBranch;
  review?: { id: number; rating: number; comment: string | null } | null;
}

export interface AppNotification {
  id: number;
  type: 'transaction' | 'promo' | 'system';
  title: string;
  body: string;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export interface SupportTicket {
  id: number;
  category: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  response_note: string | null;
  created_at: string;
  user?: { id: number; name: string; role: string; avatar_url?: string | null };
  partner?: { id: number; name: string; cover_url?: string | null } | null;
  voucher?: { id: number; voucher_code: string } | null;
}

export interface PartnerClaim {
  id: number;
  voucher_code: string;
  status: 'pending' | 'active' | 'used' | 'expired' | 'cancelled' | 'no_show';
  customer_segment: 'new_customer' | 'returning_customer';
  member_name: string;
  offer_id: number;
  offer_title: string;
  offer_image_url?: string | null;
  benefit_label: string;
  category_slug: string;
  partner_name: string;
  branch_id: number;
  branch_name: string;
  branch_code: string;
  reservation_date: string | null;
  reservation_slot: string | null;
  party_size: number;
  claimed_at: string;
  expires_at: string;
  verified_at: string | null;
  voluntary_upsell_amount: number;
  verification_note?: string | null;
}

export interface BusinessDashboardResponse {
  partners: PartnerSummary[];
  scoped_partner_id?: number | null;
  scoped_branch_id: number | null;
  permissions: {
    is_staff: boolean;
    can_manage_offers: boolean;
    can_verify_vouchers: boolean;
  };
  kpi: {
    total_claims: number;
    redeemed_count: number;
    today_claims_count?: number;
    today_redeemed_count?: number;
    redemption_rate: number;
    active_vouchers_count: number;
    pending_reservations_count: number;
    no_show_count: number;
    new_customer_redeemed: number;
    returning_customer_redeemed: number;
    voluntary_upsell_total: number;
    active_offers_count: number;
    draft_offers_count?: number;
  };
  analytics?: {
    top_offers: {
      id: number;
      title: string;
      category_slug: string;
      status: string;
      claims_count: number;
      redeemed_count: number;
      conversion_rate: number;
    }[];
  };
  active_offers: Offer[];
  recent_claims: PartnerClaim[];
}

export interface AdminVoucherTrendPoint {
  date: string;
  label: string;
  claimed: number;
  used: number;
}

export interface AdminCategoryPartnerCount {
  id: number;
  slug: string;
  name: string;
  status: 'active' | 'coming_soon';
  partners_count: number;
}

export interface AdminOperationalStatusItem {
  key: string;
  label: string;
  status: string;
}

export interface AdminOverviewResponse {
  kpi: {
    total_members: number;
    active_partners: number;
    pending_partners_count?: number;
    active_offers: number;
    pending_review_offers: number;
    revision_offers_count?: number;
    total_claims: number;
    redeemed_count: number;
    redemption_rate: number;
    no_show_count: number;
    flagged_vouchers_count?: number;
    food_claims: number;
    fun_claims: number;
    new_segment_claims: number;
    returning_segment_claims: number;
    voluntary_upsell_total: number;
    open_tickets_count: number;
    new_feedbacks_count?: number;
    member_growth_pct?: number;
    today_new_partners?: number;
    today_redeemed_count?: number;
  };
  daily_voucher_trend?: AdminVoucherTrendPoint[];
  category_partner_counts?: AdminCategoryPartnerCount[];
  operational_status?: AdminOperationalStatusItem[];
}

export interface HomeBanner {
  id: number;
  title: string;
  highlight_text: string | null;
  subtitle: string | null;
  badge_text: string | null;
  cta_label: string | null;
  link_url: string | null;
  display_mode: 'template' | 'image';
  template_key: 'main' | 'member_main' | 'food' | 'fun' | null;
  theme_color: 'emerald' | 'purple' | 'amber' | 'blue';
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  show_on_mobile: boolean;
  show_on_member_mobile: boolean;
  show_on_desktop: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AppFeedback {
  id: number;
  user_id: number | null;
  sender_name: string | null;
  sender_contact: string | null;
  category: 'feature' | 'ui_ux' | 'bug' | 'partner' | 'suggestion';
  rating: number | null;
  message: string;
  page_context: string | null;
  status: 'new' | 'reviewed' | 'planned' | 'done';
  admin_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  user?: { id: number; name: string; role: UserRole; email?: string | null } | null;
  reviewer?: { id: number; name: string } | null;
}

export interface AuditLogEntry {
  id: number;
  entity_type: string;
  entity_id: number | null;
  action: string;
  from_status: string | null;
  to_status: string | null;
  reason: string | null;
  created_at: string;
  actor?: { id: number; name: string; role: string } | null;
}

export interface PartnerProspect {
  id: number;
  business_name: string;
  category_slug: string;
  city: string;
  contact_name: string;
  contact_phone: string | null;
  stage: 'prospek' | 'dihubungi' | 'negosiasi' | 'siap_aktif' | 'ditolak';
  estimated_monthly_quota: number;
  notes: string | null;
  next_follow_up_at: string | null;
  assigned_to?: { id: number; name: string } | null;
  created_at: string;
}

export interface MarketingCampaign {
  id: number;
  title: string;
  category_slug: string;
  city: string | null;
  channel: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  budget_note: string | null;
  target_claims: number;
  achieved_claims: number;
  starts_at: string | null;
  ends_at: string | null;
  created_by?: { id: number; name: string } | null;
}

export interface StrategicDecision {
  id: number;
  category_slug: string | null;
  title: string;
  decision_type: string;
  target_region: string | null;
  summary: string;
  status: 'proposed' | 'approved' | 'monitoring' | 'archived';
  decided_at: string | null;
  decided_by?: { id: number; name: string; role: string } | null;
}

export interface ResolvedFeatureFlag {
  key: string;
  name: string;
  category: string;
  enabled: boolean;
  access_mode: 'public' | 'allowlist' | 'disabled';
  is_beta_access: boolean;
  maintenance_message: string | null;
}

export interface AdminFeatureFlag {
  id: number;
  key: string;
  name: string;
  description: string | null;
  category: string;
  access_mode: 'public' | 'allowlist' | 'disabled';
  allowed_roles: UserRole[];
  allowed_user_ids: number[];
  allowed_users: Array<{ id: number; name: string; email: string | null; role: UserRole }>;
  allowed_emails: string[];
  maintenance_message: string | null;
  effective_for_me: boolean;
  updated_by: { id: number; name: string; role: UserRole } | null;
  updated_at: string | null;
}

export interface AdminManagedUser {
  id: number;
  uid?: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  member_number: string | null;
  city: string | null;
  is_verified: boolean;
  email_verified: boolean;
  account_status: 'active' | 'restricted' | 'suspended' | 'banned' | 'deleted';
  suspended_until: string | null;
  banned_at: string | null;
  ban_reason: string | null;
  risk_note: string | null;
  wallet_balance: number;
  vouchers_count: number;
  owned_partners_count: number;
  auth_provider: string;
  created_at: string | null;
  deleted_at: string | null;
}

export interface AdminUsersResponse {
  users: AdminManagedUser[];
  summary: {
    total: number;
    active: number;
    restricted: number;
    suspended: number;
    banned: number;
    deleted: number;
    by_role: Record<string, number>;
  };
  actor_is_superadmin: boolean;
}

export interface AdminAnalyticsSeriesPoint {
  key: string;
  label: string;
  new_users: number;
  cumulative_users: number;
  voucher_claims: number;
  voucher_redeemed: number;
  voucher_revenue_gross: number;
  voucher_refunds: number;
  voucher_profit_net: number;
  topup_gross: number;
  topup_credited: number;
  topup_fee: number;
  topup_net: number;
  topup_count: number;
}

export interface AdminAnalyticsResponse {
  granularity: 'monthly' | 'yearly';
  kpi: {
    total_users: number;
    active_users: number;
    suspended_users: number;
    banned_users: number;
    new_users_this_month: number;
    new_users_last_month: number;
    user_growth_mom_pct: number;
    new_users_this_year: number;
    new_users_last_year: number;
    user_growth_yoy_pct: number;
    voucher_claims_total: number;
    voucher_redeemed_total: number;
    voucher_revenue_gross: number;
    voucher_refunds: number;
    voucher_profit_net: number;
    topup_gross_total: number;
    topup_credited_total: number;
    topup_gateway_fee_total: number;
    topup_net_total: number;
    topup_paid_count: number;
    topup_pending_count: number;
    total_user_wallet_balance: number;
    payout_enabled: boolean;
    payout_policy_note: string;
    total_partners: number;
    active_partners: number;
  };
  developer_telemetry: {
    security_blocks_30d: number;
    active_sessions_count: number;
    disabled_features_count: number;
    allowlist_features_count: number;
    recent_error_logs_count: number;
    db_driver: string;
    app_env: string;
    php_version: string;
    laravel_version: string;
  };
  role_breakdown: Record<string, number>;
  series: AdminAnalyticsSeriesPoint[];
}

export interface AdminSystemLogEntry {
  timestamp: string;
  environment: string;
  level: string;
  message: string;
}

export interface AdminSystemLogsResponse {
  entries: AdminSystemLogEntry[];
  file_size_bytes: number;
  error_count: number;
  warning_count: number;
  info_count: number;
}
