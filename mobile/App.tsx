import React, { useState } from 'react';
import { Linking } from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
  type LinkingOptions,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { apiRequest } from './src/api/client';
import { CustomTabBar } from './src/components/CustomTabBar';
import { LegalConsentModal } from './src/components/LegalConsentModal';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { MobileAuthPromptHost } from './src/context/AuthPromptContext';
import { FeatureFlagProvider } from './src/context/FeatureFlagContext';
import { ToastProvider } from './src/context/ToastContext';
import type { MainTabParamList, RootStackParamList } from './src/navigation/types';
import { AccountScreen } from './src/screens/AccountScreen';
import { AdminPortalScreen } from './src/screens/AdminPortalScreen';
import { AuthScreen } from './src/screens/AuthScreen';
import { BusinessPortalScreen } from './src/screens/BusinessPortalScreen';
import { CategoriesScreen } from './src/screens/CategoriesScreen';
import { CategoryOffersScreen } from './src/screens/CategoryOffersScreen';
import { FavoritesScreen } from './src/screens/FavoritesScreen';
import { HelpCenterScreen } from './src/screens/HelpCenterScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { NotificationsScreen } from './src/screens/NotificationsScreen';
import { OfferDetailScreen } from './src/screens/OfferDetailScreen';
import {
  ManagementPortalScreen,
  MarketingPortalScreen,
} from './src/screens/OperationsPortalScreens';
import { PrivacyPolicyScreen } from './src/screens/PrivacyPolicyScreen';
import { PublicPartnerScreen } from './src/screens/PublicPartnerScreen';
import { StaffLoginScreen } from './src/screens/StaffLoginScreen';
import { TermsScreen } from './src/screens/TermsScreen';
import { VerifyEmailScreen } from './src/screens/VerifyEmailScreen';
import { VoucherQrScreen } from './src/screens/VoucherQrScreen';
import { VouchersScreen } from './src/screens/VouchersScreen';
import { WalletScreen } from './src/screens/WalletScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['gratoz://', 'https://gratoz.com', 'https://www.gratoz.com', 'https://dev.gratoz.com'],
  async getInitialURL() {
    const url = await Linking.getInitialURL();
    if (!url || url.startsWith('gratoz://auth')) {
      return null;
    }
    return url;
  },
  subscribe(listener) {
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (url && url.startsWith('gratoz://auth')) {
        return;
      }
      listener(url);
    });
    return () => sub.remove();
  },
  config: {
    screens: {
      MainTabs: {
        screens: {
          HomeTab: '',
          CategoriesTab: 'categories',
          VouchersTab: 'vouchers',
          FavoritesTab: 'fav-tab',
          AccountTab: 'account',
        },
      },
      CategoryOffers: 'category/:slug',
      OfferDetail: 'offers/:slug',
      PublicPartner: 'mitra/:slug',
      VoucherQr: 'vouchers/:id',
      Wallet: 'wallet',
      Favorites: 'favorites',
      Notifications: 'notifications',
      HelpCenter: 'help',
      Terms: 'terms',
      PrivacyPolicy: 'privacy',
      VerifyEmail: 'verify-email',
    },
  },
};

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="HomeTab" component={HomeScreen} />
      <Tab.Screen name="CategoriesTab" component={CategoriesScreen} />
      <Tab.Screen name="VouchersTab" component={VouchersScreen} />
      <Tab.Screen name="FavoritesTab" component={FavoritesScreen} />
      <Tab.Screen name="AccountTab" component={AccountScreen} />
    </Tab.Navigator>
  );
}

function MandatoryConsentGate() {
  const { user, refreshUser } = useAuth();
  const [saving, setSaving] = useState(false);

  const handleAgreed = async () => {
    setSaving(true);
    try {
      await apiRequest('/auth/consent', {
        method: 'POST',
        body: JSON.stringify({ privacy_consent: true }),
      });
      await refreshUser();
    } finally {
      setSaving(false);
    }
  };

  return (
    <LegalConsentModal
      visible={Boolean(user && !user.privacy_consent_at)}
      mandatory
      submitting={saving}
      onAgreed={handleAgreed}
    />
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AuthProvider>
          <FeatureFlagProvider>
          <NavigationContainer ref={navigationRef} linking={linking}>
            <StatusBar style="dark" />
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen name="MainTabs" component={MainTabs} />
              <Stack.Screen name="CategoryOffers" component={CategoryOffersScreen} />
              <Stack.Screen name="OfferDetail" component={OfferDetailScreen} />
              <Stack.Screen name="PublicPartner" component={PublicPartnerScreen} />
              <Stack.Screen name="VoucherQr" component={VoucherQrScreen} />
              <Stack.Screen name="Wallet" component={WalletScreen} />
              <Stack.Screen name="Favorites" component={FavoritesScreen} />
              <Stack.Screen name="Notifications" component={NotificationsScreen} />
              <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
              <Stack.Screen name="Terms" component={TermsScreen} />
              <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
              <Stack.Screen name="Auth" component={AuthScreen} />
              <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
              <Stack.Screen name="StaffLogin" component={StaffLoginScreen} />
              <Stack.Screen name="BusinessPortal" component={BusinessPortalScreen} />
              <Stack.Screen name="AdminPortal" component={AdminPortalScreen} />
              <Stack.Screen name="MarketingPortal" component={MarketingPortalScreen} />
              <Stack.Screen name="ManagementPortal" component={ManagementPortalScreen} />
            </Stack.Navigator>
            <MandatoryConsentGate />
            <MobileAuthPromptHost navigationRef={navigationRef} />
          </NavigationContainer>
          </FeatureFlagProvider>
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
