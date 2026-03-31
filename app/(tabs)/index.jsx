import React, { useEffect, useState } from 'react';
import { 
  View, Text, StyleSheet, TextInput, ScrollView, Image, TouchableOpacity, 
  FlatList, ActivityIndicator, Modal, StatusBar, Alert, Linking, Platform, Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons'; 
import { collection, getDocs, addDoc } from 'firebase/firestore';
import * as Location from 'expo-location'; 
import { auth, db } from '../../config/firebase'; 
import { useRouter } from 'expo-router'; 
import { useTheme } from '../../context/ThemeContext'; 
import { useSaved } from '../../context/SavedContext'; 
import { useSettings } from '../../context/SettingsContext'; 

// SAFE FALLBACK IMAGE
const SAFE_IMAGE = require('../../assets/a3963271-9b4e-4db2-b2f1-3690acf7c5cf.jpg');
const SCREEN_WIDTH = Dimensions.get('window').width;

// --- DATA CONSTANTS ---
const STORY_LOCATIONS = [
  { id: 's1', name: 'Lekki', image: require('../../assets/lekki.jpeg') },
  { id: 's2', name: 'Madalla', image: require('../../assets/istockphoto-2228806392-1024x1024.jpg') },
  { id: 's3', name: 'Ikeja', image: require('../../assets/ikeja.jpg') },
  { id: 's4', name: 'V.I.', image: require('../../assets/vi.jpg') },
  { id: 's5', name: 'Ikoyi', image: require('../../assets/ikoyi.jpg') },
];

const ESSENTIALS = [
    { id: 'e1', name: 'Ride', icon: 'car-sport', color: '#10B981', link: 'https://m.uber.com' },
    { id: 'e2', name: 'Food', icon: 'fast-food', color: '#F59E0B', link: 'https://jumia.com.ng/food' },
    { id: 'e3', name: 'Health', icon: 'medkit', color: '#EF4444', action: 'emergency' }, 
    { id: 'e4', name: 'Stay', icon: 'bed', color: '#8B5CF6', link: 'https://airbnb.com' },
];

const CATEGORIES = [
  { id: '1', name: 'All', icon: 'grid-outline' },
  { id: '2', name: 'Beaches', icon: 'umbrella-outline' },
  { id: '3', name: 'Hotels', icon: 'bed-outline' },
  { id: '4', name: 'Restaurants', icon: 'restaurant-outline' }, 
  { id: '5', name: 'Nightlife', icon: 'wine-outline' },         
  { id: '6', name: 'Shopping', icon: 'cart-outline' },            
  { id: '7', name: 'Culture', icon: 'color-palette-outline' },   
];

// --- CUSTOM CALENDAR COMPONENT ---
const CustomCalendar = ({ onSelect, theme }) => {
    const [currentDate, setCurrentDate] = useState(new Date()); 
    const [selected, setSelected] = useState(null);
    const today = new Date();
    today.setHours(0,0,0,0);

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 = Sunday
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

    const handlePrev = () => {
        const newDate = new Date(year, month - 1, 1);
        if (newDate.getMonth() < today.getMonth() && newDate.getFullYear() === today.getFullYear()) return; 
        setCurrentDate(newDate);
    };

    const handleNext = () => setCurrentDate(new Date(year, month + 1, 1));

    const handleDayPress = (day) => {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        setSelected(dateStr);
        onSelect(dateStr);
    };

    const renderDays = () => {
        const slots = [];
        for (let i = 0; i < firstDayOfMonth; i++) {
            slots.push(<View key={`empty-${i}`} style={styles.calDay} />);
        }
        for (let d = 1; d <= daysInMonth; d++) {
            const thisDate = new Date(year, month, d);
            const isPast = thisDate < today;
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const isSelected = selected === dateStr;

            slots.push(
                <TouchableOpacity 
                    key={d} 
                    style={[styles.calDay, isSelected && { backgroundColor: theme.colors.primary, borderRadius: 10 }]}
                    onPress={() => !isPast && handleDayPress(d)}
                    disabled={isPast}
                >
                    <Text style={{ color: isSelected ? 'white' : (isPast ? '#ccc' : theme.colors.text), fontWeight: isSelected ? 'bold' : 'normal', fontSize: 15 }}>{d}</Text>
                </TouchableOpacity>
            );
        }
        return slots;
    };

    return (
        <View style={[styles.calContainer, { backgroundColor: theme.colors.inputBg }]}>
            <View style={styles.calHeader}>
                <TouchableOpacity onPress={handlePrev} style={styles.calArrow}><Ionicons name="chevron-back" size={20} color={theme.colors.text} /></TouchableOpacity>
                <Text style={[styles.calMonthTitle, { color: theme.colors.text }]}>{monthNames[month]} {year}</Text>
                <TouchableOpacity onPress={handleNext} style={styles.calArrow}><Ionicons name="chevron-forward" size={20} color={theme.colors.text} /></TouchableOpacity>
            </View>
            <View style={styles.calWeekRow}>
                {['Su','Mo','Tu','We','Th','Fr','Sa'].map((d, i) => (<Text key={i} style={[styles.calWeekText, { color: theme.colors.subText }]}>{d}</Text>))}
            </View>
            <View style={styles.calGrid}>{renderDays()}</View>
        </View>
    );
};

// --- MODALS ---
const LocationPromptModal = ({ visible, onEnable, onSkip, theme }) => {
    if (!visible) return null;
    return (
        <Modal transparent visible={visible} animationType="slide" onRequestClose={onSkip}>
            <View style={styles.modalOverlay}>
                <View style={[styles.modalContent, { backgroundColor: theme.colors.cardBg }]}>
                    <View style={[styles.iconContainer, { backgroundColor: theme.colors.inputBg }]}>
                        <Ionicons name="location" size={60} color={theme.colors.primary} />
                    </View>
                    <Text style={[styles.modalTitle, { color: theme.colors.text }]}>Enable Location</Text>
                    <Text style={[styles.modalMessage, { color: theme.colors.subText }]}>
                        We need your location to show you the best events, hotels, and spots nearby.
                    </Text>
                    <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.colors.primary, marginBottom: 12 }]} onPress={onEnable}>
                        <Text style={styles.modalBtnText}>Enable Location</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={onSkip} style={{ padding: 10 }}>
                        <Text style={{ color: theme.colors.subText, fontWeight: '600' }}>Maybe Later</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

