import { ActivityIndicator, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, UiProvider, useAuth } from './src/context';
import { C } from './src/theme';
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

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, primary: C.navy } };
const header = { headerShadowVisible: false, headerStyle: { backgroundColor: C.bg }, headerTitleStyle: { fontWeight: '800', color: C.ink }, headerTintColor: C.ink, headerBackButtonDisplayMode: 'minimal' };

const icon = (glyph) => ({ color, focused }) => <Text style={{ fontSize: focused ? 22 : 20, color, opacity: focused ? 1 : 0.7 }}>{glyph}</Text>;

function Tabs() {
  return (
    <Tab.Navigator screenOptions={{ ...header, tabBarActiveTintColor: C.navy, tabBarInactiveTintColor: C.muted, tabBarStyle: { height: 84, paddingTop: 8, borderTopColor: C.line }, tabBarLabelStyle: { fontWeight: '700', fontSize: 11 } }}>
      <Tab.Screen name="Home" component={Home} options={{ headerShown: false, tabBarIcon: icon('⌂') }} />
      <Tab.Screen name="Cards" component={Cards} options={{ tabBarIcon: icon('💳') }} />
      <Tab.Screen name="Payments" component={Payments} options={{ title: 'Pay', tabBarIcon: icon('⚡') }} />
      <Tab.Screen name="History" component={History} options={{ title: 'Activity', tabBarIcon: icon('☰') }} />
      <Tab.Screen name="Profile" component={Profile} options={{ title: 'Me', tabBarIcon: icon('☺') }} />
    </Tab.Navigator>
  );
}

function Root() {
  const { me, booting, locked } = useAuth();
  if (booting) return <View style={{ flex: 1, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 56 }}>⚡</Text><ActivityIndicator color={C.gold} /></View>;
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
          <Stack.Screen name="Scan" component={Scan} options={{ title: 'Scan to pay', presentation: 'fullScreenModal', headerShown: false }} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <UiProvider>
          <NavigationContainer theme={theme}>
            <StatusBar style="dark" />
            <Root />
          </NavigationContainer>
        </UiProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
