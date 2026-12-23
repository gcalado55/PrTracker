import { ON_GLASS_BORDER, ON_GLASS_FILL, useOnGlass } from '@/components/glass/on-glass';
import { cn } from '@/lib/utils';
import { Platform, TextInput, type TextStyle } from 'react-native';
import { useCSSVariable } from 'uniwind';

/**
 * A single-line input centres its text by leaving the line height out. iOS draws
 * a TextInput's text at the bottom of a line taller than the font (`text-lg` sets
 * 28 px for 18 px text), so the value and the placeholder sat low. Android also
 * drops the font's extra top padding and centres the text in the box.
 */
const SINGLE_LINE = Platform.select<TextStyle>({
  ios: { lineHeight: undefined },
  android: { lineHeight: undefined, paddingVertical: 0, includeFontPadding: false, textAlignVertical: 'center' },
  default: {},
});

function Input({
  className,
  style,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  // Pass the placeholder color as a plain value: it works the same on iOS,
  // Android and web (react-native-web's own placeholder rule overrides
  // Tailwind's `placeholder:` class when no color is given).
  const placeholderColor = useCSSVariable('--color-muted-foreground');
  // On a glass card the input goes translucent so the glass shows through.
  const onGlass = useOnGlass();
  return (
    <TextInput
      placeholderTextColor={typeof placeholderColor === 'string' ? placeholderColor : undefined}
      className={cn(
        'dark:bg-input/30 border-input bg-background text-foreground font-sans flex h-10 w-full min-w-0 flex-row items-center rounded-md border px-3 py-1 text-base leading-5 shadow-sm shadow-black/5 sm:h-9',
        props.editable === false &&
          cn(
            'opacity-50',
            Platform.select({ web: 'disabled:pointer-events-none disabled:cursor-not-allowed' })
          ),
        Platform.select({
          web: cn(
            'selection:bg-primary selection:text-primary-foreground outline-none transition-[color,box-shadow] md:text-sm',
            'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
            'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive'
          ),
        }),
        onGlass && cn(ON_GLASS_FILL, ON_GLASS_BORDER),
        className
      )}
      style={[style, !props.multiline && SINGLE_LINE]}
      {...props}
    />
  );
}

export { Input };
