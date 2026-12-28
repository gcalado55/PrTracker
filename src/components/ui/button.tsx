import { ON_GLASS_BORDER, ON_GLASS_FILL, useOnGlass } from '@/components/glass/on-glass';
import { IconColorContext, type IconColor } from '@/components/icon';
import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { Platform, Pressable } from 'react-native';

const buttonVariants = cva(
  cn(
    'group shrink-0 flex-row items-center justify-center gap-2 rounded-lg shadow-none',
    Platform.select({
      web: "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive whitespace-nowrap outline-none focus-visible:ring-[3px] disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
    })
  ),
  {
    variants: {
      variant: {
        default: 'bg-primary active:bg-primary/90 shadow-sm shadow-black/5',
        destructive: cn(
          'bg-destructive active:bg-destructive/90 dark:bg-destructive/60 shadow-sm shadow-black/5',
          Platform.select({
            web: 'focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
          })
        ),
        'destructive-outline': cn(
          'border border-destructive/30 bg-transparent active:bg-destructive/15 dark:active:bg-destructive/15',
          Platform.select({
            web: 'focus-visible:border-destructive focus-visible:ring-destructive/30 dark:focus-visible:ring-destructive/40',
          })
        ),
        outline: 'border-border bg-background active:bg-muted dark:bg-input/30 dark:border-input dark:active:bg-input/50 border shadow-sm shadow-black/5',
        secondary: 'bg-secondary active:bg-secondary/80 shadow-sm shadow-black/5',
        ghost: 'active:bg-muted dark:active:bg-muted/70',
        link: '',
      },
      size: {
        default: cn('min-h-12 px-4 py-2', Platform.select({ web: 'has-[>svg]:px-3' })),
        sm: cn('min-h-10 gap-1.5 px-3', Platform.select({ web: 'has-[>svg]:px-2.5' })),
        lg: 'min-h-14 px-6',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const buttonTextVariants = cva(
  cn(
    'text-foreground text-sm font-medium',
    Platform.select({ web: 'pointer-events-none transition-colors' })
  ),
  {
    variants: {
      variant: {
        default: 'text-primary-foreground',
        destructive: 'text-destructive-foreground',
        'destructive-outline': 'text-destructive',
        outline: '',
        secondary: 'text-secondary-foreground',
        ghost: '',
        link: cn(
          'text-primary-text group-active:underline',
          Platform.select({ web: 'underline-offset-4 underline' })
        ),
      },
      size: {
        default: '',
        sm: '',
        lg: '',
        icon: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

type ButtonProps = React.ComponentProps<typeof Pressable> &
  React.RefAttributes<typeof Pressable> &
  VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, ...props }: ButtonProps) {
  // On a glass card, solid-filled buttons go translucent so the glass shows through.
  const onGlass = useOnGlass();
  const glassFill =
    onGlass && variant === 'outline'
      ? cn(ON_GLASS_FILL, ON_GLASS_BORDER)
      : onGlass && variant === 'secondary'
        ? ON_GLASS_FILL
        : undefined;
  const iconColor: IconColor = variant === 'destructive' ? 'destructive-foreground'
    : variant === 'destructive-outline' ? 'destructive'
      : variant === 'link' ? 'primary-text'
        : !variant || variant === 'default' ? 'primary-foreground' : 'foreground';
  return (
    <IconColorContext.Provider value={iconColor}>
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <Pressable
        className={cn(props.disabled && 'opacity-50', buttonVariants({ variant, size }), glassFill, className)}
        role="button"
        // Android would fade the label and the fill separately, leaving the label paler than on iOS.
        needsOffscreenAlphaCompositing={!!props.disabled}
        {...props}
      />
    </TextClassContext.Provider>
    </IconColorContext.Provider>
  );
}

export { Button, buttonTextVariants, buttonVariants };
export type { ButtonProps };
