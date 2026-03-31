import React, { createContext, useState, useContext } from 'react';

const SavedContext = createContext();

export const SavedProvider = ({ children }) => {
  const [savedItems, setSavedItems] = useState([]);

  // Toggle Like: If it exists, remove it. If not, add it.
  const toggleSaved = (item) => {
    setSavedItems((prevItems) => {
      const isAlreadySaved = prevItems.some((i) => i.id === item.id);
      if (isAlreadySaved) {
        return prevItems.filter((i) => i.id !== item.id); // Remove
      } else {
        return [...prevItems, item]; // Add
      }
    });
  };

  const isSaved = (id) => {
    return savedItems.some((item) => item.id === id);
  };

  return (
    <SavedContext.Provider value={{ savedItems, toggleSaved, isSaved }}>
      {children}
    </SavedContext.Provider>
  );
};

export const useSaved = () => useContext(SavedContext);