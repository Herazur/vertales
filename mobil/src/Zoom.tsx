import React, { useMemo } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
function limit(value: number, side: number, scale: number) {
  'worklet';
  const edge = (side * (scale - 1)) / 2;
  return Math.min(edge, Math.max(-edge, value));
}
export function Zoom({
  width,
  height,
  children,
  zoomed,
  change,
}: {
  width: number;
  height: number;
  children: React.ReactNode;
  zoomed: boolean;
  change: (active: boolean) => void;
}) {
  const scale = useSharedValue(1),
    x = useSharedValue(0),
    y = useSharedValue(0);
  const base = useSharedValue({ old: 1, ox: 0, oy: 0 });
  const gesture = useMemo(() => {
    const begin = () => base.set({ old: scale.get(), ox: x.get(), oy: y.get() });
    const update = (n: number, a: number, b: number) => {
      const { old, ox, oy } = base.get();
      const z = Math.min(4, Math.max(1, n));
      scale.set(z);
      x.set(limit(ox + (a - width / 2 - ox) * (1 - z / old), width, z));
      y.set(limit(oy + (b - height / 2 - oy) * (1 - z / old), height, z));
    };
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onStart(begin)
      .onUpdate((e) => update(base.get().old * e.scale, e.focalX, e.focalY))
      .onFinalize(() => change(scale.get() > 1));
    const tap = Gesture.Tap()
      .numberOfTaps(2)
      .maxDelay(280)
      .runOnJS(true)
      .onEnd((e, ok) => {
        if (ok) {
          begin();
          update(base.get().old > 1 ? 1 : 2.5, e.x, e.y);
          change(scale.get() > 1);
        }
      });
    const drag = Gesture.Pan()
      .enabled(zoomed)
      .maxPointers(1)
      .runOnJS(true)
      .onStart(begin)
      .onUpdate((e) => {
        const { ox, oy } = base.get();
        x.set(limit(ox + e.translationX, width, scale.get()));
        y.set(limit(oy + e.translationY, height, scale.get()));
      });
    return Gesture.Race(tap, pinch, drag);
  }, [width, height, zoomed, change, x, y, scale, base]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={{ width, height, overflow: 'hidden' }}>
        <Animated.View style={[{ width, height }, style]}>{children}</Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}
