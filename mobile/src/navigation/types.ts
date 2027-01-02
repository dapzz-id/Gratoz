import type { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  HomeTab: undefined;
  CategoriesTab: undefined;
  VouchersTab: undefined;
  FavoritesTab: undefined;
  AccountTab: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  CategoryOffers: { slug: string; query?: string };
  OfferDetail: { slug: string };
  PublicPartner: { slug: string };
  VoucherQr: { id: number | string; justClaimed?: boolean };
  Wallet: { initialTab?: 'topup' | 'pending' | 'history' } | undefined;
  Favorites: undefined;
  Notifications: undefined;
  HelpCenter: { topic?: string } | undefined;
  Terms: undefined;
  PrivacyPolicy: undefined;
  Auth: { initialMode?: 'login' | 'register'; redirectTo?: string } | undefined;
  VerifyEmail: { uid?: string; token?: string } | undefined;
  StaffLogin: undefined;
  BusinessPortal: undefined;
  AdminPortal: undefined;
  MarketingPortal: undefined;
  ManagementPortal: undefined;
};
