import * as React from 'react';
import { FlatList, Platform, Pressable, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Text } from '@/components/ui/text';

const ROW=44;
type Props={label:string;min:number;max:number;value:number|null;onChange:(value:number|null)=>void;allowUnset?:boolean;format?:(value:number)=>string;testID?:string;compact?:boolean};
/** Virtualized wheel with visible buttons and native adjustable actions. */
export function NumberWheel({label,min,max,value,onChange,allowUnset=false,format=value=>String(value),testID,compact=false}:Props) {
  const list=React.useRef<FlatList<number|null>>(null);
  const settle=React.useRef<ReturnType<typeof setTimeout>|null>(null);
  const programmatic=React.useRef(false);
  const release=React.useRef<ReturnType<typeof setTimeout>|null>(null);
  React.useEffect(()=>()=>{if(settle.current)clearTimeout(settle.current);if(release.current)clearTimeout(release.current);},[]);
  const values=React.useMemo(()=>(allowUnset?[null,...Array.from({length:max-min+1},(_,i)=>min+i)]:Array.from({length:max-min+1},(_,i)=>min+i)),[allowUnset,min,max]);
  const index=Math.max(0,values.indexOf(value));
  React.useEffect(()=>{
    if(settle.current)clearTimeout(settle.current);
    if(release.current)clearTimeout(release.current);
    programmatic.current=true;
    list.current?.scrollToOffset({offset:index*ROW,animated:false});
    release.current=setTimeout(()=>{programmatic.current=false;},250);
  },[index]);
  const selectIndex=React.useCallback((next:number)=>{
    const selected=values[Math.max(0,Math.min(values.length-1,next))];
    if(selected!==undefined && selected!==value) onChange(selected);
  },[values,value,onChange]);
  const step=React.useCallback((direction:-1|1)=>selectIndex(index+direction),[index,selectIndex]);
  const finish=(event:NativeSyntheticEvent<NativeScrollEvent>)=>selectIndex(Math.round(event.nativeEvent.contentOffset.y/ROW));
  const onKeyDown:NonNullable<React.ComponentProps<typeof View>['onKeyDown']>=event=>{const key=event.nativeEvent.key;if(key==='ArrowUp'){event.preventDefault();step(1);}else if(key==='ArrowDown'){event.preventDefault();step(-1);}};
  const displayed=value===null?'Not selected':format(value);
  return <View className="items-center gap-1" style={{width:compact?76:88}}>
    <Text className="text-muted-foreground text-center text-sm" style={{minHeight:compact?40:undefined}}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label}`} accessibilityState={{disabled:index===values.length-1}} disabled={index===values.length-1} onPress={()=>step(1)} className={compact?'border-border bg-foreground/5 h-12 w-12 items-center justify-center rounded-full border active:opacity-60':'h-10 w-12 items-center justify-center'} testID={testID?`${testID}-increase`:undefined}><Text className="text-lg">+</Text></Pressable>
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{min,max,now:value??min,text:displayed}} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value??min} aria-valuetext={displayed} accessibilityActions={[{name:'increment',label:`Increase ${label}`},{name:'decrement',label:`Decrease ${label}`}]}
      onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='increment') step(1);if(event.nativeEvent.actionName==='decrement') step(-1);}}
      focusable onKeyDown={Platform.OS==='web'?onKeyDown:undefined} className="border-border bg-foreground/5 overflow-hidden rounded-lg border" style={{height:ROW*3,width:compact?76:88}} testID={testID}>
      <FlatList aria-hidden importantForAccessibility="no-hide-descendants" ref={list} data={values} keyExtractor={item=>item===null?'unset':String(item)} getItemLayout={(_,itemIndex)=>({length:ROW,offset:ROW*itemIndex,index:itemIndex})}
        renderItem={({item})=><View style={{height:ROW}} className={`items-center justify-center ${item===value?(compact?'bg-accent':'bg-foreground/10'):''}`}><Text className={item===value?(compact?'text-primary-text text-xl font-bold':'font-bold text-lg'):'text-muted-foreground'}>{item===null?'—':format(item)}</Text></View>}
        contentContainerStyle={{paddingVertical:ROW}} showsVerticalScrollIndicator={false} snapToInterval={ROW} decelerationRate="fast" nestedScrollEnabled scrollEventThrottle={16} onScroll={Platform.OS==='web'?event=>{if(programmatic.current)return;const offset=event.nativeEvent.contentOffset.y;if(settle.current)clearTimeout(settle.current);settle.current=setTimeout(()=>selectIndex(Math.round(offset/ROW)),120);}:undefined} onScrollBeginDrag={()=>{programmatic.current=false;if(release.current)clearTimeout(release.current);}} onMomentumScrollBegin={()=>{if(settle.current)clearTimeout(settle.current);}} onMomentumScrollEnd={event=>{if(programmatic.current)return;if(settle.current)clearTimeout(settle.current);finish(event);}} onScrollEndDrag={event=>{if(programmatic.current)return;const offset=event.nativeEvent.contentOffset.y;if(settle.current)clearTimeout(settle.current);settle.current=setTimeout(()=>selectIndex(Math.round(offset/ROW)),120);}} />
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label}`} accessibilityState={{disabled:index===0}} disabled={index===0} onPress={()=>step(-1)} className={compact?'border-border bg-foreground/5 h-12 w-12 items-center justify-center rounded-full border active:opacity-60':'h-10 w-12 items-center justify-center'} testID={testID?`${testID}-decrease`:undefined}><Text className="text-lg">−</Text></Pressable>
  </View>;
}
