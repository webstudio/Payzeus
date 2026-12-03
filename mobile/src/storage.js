import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Keychain / Keystore on devices; localStorage only for the web preview build.
const web = Platform.OS === 'web';
export const getItem = (k) => (web ? Promise.resolve(globalThis.localStorage?.getItem('pzm_' + k) ?? null) : SecureStore.getItemAsync(k));
export const setItem = (k, v) => (web ? Promise.resolve(globalThis.localStorage?.setItem('pzm_' + k, v)) : SecureStore.setItemAsync(k, v));
export const deleteItem = (k) => (web ? Promise.resolve(globalThis.localStorage?.removeItem('pzm_' + k)) : SecureStore.deleteItemAsync(k));
