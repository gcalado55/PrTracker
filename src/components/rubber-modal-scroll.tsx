import * as React from 'react';
import { Platform, View, type ScrollViewProps } from 'react-native';
import { GestureDetector, type GestureType } from 'react-native-gesture-handler';
import Animated, { useAnimatedRef, useScrollOffset } from 'react-native-reanimated';
import { useRubberBand } from './use-rubber-band';

/** Independent modal scroll surface using the same boundary feedback as Screen. */
export function RubberModalScroll({children,style,...props}:ScrollViewProps) {
  const ref=useAnimatedRef<Animated.ScrollView>();
  const offset=useScrollOffset(ref);
  const rubber=useRubberBand(ref,offset);
  const android=Platform.OS==='android' && !rubber.reduced;
  return <OptionalGesture enabled={android} gesture={rubber.gestures.pan}>
    <View collapsable={false} style={{flexShrink:1,overflow:'hidden'}} {...rubber.touchProps}>
      <OptionalGesture enabled={android} gesture={rubber.gestures.native}>
        <Animated.ScrollView {...props} ref={ref} style={style} showsVerticalScrollIndicator={false} bounces={!rubber.reduced} overScrollMode="never" scrollEventThrottle={16}
          onLayout={event=>{rubber.setViewHeight(event.nativeEvent.layout.height);props.onLayout?.(event);}}
          onContentSizeChange={(width,height)=>{rubber.setContentHeight(height);props.onContentSizeChange?.(width,height);}}>
          <Animated.View style={rubber.style}>{children}</Animated.View>
        </Animated.ScrollView>
      </OptionalGesture>
    </View>
  </OptionalGesture>;
}
function OptionalGesture({enabled,gesture,children}:{enabled:boolean;gesture:GestureType;children:React.ReactElement}) {
  return enabled?<GestureDetector gesture={gesture}>{children}</GestureDetector>:children;
}
