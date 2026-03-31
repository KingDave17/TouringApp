import React, { useState } from 'react';
import { 
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, 
  LayoutAnimation, Platform, UIManager, Linking 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../context/ThemeContext';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const FAQ_DATA = [
  {
    id: 1,
    question: "How do I book a trip?",
    answer: "Simply navigate to the Home screen, browse the popular destinations or search for a specific place. Tap on a card to view details and click the 'Book Now' button."
  },
  {
    id: 2,
    question: "Can I cancel my booking?",
    answer: "Yes! Go to the 'My Trips' tab, find your active booking, tap 'View Details', and select 'Cancel Booking'. Please note that cancellation fees may apply depending on the timing."
  },
  {
    id: 3,
    question: "Is my payment information secure?",
    answer: "Absolutely. We use industry-standard encryption and trusted payment gateways (like Paystack/Flutterwave) to ensure your financial data is never stored on our servers."
  },
  {
    id: 4,
    question: "How do I enable Dark Mode?",
    answer: "Go to Settings > App Preferences and toggle the 'Dark Mode' switch. The app will instantly adjust to a darker theme."
  },
  {
    id: 5,
    question: "What happens if I lose my internet?",
    answer: "Tura caches your recent trips and viewed places locally. You can still view your itinerary offline, but you will need internet to make new bookings."
  }
];

export default function HelpScreen() {
  const router = useRouter();
  const { theme, isDarkMode } = useTheme();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  // --- ACTIONS ---
  const toggleExpand = (id) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId(expandedId === id ? null : id);
  };

  const handleContactSupport = (type) => {
    if (type === 'email') {
        Linking.openURL('mailto:support@tura-app.com?subject=Support Request');
    } else if (type === 'whatsapp') {
        Linking.openURL('https://wa.me/2348000000000'); // Replace with real number
    }
  };

  // --- FILTER LOGIC ---
  const filteredFAQs = FAQ_DATA.filter(item => 
    item.question.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      
      {/* HEADER */}
      <View style={[styles.header, { borderBottomColor: theme.colors.border, backgroundColor: theme.colors.cardBg }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Help Center</Text>
        <View style={{width: 40}} /> 
      </View>

      <ScrollView contentContainerStyle={{ padding: 20 }}>
        
        {/* SEARCH BAR */}
        <Text style={[styles.subHeader, { color: theme.colors.subText }]}>How can we help you?</Text>
        <View style={[styles.searchContainer, { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border }]}>
            <Ionicons name="search" size={20} color={theme.colors.subText} />
            <TextInput 
                style={[styles.input, { color: theme.colors.text }]}
                placeholder="Search for answers..."
                placeholderTextColor={theme.colors.subText}
                value={searchQuery}
                onChangeText={setSearchQuery}
            />
        </View>

        {/* CONTACT OPTIONS */}
        <View style={styles.contactRow}>
            <TouchableOpacity 
                style={[styles.contactCard, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]}
                onPress={() => handleContactSupport('email')}
            >
                <View style={[styles.iconCircle, { backgroundColor: '#E3F2FD' }]}>
                    <Ionicons name="mail" size={24} color="#2196F3" />
                </View>
                <Text style={[styles.contactText, { color: theme.colors.text }]}>Email Us</Text>
            </TouchableOpacity>

            <TouchableOpacity 
                style={[styles.contactCard, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]}
                onPress={() => handleContactSupport('whatsapp')}
            >
                <View style={[styles.iconCircle, { backgroundColor: '#E8F5E9' }]}>
                    <Ionicons name="logo-whatsapp" size={24} color="#4CAF50" />
                </View>
                <Text style={[styles.contactText, { color: theme.colors.text }]}>Chat Now</Text>
            </TouchableOpacity>
        </View>

        {/* FAQ LIST */}
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Frequently Asked Questions</Text>
        
        {filteredFAQs.map((item) => {
            const isExpanded = expandedId === item.id;
            return (
                <TouchableOpacity 
                    key={item.id} 
                    style={[styles.faqItem, { backgroundColor: theme.colors.cardBg, borderColor: theme.colors.border }]} 
                    activeOpacity={0.8}
                    onPress={() => toggleExpand(item.id)}
                >
                    <View style={styles.faqHeader}>
                        <Text style={[styles.question, { color: theme.colors.text }]}>{item.question}</Text>
                        <Ionicons 
                            name={isExpanded ? "chevron-up" : "chevron-down"} 
                            size={20} 
                            color={theme.colors.subText} 
                        />
                    </View>
                    {isExpanded && (
                        <Text style={[styles.answer, { color: theme.colors.subText }]}>
                            {item.answer}
                        </Text>
                    )}
                </TouchableOpacity>
            );
        })}

        {filteredFAQs.length === 0 && (
            <View style={styles.emptyState}>
                <Ionicons name="search-outline" size={40} color={theme.colors.subText} />
                <Text style={[styles.emptyText, { color: theme.colors.subText }]}>No results found.</Text>
            </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15, borderBottomWidth: 1 },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  backBtn: { padding: 8 },
  
  subHeader: { fontSize: 24, fontWeight: 'bold', marginBottom: 15, marginTop: 10 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 25 },
  input: { flex: 1, marginLeft: 10, fontSize: 16 },

  contactRow: { flexDirection: 'row', gap: 15, marginBottom: 30 },
  contactCard: { flex: 1, padding: 15, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  iconCircle: { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  contactText: { fontWeight: '600' },

  sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15 },
  faqItem: { borderRadius: 12, borderWidth: 1, marginBottom: 10, overflow: 'hidden' },
  faqHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15 },
  question: { fontSize: 16, fontWeight: '500', flex: 1, marginRight: 10 },
  answer: { paddingHorizontal: 15, paddingBottom: 15, lineHeight: 20 },
  
  emptyState: { alignItems: 'center', marginTop: 30 },
  emptyText: { marginTop: 10 }
});