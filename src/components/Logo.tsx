import { Image, useWindowDimensions } from 'react-native';

const RATIO = 1000 / 528; // breedte / hoogte van assets/images/logo.png

type Props = {
  /** Breedte als deel van de schermbreedte (0.3 = 30%). */
  fraction: number;
};

// Het Apex Society-logo. Breedte en hoogte staan vast (in pixels), zodat het nooit wordt afgesneden.
export function Logo({ fraction }: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const width = Math.round(screenWidth * fraction);
  const height = Math.round(width / RATIO);
  return (
    <Image
      source={require('../../assets/images/logo.png')}
      style={{ width, height, resizeMode: 'contain' }}
    />
  );
}
