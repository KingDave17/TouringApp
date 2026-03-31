import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../context/ThemeContext';

export default function TermsScreen() {
  const router = useRouter();
  const { theme, isDarkMode } = useTheme();

  const Section = ({ title, content }) => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[styles.sectionContent, { color: theme.colors.subText }]}>{content}</Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      {/* HEADER */}
      <View style={[styles.header, { borderBottomColor: theme.colors.border, backgroundColor: theme.colors.cardBg }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Terms of Service</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.lastUpdated, { color: theme.colors.subText }]}>Last Updated: December 20, 2025</Text>

        <Text style={[styles.intro, { color: theme.colors.text }]}>
          Please read these Terms of Service carefully before using the Tura mobile application operated by Tura Inc.
        </Text>

        <Section 
          title="1. Acceptance of Terms" 
          content="By accessing or using the Service, you agree to be bound by these Terms. If you disagree with any part of the terms, then you may not access the Service." 
        />

        <Section 
          title="2. Accounts" 
          content="When you create an account with us, you must provide us with information that is accurate, complete, and current at all times. Failure to do so constitutes a breach of the Terms, which may result in immediate termination of your account on our Service." 
        />

        <Section 
          title="3. Booking & Payments" 
          content="All bookings made through Tura are subject to availability and acceptance by the respective service providers. Prices are subject to change without notice. We act solely as an intermediary between you and the travel provider." 
        />

        <Section 
          title="4. User Conduct" 
          content="You agree not to use the Service for any unlawful purpose or in any way that interrupts, damages, impairs, or renders the Service less efficient." 
        />

        <Section 
          title="5. Intellectual Property" 
          content="The Service and its original content, features, and functionality are and will remain the exclusive property of Tura Inc. and its licensors." 
        />

        <Section 
          title="6. Termination" 
          content="We may terminate or suspend access to our Service immediately, without prior notice or liability, for any reason whatsoever, including without limitation if you breach the Terms." 
        />

        <Section 
          title="7. Changes" 
          content="We reserve the right, at our sole discretion, to modify or replace these Terms at any time. If a revision is material we will try to provide at least 30 days notice prior to any new terms taking effect." 
        />

        <Section 
          title="8. Contact Us" 
          content="If you have any questions about these Terms, please contact us at support@tura-app.com." 
        />
        
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15, borderBottomWidth: 1 },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  backBtn: { padding: 8 },
  scrollContent: { padding: 20 },
  lastUpdated: { fontSize: 12, fontStyle: 'italic', marginBottom: 20 },
  intro: { fontSize: 14, lineHeight: 22, marginBottom: 20 },
  section: { marginBottom: 25 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 8 },
  sectionContent: { fontSize: 14, lineHeight: 22 }
});