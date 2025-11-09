/**
 * Utility functions for theme management
 */

/**
 * Apply theme to the entire document
 * @param {string} theme - The theme to apply ('light' or 'dark')
 */
export const applyTheme = (theme) => {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  console.log(`Theme applied: ${theme}`);
};

/**
 * Get current theme from local storage or default to 'light'
 * @returns {string} The current theme
 */
export const getCurrentTheme = () => {
  const savedTheme = localStorage.getItem('theme');
  return savedTheme || 'light';
};

/**
 * Toggle between light and dark themes
 * @param {string} currentTheme - The current theme
 * @returns {string} The new theme
 */
export const toggleTheme = (currentTheme) => {
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  applyTheme(newTheme);
  return newTheme;
};