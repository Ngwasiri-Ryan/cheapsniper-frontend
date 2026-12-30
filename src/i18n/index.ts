import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';

// Every visible string goes through this file, so that French can be added (FR-905).
void i18n.use(initReactI18next).init({
  lng: 'en',
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false },
  resources: { en: { translation: en } }
});

export default i18n;
