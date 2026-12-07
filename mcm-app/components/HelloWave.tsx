import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/ThemedText';
import { durations, motionEasings } from '@/constants/animations';

export function HelloWave() {
  const rotationAnimation = useSharedValue(0);

  useEffect(() => {
    rotationAnimation.set(
      withRepeat(
        withSequence(
          withTiming(25, {
            duration: durations.quick,
            easing: motionEasings.inOut,
          }),
          withTiming(0, {
            duration: durations.quick,
            easing: motionEasings.inOut,
          }),
        ),
        2, // Run the animation 2 times (300ms each = 600ms total)
      ),
    );
  }, [rotationAnimation]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotationAnimation.get()}deg` }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <ThemedText style={styles.text}>🌐</ThemedText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  text: {
    fontSize: 30,
    lineHeight: 32,
    marginTop: -6,
  },
});
