import React from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../context/ThemeContext';
import { useSaved } from '../context/SavedContext';
import { useSettings } from '../context/SettingsContext'; // <--- IMPORT SETTINGS

export default function SavedScreen() {
  const router = useRouter();
  const { theme, isDarkMode } = useTheme();
  const { savedItems, toggleSaved } = useSaved();
  const { triggerHaptic } = useSettings(); // <--- GET HAPTIC TRIGGER

  // FALLBACK IMAGE
  const SAFE_IMAGE = require('../assets/a3963271-9b4e-4db2-b2f1-3690acf7c5cf.jpg');

  const renderItem = ({ item }) => (
    <View style={[styles.card, { backgroundColor: theme.colors.cardBg }]}>
      <Image 
        source={item.image ? { uri: item.image } : SAFE_IMAGE} 
        style={styles.image} 
      />
      <View style={styles.content}>
        <View style={styles.row}>
            <Text style={[styles.title, { color: theme.colors.text }]}>{item.name}</Text>
            
            {/* CLICKABLE HEART WITH HAPTICS */}
            <TouchableOpacity onPress={() => {
                triggerHaptic(); // <--- VIBRATE ON REMOVE
                toggleSaved(item);
            }}>
                <Ionicons name="heart" size={24} color={theme.colors.danger} />
            </TouchableOpacity>

        </View>
        <Text style={[styles.location, { color: theme.colors.subText }]}>{item.location}</Text>
        <Text style={[styles.price, { color: theme.colors.primary }]}>₦{item.price}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      
      {/* HEADER */}
      <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Saved Places</Text>
        <View style={{ width: 40 }} />
      </View>

      {savedItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="heart-dislike-outline" size={60} color={theme.colors.subText} />
          <Text style={[styles.emptyText, { color: theme.colors.subText }]}>No saved places yet.</Text>
        </View>
      ) : (
        <FlatList
          data={savedItems}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 20 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15, borderBottomWidth: 1 },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  backBtn: { padding: 8 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { marginTop: 10, fontSize: 16 },
  card: { flexDirection: 'row', borderRadius: 16, marginBottom: 15, overflow: 'hidden', padding: 10, elevation: 2 },
  image: { width: 80, height: 80, borderRadius: 12, backgroundColor: '#eee' },
  content: { flex: 1, marginLeft: 15, justifyContent: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: 'bold' },
  location: { fontSize: 13, marginTop: 4 },
  price: { fontSize: 16, fontWeight: 'bold', marginTop: 8 }
});