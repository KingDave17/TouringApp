import React, { useEffect, useState, useRef } from 'react';
import { 
  View, StyleSheet, Dimensions, ActivityIndicator, Modal, 
  Text, Image, TouchableOpacity, Linking, Platform, ScrollView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../config/firebase'; 
import { useTheme } from '../../context/ThemeContext'; 
import { useLocalSearchParams } from 'expo-router'; 

// --- WEB-ONLY STUBS ---
const MapView = ({ children, style, initialRegion }) => {
  const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || ""; 
  const center = `${initialRegion?.latitude || 6.5000},${initialRegion?.longitude || 3.3900}`;
  const mapUrl = `https://www.google.com/maps/embed/v1/view?key=${API_KEY}&center=${center}&zoom=11`;
  
  return (
    <View style={[style, { flex: 1, backgroundColor: '#f0f0f0' }]}>
      <iframe 
        width="100%" 
        height="100%" 
        style={{ border: 0 }} 
        src={mapUrl} 
        allowFullScreen
      />
      {children}
    </View>
  );
};

const Marker = () => null;

const SAFE_IMAGE = require('../../assets/a3963271-9b4e-4db2-b2f1-3690acf7c5cf.jpg');

const FALLBACK_HUBS = [
    { latitude: 6.6018, longitude: 3.3515 }, // Ikeja
    { latitude: 6.5244, longitude: 3.3792 }, // Yaba
    { latitude: 6.4549, longitude: 3.4246 }, // Ikoyi
    { latitude: 6.4474, longitude: 3.4831 }, // Lekki Phase 1
];

const PlaceDetailModal = ({ visible, place, onClose, theme }) => {
    if (!visible || !place) return null;
    const imageSource = place.image ? { uri: place.image } : SAFE_IMAGE;

    return (
      <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onClose}>
        <View style={styles.modalOverlay}>
            <TouchableOpacity style={styles.overlayTouch} onPress={onClose} activeOpacity={1} />
            <View style={[styles.modalContent, { backgroundColor: theme.colors.cardBg }]}>
                <Image source={imageSource} style={styles.modalImage} />
                <View style={[styles.dragHandle, { backgroundColor: 'rgba(255,255,255,0.8)' }]} />
                <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                    <Ionicons name="close-circle" size={36} color="white" />
                </TouchableOpacity>
                <View style={styles.textContainer}>
                    <View style={styles.headerRow}>
                        <Text style={[styles.modalTitle, { color: theme.colors.text }]}>{place.name}</Text>
                        <View style={styles.ratingBadge}>
                            <Ionicons name="star" size={14} color="#FFD700" />
                            <Text style={styles.ratingText}>{place.rating || 4.5}</Text>
                        </View>
                    </View>
                    <Text style={[styles.modalLoc, { color: theme.colors.subText }]}>
                        <Ionicons name="location" size={14} color={theme.colors.primary} /> {place.location || "Lagos, Nigeria"}
                    </Text>
                    <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
                    <ScrollView style={{ maxHeight: 120 }}>
                        <Text style={[styles.modalDesc, { color: theme.colors.subText }]}>
                            {place.description || "A wonderful place to visit in Lagos."}
                        </Text>
                    </ScrollView>
                    <View style={styles.footerRow}>
                        <View>
                            <Text style={[styles.priceLabel, { color: theme.colors.subText }]}>Price</Text>
                            <Text style={[styles.priceValue, { color: theme.colors.primary }]}>
                                {Number(place.price) === 0 ? "Free" : `₦${place.price}`}
                            </Text>
                        </View>
                        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: theme.colors.primary }]} onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${place.coordinate?.latitude},${place.coordinate?.longitude}`)}>
                            <Text style={styles.actionBtnText}>Get Directions</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </View>
      </Modal>
    );
};

export default function ExploreScreen() {
  const { theme } = useTheme(); 
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlace, setSelectedPlace] = useState(null); 

  useEffect(() => {
    const fetchPlaces = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, "places"));
        const loadedPlaces = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          let coords = data.coordinate || FALLBACK_HUBS[0];
          loadedPlaces.push({ id: doc.id, ...data, coordinate: coords });
        });
        setPlaces(loadedPlaces);
      } catch (error) {
        console.error("Map Fetch Error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchPlaces();
  }, []);

  if (loading) return <ActivityIndicator size="large" style={{flex:1}} />;

  return (
    <View style={styles.container}>
      <MapView initialRegion={{latitude: 6.5000, longitude: 3.3900}} style={StyleSheet.absoluteFillObject}>
        {/* Markers are null on web so they don't pile up */}
        {places.map(p => <Marker key={p.id} color="red" />)}
      </MapView>

      <View style={styles.webCarouselContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
          {places.map((place) => (
            <TouchableOpacity key={place.id} style={[styles.webPlaceCard, { backgroundColor: theme.colors.cardBg }]} onPress={() => setSelectedPlace(place)}>
              <Image source={place.image ? { uri: place.image } : SAFE_IMAGE} style={styles.webPlaceImage} />
              <View style={styles.webPlaceInfo}>
                  <Text style={[styles.webPlaceName, { color: theme.colors.text }]} numberOfLines={1}>{place.name}</Text>
                  <View style={styles.ratingRow}><Ionicons name="star" size={12} color="#F59E0B" /><Text style={styles.webPlaceRating}>{place.rating || 4.5}</Text></View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <PlaceDetailModal visible={!!selectedPlace} place={selectedPlace} onClose={() => setSelectedPlace(null)} theme={theme} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' },
  overlayTouch: { flex: 1 },
  modalContent: { borderTopLeftRadius: 25, borderTopRightRadius: 25, padding: 0, minHeight: 350, elevation: 20 },
  dragHandle: { position: 'absolute', top: 10, width: 40, height: 5, borderRadius: 2.5, alignSelf: 'center' },
  modalImage: { width: '100%', height: 200 },
  closeBtn: { position: 'absolute', top: 15, right: 15 },
  textContainer: { padding: 20 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 22, fontWeight: 'bold' },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF8E1', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  ratingText: { fontWeight: 'bold', marginLeft: 4, color: '#F59E0B' },
  modalLoc: { fontSize: 14, marginBottom: 15 },
  divider: { height: 1, width: '100%', marginBottom: 15 },
  modalDesc: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceLabel: { fontSize: 12 },
  priceValue: { fontSize: 20, fontWeight: 'bold' },
  actionBtn: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 15 },
  actionBtnText: { color: 'white', fontWeight: 'bold' },
  webCarouselContainer: { position: 'absolute', bottom: 30, left: 0, right: 0, height: 120 },
  webPlaceCard: { width: 220, height: 100, borderRadius: 15, marginRight: 15, flexDirection: 'row', padding: 10, alignItems: 'center', elevation: 5 },
  webPlaceImage: { width: 80, height: 80, borderRadius: 10 },
  webPlaceInfo: { flex: 1, marginLeft: 12 },
  webPlaceName: { fontSize: 14, fontWeight: 'bold' },
  ratingRow: { flexDirection: 'row', alignItems: 'center' },
  webPlaceRating: { fontSize: 12, marginLeft: 4, color: '#666' }
});
