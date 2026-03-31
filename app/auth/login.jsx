import React, { useEffect, useState, useRef } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, StyleSheet, 
  ImageBackground, LayoutAnimation, Platform, UIManager, 
  KeyboardAvoidingView, ScrollView, ActivityIndicator, Modal, Alert 
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../../config/firebase'; 

// --- NEW IMPORTS FOR BIOMETRICS ---
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';

// Enable Animation
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const COLORS = {
  primary: '#008751',
  white: '#fff',
  text: '#333',
  inputBg: '#f0f0f0',
  errorBg: '#ffebee',
  errorText: '#c62828'
};

export default function LoginScreen() {
  const router = useRouter();
  
  // REFS
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const [isLogin, setIsLogin] = useState(true);
  const [showSuccess, setShowSuccess] = useState(false);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // BIOMETRIC STATE
  const [showBiometrics, setShowBiometrics] = useState(false);

  // MODAL STATE
  const [modalVisible, setModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetError, setResetError] = useState('');

  // --- 1. CHECK FOR BIOMETRICS ON MOUNT ---
  useEffect(() => {
    checkBiometrics();
    setErrorMsg(''); 
  }, [isLogin]);

  const checkBiometrics = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const userEnabled = await AsyncStorage.getItem('biometricsEnabled');
      const hasSavedCreds = await AsyncStorage.getItem('userEmail');

      // Only show if hardware exists, user enabled it in settings, AND they have logged in before
      if (hasHardware && isEnrolled && userEnabled === 'true' && hasSavedCreds) {
        setShowBiometrics(true);
      } else {
        setShowBiometrics(false);
      }
    } catch (e) {
      console.log("Biometric check error:", e);
      setShowBiometrics(false);
    }
  };

  // --- 2. FIXED BIOMETRIC LOGIN (NOW SECURE) ---
  const handleBiometricLogin = async () => {
    try {
      const savedEmail = await AsyncStorage.getItem('userEmail');
      const savedPass = await AsyncStorage.getItem('userPassword');

      if (!savedEmail || !savedPass) {
        showError("Please log in with password once to enable biometrics.");
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Login to Tura',
        fallbackLabel: 'Use Password',
      });

      if (result.success) {
        setLoading(true);
        // Uses the fingerprint to "unlock" the saved credentials and sign into Firebase
        await signInWithEmailAndPassword(auth, savedEmail, savedPass);
        router.replace('/(tabs)'); 
      }
    } catch (error) {
        setLoading(false);
        showError("Authentication failed");
    }
  };

  const toggleMode = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.spring);
    setIsLogin(!isLogin);
    setErrorMsg('');
  };

  const showError = (message) => {
    setErrorMsg(message);
    setTimeout(() => setErrorMsg(''), 4000);
  };

  const handleSendReset = async () => {
    if (!resetEmail) {
      setResetError("Please enter your email.");
      return;
    }
    
    setResetLoading(true);
    setResetError('');

    try {
      await sendPasswordResetEmail(auth, resetEmail);
      setResetLoading(false);
      setResetSuccess(true); 

      setTimeout(() => {
        setModalVisible(false);
        setResetSuccess(false);
        setResetEmail('');
      }, 2500);

    } catch (error) {
      setResetLoading(false);
      let cleanMsg = error.message;
      if (cleanMsg.includes('user-not-found')) cleanMsg = "No account found with this email.";
      if (cleanMsg.includes('invalid-email')) cleanMsg = "Please enter a valid email.";
      setResetError(cleanMsg);
    }
  };

  const handleAuth = async () => {
    if (emailRef.current) emailRef.current.blur();
    if (passwordRef.current) passwordRef.current.blur();

    setErrorMsg('');

    if (!email || !password) {
      showError("Please fill in all fields");
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        // --- LOGIN ---
        await signInWithEmailAndPassword(auth, email, password);
        
        // SECURE STEP: Save credentials locally ONLY after a successful Firebase login
        // This allows biometrics to work for this specific user next time
        await AsyncStorage.setItem('userEmail', email);
        await AsyncStorage.setItem('userPassword', password);
        
        router.replace('/(tabs)'); 
      } else {
        // --- SIGNUP LOGIC ---
        await createUserWithEmailAndPassword(auth, email, password);
        setLoading(false);
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setShowSuccess(true); 
        setTimeout(() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.spring);
          setShowSuccess(false);
          setIsLogin(true);
          setPassword(''); 
        }, 2000);
      }
    } catch (error) {
      setLoading(false);
      let cleanMsg = error.message;
      
      if (cleanMsg.includes('invalid-email')) cleanMsg = "Invalid email format.";
      if (cleanMsg.includes('invalid-credential')) cleanMsg = "Wrong email or password.";
      if (cleanMsg.includes('email-already-in-use')) cleanMsg = "This email is already taken.";
      if (cleanMsg.includes('weak-password')) cleanMsg = "Password should be at least 6 characters.";
      
      showError(cleanMsg);
    } 
  };

  const renderSuccess = () => (
    <View style={styles.successContainer}>
      <View style={styles.successCircle}>
        <Ionicons name="checkmark" size={60} color="white" />
      </View>
      <Text style={styles.successTitle}>Account Created!</Text>
      <Text style={styles.successSubtitle}>Please Log In to continue.</Text>
    </View>
  );

  return (
    <ImageBackground 
      source={{ uri: 'https://images.unsplash.com/photo-1550951298-5c7b95a66b90?q=80&w=1000&auto=format&fit=crop' }} 
      style={styles.background}
    >
      <View style={styles.overlay}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.container}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            
            <View style={styles.logoContainer}>
              <View style={styles.logoCircle}>
                <Ionicons name="airplane" size={40} color={COLORS.primary} />
              </View>
              <Text style={styles.appName}>TURA</Text>
            </View>

            <View style={styles.card}>
              {showSuccess ? renderSuccess() : (
                <>
                  <Text style={styles.title}>{isLogin ? "Welcome Back!" : "Create Account"}</Text>

                  {errorMsg ? (
                    <View style={styles.errorBanner}>
                      <Ionicons name="alert-circle" size={20} color={COLORS.errorText} />
                      <Text style={styles.errorText}>{errorMsg}</Text>
                    </View>
                  ) : null}
                  
                  {!isLogin && (
                    <View style={styles.inputContainer}>
                      <Ionicons name="person-outline" size={20} color="#666" style={styles.icon} />
                      <TextInput 
                        placeholder="Full Name" 
                        value={name}
                        onChangeText={setName}
                        style={styles.input} 
                        textContentType="name"
                      />
                    </View>
                  )}

                  <View style={styles.inputContainer}>
                    <Ionicons name="mail-outline" size={20} color="#666" style={styles.icon} />
                    <TextInput 
                      ref={emailRef}
                      placeholder="Email Address" 
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      style={styles.input} 
                      textContentType="emailAddress" 
                      autoComplete="email"           
                      keyboardType="email-address"
                    />
                  </View>

                  <View style={styles.inputContainer}>
                    <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.icon} />
                    <TextInput 
                      ref={passwordRef}
                      placeholder="Password" 
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      style={styles.input} 
                      textContentType="password"    
                      autoComplete="password"       
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                      <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#666" />
                    </TouchableOpacity>
                  </View>

                  {isLogin && (
                    <TouchableOpacity style={styles.forgotBtn} onPress={() => setModalVisible(true)}>
                      <Text style={styles.forgotText}>Forgot Password?</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity style={styles.btn} onPress={handleAuth} disabled={loading}>
                    {loading ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text style={styles.btnText}>{isLogin ? "Log In" : "Sign Up"}</Text>
                    )}
                  </TouchableOpacity>

                  {isLogin && showBiometrics && (
                    <TouchableOpacity style={styles.biometricBtn} onPress={handleBiometricLogin}>
                        <Ionicons name="finger-print" size={32} color={COLORS.primary} />
                        <Text style={styles.biometricText}>Quick Login</Text>
                    </TouchableOpacity>
                  )}

                  <View style={styles.footer}>
                    <Text style={styles.footerText}>
                      {isLogin ? "New to Tura? " : "Already have an account? "}
                    </Text>
                    <TouchableOpacity onPress={toggleMode}>
                      <Text style={styles.link}>
                        {isLogin ? "Create Account" : "Log In"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>

          </ScrollView>
        </KeyboardAvoidingView>

        {/* MODAL */}
        <Modal
          animationType="fade"
          transparent={true}
          visible={modalVisible}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              
              <TouchableOpacity style={styles.closeModalBtn} onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>

              {resetSuccess ? (
                <View style={styles.modalSuccess}>
                  <View style={styles.successCircle}>
                    <Ionicons name="mail-open" size={40} color="white" />
                  </View>
                  <Text style={styles.modalTitle}>Check your inbox!</Text>
                  <Text style={styles.modalSubtitle}>We sent a link to {resetEmail}</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.modalTitle}>Reset Password</Text>
                  <Text style={styles.modalSubtitle}>Enter your email to receive a reset link.</Text>

                  {resetError ? (
                    <Text style={styles.modalErrorText}>{resetError}</Text>
                  ) : null}

                  <View style={styles.inputContainer}>
                    <Ionicons name="mail-outline" size={20} color="#666" style={styles.icon} />
                    <TextInput 
                      placeholder="Enter your email" 
                      value={resetEmail}
                      onChangeText={setResetEmail}
                      autoCapitalize="none"
                      style={styles.input} 
                      keyboardType="email-address"
                    />
                  </View>

                  <TouchableOpacity style={styles.btn} onPress={handleSendReset} disabled={resetLoading}>
                    {resetLoading ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text style={styles.btnText}>Send Link</Text>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </Modal>

      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  logoContainer: { alignItems: 'center', marginBottom: 30 },
  logoCircle: { width: 70, height: 70, backgroundColor: 'white', borderRadius: 35, justifyContent: 'center', alignItems: 'center', marginBottom: 10, elevation: 5 },
  appName: { fontSize: 32, fontWeight: 'bold', color: 'white', letterSpacing: 4 },
  card: { backgroundColor: 'white', borderRadius: 24, padding: 30, minHeight: 380, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, elevation: 10, justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', color: COLORS.text, marginBottom: 15, textAlign: 'center' },
  errorBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.errorBg, padding: 10, borderRadius: 8, marginBottom: 15, borderWidth: 1, borderColor: '#ffcdd2' },
  errorText: { color: COLORS.errorText, marginLeft: 8, fontSize: 13, flex: 1 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 12, paddingHorizontal: 15, marginBottom: 15, height: 50, width: '100%' },
  icon: { marginRight: 10 },
  input: { flex: 1, height: '100%' },
  btn: { backgroundColor: COLORS.primary, borderRadius: 12, height: 50, justifyContent: 'center', alignItems: 'center', marginTop: 10, shadowColor: COLORS.primary, shadowOpacity: 0.4, shadowRadius: 5, elevation: 4, width: '100%' },
  btnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  biometricBtn: { alignItems: 'center', justifyContent: 'center', marginTop: 15, padding: 5 },
  biometricText: { color: COLORS.primary, fontSize: 12, marginTop: 4, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  footerText: { color: '#666' },
  link: { color: COLORS.primary, fontWeight: 'bold' },
  forgotBtn: { alignSelf: 'flex-end', marginBottom: 20 },
  forgotText: { color: COLORS.primary, fontWeight: '600', fontSize: 13 },
  successContainer: { width: '100%', alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  successCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 20, elevation: 5 },
  successTitle: { fontSize: 24, fontWeight: 'bold', color: COLORS.primary, marginBottom: 10 },
  successSubtitle: { fontSize: 16, color: 'gray' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: 'white', borderRadius: 20, padding: 25, width: '100%', alignItems: 'center', elevation: 10 },
  closeModalBtn: { position: 'absolute', top: 15, right: 15, padding: 5 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: COLORS.text, marginBottom: 10 },
  modalSubtitle: { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 20 },
  modalErrorText: { color: COLORS.errorText, marginBottom: 10, textAlign: 'center' },
  modalSuccess: { alignItems: 'center', paddingVertical: 20 }
});