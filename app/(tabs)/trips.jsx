import React, { useEffect, useState } from 'react';
import { 
  View, Text, StyleSheet, Image, TouchableOpacity, ScrollView, 
  ActivityIndicator, StatusBar, ImageBackground, Modal, TextInput, FlatList
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, where, onSnapshot, doc, deleteDoc, writeBatch, updateDoc } from 'firebase/firestore'; 
import { useRouter } from 'expo-router';
import { auth, db } from '../../config/firebase';
import { useTheme } from '../../context/ThemeContext';
import { useSettings } from '../../context/SettingsContext';

const SAFE_IMAGE = require('../../assets/a3963271-9b4e-4db2-b2f1-3690acf7c5cf.jpg');

// --- HELPER: ROBUST DAYS LEFT CALCULATOR ---
const calculateDaysLeft = (tripDateString) => {
    if (!tripDateString) return "N/A";
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const parts = tripDateString.split('-');
    if (parts.length !== 3) return "N/A";
    const tripDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    const diffTime = tripDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return "Completed";
    if (diffDays === 0) return "Starts Today";
    if (diffDays === 1) return "Starts Tmrw";
    return `${diffDays} days left`;
};

// --- HELPER: DYNAMIC STATS ---
const getTripStats = (trip) => {
    const planCount = trip.todaysPlans && Array.isArray(trip.todaysPlans) ? trip.todaysPlans.length : 0;
    
    // Calculate activity count (include generated ones if itinerary is empty/default)
    let activityCount = 0;
    if (trip.itinerary && trip.itinerary.length > 0) {
        activityCount = trip.itinerary.length;
    } else {
        // Estimate based on days if no custom itinerary exists yet
        const days = trip.duration ? parseInt(trip.duration) : 3;
        activityCount = days; // Simple fallback
    }

    let days = 3;
    if (trip.duration) {
        days = parseInt(trip.duration);
    } else {
        const priceVal = parseInt(trip.price) || 0;
        days = Math.max(2, Math.floor(priceVal / 50000) + 1);
    }

    return { days, activities: activityCount, plans: planCount };
};

// --- HELPER: ITINERARY DATA ---
const getItineraryData = (trip) => {
    // Return saved itinerary if exists
    if (trip.itinerary && Array.isArray(trip.itinerary) && trip.itinerary.length > 0) {
        return trip.itinerary.sort((a, b) => a.day - b.day);
    }
    // Else generate default placeholders
    const { days } = getTripStats(trip);
    const schedule = [];
    schedule.push({ day: 1, title: `Arrival`, icon: 'airplane' });
    for (let i = 2; i < days; i++) {
        schedule.push({ day: i, title: 'Explore City', icon: 'map' });
    }
    schedule.push({ day: days, title: 'Departure', icon: 'bus' });
    return schedule;
};

// --- COMPONENT: TIME PICKER ---
const TimePicker = ({ selectedTime, onSelect, theme }) => {
    const [hour, setHour] = useState(selectedTime ? selectedTime.split(':')[0] : '09');
    const [minute, setMinute] = useState(selectedTime ? selectedTime.split(':')[1] : '00');
    const hours = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
    const minutes = Array.from({ length: 12 }, (_, i) => (i * 5).toString().padStart(2, '0')); 

    useEffect(() => { onSelect(`${hour}:${minute}`); }, [hour, minute]);

    const renderItem = (item, current, setFn) => (
        <TouchableOpacity onPress={() => setFn(item)} style={[styles.timePickerItem, item === current && { backgroundColor: theme.colors.primary }]}>
            <Text style={[styles.timePickerText, { color: item === current ? 'white' : theme.colors.text }]}>{item}</Text>
        </TouchableOpacity>
    );

    return (
        <View style={styles.timePickerContainer}>
            <View style={styles.timeColumn}>
                <ScrollView showsVerticalScrollIndicator={false} style={{height: 100}}>
                    {hours.map(h => <View key={h}>{renderItem(h, hour, setHour)}</View>)}
                </ScrollView>
            </View>
            <Text style={[styles.timeSeparator, { color: theme.colors.text }]}>:</Text>
            <View style={styles.timeColumn}>
                <ScrollView showsVerticalScrollIndicator={false} style={{height: 100}}>
                    {minutes.map(m => <View key={m}>{renderItem(m, minute, setMinute)}</View>)}
                </ScrollView>
            </View>
        </View>
    );
};

