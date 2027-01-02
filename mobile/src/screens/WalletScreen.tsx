import React from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { WalletTopupModal } from '../components/WalletTopupModal';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'Wallet'>;

export function WalletScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const initialTab = route.params?.initialTab ?? 'topup';

  const handleClose = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabs', { screen: 'AccountTab' });
    }
  };

  return (
    <WalletTopupModal
      visible
      variant="page"
      initialTab={initialTab}
      onClose={handleClose}
    />
  );
}
