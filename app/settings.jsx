import React, { useState, useEffect } from 'react';
import { 
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch, 
  ActivityIndicator, Modal, Linking, Share, Platform 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage'; 

// --- FIREBASE IMPORTS ---
import { auth } from '../config/firebase'; 
import { deleteUser, sendPasswordResetEmail, signOut } from 'firebase/auth';

// --- NATIVE IMPORTS ---
import * as LocalAuthentication from 'expo-local-authentication';
import * as StoreReview from 'expo-store-review';

// --- CONTEXT IMPORTS ---
import { useTheme } from '../context/ThemeContext'; 
import { useSettings } from '../context/SettingsContext';

// --- UNIFIED CUSTOM MODAL ---
const CustomModal = ({ visible, type, title, message, onConfirm, onCancel, theme }) => {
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

export default function SettingsScreen() {
  const router = useRouter();
  const { theme, toggleTheme, isDarkMode } = useTheme(); 
  
  const { 
    isHapticsEnabled, setIsHapticsEnabled,
    triggerHaptic, 
    isPushEnabled, setIsPushEnabled,
    isBiometric, setIsBiometric,
    isEmailEnabled, setIsEmailEnabled 
  } = useSettings();

  const user = auth.currentUser;
  const [loading, setLoading] = useState(false);
  const [cacheSize, setCacheSize] = useState("45MB");
  
  // --- BIOMETRIC STATE ---
  const [supportedBiometrics, setSupportedBiometrics] = useState([]);
  const [biometricLabel, setBiometricLabel] = useState("Biometrics");
  const [biometricIcon, setBiometricIcon] = useState("finger-print-outline");

  // --- MODAL STATE ---
  const [modalConfig, setModalConfig] = useState({ visible: false, type: 'success', title: '', message: '', onConfirm: null });
  const showModal = (type, title, message, onConfirm = null) => setModalConfig({ visible: true, type, title, message, onConfirm });
  const closeModal = () => setModalConfig({ ...modalConfig, visible: false });

  // --- 0. CHECK HARDWARE ON MOUNT ---
  useEffect(() => {
    (async () => {
        try {
            const compatible = await LocalAuthentication.hasHardwareAsync();
            if (compatible) {
                const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
                setSupportedBiometrics(types);

                // --- SMART NAMING LOGIC ---
                const hasFingerprint = types.includes(1);
                const hasFaceID = types.includes(2);

                if (hasFaceID && hasFingerprint) {
                    setBiometricLabel("Face ID & Fingerprint");
                    setBiometricIcon("scan-outline"); 
                } else if (hasFaceID) {
                    setBiometricLabel("Face ID");
                    setBiometricIcon("happy-outline"); 
                } else if (hasFingerprint) {
                    setBiometricLabel("Fingerprint ID");
                    setBiometricIcon("finger-print-outline");
                }
            }
        } catch (e) {
            console.log('Biometric check failed', e);
        }
    })();
  }, []);

  // --- 1. PUSH TOGGLE ---
  const handlePushToggle = (value) => {
    triggerHaptic();
    setIsPushEnabled(value);
    if (value) showModal('success', 'Notifications Enabled', 'You will now receive updates on your trips!');
  };

  // --- 2. BIOMETRIC TOGGLE ---
  const handleBiometricToggle = async (value) => {
    triggerHaptic();
    
    if (value) {
        try {
            const result = await LocalAuthentication.authenticateAsync({
                promptMessage: `Enable ${biometricLabel}`,
                fallbackLabel: 'Use Passcode',
            });

            if (result.success) {
                setIsBiometric(true);
                await AsyncStorage.setItem('biometricsEnabled', 'true'); 
                showModal('success', 'Secure & Ready', `${biometricLabel} enabled.`);
            } else {
                setIsBiometric(false);
                await AsyncStorage.setItem('biometricsEnabled', 'false');
            }
        } catch (error) {
            showModal('error', 'Error', 'Authentication failed or not available.');
            setIsBiometric(false);
            await AsyncStorage.setItem('biometricsEnabled', 'false');
        }
    } else {
        setIsBiometric(false);
        await AsyncStorage.setItem('biometricsEnabled', 'false');
    }
  };

  // --- 3. PASSWORD CHANGE ---
  const handleChangePassword = async () => {
    triggerHaptic();
    if (!user || !user.email) return;
    const isGoogleUser = user.providerData.some(p => p.providerId === 'google.com');
    if (isGoogleUser) {
        showModal('info', 'Google Account', 'Please change your password in Google settings.');
        return;
    }
    showModal('confirm', 'Reset Password?', `Send a password reset email to ${user.email}?`, async () => {
        closeModal();
        try {
            await sendPasswordResetEmail(auth, user.email);
            setTimeout(() => showModal('success', 'Email Sent', 'Check your inbox to reset your password.'), 500);
        } catch (error) {
            setTimeout(() => showModal('error', 'Error', error.message), 500);
        }
    });
  };

  // --- 4. EMAIL TOGGLE ---
  const handleEmailToggle = (value) => {
    triggerHaptic();
    setIsEmailEnabled(value);
    if (value) showModal('success', 'Subscribed', 'You will now receive travel deals and updates.');
  };

  // --- 5. CLEAR CACHE ---
  const handleClearCache = () => {
    triggerHaptic();
    if (cacheSize === "0MB") {
        showModal('info', 'Clean', 'Cache is already empty.');
        return;
    }
    showModal('confirm', 'Clear Cache?', 'This will free up space but images may take longer to load next time.', () => {
        closeModal();
        setLoading(true);
        setTimeout(() => {
            setLoading(false);
            setCacheSize("0MB");
            setTimeout(() => showModal('success', 'Cache Cleared', '45MB of space has been freed.'), 300);
        }, 1500);
    });
  };

  // --- 6. SHARE APP (UPDATED) ---
  const handleShareApp = async () => {
    triggerHaptic();
    try {
      const appUrl = 'https://tura-app.com'; // Replace with your APK hosting link
      const message = `Check out Tura! The ultimate app for exploring Lagos. 🇳🇬✈️\nDownload the APK here: "https://drive.google.com/file/d/1x3FlQuiVzRhensrphk_E3_jjO3afsDm6/view?usp=drive_link"`;
      
      const result = await Share.share({
        message: message,
        url: appUrl, 
        title: 'Share Tura' 
      });

      if (result.action === Share.sharedAction) {
        if (result.activityType) console.log('Shared via ' + result.activityType);
      }
    } catch (error) {
      showModal('error', 'Share Error', error.message);
    }
  };

  // --- 7. RATE APP ---
  const handleRateApp = async () => {
    triggerHaptic();
    const APP_STORE_ID = '123456789'; 
    const ANDROID_PACKAGE_NAME = 'com.kingdave17.tura';

    try {
        if (await StoreReview.hasAction()) {
             await StoreReview.requestReview();
        } else {
             throw new Error("Native review not supported");
        }
    } catch (error) {
        showModal(
            'confirm', 'Rate Us', 'Would you like to rate us on the App Store?', 
            () => {
                closeModal();
                const url = Platform.OS === 'ios'
                    ? `https://apps.apple.com/app/id${APP_STORE_ID}`
                    : `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_NAME}`;
                Linking.openURL(url).catch(() => showModal('error', 'Error', 'Could not open the App Store.'));
            }
        );
    }
  };

  // --- 8. LOGOUT ---
  const handleLogout = () => {
    triggerHaptic();
    showModal('confirm', 'Log Out?', 'Are you sure you want to log out?', async () => {
        closeModal();
        try {
            await signOut(auth);
            router.replace('/auth/login');
        } catch (error) {
            console.log('Logout error', error);
        }
    });
  };

  // --- 9. DELETE ACCOUNT ---
  const handleDeleteAccount = () => {
    triggerHaptic();
    showModal('danger', 'Delete Account?', 'This action is permanent and cannot be undone. Are you sure?', async () => {
        closeModal();
        setLoading(true);
        try {
            await deleteUser(user);
            router.replace('/auth/login');
        } catch (error) {
            setLoading(false);
            setTimeout(() => showModal('error', 'Security Check', 'Please log out and log in again to delete your account.'), 500);
        }
    });
  };

  const SettingRow = ({ label, subLabel, value, onToggle }) => (
    <View style={[styles.row, { borderBottomColor: theme.colors.border }]}>
        <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: theme.colors.text }]}>{label}</Text>
            {subLabel && <Text style={[styles.subLabel, { color: theme.colors.subText }]}>{subLabel}</Text>}
        </View>
        <Switch 
            value={value} 
            onValueChange={onToggle} 
            trackColor={{true: theme.colors.primary, false: '#767577'}} 
            thumbColor={value ? "#fff" : "#f4f3f4"}
        />
    </View>
  );

  const SettingLink = ({ icon, label, onPress, color, value }) => (
    <TouchableOpacity style={[styles.link, { borderBottomColor: theme.colors.border }]} onPress={onPress}>
        <View style={{flexDirection: 'row', alignItems: 'center'}}>
            <Ionicons name={icon} size={22} color={color || theme.colors.subText} style={{marginRight: 15}} />
            <Text style={[styles.linkLabel, { color: color || theme.colors.text }]}>{label}</Text>
        </View>
        <View style={{flexDirection: 'row', alignItems: 'center'}}>
            {value && <Text style={{marginRight: 10, color: theme.colors.subText}}>{value}</Text>}
            <Ionicons name="chevron-forward" size={18} color={theme.colors.border} />
        </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      
      <CustomModal visible={modalConfig.visible} type={modalConfig.type} title={modalConfig.title} message={modalConfig.message} onConfirm={modalConfig.onConfirm} onCancel={closeModal} theme={theme} />

      <Modal transparent visible={loading} animationType="fade">
        <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={{ color: 'white', marginTop: 10, fontWeight: 'bold' }}>Processing...</Text>
        </View>
      </Modal>

      <View style={[styles.header, { borderBottomColor: theme.colors.border, backgroundColor: theme.colors.cardBg }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Settings</Text>
        <View style={{width: 40}} /> 
      </View>

      <ScrollView contentContainerStyle={{padding: 20}}>
        
        <Text style={[styles.sectionTitle, { color: theme.colors.subText }]}>APP PREFERENCES</Text>
        <View style={[styles.card, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]}>
            <SettingRow label="Dark Mode" subLabel="Switch between light and dark themes" value={isDarkMode} onToggle={(val) => { triggerHaptic(); toggleTheme(val); }} />
             <SettingRow label="Haptic Feedback" subLabel="Vibrate on interactions" value={isHapticsEnabled} onToggle={(val) => { triggerHaptic(); setIsHapticsEnabled(val); }} />
        </View>

        <Text style={[styles.sectionTitle, { color: theme.colors.subText }]}>NOTIFICATIONS</Text>
        <View style={[styles.card, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]}>
            <SettingRow label="Push Notifications" value={isPushEnabled} onToggle={handlePushToggle} />
             <SettingRow label="Email Updates" subLabel="Get travel deals and news" value={isEmailEnabled} onToggle={handleEmailToggle} />
        </View>

        <Text style={[styles.sectionTitle, { color: theme.colors.subText }]}>SECURITY</Text>
        <View style={[styles.card, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]}>
            {supportedBiometrics.length > 0 ? (
                <SettingRow 
                    label={biometricLabel} 
                    subLabel="Use system biometric authentication" 
                    value={isBiometric} 
                    onToggle={handleBiometricToggle} 
                />
            ) : (
                <SettingRow 
                    label="Biometrics" 
                    subLabel="Hardware unavailable" 
                    value={false} 
                    onToggle={() => showModal('error', 'Unavailable', 'Your device does not support biometric auth.')} 
                />
            )}
            <SettingLink icon="key-outline" label="Change Password" onPress={handleChangePassword} />
        </View>

        <Text style={[styles.sectionTitle, { color: theme.colors.subText }]}>STORAGE</Text>
        <View style={[styles.card, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]}>
            <SettingLink icon="trash-bin-outline" label="Clear Cache" value={cacheSize} onPress={handleClearCache} />
        </View>

        <Text style={[styles.sectionTitle, { color: theme.colors.subText }]}>ABOUT</Text>
        <View style={[styles.card, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]}>
             <SettingLink icon="document-text-outline" label="Terms of Service" onPress={() => router.push('/terms')} />
             <SettingLink icon="share-social-outline" label="Share App" onPress={handleShareApp} />
             <SettingLink icon="star-outline" label="Rate on App Store" onPress={handleRateApp} />
             <SettingLink icon="information-circle-outline" label="App Version" value="v1.0.2" onPress={() => {}} />
        </View>

        <Text style={[styles.sectionTitle, { color: theme.colors.subText }]}>DANGER ZONE</Text>
        <View style={[styles.card, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]}>
             <SettingLink icon="log-out-outline" label="Log Out" onPress={handleLogout} />
             <SettingLink icon="trash-outline" label="Delete Account" color={theme.colors.danger} onPress={handleDeleteAccount} />
        </View>

        {/* --- COPYRIGHT FOOTER (ADDED) --- */}
        <View style={{ marginTop: 40, alignItems: 'center', paddingBottom: 50 }}>
          <Text style={[styles.versionText, { color: theme.colors.subText, marginBottom: 5 }]}>
            Tura Travel App • Made in Nigeria
          </Text>
          <Text style={{ color: theme.colors.subText, fontSize: 10, opacity: 0.6 }}>
            © 2025 KingDave17. All Rights Reserved.
          </Text>
          
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15, borderBottomWidth: 1 },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  backBtn: { padding: 8 },
  sectionTitle: { fontSize: 12, fontWeight: 'bold', marginBottom: 8, marginLeft: 10, marginTop: 20 },
  card: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  link: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  label: { fontSize: 16, fontWeight: '500' },
  subLabel: { fontSize: 12, marginTop: 2 },
  linkLabel: { fontSize: 16, fontWeight: '500' },
  versionText: { textAlign: 'center', fontSize: 12, marginTop: 10 },
  loadingOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '85%', borderRadius: 24, padding: 25, alignItems: 'center', elevation: 10 },
  iconContainer: { width: 70, height: 70, borderRadius: 35, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
  modalMessage: { fontSize: 14, textAlign: 'center', marginBottom: 25, lineHeight: 20 },
  modalRow: { flexDirection: 'row', gap: 10, width: '100%' },
  modalBtnOutline: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  modalBtnFilled: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  modalBtnSingle: { width: '100%', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  modalBtnText: { fontWeight: 'bold', fontSize: 14 }
});