// --- 1. EDIT FULL ITINERARY MODAL (RESTORED) ---
const EditItineraryModal = ({ visible, trip, onClose, theme, triggerNotification }) => {
    const [newDay, setNewDay] = useState('');
    const [newActivity, setNewActivity] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSave = async () => {
        if (!newDay || !newActivity) return;
        setLoading(true);
        try {
            const tripRef = doc(db, "bookings", trip.id);
            const currentItinerary = trip.itinerary || [];
            
            const updatedItinerary = [...currentItinerary, {
                day: parseInt(newDay),
                title: newActivity,
                icon: 'star' 
            }];

            await updateDoc(tripRef, { itinerary: updatedItinerary });
            triggerNotification('success');
            setNewActivity('');
            setNewDay('');
            onClose();
        } catch (error) {
            console.log(error);
            triggerNotification('error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={[styles.detailModalContent, { backgroundColor: theme.colors.cardBg, height: 'auto', paddingBottom: 30 }]}>
                    <View style={styles.modalHeader}>
                        <Text style={[styles.modalHeaderTitle, { color: theme.colors.text }]}>Add Trip Activity</Text>
                        <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={theme.colors.text} /></TouchableOpacity>
                    </View>
                    <View style={{ padding: 20 }}>
                        <Text style={[styles.inputLabel, { color: theme.colors.subText }]}>Day Number</Text>
                        <TextInput 
                            style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.inputBg, marginBottom: 15 }]} 
                            value={newDay} 
                            onChangeText={setNewDay} 
                            placeholder="e.g. 2"
                            placeholderTextColor={theme.colors.subText}
                            keyboardType="numeric"
                        />
                        <Text style={[styles.inputLabel, { color: theme.colors.subText }]}>Activity</Text>
                        <TextInput 
                            style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.inputBg }]} 
                            value={newActivity} 
                            onChangeText={setNewActivity} 
                            placeholder="e.g. Visit Lekki Market"
                            placeholderTextColor={theme.colors.subText}
                        />
                        {/* Added width: '100%' here to ensure it stays block-level for this form */}
                        <TouchableOpacity style={[styles.modalBtnFilled, { backgroundColor: theme.colors.primary, marginTop: 25, width: '100%' }]} onPress={handleSave}>
                            {loading ? <ActivityIndicator color="white" /> : <Text style={styles.modalBtnText}>Add Activity</Text>}
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

