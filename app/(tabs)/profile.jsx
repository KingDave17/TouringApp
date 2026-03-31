import React, { useState, useEffect } from 'react';
import { 
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, 
  Modal, ActivityIndicator, Linking, FlatList, Image, Alert 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker'; 

// --- FIREBASE ---
import { auth, db } from '../../config/firebase'; 
import { signOut, updateProfile } from 'firebase/auth';
import { collection, query, where, onSnapshot } from 'firebase/firestore';

// --- CONTEXT ---
import { useTheme } from '../../context/ThemeContext'; 
import { useSaved } from '../../context/SavedContext'; 
import { useSettings } from '../../context/SettingsContext';

// --- REUSABLE STATUS MODAL ---
const StatusModal = ({ visible, type, title, message, onConfirm, onCancel, theme }) => {
    if (!visible) return null;

    let iconName = "checkmark-circle";
    let mainColor = theme.colors.primary;
    let bgIconColor = '#E8F5E9';

    if (type === 'error') {
        iconName = "alert-circle";
        mainColor = theme.colors.danger;
        bgIconColor = '#FFEBEE';
    } else if (type === 'info') {
        iconName = "information-circle";
        mainColor = "#2196F3";
        bgIconColor = '#E3F2FD';
    } else if (type === 'confirm' || type === 'danger') {
        iconName = "help-circle";
        mainColor = type === 'danger' ? theme.colors.danger : theme.colors.text;
        bgIconColor = type === 'danger' ? '#FFEBEE' : theme.colors.inputBg;
    }

    const isDecision = type === 'confirm' || type === 'danger';

    return (
      <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.cardBg }]}>
            <View style={[styles.iconContainer, { backgroundColor: bgIconColor }]}>
                <Ionicons name={iconName} size={50} color={mainColor} />
            </View>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>{title}</Text>
            <Text style={[styles.modalMessage, { color: theme.colors.subText }]}>{message}</Text>
            
            {isDecision ? (
                <View style={styles.modalRow}>
                    <TouchableOpacity style={[styles.modalBtnOutline, { borderColor: theme.colors.border }]} onPress={onCancel}>
                        <Text style={[styles.modalBtnText, { color: theme.colors.subText }]}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.modalBtnFilled, { backgroundColor: type === 'danger' ? theme.colors.danger : theme.colors.primary }]} onPress={onConfirm}>
                        <Text style={[styles.modalBtnText, { color: 'white' }]}>Confirm</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <TouchableOpacity style={[styles.modalBtnSingle, { backgroundColor: mainColor }]} onPress={onCancel}>
                    <Text style={[styles.modalBtnText, { color: 'white' }]}>Okay, Got it</Text>
                </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    );
};

// --- LIST MODAL FOR LOCATIONS ---
const ListModal = ({ visible, title, data, onClose, theme }) => {
    if (!visible) return null;
    return (
        <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={[styles.listModalContent, { backgroundColor: theme.colors.cardBg }]}>
                    <View style={styles.listHeader}>
                        <Text style={[styles.listTitle, { color: theme.colors.text }]}>{title}</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Ionicons name="close-circle" size={28} color={theme.colors.subText} />
                        </TouchableOpacity>
                    </View>
                    {data.length === 0 ? (
                        <Text style={{ textAlign: 'center', color: theme.colors.subText, marginTop: 20 }}>No locations visited yet.</Text>
                    ) : (
                        <FlatList 
                            data={data}
                            keyExtractor={(item, index) => index.toString()}
                            renderItem={({ item }) => (
                                <View style={[styles.listItem, { borderBottomColor: theme.colors.border }]}>
                                    <Ionicons name="location" size={20} color={theme.colors.primary} />
                                    <Text style={[styles.listItemText, { color: theme.colors.text }]}>{item}</Text>
                                </View>
                            )}
                        />
                    )}
                </View>
            </View>
        </Modal>
    );
};

