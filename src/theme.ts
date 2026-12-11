import type { VideoSource } from 'expo-video';
import type { ImageSourcePropType } from 'react-native';

// Alle kleuren en maten van de app staan hier. Pas je iets aan, dan verandert het overal.
export const colors = {
  background: '#0B0F1A', // hoofdachtergrond (donker marineblauw)
  surface: '#151B2B', // vlakken en invoervelden
  border: '#2A3350',
  text: '#F2F5FA',
  textMuted: '#9AA4BF',
  accent: '#2F7BFF', // hoofdkleur: blauw
  accentText: '#FFFFFF',
  danger: '#FF6B6B',
};

export const radius = { small: 8, medium: 12, round: 999 };

/**
 * Optionele achtergrondafbeelding of patroon achter alle schermen.
 * Nu: geen afbeelding, dus een effen donkere achtergrond.
 * Straks: zet je bestand in assets/images/ en vervang null door bijvoorbeeld
 *   require('../assets/images/background.jpg')
 */
export const backgroundImage: ImageSourcePropType | null = null;

/**
 * Optionele bewegende achtergrond: een korte video zonder geluid die steeds herhaalt.
 * Nu: geen video, dus niets te zien.
 * Straks: zet je bestand in assets/videos/ en vervang null door
 *   require('../assets/videos/background.mp4')
 */
export const backgroundVideo: VideoSource | null = require('../assets/videos/background.mp4');
