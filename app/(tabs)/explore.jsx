import React, { useEffect, useState, useRef } from 'react';
import { 
  View, StyleSheet, Dimensions, ActivityIndicator, Modal, 
  Text, Image, TouchableOpacity, Linking, Platform, ScrollView
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../config/firebase'; 
import { useTheme } from '../../context/ThemeContext'; 
import { useLocalSearchParams } from 'expo-router'; 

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

    const handleGetDirections = () => {
        const lat = place.coordinate?.latitude;
        const lng = place.coordinate?.longitude;
        const label = place.name;
        if (!lat || !lng) return;

        const scheme = Platform.select({ ios: 'maps:0,0?q=', android: 'geo:0,0?q=' });
        const latLng = `${lat},${lng}`;
        const url = Platform.select({
            ios: `${scheme}${label}@${latLng}`,
            android: `${scheme}${latLng}(${label})`
        });

        Linking.openURL(url).catch(() => {
             const browserUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
             Linking.openURL(browserUrl);
        });
    };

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
                        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: theme.colors.primary }]} onPress={handleGetDirections}>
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
  const params = useLocalSearchParams(); 
  const mapRef = useRef(null); 
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlace, setSelectedPlace] = useState(null); 

  const INITIAL_REGION = {
    latitude: 6.5000, 
    longitude: 3.3900,
    latitudeDelta: 0.20,
    longitudeDelta: 0.20,
  };

  useEffect(() => {
    if (params?.lat && params?.long && mapRef.current) {
        const latitude = parseFloat(params.lat);
        const longitude = parseFloat(params.long);
        if (!isNaN(latitude) && !isNaN(longitude)) {
            mapRef.current?.animateToRegion({
                latitude,
                longitude,
                latitudeDelta: 0.005, 
                longitudeDelta: 0.005,
            }, 1000);
        }
    }
  }, [params?.lat, params?.long]);

  useEffect(() => {
    const fetchPlaces = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, "places"));
        const loadedPlaces = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          let coords = data.coordinate || FALLBACK_HUBS[Math.floor(Math.random() * FALLBACK_HUBS.length)];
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

  if (loading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={theme.colors.primary} /></View>;

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        initialRegion={INITIAL_REGION}
        provider={Platform.OS === 'android' ? 'google' : undefined}
      >
        {places.map((place) => (
          <Marker
            key={place.id}
            coordinate={place.coordinate}
            title={place.name}
            onPress={() => setSelectedPlace(place)} 
          >
            <View style={styles.markerContainer}>
               <Ionicons name="location" size={40} color={theme.colors.primary} />
            </View>
          </Marker>
        ))}
      </MapView>
      <PlaceDetailModal visible={!!selectedPlace} place={selectedPlace} onClose={() => setSelectedPlace(null)} theme={theme} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  markerContainer: { shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 2, elevation: 5 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' },
  overlayTouch: { flex: 1 },
  modalContent: { borderTopLeftRadius: 25, borderTopRightRadius: 25, padding: 0, minHeight: 350, elevation: 20 },
  dragHandle: { position: 'absolute', top: 10, width: 40, height: 5, borderRadius: 2.5, alignSelf: 'center', zIndex: 10 },
  modalImage: { width: '100%', height: 200 },
  closeBtn: { position: 'absolute', top: 15, right: 15, zIndex: 20 },
  textContainer: { padding: 20 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  modalTitle: { fontSize: 22, fontWeight: 'bold' },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF8E1', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  ratingText: { fontWeight: 'bold', marginLeft: 4, color: '#F59E0B' },
  modalLoc: { fontSize: 14, marginBottom: 15 },
  divider: { height: 1, width: '100%', marginBottom: 15 },
  modalDesc: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' },
  priceLabel: { fontSize: 12 },
  priceValue: { fontSize: 20, fontWeight: 'bold' },
  actionBtn: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 15 },
  actionBtnText: { color: 'white', fontWeight: 'bold', fontSize: 14 }
});