// --- 2. DAILY PLAN MANAGER (TODAY) ---
const PlanManagerModal = ({ visible, trip, planToEdit, onClose, theme, triggerNotification }) => {
    const [planText, setPlanText] = useState('');
    const [planTime, setPlanTime] = useState('09:00');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (planToEdit) {
            setPlanText(planToEdit.text);
            setPlanTime(planToEdit.time || '09:00');
        } else {
            setPlanText('');
            setPlanTime('09:00');
        }
    }, [planToEdit, visible]);

    const handleSave = async () => {
        if (!planText.trim()) return;
        setLoading(true);
        try {
            const tripRef = doc(db, "bookings", trip.id);
            const currentPlans = trip.todaysPlans || [];
            let updatedPlans;

            if (planToEdit) {
                updatedPlans = currentPlans.map(p => p.id === planToEdit.id ? { ...p, text: planText, time: planTime } : p);
            } else {
                const newPlan = { id: Date.now().toString(), text: planText, time: planTime, isCompleted: false };
                updatedPlans = [...currentPlans, newPlan];
                updatedPlans.sort((a, b) => a.time.localeCompare(b.time));
            }
            await updateDoc(tripRef, { todaysPlans: updatedPlans });
            triggerNotification('success');
            onClose();
        } catch (error) { console.log(error); triggerNotification('error'); } 
        finally { setLoading(false); }
    };

    const handleDelete = async () => {
        if (!planToEdit) return;
        setLoading(true);
        try {
            const tripRef = doc(db, "bookings", trip.id);
            const updatedPlans = (trip.todaysPlans || []).filter(p => p.id !== planToEdit.id);
            await updateDoc(tripRef, { todaysPlans: updatedPlans });
            triggerNotification('success');
            onClose();
        } catch (error) { console.log(error); triggerNotification('error'); } 
        finally { setLoading(false); }
    };

    return (
        <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={[styles.detailModalContent, { backgroundColor: theme.colors.cardBg, height: 'auto', paddingBottom: 30 }]}>
                    <View style={styles.modalHeader}>
                        <Text style={[styles.modalHeaderTitle, { color: theme.colors.text }]}>{planToEdit ? 'Edit Today\'s Plan' : 'Add to Today\'s Plan'}</Text>
                        <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={theme.colors.text} /></TouchableOpacity>
                    </View>
                    <View style={{ padding: 20 }}>
                        <Text style={[styles.inputLabel, { color: theme.colors.subText }]}>Time</Text>
                        <TimePicker selectedTime={planTime} onSelect={setPlanTime} theme={theme} />
                        <Text style={[styles.inputLabel, { color: theme.colors.subText, marginTop: 20 }]}>Activity</Text>
                        <TextInput 
                            style={[styles.textArea, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.inputBg }]} 
                            value={planText} onChangeText={setPlanText} placeholder="e.g. Dinner at Shiro" placeholderTextColor={theme.colors.subText} multiline numberOfLines={3} 
                        />
                        <View style={{flexDirection: 'row', gap: 10, marginTop: 20}}>
                            {planToEdit && (
                                <TouchableOpacity style={[styles.modalBtnOutline, { borderColor: theme.colors.danger, flex: 1 }]} onPress={handleDelete}>
                                    {loading ? <ActivityIndicator color={theme.colors.danger} /> : <Text style={[styles.modalBtnText, { color: theme.colors.danger }]}>Delete</Text>}
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity style={[styles.modalBtnFilled, { backgroundColor: theme.colors.primary, flex: 2 }]} onPress={handleSave}>
                                {loading ? <ActivityIndicator color="white" /> : <Text style={styles.modalBtnText}>Save</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

// --- 3. ITINERARY LIST MODAL (View) ---
const ItineraryModal = ({ visible, trip, onClose, onEdit, theme }) => {
    if (!visible || !trip) return null;
    const itinerary = getItineraryData(trip);

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={[styles.detailModalContent, { backgroundColor: theme.colors.cardBg }]}>
                    <View style={styles.modalHeader}>
                        <Text style={[styles.modalHeaderTitle, { color: theme.colors.text }]}>Full Itinerary</Text>
                        <View style={{flexDirection: 'row', alignItems: 'center'}}>
                            <TouchableOpacity onPress={onEdit} style={{marginRight: 15}}>
                                <Ionicons name="create-outline" size={24} color={theme.colors.primary} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={theme.colors.text} /></TouchableOpacity>
                        </View>
                    </View>
                    <ScrollView contentContainerStyle={{ padding: 20 }}>
                        {itinerary.map((item, index) => (
                            <View key={index} style={styles.timelineItem}>
                                <View style={styles.timelineLeft}>
                                    <Text style={[styles.timelineDay, { color: theme.colors.primary }]}>Day {item.day}</Text>
                                    <View style={[styles.timelineLine, { backgroundColor: theme.colors.border }]} />
                                </View>
                                <View style={[styles.timelineContent, { backgroundColor: theme.colors.inputBg }]}>
                                    <Ionicons name={item.icon || 'ellipse'} size={20} color={theme.colors.subText} style={{ marginRight: 10 }} />
                                    <Text style={[styles.timelineText, { color: theme.colors.text }]}>{item.title}</Text>
                                </View>
                            </View>
                        ))}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

// --- 4. TRIP DETAILS ---
const TripDetailsModal = ({ visible, trip, onClose, onCancel, theme }) => {
    if (!visible || !trip) return null;
    const { days } = getTripStats(trip);
    const imageUri = (trip.photos && trip.photos[0]) ? trip.photos[0] : (trip.image || SAFE_IMAGE);

    return (
      <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
        <View style={styles.modalOverlay}>
          <View style={[styles.detailModalContent, { backgroundColor: theme.colors.cardBg }]}>
            <Image source={typeof imageUri === 'string' ? { uri: imageUri } : SAFE_IMAGE} style={styles.detailImage} />
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <View style={styles.closeBtnBack}><Ionicons name="close" size={22} color="#333" /></View>
            </TouchableOpacity>
            <ScrollView style={styles.detailBody} contentContainerStyle={{ paddingBottom: 40 }}>
                <Text style={[styles.detailTitle, { color: theme.colors.text }]}>{trip.title || trip.placeName}</Text>
                <Text style={[styles.detailLoc, { color: theme.colors.subText }]}>📍 {trip.destinationState || trip.location}</Text>
                <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
                <View style={styles.detailRow}><Text style={[styles.detailLabel, { color: theme.colors.subText }]}>Date</Text><Text style={[styles.detailValue, { color: theme.colors.text }]}>{trip.date}</Text></View>
                <View style={styles.detailRow}><Text style={[styles.detailLabel, { color: theme.colors.subText }]}>Duration</Text><Text style={[styles.detailValue, { color: theme.colors.text }]}>{days} Days</Text></View>
                <View style={styles.detailRow}><Text style={[styles.detailLabel, { color: theme.colors.subText }]}>Total Price</Text><Text style={[styles.detailValue, { color: theme.colors.primary, fontSize: 18 }]}>₦{trip.price || '0'}</Text></View>
                <TouchableOpacity style={[styles.cancelBtnBlock, { backgroundColor: '#FFEBEE' }]} onPress={onCancel}>
                    <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
                    <Text style={[styles.cancelBtnText, { color: theme.colors.danger }]}>Cancel Booking</Text>
                </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
};

// --- 5. CONFIRM DELETE ---
const StatusModal = ({ visible, type, title, message, onConfirm, onCancel, theme }) => {
    if (!visible) return null;
    return (
      <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.cardBg }]}>
            <View style={[styles.iconContainer, { backgroundColor: type === 'danger' ? '#FFEBEE' : '#E8F5E9' }]}>
                <Ionicons name={type === 'danger' ? "alert-circle" : "checkmark-circle"} size={50} color={type === 'danger' ? theme.colors.danger : theme.colors.primary} />
            </View>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>{title}</Text>
            <Text style={[styles.modalMessage, { color: theme.colors.subText }]}>{message}</Text>
            <View style={styles.modalRow}>
                <TouchableOpacity style={[styles.modalBtnOutline, { borderColor: theme.colors.border }]} onPress={onCancel}><Text style={[styles.modalBtnText, { color: theme.colors.subText }]}>No, Keep</Text></TouchableOpacity>
                <TouchableOpacity style={[styles.modalBtnFilled, { backgroundColor: theme.colors.danger }]} onPress={onConfirm}><Text style={[styles.modalBtnText, { color: 'white' }]}>Yes, Delete</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
};

export default function TripsScreen() {
  const router = useRouter(); 
  const { theme, isDarkMode } = useTheme();
  const { triggerHaptic, triggerNotification } = useSettings();
  
  const [loading, setLoading] = useState(true);
  const [activeTrip, setActiveTrip] = useState(null);
  const [upcomingTrips, setUpcomingTrips] = useState([]);
  const user = auth.currentUser;

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [itineraryModalVisible, setItineraryModalVisible] = useState(false);
  const [editItineraryVisible, setEditItineraryVisible] = useState(false); // RESTORED
  const [planManagerVisible, setPlanManagerVisible] = useState(false);
  const [currentEditPlan, setCurrentEditPlan] = useState(null); 
  const [singleDeleteId, setSingleDeleteId] = useState(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "bookings"), where("userId", "==", user.uid));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const trips = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // SORT: Newest Created First
      // This ensures new bookings pop to top immediately
      trips.sort((a, b) => {
          const tA = a.createdAt?.seconds || 0;
          const tB = b.createdAt?.seconds || 0;
          return tB - tA;
      });

      if (trips.length > 0) {
        setActiveTrip(trips[0]);
        setUpcomingTrips(trips.slice(1));
      } else {
        setActiveTrip(null);
        setUpcomingTrips([]);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  // Actions
  const handleLongPress = (id) => { triggerHaptic(); setIsSelectionMode(true); toggleSelection(id); };
  const toggleSelection = (id) => {
      if (selectedIds.includes(id)) {
          const newIds = selectedIds.filter(itemId => itemId !== id);
          setSelectedIds(newIds);
          if (newIds.length === 0) setIsSelectionMode(false);
      } else { setSelectedIds([...selectedIds, id]); }
  };
  const cancelSelectionMode = () => { setIsSelectionMode(false); setSelectedIds([]); };

  const handleAddPlan = () => { triggerHaptic(); setCurrentEditPlan(null); setPlanManagerVisible(true); };
  const handleEditPlanItem = (plan) => { triggerHaptic(); setCurrentEditPlan(plan); setPlanManagerVisible(true); };
  
  const handleTogglePlan = async (planId) => {
      triggerHaptic();
      const tripRef = doc(db, "bookings", activeTrip.id);
      const updatedPlans = activeTrip.todaysPlans.map(p => 
          p.id === planId ? { ...p, isCompleted: !p.isCompleted } : p
      );
      await updateDoc(tripRef, { todaysPlans: updatedPlans });
  };

  const handleAddTrip = () => { triggerHaptic(); router.push('/'); };
  const handleViewDetails = () => { triggerHaptic(); setDetailsModalVisible(true); };
  const handleViewItinerary = () => { triggerHaptic(); setItineraryModalVisible(true); };
  
  const handleEditItinerary = () => { 
      setItineraryModalVisible(false); 
      setTimeout(() => setEditItineraryVisible(true), 300);
  };

  const promptSingleDelete = (id) => { triggerHaptic(); setSingleDeleteId(id); setDeleteModalVisible(true); };
  const promptBatchDelete = () => { if (selectedIds.length > 0) { triggerHaptic(); setDeleteModalVisible(true); }};

  const confirmDelete = async () => {
    try {
        setDeleteModalVisible(false);
        setLoading(true);
        if (isSelectionMode && selectedIds.length > 0) {
            const batch = writeBatch(db);
            selectedIds.forEach(id => { const ref = doc(db, "bookings", id); batch.delete(ref); });
            await batch.commit();
            cancelSelectionMode();
            triggerNotification('success');
        } else if (singleDeleteId) {
            await deleteDoc(doc(db, "bookings", singleDeleteId));
            setSingleDeleteId(null);
            triggerNotification('success');
        }
    } catch (error) { console.log(error); triggerNotification('error'); } 
    finally { setLoading(false); }
  };

  // --- RENDER ACTIVE TRIP ---
  const renderActiveTrip = () => {
    if (!activeTrip) return null;
    const { days, activities, plans } = getTripStats(activeTrip); 
    const isSelected = selectedIds.includes(activeTrip.id);
    const imageUri = (activeTrip.photos && activeTrip.photos[0]) ? activeTrip.photos[0] : (activeTrip.image || SAFE_IMAGE);
    const daysLeftText = calculateDaysLeft(activeTrip.date);

    return (
      <TouchableOpacity activeOpacity={0.9} onLongPress={() => handleLongPress(activeTrip.id)} onPress={() => isSelectionMode && toggleSelection(activeTrip.id)} style={styles.activeTripContainer}>
        <Text style={[styles.sectionHeader, { color: theme.colors.subText, marginBottom: 10 }]}>ACTIVE TRIP</Text>
        <View style={[styles.heroCard, { backgroundColor: theme.colors.cardBg }, isSelected && { borderColor: theme.colors.primary, borderWidth: 2 }]}>
          <ImageBackground source={typeof imageUri === 'string' ? { uri: imageUri } : SAFE_IMAGE} style={styles.heroImage} imageStyle={{ borderRadius: 20 }}>
            <View style={styles.heroOverlay}>
              {isSelectionMode ? (
                  <View style={[styles.selectionCircle, isSelected ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary } : { borderColor: 'white' }]}>{isSelected && <Ionicons name="checkmark" size={16} color="white" />}</View>
              ) : (
                  <TouchableOpacity style={styles.deleteBtnTopRight} onPress={() => promptSingleDelete(activeTrip.id)}><Ionicons name="trash-outline" size={20} color="white" /></TouchableOpacity>
              )}
              <View style={styles.badgeLeft}><Text style={styles.badgeText}>{daysLeftText}</Text></View>
              <View><Text style={styles.heroTitle}>{activeTrip.title || activeTrip.placeName}</Text><Text style={styles.heroDate}>📅 {activeTrip.date}</Text></View>
            </View>
          </ImageBackground>
          <View style={[styles.statsRow, { opacity: isSelectionMode ? 0.5 : 1 }]}>
            <TouchableOpacity style={styles.statItem} onPress={!isSelectionMode ? handleViewItinerary : null}>
              <Text style={[styles.statValue, { color: theme.colors.primary }]}>{activities}</Text>
              <Text style={[styles.statLabel, { color: theme.colors.subText, textDecorationLine: 'underline' }]}>Activities</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <TouchableOpacity style={styles.statItem} onPress={!isSelectionMode ? handleAddPlan : null}>
              <Text style={[styles.statValue, { color: theme.colors.primary }]}>{plans}</Text>
              <Text style={[styles.statLabel, { color: theme.colors.subText, textDecorationLine: 'underline' }]}>Today's Plans</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.detailsBtn, { borderColor: theme.colors.border }]} onPress={!isSelectionMode ? handleViewDetails : null}>
              <Text style={[styles.detailsBtnText, { color: theme.colors.text }]}>View Details</Text>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderTodaysSchedule = () => {
      if (!activeTrip) return null;
      const plans = activeTrip.todaysPlans || [];
      return (
        <View style={styles.sectionContainer}>
            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
                <Text style={[styles.sectionHeader, { color: theme.colors.subText, marginBottom: 0 }]}>TODAY'S SCHEDULE</Text>
                <TouchableOpacity onPress={handleAddPlan} style={{flexDirection: 'row', alignItems: 'center'}}>
                    <Ionicons name="add-circle" size={20} color={theme.colors.primary} />
                    <Text style={{color: theme.colors.primary, fontWeight: 'bold', marginLeft: 4}}>Add Plan</Text>
                </TouchableOpacity>
            </View>
            {plans.length === 0 ? (
                <View style={[styles.emptyScheduleCard, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]}>
                    <Text style={{ color: theme.colors.subText, fontStyle: 'italic', textAlign: 'center' }}>No plans for today. Tap 'Add Plan' to start!</Text>
                </View>
            ) : (
                plans.map((plan, index) => (
                    <TouchableOpacity key={plan.id || index} style={[styles.planItemCard, { backgroundColor: theme.colors.cardBg }]} onPress={() => handleEditPlanItem(plan)}>
                        <Text style={[styles.planTime, { color: theme.colors.primary }]}>{plan.time || '09:00'}</Text>
                        <View style={[styles.planDivider, { backgroundColor: theme.colors.border }]} />
                        <View style={{flex: 1}}>
                            <Text style={[styles.planText, { color: theme.colors.text }, plan.isCompleted && { textDecorationLine: 'line-through', color: theme.colors.subText }]}>{plan.text}</Text>
                        </View>
                        <TouchableOpacity onPress={() => handleTogglePlan(plan.id)} style={{padding: 5}}>
                             <Ionicons name={plan.isCompleted ? "checkbox" : "square-outline"} size={22} color={plan.isCompleted ? theme.colors.primary : theme.colors.subText} />
                        </TouchableOpacity>
                    </TouchableOpacity>
                ))
            )}
        </View>
      );
  };

  const renderUpcomingItem = ({ item }) => {
    const isSelected = selectedIds.includes(item.id);
    return (
      <TouchableOpacity key={item.id} style={[styles.scheduleCard, { backgroundColor: theme.colors.cardBg }, isSelected && { borderColor: theme.colors.primary, borderWidth: 1 }]} onLongPress={() => handleLongPress(item.id)} onPress={() => isSelectionMode ? toggleSelection(item.id) : promptSingleDelete(item.id)}>
        <Ionicons name="calendar-outline" size={24} color={theme.colors.subText} style={{marginRight: 15}} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.scheduleTitle, { color: theme.colors.text }]}>{item.title || item.placeName}</Text>
          <Text style={[styles.scheduleLoc, { color: theme.colors.subText }]}>{item.date} • {calculateDaysLeft(item.date)}</Text>
        </View>
        {isSelectionMode ? (
             <View style={[styles.miniSelectionCircle, isSelected ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary } : { borderColor: theme.colors.subText }]}>
                {isSelected && <Ionicons name="checkmark" size={14} color="white" />}
             </View>
        ) : ( <Ionicons name="trash-outline" size={20} color={theme.colors.subText} /> )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      <StatusModal visible={deleteModalVisible} type="danger" title="Delete Trip?" message={isSelectionMode ? `Delete ${selectedIds.length} items?` : "Cancel this booking?"} theme={theme} onCancel={() => setDeleteModalVisible(false)} onConfirm={confirmDelete} />
      <TripDetailsModal visible={detailsModalVisible} trip={activeTrip} theme={theme} onClose={() => setDetailsModalVisible(false)} onCancel={() => promptSingleDelete(activeTrip?.id)} />
      
      {/* ITINERARY MODALS */}
      <ItineraryModal visible={itineraryModalVisible} trip={activeTrip} theme={theme} onClose={() => setItineraryModalVisible(false)} onEdit={handleEditItinerary} />
      <EditItineraryModal visible={editItineraryVisible} trip={activeTrip} theme={theme} onClose={() => setEditItineraryVisible(false)} triggerNotification={triggerNotification} />
      
      <PlanManagerModal visible={planManagerVisible} trip={activeTrip} planToEdit={currentEditPlan} theme={theme} onClose={() => setPlanManagerVisible(false)} triggerNotification={triggerNotification} />

      {/* HEADER */}
      <View style={styles.header}>
        {isSelectionMode ? (
            <View style={styles.selectionHeader}>
                <TouchableOpacity onPress={cancelSelectionMode}><Text style={{ fontSize: 16, color: theme.colors.text }}>Cancel</Text></TouchableOpacity>
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: theme.colors.text }}>{selectedIds.length} Selected</Text>
                <TouchableOpacity onPress={promptBatchDelete}><Ionicons name="trash" size={24} color={theme.colors.danger} /></TouchableOpacity>
            </View>
        ) : (
            <>
                <View><Text style={[styles.headerTitle, { color: theme.colors.text }]}>My Trips</Text><Text style={[styles.headerSubtitle, { color: theme.colors.subText }]}>Manage your bookings</Text></View>
                <TouchableOpacity style={styles.addBtn} onPress={handleAddTrip}><Ionicons name="add" size={24} color="#FFF" /></TouchableOpacity>
            </>
        )}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {loading ? ( <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginTop: 50 }} /> ) : !activeTrip ? (
          <View style={styles.emptyState}>
            <Ionicons name="airplane-outline" size={60} color={theme.colors.subText} />
            <Text style={[styles.emptyText, { color: theme.colors.subText }]}>No trips booked yet.</Text>
            <TouchableOpacity onPress={handleAddTrip} style={{ marginTop: 10 }}><Text style={{ color: theme.colors.primary, fontWeight: 'bold' }}>Start Exploring</Text></TouchableOpacity>
          </View>
        ) : (
          <>
            {renderActiveTrip()}
            {renderTodaysSchedule()}
            <View style={styles.sectionContainer}>
              <Text style={[styles.sectionHeader, { color: theme.colors.subText }]}>UPCOMING TRIPS</Text>
              {upcomingTrips.length === 0 ? (
                <Text style={{ color: theme.colors.subText, fontStyle: 'italic', marginTop: 10 }}>No other trips booked.</Text>
              ) : upcomingTrips.map((trip) => renderUpcomingItem({ item: trip }))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 20, minHeight: 50 },
  selectionHeader: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 28, fontWeight: 'bold' },
  headerSubtitle: { fontSize: 14 },
  addBtn: { width: 45, height: 45, borderRadius: 12, backgroundColor: '#00BFA6', justifyContent: 'center', alignItems: 'center', elevation: 5 },
  activeTripContainer: { marginBottom: 30 },
  sectionHeader: { fontSize: 12, fontWeight: 'bold', letterSpacing: 1, marginBottom: 15, marginTop: 10 },
  heroCard: { borderRadius: 20, padding: 15, elevation: 4 },
  heroImage: { width: '100%', height: 180, justifyContent: 'flex-end' },
  heroOverlay: { padding: 15, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 20, height: '100%', justifyContent: 'flex-end' },
  heroTitle: { color: 'white', fontSize: 22, fontWeight: 'bold', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 5 },
  heroDate: { color: '#E0E0E0', fontSize: 12, marginTop: 4 },
  badgeLeft: { position: 'absolute', top: 15, left: 15, backgroundColor: '#25D366', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 15 },
  badgeText: { color: 'white', fontWeight: 'bold', fontSize: 10 },
  deleteBtnTopRight: { position: 'absolute', top: 15, right: 15, backgroundColor: 'rgba(0,0,0,0.5)', width: 35, height: 35, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  selectionCircle: { position: 'absolute', top: 15, right: 15, width: 24, height: 24, borderRadius: 12, borderWidth: 2, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)' },
  miniSelectionCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  statsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 15, paddingHorizontal: 5 },
  statItem: { alignItems: 'center', marginRight: 15 },
  statValue: { fontSize: 18, fontWeight: 'bold' },
  statLabel: { fontSize: 10 },
  statDivider: { width: 1, height: 30, backgroundColor: '#EEE', marginRight: 15 },
  detailsBtn: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 15, borderRadius: 20, borderWidth: 1 },
  detailsBtnText: { fontSize: 12, fontWeight: 'bold', marginRight: 5 },
  sectionContainer: { marginBottom: 20 },
  emptyScheduleCard: { padding: 20, borderRadius: 16, borderWidth: 1, alignItems: 'center', borderStyle: 'dashed' },
  planItemCard: { flexDirection: 'row', alignItems: 'center', paddingVertical: 18, paddingHorizontal: 15, borderRadius: 16, marginBottom: 10, elevation: 2 },
  planTime: { width: 55, fontSize: 16, fontWeight: 'bold' },
  planDivider: { width: 1, height: 25, marginHorizontal: 15 },
  planText: { flex: 1, fontSize: 15, fontWeight: '600' },
  scheduleCard: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 16, marginBottom: 10, elevation: 2 },
  scheduleTitle: { fontWeight: 'bold', fontSize: 16 },
  scheduleLoc: { fontSize: 12, marginTop: 2 },
  emptyState: { alignItems: 'center', marginTop: 100 },
  emptyText: { marginTop: 10, fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '85%', borderRadius: 24, padding: 25, alignItems: 'center', elevation: 10 },
  iconContainer: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 10 },
  modalMessage: { fontSize: 14, textAlign: 'center', marginBottom: 25, lineHeight: 20 },
  modalRow: { flexDirection: 'row', gap: 10, width: '100%' },
  modalBtnOutline: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  modalBtnFilled: { 
      flexDirection: 'row', 
      justifyContent: 'center', 
      alignItems: 'center', 
      paddingVertical: 14, 
      borderRadius: 12, 
      minHeight: 50, 
      elevation: 2, 
      flex: 1, // FIXED: Changed from width: '100%' to flex: 1 so it shares space correctly in rows
  },
  modalBtnText: { 
      fontWeight: 'bold', 
      fontSize: 16, 
      color: 'white',
      textAlign: 'center' 
  },
  textArea: { 
      borderWidth: 1, 
      borderRadius: 10, 
      padding: 12, 
      fontSize: 16, 
      textAlignVertical: 'top',
      minHeight: 80 
  },
  detailModalContent: { width: '100%', height: '92%', marginTop: 'auto', borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden' },
  detailImage: { width: '100%', height: 220 },
  closeBtn: { position: 'absolute', top: 30, right: 20, zIndex: 10 },
  closeBtnBack: { backgroundColor: 'white', borderRadius: 20, padding: 8, elevation: 5 },
  detailBody: { padding: 25 },
  detailTitle: { fontSize: 24, fontWeight: 'bold', marginBottom: 5 },
  detailLoc: { fontSize: 16, marginBottom: 20 },
  divider: { height: 1, marginVertical: 15 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  detailLabel: { fontSize: 16 },
  detailValue: { fontSize: 16, fontWeight: '600', maxWidth: '60%', textAlign: 'right' },
  cancelBtnBlock: { marginTop: 20, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 16, borderRadius: 15 },
  cancelBtnText: { fontWeight: 'bold', marginLeft: 10 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalHeaderTitle: { fontSize: 20, fontWeight: 'bold' },
  timelineItem: { flexDirection: 'row', marginBottom: 20 },
  timelineLeft: { width: 60, alignItems: 'center', marginRight: 10 },
  timelineDay: { fontWeight: 'bold', marginBottom: 5 },
  timelineLine: { width: 2, flex: 1, minHeight: 30 },
  timelineContent: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 12 },
  timelineText: { fontSize: 14, fontWeight: '600', flex: 1 },
  inputLabel: { fontSize: 12, marginBottom: 8, fontWeight: 'bold' },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16 },
  timePickerContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 20, height: 120 },
  timeColumn: { width: 60, alignItems: 'center' },
  timePickerItem: { paddingVertical: 10, width: 50, alignItems: 'center', borderRadius: 10, marginVertical: 2 },
  timePickerText: { fontSize: 20, fontWeight: 'bold' },
  timeSeparator: { fontSize: 30, fontWeight: 'bold', marginHorizontal: 10, paddingBottom: 10 }
}); 