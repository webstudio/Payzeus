import { registerRootComponent } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { installDemoBackend } from './src/demo/mockApi';
import App from './App';

// Demo builds (EXPO_PUBLIC_DEMO=1) run a self-contained backend on the phone, no server needed.
if (process.env.EXPO_PUBLIC_DEMO === '1') installDemoBackend(AsyncStorage);

registerRootComponent(App);