export default function ProfileScreen() {
  const router = useRouter();
  const { theme } = useTheme(); 
  const { savedItems } = useSaved(); 
  const { triggerHaptic } = useSettings();
  const user = auth.currentUser;
  
  // --- STATE ---
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState(user?.displayName || '');
  const [selectedLang, setSelectedLang] = useState('English (US)');
  const [profileImage, setProfileImage] = useState(user?.photoURL || null); 

  // --- DYNAMIC STATS STATE ---
  const [userStats, setUserStats] = useState({
      trips: 0,
      uniqueLocations: 0
  });

  // --- LIST DATA FOR MODAL ---
  const [visitedLocations, setVisitedLocations] = useState([]);

  // --- FUNCTIONAL DATA STATE ---
  const [docs, setDocs] = useState([
      { id: '1', type: 'Passport', number: 'NGA • 123456789', valid: true }
  ]);
  const [cards, setCards] = useState([
      { id: '1', type: 'Mastercard', last4: '4242' }
  ]);

  // --- MODAL CONFIG ---
  const [activeMenu, setActiveMenu] = useState(null); 
  const [editVisible, setEditVisible] = useState(false);
  const [addCardVisible, setAddCardVisible] = useState(false);
  const [locationsModalVisible, setLocationsModalVisible] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  
  const [modalConfig, setModalConfig] = useState({ visible: false, type: 'success', title: '', message: '', onConfirm: null });
  const showModal = (type, title, message, onConfirm = null) => setModalConfig({ visible: true, type, title, message, onConfirm });
  const closeModal = () => setModalConfig({ ...modalConfig, visible: false });

  // --- REAL-TIME STATS LISTENER ---
  useEffect(() => {
    if (!user) return;

    const tripsRef = collection(db, 'trips');
    const q = query(tripsRef, where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(q, (snapshot) => {
        let totalTrips = snapshot.size; 
        let uniqueLocs = new Set();

        snapshot.forEach((doc) => {
            const data = doc.data();
            
            // Track Unique Locations Visited (States/Cities)
            if (data.destinationState) {
                // Split by comma if format is "City, State, Country"
                // Assuming the user wants non-repetitive locations
                const parts = data.destinationState.split(',');
                // If it has commas, usually "Lekki, Lagos", take "Lekki" or "Lagos"? 
                // Let's take the whole string but trimmed to be safe, or just the city part
                // For simplicity and accuracy based on your data, we store the full unique string
                uniqueLocs.add(data.destinationState.trim());
            }
        });

        // Convert Set to Array
        const locList = Array.from(uniqueLocs);

        setVisitedLocations(locList);

        setUserStats({
            trips: totalTrips,
            uniqueLocations: locList.length,
        });
    }, (error) => {
        console.log("Error fetching archive stats:", error);
    });

    return () => unsubscribe();
  }, [user]);

  // --- IMAGE HANDLING ---
  const handleAvatarPress = () => {
    triggerHaptic();
    if (profileImage) {
        Alert.alert(
            "Profile Photo",
            "What would you like to do?",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Remove Photo", style: "destructive", onPress: handleRemoveImage },
                { text: "Change Photo", onPress: pickImage }
            ]
        );
    } else {
        pickImage();
    }
  };

  const pickImage = async () => {
    // Request permission
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (permissionResult.granted === false) {
      showModal('error', 'Permission Required', 'Permission to access camera roll is required!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled) {
      setLoading(true);
      try {
        const uri = result.assets[0].uri;
        await updateProfile(auth.currentUser, { photoURL: uri });
        setProfileImage(uri);
        setLoading(false);
        showModal('success', 'Photo Updated', 'Your profile picture has been updated.');
      } catch (error) {
        setLoading(false);
        showModal('error', 'Upload Failed', 'Could not update profile picture.');
      }
    }
  };

  const handleRemoveImage = async () => {
      setLoading(true);
      try {
          await updateProfile(auth.currentUser, { photoURL: "" });
          setProfileImage(null);
          showModal('success', 'Photo Removed', 'Default initials restored.');
      } catch (error) {
          showModal('error', 'Action Failed', error.message);
      } finally {
          setLoading(false);
      }
  };

  // --- ACTIONS ---

  const performLogout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      closeModal();
      router.replace('/auth/login'); 
    } catch (error) {
      setLoading(false);
    }
  };

  const confirmLogout = () => {
    triggerHaptic();
    showModal('danger', 'Sign Out?', 'Are you sure you want to log out?', performLogout);
  };

  const handleUpdateProfile = async () => {
    triggerHaptic();
    const cleanName = newName.trim();

    if (!cleanName) {
        showModal('error', 'Input Error', 'Name cannot be empty.');
        return;
    }
    
    setLoading(true);
    try {
      await updateProfile(auth.currentUser, { displayName: cleanName });
      setEditVisible(false);
      showModal('success', 'Profile Updated', 'Your details have been saved.');
    } catch (error) {
      showModal('error', 'Update Failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadDoc = () => {
      triggerHaptic();
      setLoading(true); 
      setTimeout(() => {
          setLoading(false);
          const newDoc = { id: Date.now().toString(), type: 'Visa', number: 'USA • B1/B2', valid: true };
          setDocs([...docs, newDoc]);
          showModal('success', 'Upload Successful', 'Your Travel Visa has been securely added.');
      }, 1500);
  };

  const handleAddCard = () => {
      triggerHaptic();
      if (cardNumber.length < 4) {
          showModal('error', 'Invalid Card', 'Please enter simulated card details.');
          return;
      }
      setAddCardVisible(false);
      setLoading(true);
      setTimeout(() => {
          setLoading(false);
          const last4 = cardNumber.slice(-4);
          setCards([...cards, { id: Date.now().toString(), type: 'Visa', last4 }]);
          setCardNumber('');
          showModal('success', 'Card Added', 'Your payment method is ready for use.');
      }, 1000);
  };

  const openMenu = (type) => { triggerHaptic(); setActiveMenu(type); };
  const closeMenu = () => setActiveMenu(null);

  const getInitials = () => {
    const nameToUse = newName || user?.displayName || "Traveler";
    const nameParts = nameToUse.trim().split(' ');
    return nameParts.length >= 2 ? (nameParts[0][0] + nameParts[1][0]).toUpperCase() : nameParts[0][0].toUpperCase();
  };

  // --- RENDERERS ---

  const renderDocs = () => (
    <View>
       <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>Travel Documents</Text>
       
       {docs.map((doc) => (
           <View key={doc.id} style={[styles.docCard, { backgroundColor: '#1A237E', marginBottom: 10 }]}>
               <View>
                 <Text style={{color:'rgba(255,255,255,0.7)', fontSize:12}}>{doc.type.toUpperCase()}</Text>
                 <Text style={{color:'white', fontSize:18, fontWeight:'bold', marginTop:5}}>{newName.toUpperCase()}</Text>
                 <Text style={{color:'white', fontSize:14, marginTop:5}}>{doc.number}</Text>
               </View>
               <Ionicons name="globe-outline" size={40} color="rgba(255,255,255,0.3)" />
           </View>
       ))}
       
       {loading ? <ActivityIndicator color={theme.colors.primary} style={{marginTop: 10}} /> : (
           <TouchableOpacity style={[styles.actionRow, { borderBottomColor: theme.colors.border }]} onPress={handleUploadDoc}>
               <Ionicons name="add-circle-outline" size={24} color={theme.colors.primary} />
               <Text style={[styles.actionText, { color: theme.colors.text }]}>Upload Document (Simulated)</Text>
           </TouchableOpacity>
       )}
    </View>
  );

  const renderPayment = () => (
    <View>
        <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>Payment Methods</Text>
        
        {cards.map((card) => (
            <View key={card.id} style={[styles.paymentCard, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.primary, borderWidth: 1 }]}>
                <Ionicons name="card" size={24} color={theme.colors.primary} />
                <Text style={[styles.paymentText, { color: theme.colors.text }]}>•••• •••• •••• {card.last4}</Text>
                <Ionicons name="checkmark-circle" size={20} color={theme.colors.primary} />
            </View>
        ))}

        <TouchableOpacity 
            style={[styles.addPaymentBtn, { borderColor: theme.colors.border }]} 
            onPress={() => { closeMenu(); setTimeout(() => setAddCardVisible(true), 300); }}
        >
            <Ionicons name="add" size={20} color={theme.colors.subText} />
            <Text style={{ color: theme.colors.subText, marginLeft: 8 }}>Add New Card</Text>
        </TouchableOpacity>
    </View>
  );

  const renderReferral = () => (
      <View>
          <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>Refer & Earn</Text>
          <View style={[styles.referBox, { backgroundColor: '#E0F2F1' }]}>
              <Text style={{color: '#00695C', fontWeight: 'bold', fontSize: 16}}>Get ₦5,000 off your next trip!</Text>
              <Text style={{color: '#004D40', fontSize: 12, marginTop: 5}}>Share your code with friends.</Text>
          </View>
          
          <View style={[styles.codeContainer, { borderColor: theme.colors.primary }]}>
              <Text style={[styles.codeText, { color: theme.colors.text }]}>TURA-2025</Text>
              <TouchableOpacity onPress={() => { triggerHaptic(); showModal('success', 'Copied!', 'Referral code copied to clipboard.'); }}>
                  <Text style={{color: theme.colors.primary, fontWeight: 'bold'}}>COPY</Text>
              </TouchableOpacity>
          </View>
      </View>
  );

  const renderLanguage = () => (
    <View>
        <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>Select Language</Text>
        <Text style={{fontSize: 12, color: theme.colors.subText, marginBottom: 15}}>Note: This simulates selection.</Text>
        {['English (US)', 'French', 'Spanish', 'Hausa', 'Yoruba', 'Igbo'].map((lang) => (
            <TouchableOpacity 
                key={lang} 
                style={[styles.langRow, { backgroundColor: selectedLang === lang ? theme.colors.inputBg : 'transparent' }]}
                onPress={() => {
                    setSelectedLang(lang);
                    closeMenu();
                    setTimeout(() => showModal('info', 'Language Updated', `The app will attempt to use ${lang} on next restart.`), 300);
                }}
            >
                <Text style={[styles.langText, { color: theme.colors.text }]}>{lang}</Text>
                {selectedLang === lang && <Ionicons name="checkmark" size={20} color={theme.colors.primary} />}
            </TouchableOpacity>
        ))}
    </View>
  );

  const renderEmergency = () => (
    <View>
        <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>Emergency Contacts</Text>
        <TouchableOpacity style={[styles.emergencyRow, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]} onPress={() => Linking.openURL('tel:112')}>
            <View style={[styles.iconCircle, {backgroundColor: '#FEE2E2'}]}><Ionicons name="call" size={24} color={theme.colors.danger} /></View>
            <View style={{flex:1, marginLeft: 15}}>
                <Text style={[styles.emTitle, { color: theme.colors.text }]}>National Emergency</Text>
                <Text style={[styles.emSub, { color: theme.colors.subText }]}>Police, Ambulance, Fire</Text>
            </View>
            <Text style={[styles.emNumber, { color: theme.colors.primary }]}>112</Text>
        </TouchableOpacity>
    </View>
  );

  const renderSheetContent = () => {
      switch(activeMenu) {
          case 'docs': return renderDocs();
          case 'emergency': return renderEmergency();
          case 'payment': return renderPayment();
          case 'lang': return renderLanguage();
          case 'referral': return renderReferral();
          default: return null;
      }
  };

  const MenuItem = ({ icon, label, badge, onPress, isLast }) => (
    <TouchableOpacity style={[styles.menuItem, isLast && styles.noBorder, { borderBottomColor: theme.colors.border }]} onPress={onPress}>
      <View style={[styles.menuIconContainer, { backgroundColor: theme.dark ? '#333' : '#F0FDFA' }]}>
        <Ionicons name={icon} size={22} color={theme.colors.primary} />
      </View>
      <Text style={[styles.menuLabel, { color: theme.colors.text }]}>{label}</Text>
      {badge && (
        <View style={[styles.badgeContainer, { backgroundColor: theme.colors.inputBg }]}>
            <Text style={[styles.badgeText, { color: theme.colors.subText }]}>{badge}</Text>
        </View>
      )}
      <Ionicons name="chevron-forward" size={20} color={theme.colors.subText} />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      
      <StatusModal visible={modalConfig.visible} type={modalConfig.type} title={modalConfig.title} message={modalConfig.message} onConfirm={modalConfig.onConfirm} onCancel={closeModal} theme={theme} />
      
      {/* LOCATIONS MODAL */}
      <ListModal visible={locationsModalVisible} title="Locations Visited" data={visitedLocations} onClose={() => setLocationsModalVisible(false)} theme={theme} />

      <View style={[styles.greenHeader, { backgroundColor: theme.colors.primary }]} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        
        {/* PROFILE CARD */}
        <View style={[styles.profileCard, { backgroundColor: theme.colors.cardBg }]}>
          <View style={styles.profileHeader}>
            {/* AVATAR WITH IMAGE PICKER & REMOVE OPTION */}
            <TouchableOpacity onPress={handleAvatarPress} style={styles.avatarContainer}>
              <View style={[styles.avatarCircle, { backgroundColor: theme.dark ? '#333' : '#E0F2F1' }]}>
                {profileImage ? (
                    <Image source={{ uri: profileImage }} style={styles.avatarImage} />
                ) : (
                    <Text style={[styles.avatarText, { color: theme.colors.primary }]}>{getInitials()}</Text>
                )}
              </View>
              <View style={[styles.cameraBadge, { backgroundColor: theme.colors.primary }]}>
                <Ionicons name="camera" size={12} color="white" />
              </View>
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.userName, { color: theme.colors.text }]}>{newName || 'Traveler'}</Text>
              <Text style={[styles.userEmail, { color: theme.colors.subText }]}>{user?.email || 'email@example.com'}</Text>
              
              {/* BADGES */}
              <View style={styles.badgesRow}>
                <View style={[styles.proBadge, { backgroundColor: theme.dark ? '#064E3B' : '#E0F7FA' }]}>
                    <Text style={[styles.proText, { color: theme.colors.primary }]}>Verified User</Text>
                </View>
                <View style={[styles.proBadge, { backgroundColor: theme.colors.inputBg, marginLeft: 8 }]}>
                    <Text style={[styles.proText, { color: theme.colors.subText }]}>Member since 2025</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

          <View style={styles.statsRow}>
            {/* TRIPS */}
            <TouchableOpacity 
                style={styles.statItem} 
                onPress={() => { triggerHaptic(); router.push('/history'); }}
            >
                <Text style={[styles.statNumber, { color: theme.colors.primary }]}>{userStats.trips}</Text>
                <Text style={[styles.statLabel, { color: theme.colors.subText }]}>Trips</Text>
            </TouchableOpacity>

            <View style={styles.statDivider} />

            {/* LOCATIONS */}
            <TouchableOpacity 
                style={styles.statItem}
                onPress={() => { triggerHaptic(); setLocationsModalVisible(true); }}
            >
                <Text style={[styles.statNumber, { color: theme.colors.primary }]}>{userStats.uniqueLocations}</Text>
                <Text style={[styles.statLabel, { color: theme.colors.subText }]}>Locations</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={[styles.editBtn, { backgroundColor: theme.dark ? theme.colors.inputBg : theme.colors.text }]} onPress={() => { triggerHaptic(); setEditVisible(true); }}>
             <Text style={[styles.editBtnText, { color: theme.dark ? theme.colors.text : theme.colors.cardBg }]}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* 1. ACCOUNT */}
        <Text style={[styles.sectionTitle, { color: theme.colors.subText }]}>ACCOUNT</Text>
        <View style={[styles.menuGroup, { backgroundColor: theme.colors.cardBg }]}>
          <MenuItem icon="heart-outline" label="Saved Places" badge={savedItems.length > 0 ? savedItems.length.toString() : null} onPress={() => { triggerHaptic(); router.push('/saved'); }} />
          <MenuItem icon="document-text-outline" label="Travel Documents" onPress={() => openMenu('docs')} />
          <MenuItem icon="card-outline" label="Payment Methods" isLast onPress={() => openMenu('payment')} />
        </View>

        {/* 2. PREFERENCES */}
        <Text style={[styles.sectionTitle, { color: theme.colors.subText }]}>PREFERENCES</Text>
        <View style={[styles.menuGroup, { backgroundColor: theme.colors.cardBg }]}>
          <MenuItem icon="globe-outline" label="Language & Region" onPress={() => openMenu('lang')} />
          <MenuItem icon="gift-outline" label="Refer & Earn" isLast onPress={() => openMenu('referral')} />
        </View>

        {/* 3. SUPPORT */}
        <Text style={[styles.sectionTitle, { color: theme.colors.subText }]}>SUPPORT</Text>
        <View style={[styles.menuGroup, { backgroundColor: theme.colors.cardBg }]}>
            <MenuItem icon="call-outline" label="Emergency" onPress={() => openMenu('emergency')} />
            <MenuItem icon="help-circle-outline" label="Help Center" onPress={() => { triggerHaptic(); router.push('/help'); }} />
            <MenuItem icon="settings-outline" label="Settings" isLast onPress={() => { triggerHaptic(); router.push('/settings'); }} />
        </View>

        <TouchableOpacity style={[styles.logoutButton, { backgroundColor: theme.dark ? '#3F1515' : '#FFF5F5', borderColor: theme.dark ? '#7F1D1D' : '#FED7D7' }]} onPress={confirmLogout}>
          <Ionicons name="log-out-outline" size={20} color={theme.colors.danger} />
          <Text style={[styles.logoutText, { color: theme.colors.danger }]}>Sign Out</Text>
        </TouchableOpacity>

      </ScrollView>

      {/* --- EDIT PROFILE MODAL --- */}
      <Modal animationType="slide" transparent={true} visible={editVisible} onRequestClose={() => setEditVisible(false)}>
        <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: theme.colors.cardBg }]}>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>Edit Profile</Text>
                <TextInput style={[styles.input, { backgroundColor: theme.colors.inputBg, color: theme.colors.text }]} value={newName} onChangeText={setNewName} placeholder="Full Name" placeholderTextColor={theme.colors.subText} />
                <View style={styles.modalButtons}>
                    <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn, { backgroundColor: theme.colors.inputBg }]} onPress={() => setEditVisible(false)}>
                        <Text style={[styles.cancelBtnText, { color: theme.colors.text }]}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.colors.primary }]} onPress={handleUpdateProfile}>
                        {loading ? <ActivityIndicator color="white" /> : <Text style={styles.confirmBtnText}>Save</Text>}
                    </TouchableOpacity>
                </View>
            </View>
        </View>
      </Modal>

      {/* --- ADD CARD MODAL --- */}
      <Modal animationType="fade" transparent={true} visible={addCardVisible} onRequestClose={() => setAddCardVisible(false)}>
        <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: theme.colors.cardBg }]}>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>Add New Card</Text>
                <TextInput 
                    style={[styles.input, { backgroundColor: theme.colors.inputBg, color: theme.colors.text }]} 
                    value={cardNumber} 
                    onChangeText={setCardNumber} 
                    placeholder="Card Number" 
                    keyboardType="numeric"
                    placeholderTextColor={theme.colors.subText}
                />
                <View style={styles.modalButtons}>
                    <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn, { backgroundColor: theme.colors.inputBg }]} onPress={() => setAddCardVisible(false)}>
                        <Text style={[styles.cancelBtnText, { color: theme.colors.text }]}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.colors.primary }]} onPress={handleAddCard}>
                        <Text style={styles.confirmBtnText}>Add Card</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
      </Modal>

      {/* --- BOTTOM SHEET (MENU) --- */}
      <Modal animationType="slide" transparent={true} visible={!!activeMenu} onRequestClose={closeMenu}>
        <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={closeMenu}>
            <View style={[styles.sheetContent, { backgroundColor: theme.colors.cardBg }]}>
                <View style={[styles.sheetHandle, { backgroundColor: theme.colors.border }]} />
                {renderSheetContent()}
                <TouchableOpacity style={styles.closeSheetBtn} onPress={closeMenu}>
                    <Text style={[styles.closeSheetText, { color: theme.colors.subText }]}>Close</Text>
                </TouchableOpacity>
            </View>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  greenHeader: { height: 140, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, position: 'absolute', top: 0, left: 0, right: 0 },
  profileCard: { marginHorizontal: 20, marginTop: 60, borderRadius: 20, padding: 20, elevation: 4, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 10 },
  profileHeader: { flexDirection: 'row', alignItems: 'center' },
  avatarContainer: { position: 'relative', marginRight: 15 },
  avatarCircle: { width: 70, height: 70, borderRadius: 35, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }, 
  avatarImage: { width: '100%', height: '100%' }, 
  avatarText: { fontSize: 28, fontWeight: 'bold' },
  cameraBadge: { position: 'absolute', bottom: 0, right: 0, width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'white' },
  userName: { fontSize: 18, fontWeight: 'bold' },
  userEmail: { fontSize: 13, marginBottom: 8 },
  badgesRow: { flexDirection: 'row' },
  proBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  proText: { fontSize: 10, fontWeight: 'bold' },
  divider: { height: 1, marginVertical: 15 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', marginBottom: 15 }, 
  statItem: { alignItems: 'center', flex: 1 },
  statDivider: { width: 1, height: 30, backgroundColor: '#EEE' },
  statNumber: { fontSize: 18, fontWeight: 'bold' },
  statLabel: { fontSize: 12, marginTop: 2 },
  editBtn: { paddingVertical: 10, borderRadius: 12, alignItems: 'center', marginTop: 5 },
  editBtnText: { fontWeight: 'bold', fontSize: 14 },
  
  sectionTitle: { fontSize: 12, fontWeight: 'bold', marginTop: 25, marginBottom: 10, marginLeft: 25, letterSpacing: 1 },
  menuGroup: { marginHorizontal: 20, borderRadius: 16, overflow: 'hidden' },
  menuItem: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  noBorder: { borderBottomWidth: 0 },
  menuIconContainer: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  menuLabel: { flex: 1, fontSize: 15, fontWeight: '500' },
  badgeContainer: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, marginRight: 10 },
  badgeText: { fontSize: 12, fontWeight: 'bold' },
  logoutButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginHorizontal: 20, marginTop: 30, marginBottom: 20, paddingVertical: 15, borderRadius: 16, borderWidth: 1 },
  logoutText: { fontWeight: 'bold', fontSize: 16, marginLeft: 8 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { borderRadius: 24, padding: 24, width: '100%', alignItems: 'center', maxWidth: 320 },
  listModalContent: { width: '85%', borderRadius: 24, padding: 20, maxHeight: '60%', elevation: 10 }, 
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  listTitle: { fontSize: 20, fontWeight: 'bold' },
  listItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1 },
  listItemText: { fontSize: 16, marginLeft: 15, fontWeight: '500' },

  iconContainer: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  modalMessage: { fontSize: 14, textAlign: 'center', marginBottom: 20 },
  modalRow: { flexDirection: 'row', gap: 12, width: '100%' },
  modalButtons: { flexDirection: 'row', gap: 12, width: '100%' },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  modalBtnOutline: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center', borderWidth: 1 },
  modalBtnFilled: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  modalBtnSingle: { width: '100%', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  modalBtnText: { fontWeight: 'bold', fontSize: 14 },
  confirmBtnText: { color: 'white', fontWeight: 'bold' },
  cancelBtnText: { fontWeight: '600' },
  input: { width: '100%', padding: 12, borderRadius: 10, fontSize: 16, marginBottom: 20 },
  
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheetContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, minHeight: 320 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 20 },
  closeSheetBtn: { marginTop: 30, alignSelf: 'center' },
  closeSheetText: { fontSize: 14 },

  docCard: { padding: 20, borderRadius: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1 },
  actionText: { fontSize: 16, fontWeight: 'bold', marginLeft: 15 },
  emergencyRow: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 12, marginBottom: 10, borderWidth: 1 },
  iconCircle: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  emTitle: { fontWeight: 'bold', fontSize: 16 },
  emSub: { fontSize: 12 },
  emNumber: { fontWeight: 'bold', fontSize: 16 },
  paymentCard: { flexDirection:'row', alignItems:'center', padding: 15, borderRadius: 12, marginBottom: 15 },
  paymentText: { flex: 1, marginLeft: 15, fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },
  addPaymentBtn: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', justifyContent: 'center' },
  langRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderRadius: 12, marginBottom: 5 },
  langText: { fontSize: 16 },
  referBox: { padding: 15, borderRadius: 10, alignItems: 'center', marginBottom: 15 },
  codeContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed' },
  codeText: { fontWeight: 'bold', fontSize: 18, letterSpacing: 2 }
});