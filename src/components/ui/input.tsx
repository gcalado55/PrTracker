import { cn } from '@/lib/utils';
import { Platform, TextInput } from 'react-native';
import { useCSSVariable } from 'uniwind';

function Input({
  className,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  // Pass the placeholder color as a plain value: it works the same on iOS,
  // Android and web (react-native-web's own placeholder rule overrides
  // Tailwind's `placeholder:` class when no color is given).
  const placeholderColor = useCSSVariable('--color-muted-foreground');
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
        className
      )}
      {...props}
    />
  );
}

export { Input };
