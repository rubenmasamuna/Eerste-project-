import { ImageBackground, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { backgroundImage, colors } from '@/theme';

type Props = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

// Basis van elk scherm: donkere achtergrond (met optioneel patroon) en veilige randen.
export function Screen({ children, style }: Props) {
  const content = <SafeAreaView style={[styles.safe, style]}>{children}</SafeAreaView>;

  if (backgroundImage) {
    return (
      <ImageBackground source={backgroundImage} resizeMode="cover" style={styles.root}>
        {content}
      </ImageBackground>
    );
  }
  return <View style={styles.root}>{content}</View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  safe: { flex: 1 },
});
