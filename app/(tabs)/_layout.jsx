import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons'; 
import { Platform } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
// 1. IMPORT THIS HOOK
import { useSafeAreaInsets } from 'react-native-safe-area-context'; 

export default function TabLayout() {
  const { theme } = useTheme();
  // 2. GET THE EXACT SAFE AREA OF YOUR PHONE
  const insets = useSafeAreaInsets(); 

  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarStyle: {
        backgroundColor: theme.colors.cardBg, 
        borderTopColor: theme.colors.border,
        
        // 3. DYNAMIC HEIGHT: Base height (60) + The height of your phone's buttons
        height: 60 + insets.bottom, 
        
        // 4. DYNAMIC PADDING: Base padding (10) + The height of your phone's buttons
        paddingBottom: 10 + insets.bottom,
        
        paddingTop: 10,
      },
      tabBarActiveTintColor: theme.colors.primary,
      tabBarInactiveTintColor: theme.colors.subText,
      tabBarLabelStyle: {
        fontSize: 12,
        fontWeight: '500',
        marginBottom: 5, // Little extra space for the text
      }
    }}
>
      
      {/* 1. HOME BUTTON */}
      <Tabs.Screen 
        name="index" 
        options={{ 
          title: 'Home',
          tabBarIcon: ({ color }) => <Ionicons name="home" size={24} color={color} />
        }} 
      />

      {/* 2. EXPLORE BUTTON */}
      <Tabs.Screen 
        name="explore" 
        options={{ 
          title: 'Explore',
          tabBarIcon: ({ color }) => <Ionicons name="map" size={24} color={color} />
        }} 
      />

      {/* 3. TRIPS BUTTON */}
      <Tabs.Screen 
        name="trips" 
        options={{ 
          title: 'My Trips',
          tabBarIcon: ({ color }) => <Ionicons name="briefcase" size={24} color={color} />
        }} 
      />

      {/* 4. AI GUIDE BUTTON */}
      <Tabs.Screen 
        name="guide" 
        options={{ 
          title: 'AI Guide',
          tabBarIcon: ({ color }) => <Ionicons name="chatbubbles" size={24} color={color} />
        }} 
      />

      {/* 5. PROFILE BUTTON */}
      <Tabs.Screen 
        name="profile" 
        options={{ 
          title: 'Profile',
          tabBarIcon: ({ color }) => <Ionicons name="person" size={24} color={color} />
        }} 
      />
      
    </Tabs>
  );
}