const DatePickerModal = ({ visible, onConfirm, onCancel, theme }) => {
    const [tempSelected, setTempSelected] = useState(null);
    return (
        <Modal transparent visible={visible} animationType="slide" onRequestClose={onCancel}>
            <View style={styles.modalOverlay}>
                <View style={[styles.dateModalContent, { backgroundColor: theme.colors.cardBg }]}>
                    <Text style={[styles.modalTitle, { color: theme.colors.text }]}>When are you going?</Text>
                    <CustomCalendar theme={theme} onSelect={setTempSelected} />
                    <View style={styles.modalRow}>
                        <TouchableOpacity style={[styles.modalBtnOutline, { borderColor: theme.colors.border }]} onPress={onCancel}>
                            <Text style={[styles.modalBtnText, { color: theme.colors.subText }]}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                            style={[styles.modalBtnFilled, { backgroundColor: tempSelected ? theme.colors.primary : theme.colors.border }]} 
                            onPress={() => tempSelected && onConfirm(tempSelected)}
                            disabled={!tempSelected}
                        >
                            <Text style={[styles.modalBtnText, { color: tempSelected ? 'white' : theme.colors.subText }]}>Confirm Date</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const StatusModal = ({ visible, type, title, message, onClose, theme }) => {
    if (!visible) return null;
    const isSuccess = type === 'success';
    const mainColor = isSuccess ? theme.colors.primary : theme.colors.danger;
    const iconName = isSuccess ? "checkmark-circle" : "alert-circle";
    return (
      <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.cardBg }]}>
            <View style={[styles.iconContainer, { backgroundColor: isSuccess ? '#E8F5E9' : '#FFEBEE' }]}>
                <Ionicons name={iconName} size={60} color={mainColor} />
            </View>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>{title}</Text>
            <Text style={[styles.modalMessage, { color: theme.colors.subText }]}>{message}</Text>
            <TouchableOpacity style={[styles.modalBtn, { backgroundColor: mainColor }]} onPress={onClose}>
                <Text style={styles.modalBtnText}>{isSuccess ? "Awesome!" : "Try Again"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
};

const EmergencyModal = ({ visible, onClose, theme }) => {
    if (!visible) return null;
    const callNumber = (num) => Linking.openURL(`tel:${num}`);
    return (
        <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
             <View style={styles.modalOverlay}>
                <View style={[styles.emergencyContent, { backgroundColor: theme.colors.cardBg }]}>
                    <View style={styles.emergencyHeader}>
                        <View style={{flexDirection:'row', alignItems:'center'}}>
                            <Ionicons name="warning" size={30} color="#EF4444" />
                            <Text style={[styles.modalTitle, { color: theme.colors.text, marginLeft: 10, marginBottom: 0 }]}>Emergency Hub</Text>
                        </View>
                        <TouchableOpacity onPress={onClose}><Ionicons name="close-circle" size={28} color={theme.colors.subText} /></TouchableOpacity>
                    </View>
                    <Text style={{color: theme.colors.subText, marginBottom: 20}}>Tap to call reliable emergency services instantly.</Text>
                    <TouchableOpacity style={styles.emergencyRow} onPress={() => callNumber('112')}>
                        <View style={[styles.eIcon, { backgroundColor: '#FEE2E2' }]}><Ionicons name="shield" size={24} color="#EF4444" /></View>
                        <View style={{flex:1}}>
                            <Text style={[styles.eTitle, { color: theme.colors.text }]}>Police / General</Text>
                            <Text style={{color: theme.colors.subText}}>Emergency Response</Text>
                        </View>
                        <Ionicons name="call" size={24} color="#EF4444" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.emergencyRow} onPress={() => callNumber('123')}>
                        <View style={[styles.eIcon, { backgroundColor: '#E0E7FF' }]}><Ionicons name="medical" size={24} color="#4338CA" /></View>
                        <View style={{flex:1}}>
                            <Text style={[styles.eTitle, { color: theme.colors.text }]}>Medical Ambulance</Text>
                            <Text style={{color: theme.colors.subText}}>Lagos State Ambulance</Text>
                        </View>
                        <Ionicons name="call" size={24} color="#4338CA" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.emergencyRow} onPress={() => callNumber('112')}>
                        <View style={[styles.eIcon, { backgroundColor: '#FEF3C7' }]}><Ionicons name="flame" size={24} color="#D97706" /></View>
                        <View style={{flex:1}}>
                            <Text style={[styles.eTitle, { color: theme.colors.text }]}>Fire Service</Text>
                            <Text style={{color: theme.colors.subText}}>Rapid Response</Text>
                        </View>
                        <Ionicons name="call" size={24} color="#D97706" />
                    </TouchableOpacity>
                </View>
             </View>
        </Modal>
    );
};

