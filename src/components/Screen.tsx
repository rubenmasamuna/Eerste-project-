import { useVideoPlayer, VideoView, type VideoSource } from 'expo-video';
import { ImageBackground, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { backgroundImage, backgroundVideo, colors } from '@/theme';

type Props = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Toon de bewegende achtergrond (als die is ingesteld). Zet uit op schermen met veel tekst of invoer. */
  animated?: boolean;
};

// Korte video die stil en eindeloos herhaalt, met een donkere laag erover zodat tekst leesbaar blijft.
function LoopingVideo({ source }: { source: VideoSource }) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        allowsPictureInPicture={false}
        surfaceType="textureView"
        pointerEvents="none"
      />
      <View style={[StyleSheet.absoluteFill, styles.overlay]} pointerEvents="none" />
    </>
  );
}

// Basis van elk scherm: donkere achtergrond (met optioneel patroon of video) en veilige randen.
export function Screen({ children, style, animated }: Props) {
  const content = <SafeAreaView style={[styles.safe, style]}>{children}</SafeAreaView>;

  if (animated && backgroundVideo) {
    return (
      <View style={styles.root}>
        <LoopingVideo source={backgroundVideo} />
        {content}
      </View>
    );
  }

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
  overlay: { backgroundColor: 'rgba(11, 15, 26, 0.65)' },
});
