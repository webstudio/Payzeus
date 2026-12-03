import { useEffect } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFonts, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { AuthProvider, UiProvider, useAuth } from './src/context';
import { C, F, GRAD } from './src/theme';
import { Welcome, Login, Signup, Unlock } from './src/screens/Auth';
import Kyc from './src/screens/Kyc';
import Home from './src/screens/Home';
import Send from './src/screens/Send';
import Requests from './src/screens/Requests';
import Cards from './src/screens/Cards';
import Bills from './src/screens/Bills';
import Topup from './src/screens/Topup';
import Usd from './src/screens/Usd';
import History from './src/screens/History';
import Profile from './src/screens/Profile';
import Scan from './src/screens/Scan';
import Payments from './src/screens/Payments';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, primary: C.navy, card: C.bg, text: C.ink, border: 'transparent' } };
const header = {
  headerShadowVisible: false, headerStyle: { backgroundColor: C.bg }, headerTitleAlign: 'center',
  headerTitleStyle: { fontFamily: F.b, fontSize: 17, color: C.ink }, headerTintColor: C.ink, headerBackButtonDisplayMode: 'minimal',
};

const TABS = {
  Home: ['home', 'home-outline', 'Home'], Cards: ['card', 'card-outline', 'Cards'], Payments: ['flash', 'flash', 'Pay'],
  History: ['time', 'time-outline', 'Activity'], Profile: ['person', 'person-outline', 'Me'],
};

function TabBar({ state, navigation }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={s.barInner}>
        {state.routes.map((r, i) => {
          const focused = state.index === i;
          const [on, off, label] = TABS[r.name];
          const go = () => {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
            const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) navigation.navigate(r.name);
          };
          if (r.name === 'Payments') {
            return (
              <Pressable key={r.key} onPress={go} style={s.tab} accessibilityRole="button" accessibilityLabel="Pay">
                <LinearGradient colors={GRAD.gold} style={s.fab}><Ionicons name="flash" size={26} color={C.navy} /></LinearGradient>
                <Text style={[s.label, { color: focused ? C.navy : C.muted, marginTop: 4 }]}>{label}</Text>
              </Pressable>
            );
          }
          return (
            <Pressable key={r.key} onPress={go} style={s.tab} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label}>
              <View style={[s.iconWrap, focused && s.iconOn]}><Ionicons name={focused ? on : off} size={22} color={focused ? C.navy : C.faint} /></View>
              <Text style={[s.label, { color: focused ? C.navy : C.faint }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Tabs() {
  return (
    <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={header}>
      <Tab.Screen name="Home" component={Home} options={{ headerShown: false }} />
      <Tab.Screen name="Cards" component={Cards} options={{ title: 'My cards' }} />
      <Tab.Screen name="Payments" component={Payments} options={{ title: 'Pay & transfer' }} />
      <Tab.Screen name="History" component={History} options={{ title: 'Activity' }} />
      <Tab.Screen name="Profile" component={Profile} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

function Splash() {
  return (
    <LinearGradient colors={GRAD.navy} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <LinearGradient colors={GRAD.gold} style={s.splashLogo}><Ionicons name="flash" size={44} color={C.navy} /></LinearGradient>
      <ActivityIndicator color={C.gold} style={{ marginTop: 28 }} />
    </LinearGradient>
  );
}

function Root() {
  const { me, booting, locked } = useAuth();
  if (booting) return <Splash />;
  return (
    <Stack.Navigator screenOptions={header}>
      {!me ? (
        <>
          <Stack.Screen name="Welcome" component={Welcome} options={{ headerShown: false }} />
          <Stack.Screen name="Login" component={Login} options={{ title: '' }} />
          <Stack.Screen name="Signup" component={Signup} options={{ title: '' }} />
        </>
      ) : locked ? (
        <Stack.Screen name="Unlock" component={Unlock} options={{ headerShown: false }} />
      ) : (
        <>
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
          <Stack.Screen name="Kyc" component={Kyc} options={{ title: 'Verify identity' }} />
          <Stack.Screen name="Send" component={Send} options={{ title: 'Send money' }} />
          <Stack.Screen name="Requests" component={Requests} options={{ title: 'Requests' }} />
          <Stack.Screen name="Bills" component={Bills} options={{ title: 'Pay bills' }} />
          <Stack.Screen name="Topup" component={Topup} options={{ title: 'Mobile top-up' }} />
          <Stack.Screen name="Usd" component={Usd} options={{ title: 'USD account' }} />
          <Stack.Screen name="Scan" component={Scan} options={{ presentation: 'fullScreenModal', headerShown: false }} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    'PJS-400': PlusJakartaSans_400Regular, 'PJS-500': PlusJakartaSans_500Medium, 'PJS-600': PlusJakartaSans_600SemiBold,
    'PJS-700': PlusJakartaSans_700Bold, 'PJS-800': PlusJakartaSans_800ExtraBold, ...Ionicons.font,
  });
  useEffect(() => {}, []);
  return (
    <SafeAreaProvider>
      {!fontsLoaded ? <Splash /> : (
        <AuthProvider>
          <UiProvider>
            <NavigationContainer theme={theme}>
              <StatusBar style="dark" />
              <Root />
            </NavigationContainer>
          </UiProvider>
        </AuthProvider>
      )}
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: '#fff', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 8, shadowColor: C.navy, shadowOpacity: 0.08, shadowRadius: 20, shadowOffset: { width: 0, height: -6 }, elevation: 16 },
  barInner: { flexDirection: 'row', alignItems: 'flex-end', width: '100%', maxWidth: 560, alignSelf: 'center' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', minHeight: 54 },
  iconWrap: { width: 46, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: C.goldSoft },
  label: { fontFamily: F.b, fontSize: 11, marginTop: 3 },
  fab: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', marginTop: -30, borderWidth: 5, borderColor: '#fff', shadowColor: C.gold2, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  splashLogo: { width: 92, height: 92, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
});
