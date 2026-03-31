import React, { useEffect, useState } from 'react';
import { 
  View, Text, StyleSheet, FlatList, Image, TouchableOpacity, ActivityIndicator 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

// --- FIREBASE ---
import { auth, db } from '../config/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';

export default function HistoryScreen() {
  const router = useRouter();
  const user = auth.currentUser;
  
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    // 1. Pull from 'trips' collection (The Full Archive)
    const q = query(
      collection(db, 'trips'),
      where('userId', '==', user.uid)
    );

    // 2. Real-time Archive Listener
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      snapshot.forEach((doc) => {
        const data = doc.data();
        const tripDate = new Date(data.date);
        
        // Logic: If trip date is before today, it is 'Completed' remembrance
        const calculatedStatus = tripDate < today ? 'Completed' : (data.status || 'Upcoming');

        list.push({ 
            id: doc.id, 
            ...data, 
            displayStatus: calculatedStatus 
        });
      });

      // Sort by Trip Date (Most recent first)
      list.sort((a, b) => new Date(b.date) - new Date(a.date));

      setHistory(list);
      setLoading(false);
    }, (error) => {
        console.error("Error fetching trip history:", error);
        setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const renderTrip = ({ item }) => {
    const isCompleted = item.displayStatus === 'Completed';
    
    return (
      <View style={[styles.card, isCompleted && styles.completedCard]}>
        <Image 
          source={item.photos && item.photos[0] ? { uri: item.photos[0] } : require('../assets/a3963271-9b4e-4db2-b2f1-3690acf7c5cf.jpg')} 
          style={styles.cardImage} 
        />
        <View style={styles.cardContent}>
          <View style={styles.row}>
              <Text style={styles.placeName} numberOfLines={1}>{item.title}</Text>
              <View style={[
                  styles.statusBadge, 
                  { backgroundColor: isCompleted ? '#E8F5E9' : '#FFF3E0' }
              ]}>
                  <Text style={[styles.statusText, { color: isCompleted ? '#2E7D32' : '#E65100' }]}>
                      {item.displayStatus}
                  </Text>
              </View>
          </View>
          
          <View style={styles.row}>
              <View style={styles.infoGroup}>
                  <Ionicons name="location-outline" size={14} color="#666" />
                  <Text style={styles.infoText}>{item.destinationState}</Text>
              </View>
              <Text style={styles.price}>₦{item.price}</Text>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.dateText}>📅 {item.date}</Text>
            {isCompleted && (
                <View style={styles.memoryBadge}>
                    <Ionicons name="ribbon" size={12} color="#FFD700" />
                    <Text style={styles.memoryText}>Memory</Text>
                </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <View>
            <Text style={styles.headerTitle}>Travel Archive</Text>
            <Text style={styles.headerSub}>{history.length} Memories Collected</Text>
        </View>
        <TouchableOpacity onPress={() => router.replace('/(tabs)')}>
            <Ionicons name="add-circle" size={28} color="#008751" />
        </TouchableOpacity>
      </View>

      {/* Content */}
      {loading ? (
        <ActivityIndicator size="large" color="#008751" style={{ marginTop: 50 }} />
      ) : history.length === 0 ? (
        <View style={styles.emptyContainer}>
            <Ionicons name="journal-outline" size={80} color="#ccc" />
            <Text style={styles.emptyText}>Your travel journal is empty.</Text>
            <TouchableOpacity style={styles.exploreBtn} onPress={() => router.replace('/(tabs)')}>
                <Text style={styles.exploreBtnText}>Start Your First Adventure</Text>
            </TouchableOpacity>
        </View>
      ) : (
        <FlatList 
            data={history}
            renderItem={renderTrip}
            keyExtractor={item => item.id}
            contentContainerStyle={{ padding: 20 }}
            showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    padding: 20, 
    backgroundColor: 'white', 
    borderBottomWidth: 1, 
    borderBottomColor: '#eee' 
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#333' },
  headerSub: { fontSize: 12, color: '#888' },
  backBtn: { padding: 5 },
  
  card: { 
    backgroundColor: 'white', 
    borderRadius: 20, 
    marginBottom: 20, 
    flexDirection: 'row', 
    overflow: 'hidden', 
    elevation: 3, 
    shadowColor: '#000', 
    shadowOpacity: 0.1, 
    shadowRadius: 10 
  },
  completedCard: { opacity: 0.9 },
  cardImage: { width: 110, height: 120 },
  cardContent: { flex: 1, padding: 15, justifyContent: 'space-between' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  placeName: { fontSize: 17, fontWeight: 'bold', color: '#333', flex: 1, marginRight: 5 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontSize: 10, fontWeight: 'bold' },
  
  infoGroup: { flexDirection: 'row', alignItems: 'center' },
  infoText: { fontSize: 13, color: '#666', marginLeft: 4 },
  price: { fontSize: 15, fontWeight: 'bold', color: '#008751' },
  
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  dateText: { fontSize: 12, color: '#999', fontWeight: '500' },
  
  memoryBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF9C4', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  memoryText: { fontSize: 10, color: '#FBC02D', fontWeight: 'bold', marginLeft: 3 },

  emptyContainer: { alignItems: 'center', marginTop: 100, paddingHorizontal: 40 },
  emptyText: { color: '#888', marginTop: 15, fontSize: 16, textAlign: 'center', lineHeight: 24 },
  exploreBtn: { marginTop: 25, backgroundColor: '#008751', paddingHorizontal: 25, paddingVertical: 12, borderRadius: 15 },
  exploreBtnText: { color: 'white', fontWeight: 'bold' }
});