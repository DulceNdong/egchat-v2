import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { clampMediaIndex, mediaSwipe } from '../utils/mediaNavigation';

interface Props {
  index: number;
  count: number;
  zoomable: boolean;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onTap?: () => void;
  renderPage: (index: number, active: boolean) => React.ReactNode;
}

export function MediaPager({ index, count, zoomable, onIndexChange, onClose, onTap, renderPage }: Props) {
  const { width, height } = useWindowDimensions();
  const x = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const position = useRef({ x: 0, y: 0, scale: 1, startX: 0, startY: 0, startScale: 1 });
  const axis = useRef<'x' | 'y' | null>(null);
  const locked = useRef(false);
  const pinching = useRef(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => sub.remove();
  }, []);

  const reset = () => {
    x.stopAnimation(); y.stopAnimation(); scale.stopAnimation();
    x.setValue(0); y.setValue(0); scale.setValue(1);
    position.current = { x: 0, y: 0, scale: 1, startX: 0, startY: 0, startScale: 1 };
    axis.current = null; locked.current = false; pinching.current = false;
  };
  useEffect(() => { reset(); }, [index, width, height]);
  useEffect(() => () => { x.stopAnimation(); y.stopAnimation(); scale.stopAnimation(); }, [x, y, scale]);

  const settle = () => {
    Animated.parallel([
      Animated.timing(x, { toValue: 0, duration: reducedMotion ? 0 : 180, useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: reducedMotion ? 0 : 180, useNativeDriver: true }),
    ]).start(() => { locked.current = false; });
  };

  const pan = Gesture.Pan().minDistance(10).maxPointers(1).runOnJS(true)
    .onStart(() => {
      axis.current = null;
      position.current.startX = position.current.x;
      position.current.startY = position.current.y;
    })
    .onUpdate(e => {
      if (locked.current || pinching.current) return;
      const p = position.current;
      if (p.scale > 1.05) {
        p.x = Math.max(-width * (p.scale - 1) / 2, Math.min(width * (p.scale - 1) / 2, p.startX + e.translationX));
        p.y = Math.max(-height * (p.scale - 1) / 2, Math.min(height * (p.scale - 1) / 2, p.startY + e.translationY));
        x.setValue(p.x); y.setValue(p.y);
        return;
      }
      if (!axis.current) {
        if (Math.abs(e.translationX) < 0.5 && Math.abs(e.translationY) < 0.5) return;
        axis.current = Math.abs(e.translationX) > Math.abs(e.translationY) * 1.2 ? 'x' : 'y';
      }
      if (axis.current === 'x') {
        const edge = (index === 0 && e.translationX > 0) || (index === count - 1 && e.translationX < 0);
        x.setValue(e.translationX * (edge ? 0.22 : 1));
      } else y.setValue(e.translationY);
    })
    .onEnd(e => {
      if (locked.current || pinching.current || position.current.scale > 1.05) return;
      const action = mediaSwipe(axis.current === 'y' ? 0 : e.translationX, axis.current === 'x' ? 0 : e.translationY, e.velocityX, e.velocityY, width);
      if (action === 'close') {
        locked.current = true;
        Animated.timing(y, { toValue: e.translationY < 0 ? -height : height, duration: reducedMotion ? 0 : 180, useNativeDriver: true })
          .start(({ finished }) => { if (finished) onClose(); });
      } else if (action === 'next' || action === 'previous') {
        const target = clampMediaIndex(index + (action === 'next' ? 1 : -1), count);
        locked.current = true;
        if (target === index) { settle(); return; }
        Animated.timing(x, { toValue: target > index ? -width : width, duration: reducedMotion ? 0 : 180, useNativeDriver: true })
          .start(({ finished }) => { if (finished) onIndexChange(target); });
      } else settle();
    })
    .onFinalize(() => {
      if (!locked.current && position.current.scale <= 1.05 && !pinching.current) settle();
    });

  const pinch = Gesture.Pinch().enabled(zoomable).runOnJS(true)
    .onStart(() => { pinching.current = true; position.current.startScale = position.current.scale; })
    .onUpdate(e => {
      const p = position.current;
      p.scale = Math.max(1, Math.min(4, p.startScale * e.scale));
      scale.setValue(p.scale);
      p.x = Math.max(-width * (p.scale - 1) / 2, Math.min(width * (p.scale - 1) / 2, p.x));
      p.y = Math.max(-height * (p.scale - 1) / 2, Math.min(height * (p.scale - 1) / 2, p.y));
      x.setValue(p.x); y.setValue(p.y);
    })
    .onFinalize(() => { pinching.current = false; if (position.current.scale <= 1.05) reset(); });

  const doubleTap = Gesture.Tap().numberOfTaps(2).maxDuration(250).enabled(zoomable).runOnJS(true)
    .onEnd((_e, success) => {
      if (!success || locked.current) return;
      if (position.current.scale > 1.05) reset();
      else { position.current.scale = 2; scale.setValue(2); }
    });
  const tap = Gesture.Tap().maxDuration(250).runOnJS(true).onEnd((_e, success) => { if (success && !locked.current) onTap?.(); });

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, pinch, Gesture.Exclusive(doubleTap, tap))}>
      <View style={styles.viewport} testID="media-pager">
        <Animated.View style={{ width, height, transform: [{ translateX: x }, { translateY: y }] }}>
          {[index - 1, index, index + 1].filter(i => i >= 0 && i < count).map(i => (
            <Animated.View key={i} style={{ position: 'absolute', left: (i - index) * width, width, height, transform: [{ scale: i === index ? scale : 1 }] }}>
              {renderPage(i, i === index)}
            </Animated.View>
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ viewport: { flex: 1, overflow: 'hidden' } });
