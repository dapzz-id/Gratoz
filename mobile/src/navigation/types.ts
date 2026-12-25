import type { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  HomeTab: undefined;
  CategoriesTab: undefined;
  VouchersTab: undefined;
  NotificationsTab: undefined;
  AccountTab: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  CategoryOffers: { slug: string; query?: string };
  OfferDetail: { slug: string };
  PublicPartner: { slug: string };
  VoucherQr: { id: number };
  Favorites: undefined;
  HelpCenter: undefined;
  Auth: { initialMode?: 'login' | 'register'; redirectTo?: string } | undefined;
  StaffLogin: undefined;
  BusinessPortal: undefined;
  AdminPortal: undefined;
  MarketingPortal: undefined;
  ManagementPortal: undefined;
};
