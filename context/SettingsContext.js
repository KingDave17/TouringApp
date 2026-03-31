import React, { createContext, useState, useContext } from 'react';
import * as Haptics from 'expo-haptics';

const SettingsContext = createContext();

export const SettingsProvider = ({ children }) => {
  const [isHapticsEnabled, setIsHapticsEnabled] = useState(false);
  const [isPushEnabled, setIsPushEnabled] = useState(false);
  const [isEmailEnabled, setIsEmailEnabled] = useState(false);
  const [isBiometric, setIsBiometric] = useState(false);

  // 1. Standard "Click" (For toggles, likes, navigation)
  const triggerHaptic = () => {
    if (isHapticsEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  // 2. Distinct "Success" Pattern (For Bookings/Confirmations)
  const triggerNotification = (type = 'success') => {
    if (isHapticsEnabled) {
        // This plays a "double-tap" pattern on most phones
        if (type === 'success') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else if (type === 'error') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
    }
  };

  return (
    <SettingsContext.Provider value={{ 
        isHapticsEnabled, setIsHapticsEnabled,
        triggerHaptic, 
        triggerNotification, // <--- EXPOSE THIS
        isPushEnabled, setIsPushEnabled,
        isEmailEnabled, setIsEmailEnabled,
        isBiometric, setIsBiometric
    }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);