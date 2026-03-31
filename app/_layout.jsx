import { Stack } from 'expo-router';
import { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, StatusBar, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemeProvider } from '../context/ThemeContext'; 
import { SavedProvider } from '../context/SavedContext'; 
import { SettingsProvider } from '../context/SettingsContext'; // <--- 1. IMPORT THIS

const COLORS = {
  primary: '#008751', 
  white: '#fff',
};

// --- ANIMATED SPLASH COMPONENT ---
function AnimatedSplash({ onFinish }) {
  const scaleValue = useRef(new Animated.Value(0)).current;   
  const fadeValue = useRef(new Animated.Value(0)).current;    
  const containerOpacity = useRef(new Animated.Value(1)).current; 

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleValue, { toValue: 1, friction: 5, tension: 40, useNativeDriver: true }),
      Animated.timing(fadeValue, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.delay(1500),
      Animated.timing(containerOpacity, { toValue: 0, duration: 500, useNativeDriver: true })
    ]).start(() => {
      onFinish();
    });
  }, []);

  return (
    <Animated.View style={[styles.splashContainer, Platform.OS === 'web' ? { width: 390, height: 750, alignSelf: 'center', marginTop: 30, borderRadius: 40, overflow: 'hidden', borderWidth: 14, borderColor: '#222' } : {}, { opacity: containerOpacity }]}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      <Animated.View style={[styles.logoCircle, { transform: [{ scale: scaleValue }] }]}>
        <Ionicons name="airplane" size={60} color={COLORS.primary} />
      </Animated.View>
      <Animated.View style={{ opacity: fadeValue, alignItems: 'center' }}>
        <Text style={styles.appName}>TURA</Text>
        <Text style={styles.tagline}>Explore Nigeria like a local</Text>
      </Animated.View>
    </Animated.View>
  );
}

export default function RootLayout() {
  const [isSplashVisible, setSplashVisible] = useState(true);

  useEffect(() => {
    if (Platform.OS === 'web') document.body.style.backgroundColor = '#e5e7eb';
  }, []);

  if (isSplashVisible) {
    return <AnimatedSplash onFinish={() => setSplashVisible(false)} />;
  }

  return (
    <ThemeProvider>
      <SavedProvider>
        <SettingsProvider> 
          <View style={Platform.OS === 'web' ? { width: 390, height: 750, alignSelf: 'center', marginTop: 30, borderRadius: 40, overflow: 'hidden', borderWidth: 14, borderColor: '#222', backgroundColor: '#fff', boxShadow: '0px 10px 30px rgba(0,0,0,0.2)' } : { flex: 1 }}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="auth" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
              <Stack.Screen name="saved" options={{ presentation: 'modal' }} />
            </Stack>
          </View>
        </SettingsProvider>
      </SavedProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: COLORS.primary, 
    justifyContent: 'center',
    alignItems: 'center',
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height,
  },
  logoCircle: {
    width: 120,
    height: 120,
    backgroundColor: 'white',
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    elevation: 10, 
  },
  appName: {
    fontSize: 48,
    fontWeight: 'bold',
    color: 'white',
    letterSpacing: 8,
  },
  tagline: {
    color: '#E0E0E0',
    fontSize: 14,
    marginTop: 5,
    letterSpacing: 1,
  }
});