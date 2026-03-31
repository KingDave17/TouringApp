import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../config/firebase';

export default function Index() {
  const router = useRouter();

  useEffect(() => {
    // This listener checks if the user is logged in
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // If logged in, go straight to the App (Home)
        router.replace('/(tabs)');
      } else {
        // If NOT logged in, go straight to Login
        // We use '/auth/login' because your login file is inside the 'auth' folder
        router.replace('/auth/login');
      }
    });

    return () => unsubscribe();
  }, []);

  // Show a simple spinner while we decide where to go
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
      <ActivityIndicator size="large" color="#008751" />
    </View>
  );
}