export default function HomeScreen() {
  const router = useRouter(); 
  const { theme, isDarkMode } = useTheme(); 
  const { toggleSaved, isSaved } = useSaved(); 
  const { triggerHaptic, triggerNotification } = useSettings(); 
  
  const [allPlaces, setAllPlaces] = useState([]);
  const [trendingEvents, setTrendingEvents] = useState([]);
  const [nearbyPlaces, setNearbyPlaces] = useState([]); 
  const [popularPlaces, setPopularPlaces] = useState([]); 
  
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(''); 
  const [activeCategory, setActiveCategory] = useState('All');
  
  const [userLocation, setUserLocation] = useState(null);
  const [headerLocation, setHeaderLocation] = useState("Locating...");

  // Modals & States
  const [modalConfig, setModalConfig] = useState({ visible: false, type: 'success', title: '', msg: '' });
  const [notifVisible, setNotifVisible] = useState(false);
  const [emergencyVisible, setEmergencyVisible] = useState(false); 
  const [locationPromptVisible, setLocationPromptVisible] = useState(false);
  
  // Date Picker State
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [pendingBookItem, setPendingBookItem] = useState(null);

  const [notifications, setNotifications] = useState([
    { id: '1', title: 'Welcome!', msg: 'Explore the world with Tura.', time: 'Now', read: false },
    { id: '2', title: 'Setup Profile', msg: 'Add a photo to your profile.', time: '2h ago', read: false },
  ]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleCloseNotifications = () => {
      setNotifications(prev => prev.map(n => ({...n, read: true})));
      setNotifVisible(false);
  };

  const fetchData = async (requestLocationPermission = false) => {
    try {
        setLoading(true);
        if (requestLocationPermission) {
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status === 'granted') {
                // --- HARDWARE FIX: FORCING SATELLITE LOCK ---
                // We use Accuracy.Highest to force the hardware to find real satellites
                // and bypass the ISP's regional network data (Ofada).
                let location = await Location.getCurrentPositionAsync({
                    accuracy: Platform.OS === 'android' ? Location.Accuracy.Highest : Location.Accuracy.High,
                    maximumAge: 0,
                    timeout: 15000 
                });
                
                setUserLocation(location.coords);

                try {
                    let reverseGeocode = await Location.reverseGeocodeAsync({
                        latitude: location.coords.latitude,
                        longitude: location.coords.longitude
                    });
                    
                    if (reverseGeocode && reverseGeocode.length > 0) {
                        const addr = reverseGeocode[0];
                        // Prioritizing City and Name to avoid the Ofada District label
                        const city = addr.city || addr.subregion || addr.name || "";
                        const state = addr.region || "";
                        const country = addr.country || "Nigeria";
                        
                        const locParts = [city, state, country].filter(Boolean);
                        const uniqueParts = [...new Set(locParts)];
                        setHeaderLocation(uniqueParts.join(', '));
                    }
                } catch (geoError) {
                    setHeaderLocation("Lagos, Nigeria");
                }
            } else {
                setHeaderLocation("Location Disabled");
            }
        } else {
            setHeaderLocation("Explore");
        }

        const querySnapshot = await getDocs(collection(db, "places"));
        const places = [];
        const events = [];
        querySnapshot.forEach((doc) => {
          const item = { id: doc.id, ...doc.data() };
          if (item.category && item.category.toLowerCase() === 'trending') events.push(item);
          else places.push(item);
        });
        setAllPlaces(places);
        setTrendingEvents(events);
        setPopularPlaces(places.filter(p => p.rating >= 4.7));

    } catch (error) { 
        console.error(error); 
        setHeaderLocation("Lagos, Nigeria");
    } finally { 
        setLoading(false); 
    }
  };

  useEffect(() => {
    const checkPermissionsAndInit = async () => {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'undetermined') {
            setLocationPromptVisible(true);
        } else {
            fetchData(status === 'granted');
        }
    };
    checkPermissionsAndInit();
  }, []);

  const handleEnableLocation = () => {
      setLocationPromptVisible(false);
      fetchData(true);
  };

  const handleSkipLocation = () => {
      setLocationPromptVisible(false);
      fetchData(false);
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
    const p = 0.017453292519943295;     
    const c = Math.cos;
    const a = 0.5 - c((lat2 - lat1) * p)/2 + c(lat1 * p) * c(lat2 * p) * (1 - c((lon2 - lon1) * p))/2;
    return (12742 * Math.asin(Math.sqrt(a))).toFixed(1);
  };

  useEffect(() => {
    if (!userLocation || allPlaces.length === 0) {
        setNearbyPlaces(allPlaces); return;
    }
    let filtered = allPlaces;
    if (activeCategory !== 'All') filtered = filtered.filter(item => item.category === activeCategory);
    if (searchQuery) {
        filtered = filtered.filter(item => item.name.toLowerCase().includes(searchQuery.toLowerCase()) || item.location.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    const withDistance = filtered.map(place => ({
        ...place,
        distanceKm: calculateDistance(userLocation.latitude, userLocation.longitude, place.coordinate?.latitude, place.coordinate?.longitude)
    }));
    withDistance.sort((a, b) => parseFloat(a.distanceKm) - parseFloat(b.distanceKm));
    setNearbyPlaces(withDistance);
  }, [activeCategory, searchQuery, allPlaces, userLocation]);

  const getInitials = () => {
    const u = auth.currentUser;
    if (!u) return "T"; 
    return u.displayName ? u.displayName.charAt(0).toUpperCase() : (u.email ? u.email.charAt(0).toUpperCase() : "T");
  };

  const handleDirections = (item) => {
      if (!item.coordinate || !item.coordinate.latitude || !item.coordinate.longitude) {
          Alert.alert("Location Missing", "Sorry, we don't have GPS coordinates for this place yet.");
          return;
      }

      router.push({
          pathname: "/explore",
          params: { 
              lat: item.coordinate.latitude, 
              long: item.coordinate.longitude,
              name: item.name 
          }
      });
  };

  const initiateBooking = (item) => {
      if (!auth.currentUser) {
          setModalConfig({ visible: true, type: 'error', title: 'Not Logged In', msg: 'Please log in to book.' });
          return;
      }
      if (item.category === 'trending' && item.date) {
          submitBooking(item, item.date);
      } else {
          setPendingBookItem(item);
          setDatePickerVisible(true);
      }
  };

  const handleDateConfirm = (date) => {
      setDatePickerVisible(false);
      if (pendingBookItem) {
          submitBooking(pendingBookItem, date);
      }
  };

  const submitBooking = async (item, dateStr) => {
      try {
          const tripData = {
            userId: auth.currentUser.uid,
            title: item.name,
            destinationState: item.location || "Unknown",
            photos: item.image ? [item.image] : [],
            price: item.price,
            date: dateStr, 
            status: 'Upcoming',
            createdAt: new Date(),
            todaysPlans: []
          };
          
          await addDoc(collection(db, "bookings"), tripData);
          await addDoc(collection(db, "trips"), tripData);
          
          triggerNotification('success');
          setModalConfig({ visible: true, type: 'success', title: 'Booking Confirmed!', msg: `You are booked for ${item.name} on ${dateStr}.` });
      } catch (error) {
          triggerNotification('error');
          setModalConfig({ visible: true, type: 'error', title: 'Booking Failed', msg: 'Please try again later.' });
      }
  };

  const handleEssentialPress = (item) => {
      triggerHaptic();
      if (item.action === 'emergency') setEmergencyVisible(true);
      else if (item.link) Linking.openURL(item.link).catch(() => {});
  };

  const renderStory = ({ item }) => {
      const imageSource = typeof item.image === 'string' ? { uri: item.image } : item.image;
      return (
        <View style={styles.storyContainer}>
            <View style={[styles.storyRing, { borderColor: theme.colors.primary }]}>
                <Image source={imageSource} style={styles.storyImage} />
            </View>
            <Text style={[styles.storyText, { color: theme.colors.text }]}>{item.name}</Text>
        </View>
      );
  };

  const renderEssential = ({ item }) => (
      <TouchableOpacity style={[styles.essentialItem, { backgroundColor: theme.colors.cardBg }]} onPress={() => handleEssentialPress(item)}>
          <View style={[styles.essentialIconCircle, { backgroundColor: item.color + '20' }]}>
            <Ionicons name={item.icon} size={22} color={item.color} />
          </View>
          <Text style={[styles.essentialText, { color: theme.colors.text }]}>{item.name}</Text>
      </TouchableOpacity>
  );

  const renderCategory = ({ item }) => {
    const isActive = activeCategory === item.name;
    return (
      <TouchableOpacity style={[styles.catPill, { backgroundColor: isActive ? theme.colors.primary : theme.colors.cardBg, borderColor: theme.colors.border }]} onPress={() => { triggerHaptic(); setActiveCategory(item.name); }}>
        <Ionicons name={item.icon} size={20} color={isActive ? '#FFF' : theme.colors.text} />
        <Text style={[styles.catPillText, { color: isActive ? '#FFF' : theme.colors.text }]}>{item.name}</Text>
      </TouchableOpacity>
    );
  };

  const renderPlaceCard = ({ item, isPopular }) => {
    let imageSource = SAFE_IMAGE;
    if (item.image) {
        imageSource = typeof item.image === 'string' ? { uri: item.image } : item.image;
    }
    const isItemSaved = isSaved(item.id); 
    const isEvent = item.category === 'trending';

    return (
      <View style={[isPopular ? styles.popularCard : styles.card, { backgroundColor: theme.colors.cardBg }]}>
        <View style={styles.imageContainer}>
          <Image source={imageSource} style={styles.cardImage} defaultSource={SAFE_IMAGE} />
          <View style={styles.cardTag}>
             <Text style={styles.cardTagText}>{isEvent && item.date ? item.date : (item.category || 'Place')}</Text>
          </View>
          <TouchableOpacity style={[styles.heartIcon, { backgroundColor: theme.colors.cardBg }]} onPress={() => { triggerHaptic(); toggleSaved(item); }}>
            <Ionicons name={isItemSaved ? "heart" : "heart-outline"} size={20} color={isItemSaved ? theme.colors.danger : theme.colors.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.cardContent}>
          <View style={{flexDirection:'row', justifyContent:'space-between'}}>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]} numberOfLines={1}>{item.name}</Text>
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={14} color="#F59E0B" />
                <Text style={[styles.ratingText, { color: theme.colors.text }]}>{item.rating || 4.5}</Text>
              </View>
          </View>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={14} color={theme.colors.subText} />
            <Text style={[styles.locationText, { color: theme.colors.subText }]} numberOfLines={1}>
                {item.location} {item.distanceKm ? `• ${item.distanceKm} km` : ''}
            </Text>
          </View>
          
          <View style={styles.cardFooter}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={[styles.price, { color: theme.colors.primary }]}>
                    {Number(item.price) === 0 ? "Free" : `₦${item.price}`}
                </Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity 
                    style={[styles.bookBtn, { backgroundColor: theme.colors.inputBg, paddingHorizontal: 12, marginRight: 8 }]} 
                    onPress={() => handleDirections(item)}
                >
                    <Ionicons name="map-outline" size={18} color={theme.colors.text} />
                </TouchableOpacity>

                <TouchableOpacity style={[styles.bookBtn, { backgroundColor: theme.colors.secondary }]} onPress={() => initiateBooking(item)}>
                    <Text style={styles.bookBtnText}>Book Now</Text>
                </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      
      <StatusModal visible={modalConfig.visible} type={modalConfig.type} title={modalConfig.title} message={modalConfig.msg} theme={theme} onClose={() => setModalConfig({ ...modalConfig, visible: false })} />
      <EmergencyModal visible={emergencyVisible} onClose={() => setEmergencyVisible(false)} theme={theme} />
      <DatePickerModal visible={datePickerVisible} onClose={() => setDatePickerVisible(false)} onConfirm={handleDateConfirm} theme={theme} />
      <LocationPromptModal visible={locationPromptVisible} onEnable={handleEnableLocation} onSkip={handleSkipLocation} theme={theme} />

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={[styles.profileCircle, { backgroundColor: theme.colors.primary }]}>
              <Text style={styles.profileInitial}>{getInitials()}</Text>
            </View>
            
            <View style={styles.locationContainer}> 
              <Text style={[styles.locationLabel, { color: theme.colors.subText }]}>Current Location</Text>
              <View style={styles.locationRowHeader}> 
                <Ionicons name="location-sharp" size={14} color={theme.colors.primary} style={{marginRight: 4, marginTop: 2}} />
                <Text style={[styles.headerLocation, { color: theme.colors.text }]}>{headerLocation}</Text>
              </View>
            </View>
          </View>

          <View style={styles.headerRight}>
              <TouchableOpacity style={[styles.bellContainer, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]} onPress={() => setNotifVisible(true)}>
                <Ionicons name="notifications-outline" size={24} color={theme.colors.text} />
                {unreadCount > 0 && <View style={[styles.redDot, { backgroundColor: theme.colors.danger }]} />}
              </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.searchContainer, { backgroundColor: theme.colors.inputBg }]}>
          <Ionicons name="search-outline" size={20} color={theme.colors.subText} />
          <TextInput placeholder="Search places..." placeholderTextColor={theme.colors.subText} style={[styles.searchInput, { color: theme.colors.text }]} value={searchQuery} onChangeText={setSearchQuery} />
        </View>

        <View style={{marginBottom: 20}}>
            <FlatList 
                horizontal 
                showsHorizontalScrollIndicator={false} 
                data={STORY_LOCATIONS} 
                renderItem={renderStory} 
                keyExtractor={(item, index) => item.id || index.toString()} 
                contentContainerStyle={{ paddingHorizontal: 15 }} 
            />
        </View>

        <View style={{ marginBottom: 20 }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text, marginLeft: 20, marginBottom: 10 }]}>Travel Essentials</Text>
            <FlatList horizontal showsHorizontalScrollIndicator={false} data={ESSENTIALS} renderItem={renderEssential} keyExtractor={item => item.id} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 10 }} />
        </View>

        <View style={{ marginBottom: 20 }}>
          <FlatList horizontal showsHorizontalScrollIndicator={false} data={CATEGORIES} renderItem={renderCategory} keyExtractor={item => item.id} contentContainerStyle={{ paddingHorizontal: 20 }} />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{searchQuery ? `Results` : 'Nearby Places'}</Text>
          </View>
          {loading ? <ActivityIndicator size="large" color={theme.colors.primary} /> : nearbyPlaces.length === 0 ? <Text style={[styles.emptyText, { color: theme.colors.subText }]}>No places found.</Text> : (
            <FlatList data={nearbyPlaces} renderItem={({ item }) => renderPlaceCard({ item, isPopular: false })} keyExtractor={item => item.id} scrollEnabled={false} contentContainerStyle={{ paddingHorizontal: 20 }} />
          )}
        </View>

        {trendingEvents.length > 0 && (
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Trending Events</Text>
                </View>
                <FlatList horizontal showsHorizontalScrollIndicator={false} data={trendingEvents} renderItem={({ item }) => renderPlaceCard({ item, isPopular: true })} keyExtractor={item => item.id} contentContainerStyle={{ paddingHorizontal: 20 }} />
            </View>
        )}

        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Popular Destinations</Text>
            </View>
            <FlatList horizontal showsHorizontalScrollIndicator={false} data={popularPlaces} renderItem={({ item }) => renderPlaceCard({ item, isPopular: true })} keyExtractor={item => item.id} contentContainerStyle={{ paddingHorizontal: 20 }} />
        </View>
      </ScrollView>

      <Modal visible={notifVisible} transparent animationType="fade" onRequestClose={handleCloseNotifications}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={handleCloseNotifications}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.cardBg, width: '90%', maxHeight: '50%' }]}>
            <View style={{flexDirection:'row', justifyContent:'space-between', width:'100%', marginBottom:15}}>
                <Text style={[styles.modalTitle, { color: theme.colors.text, marginBottom:0 }]}>Notifications</Text>
                <TouchableOpacity onPress={handleCloseNotifications}><Ionicons name="close" size={24} color={theme.colors.text} /></TouchableOpacity>
            </View>
            {notifications.length === 0 ? (
                 <Text style={{color: theme.colors.subText}}>No new notifications.</Text>
            ) : (
                <FlatList data={notifications} keyExtractor={item => item.id} renderItem={({item}) => (
                        <View style={{paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border, width: '100%'}}>
                            <View style={{flexDirection:'row', justifyContent:'space-between'}}>
                                <Text style={{fontWeight:'bold', color: theme.colors.text}}>{item.title}</Text>
                                <Text style={{fontSize:12, color: theme.colors.subText}}>{item.time}</Text>
                            </View>
                            <Text style={{color: theme.colors.subText, marginTop: 4}}>{item.msg}</Text>
                        </View>
                    )} style={{width: '100%'}} />
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { 
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', 
      paddingHorizontal: 20, paddingTop: 15, marginBottom: 15 
  },
  headerLeft: { flexDirection: 'row', alignItems: 'flex-start', flex: 1, marginRight: 10 },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  profileCircle: { width: 45, height: 45, borderRadius: 25, justifyContent: 'center', alignItems: 'center' },
  profileInitial: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  
  locationContainer: { marginLeft: 12, flex: 1, justifyContent: 'center' },
  locationRowHeader: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 2 },
  locationLabel: { fontSize: 11, fontWeight: '500' },
  headerLocation: { fontWeight: 'bold', fontSize: 14, flex: 1, flexWrap: 'wrap' },
  
  bellContainer: { width: 45, height: 45, borderRadius: 25, borderWidth: 1, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  redDot: { position: 'absolute', top: 10, right: 12, width: 8, height: 8, borderRadius: 4 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginBottom: 20, padding: 12, borderRadius: 12 },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 16 },
  
  essentialItem: { flexDirection:'row', alignItems:'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, marginRight: 12, elevation:2, shadowColor:'#000', shadowOpacity:0.05, shadowRadius:3, shadowOffset:{width:0,height:2} },
  essentialIconCircle: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  essentialText: { fontWeight: '600', fontSize: 14 },

  storyContainer: { alignItems: 'center', marginHorizontal: 8 },
  storyRing: { width: 70, height: 70, borderRadius: 35, borderWidth: 3, padding: 3, justifyContent: 'center', alignItems: 'center' },
  storyImage: { width: '100%', height: '100%', borderRadius: 35, backgroundColor: '#eee' },
  storyText: { fontSize: 12, marginTop: 4, fontWeight: '600' },

  catPill: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 25, marginRight: 10, borderWidth: 1 },
  catPillText: { marginLeft: 8, fontWeight: '600' },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', marginLeft: 20, marginBottom: 10, marginTop: 10 },
  section: { marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 0, marginBottom: 5 },
  emptyText: { textAlign: 'center', marginTop: 20, fontStyle: 'italic' },
  
  card: { borderRadius: 20, marginBottom: 25, elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } },
  popularCard: { width: 280, marginRight: 15, borderRadius: 20, elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, marginBottom: 10 },
  imageContainer: { position: 'relative' },
  cardImage: { width: '100%', height: 180, resizeMode: 'cover', backgroundColor: '#eee', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  cardTag: { position: 'absolute', top: 15, left: 15, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  cardTagText: { fontSize: 12, fontWeight: 'bold', color: '#FFF' },
  heartIcon: { position: 'absolute', top: 15, right: 15, backgroundColor: 'white', width: 35, height: 35, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  cardContent: { padding: 15 },
  ratingRow: { flexDirection: 'row', alignItems: 'center' },
  ratingText: { marginLeft: 4, fontWeight: 'bold', fontSize: 13 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 5, flex: 1 },
  locationRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  locationText: { fontSize: 12, marginLeft: 5 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  price: { fontSize: 18, fontWeight: 'bold' },
  bookBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 12 },
  bookBtnText: { color: 'white', fontWeight: 'bold', fontSize: 12 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '85%', borderRadius: 24, padding: 30, alignItems: 'center', elevation: 10 },
  emergencyContent: { width: '90%', borderRadius: 24, padding: 20, elevation: 10 },
  emergencyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  emergencyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#eee' },
  eIcon: { width: 45, height: 45, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  eTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 2 },
  
  iconContainer: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
  modalMessage: { fontSize: 15, textAlign: 'center', marginBottom: 25, lineHeight: 22 },
  modalBtn: { width: '100%', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  modalBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },

  dateModalContent: { width: '90%', borderRadius: 24, padding: 25, alignItems: 'center', elevation: 10 },
  calContainer: { width: '100%', padding: 15, borderRadius: 16, marginBottom: 20 },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  calArrow: { padding: 5 },
  calMonthTitle: { fontSize: 16, fontWeight: 'bold' },
  calWeekRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 10 },
  calWeekText: { fontSize: 12, fontWeight: 'bold', width: '14.28%', textAlign: 'center' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDay: { width: '14.28%', aspectRatio: 1, justifyContent: 'center', alignItems: 'center', marginVertical: 2 },
  
  modalRow: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 5 },
  modalBtnOutline: { flex: 1, paddingVertical: 14, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modalBtnFilled: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});