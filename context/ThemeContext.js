import React, { createContext, useState, useContext } from 'react';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);

  const toggleTheme = () => {
    setIsDarkMode(prev => !prev);
  };

  const theme = {
    dark: isDarkMode,
    colors: isDarkMode ? {
      background: '#111827', cardBg: '#1F2937', text: '#F9FAFB', subText: '#9CA3AF',
      primary: '#00BFA6', secondary: '#FF7043', border: '#374151', inputBg: '#374151',
      danger: '#EF4444', success: '#10B981', blue: '#60A5FA'
    } : {
      background: '#F5F7FA', cardBg: '#FFFFFF', text: '#1F2937', subText: '#6B7280',
      primary: '#00BFA6', secondary: '#FF7043', border: '#E5E7EB', inputBg: '#F3F4F6',
      danger: '#EF4444', success: '#059669', blue: '#3B82F6'
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, isDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);