import React, { useState, useRef, useEffect } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, 
  KeyboardAvoidingView, Platform, ActivityIndicator, StatusBar 
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import * as Speech from 'expo-speech'; 

const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY; 

export default function AI_Guide() {
  const { theme, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets(); 
  const [messages, setMessages] = useState([
    { id: '1', text: "Hello! I'm TURA. I'm ready to help you plan your Nigeria trip! 🇳🇬", sender: 'ai' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false); 
  const flatListRef = useRef();

  // Stop speech on unmount
  useEffect(() => {
    return () => { Speech.stop(); };
  }, []);

  const speakText = (text) => {
    Speech.stop(); 
    setIsSpeaking(true);
    Speech.speak(text, {
      language: 'en-NG', 
      pitch: 1.0,
      rate: 0.9, 
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const toggleSpeech = () => {
    if (isSpeaking) {
      Speech.stop();
      setIsSpeaking(false);
    } else {
      const lastAiMsg = messages.slice().reverse().find(m => m.sender === 'ai');
      if (lastAiMsg) speakText(lastAiMsg.text);
    }
  };

  const fetchAIResponse = async (userQuery) => {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `You are a helpful travel assistant for Nigeria named Tura. Keep answers short and friendly. User asks: ${userQuery}` }] }]
          })
        }
      );
      const data = await response.json();
      if (data.error) return `⚠️ Error: ${data.error.message}`;
      if (data.candidates && data.candidates[0].content) return data.candidates[0].content.parts[0].text;
      return "I couldn't think of an answer. Try again?";
    } catch (error) {
      return "Network error. Check your internet connection.";
    }
  };

  const sendMessage = async () => {
    if (!input.trim()) return;
    const userText = input;
    setMessages(prev => [...prev, { id: Date.now().toString(), text: userText, sender: 'user' }]);
    setInput('');
    setIsLoading(true);
    Speech.stop(); 

    const aiResponseText = await fetchAIResponse(userText);
    setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), text: aiResponseText, sender: 'ai' }]);
    setIsLoading(false);
    speakText(aiResponseText);
  };

  const renderMessage = ({ item }) => {
    const isUser = item.sender === 'user';
    return (
      <View style={[
        styles.msgBubble, 
        isUser 
          ? { backgroundColor: theme.colors.primary, alignSelf: 'flex-end', borderBottomRightRadius: 2 } 
          : { backgroundColor: theme.colors.cardBg, alignSelf: 'flex-start', borderBottomLeftRadius: 2 }
      ]}>
        <Text style={[styles.msgText, { color: isUser ? '#FFF' : theme.colors.text }]}>
          {item.text}
        </Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      
      {/* HEADER AREA */}
      <View style={{ paddingTop: insets.top, backgroundColor: theme.colors.cardBg }}>
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <View style={{flexDirection: 'row', alignItems: 'center', flex: 1}}>
              <View style={[styles.logoCircle, { backgroundColor: theme.colors.primary }]}>
                <Ionicons name="sparkles" size={24} color="white" />
              </View>
              <View>
                <Text style={[styles.headerTitle, { color: theme.colors.text }]}>TURA AI Guide</Text>
                <Text style={[styles.headerSubtitle, { color: theme.colors.subText }]}>Powered by Gemini 2.5</Text>
              </View>
          </View>
          <TouchableOpacity onPress={toggleSpeech} style={{padding: 8}}>
              <Ionicons name={isSpeaking ? "volume-high" : "volume-mute"} size={24} color={isSpeaking ? theme.colors.primary : theme.colors.subText} />
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"} 
        style={{ flex: 1 }}
        // offset accounts for header + status bar
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 20}
      >
        {/* MESSAGE LIST */}
        <View style={{ flex: 1 }}>
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.chatContainer}
            onContentSizeChange={() => flatListRef.current.scrollToEnd()}
            keyboardShouldPersistTaps="handled"
          />

          {isLoading && (
              <View style={{marginLeft: 20, marginBottom: 10}}>
                  <Text style={{color: theme.colors.subText, fontSize: 12}}>Tura is typing...</Text>
              </View>
          )}
        </View>

        {/* INPUT AREA - Fixed padding to lift it above the bottom bar */}
        <View style={[
            styles.inputContainer, 
            { 
                backgroundColor: theme.colors.cardBg, 
                borderTopColor: theme.colors.border,
                // Ensure it sits above the safe area bottom insets
                paddingBottom: Platform.OS === 'ios' ? insets.bottom + 10 : 15 
            }
        ]}>
          <TextInput 
            style={[styles.input, { backgroundColor: theme.colors.inputBg, color: theme.colors.text }]}
            placeholder="Type or use keyboard mic..."
            placeholderTextColor={theme.colors.subText}
            value={input}
            onChangeText={setInput}
            editable={!isLoading}
          />
          <TouchableOpacity 
            style={[styles.sendBtn, { backgroundColor: theme.colors.primary, opacity: isLoading ? 0.7 : 1 }]} 
            onPress={sendMessage} 
            disabled={isLoading}
          >
            {isLoading ? <ActivityIndicator color="white" size="small" /> : <Ionicons name="send" size={20} color="white" />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    borderBottomWidth: 1, 
  },
  logoCircle: {
    width: 40, height: 40, borderRadius: 20,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold' },
  headerSubtitle: { fontSize: 12 },
  chatContainer: { padding: 16, paddingBottom: 20 },
  msgBubble: { maxWidth: '80%', padding: 12, borderRadius: 16, marginBottom: 12 },
  msgText: { fontSize: 15, lineHeight: 22 },
  inputContainer: {
    flexDirection: 'row', padding: 12, borderTopWidth: 1,
    alignItems: 'center',
    width: '100%',
  },
  input: {
    flex: 1, borderRadius: 24, paddingHorizontal: 16,
    paddingVertical: 10, marginRight: 10, fontSize: 16, height: 45,
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: 22,
    justifyContent: 'center', alignItems: 'center',
  },
});