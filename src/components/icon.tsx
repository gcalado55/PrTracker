import type { IconProps as PhosphorIconProps, IconWeight } from 'phosphor-react-native';
import { BarbellIcon } from 'phosphor-react-native/src/icons/Barbell';
import { CalendarBlankIcon } from 'phosphor-react-native/src/icons/CalendarBlank';
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { ChartLineUpIcon } from 'phosphor-react-native/src/icons/ChartLineUp';
import { CheckIcon } from 'phosphor-react-native/src/icons/Check';
import { ClipboardTextIcon } from 'phosphor-react-native/src/icons/ClipboardText';
import { FlameIcon } from 'phosphor-react-native/src/icons/Flame';
import { HourglassMediumIcon } from 'phosphor-react-native/src/icons/HourglassMedium';
import { TargetIcon } from 'phosphor-react-native/src/icons/Target';
import { ClockCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ClockCounterClockwise';
import { CloudArrowUpIcon } from 'phosphor-react-native/src/icons/CloudArrowUp';
import { CloudCheckIcon } from 'phosphor-react-native/src/icons/CloudCheck';
import { CloudSlashIcon } from 'phosphor-react-native/src/icons/CloudSlash';
import { ListBulletsIcon } from 'phosphor-react-native/src/icons/ListBullets';
import { PaperPlaneTiltIcon } from 'phosphor-react-native/src/icons/PaperPlaneTilt';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { ScalesIcon } from 'phosphor-react-native/src/icons/Scales';
import { TimerIcon } from 'phosphor-react-native/src/icons/Timer';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { TrophyIcon } from 'phosphor-react-native/src/icons/Trophy';
import { UserCircleIcon } from 'phosphor-react-native/src/icons/UserCircle';
import { UserCircleDashedIcon } from 'phosphor-react-native/src/icons/UserCircleDashed';
import { UsersIcon } from 'phosphor-react-native/src/icons/Users';
import { WifiSlashIcon } from 'phosphor-react-native/src/icons/WifiSlash';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { useCSSVariable } from 'uniwind';

/**
 * Every icon in the app goes through this map, so the icon set can be
 * swapped in one place. Keys are what the icon MEANS in PrTracker.
 * Imported per icon (not from the package index) to keep the bundle small.
 */
export const ICONS = {
  today: BarbellIcon,
  plans: ClipboardTextIcon,
  history: ClockCounterClockwiseIcon,
  progress: ChartLineUpIcon,
  profile: UserCircleIcon,
  timer: TimerIcon,
  weight: ScalesIcon,
  pr: TrophyIcon,
  add: PlusIcon,
  done: CheckIcon,
  back: CaretLeftIcon,
  next: CaretRightIcon,
  close: XIcon,
  send: PaperPlaneTiltIcon,
  clients: UsersIcon,
  guest: UserCircleDashedIcon,
  delete: TrashIcon,
  list: ListBulletsIcon,
  calendar: CalendarBlankIcon,
  goal: TargetIcon,
  streak: FlameIcon,
  pending: HourglassMediumIcon,
  offline: WifiSlashIcon,
  synced: CloudCheckIcon,
  syncing: CloudArrowUpIcon,
  'sync-off': CloudSlashIcon,
} as const;

export type IconName = keyof typeof ICONS;

/** Theme color tokens an icon can use (from src/global.css). */
/** 'primary' is the lime fill colour: on white it is too pale for an icon, so use 'primary-text' for lime icons. */
type IconColor = 'foreground' | 'muted-foreground' | 'primary' | 'primary-text' | 'primary-foreground' | 'pr' | 'destructive';

export type IconProps = Omit<PhosphorIconProps, 'color' | 'weight'> & {
  name: IconName;
  /** Theme token; defaults to foreground. */
  color?: IconColor;
  /** 'regular' for idle, 'fill' for active/selected. */
  weight?: IconWeight;
};

export function Icon({ name, color = 'foreground', weight = 'regular', size = 24, ...rest }: IconProps) {
  const Component = ICONS[name];
  const resolved = useCSSVariable(`--color-${color}`);
  return <Component size={size} weight={weight} color={typeof resolved === 'string' ? resolved : undefined} {...rest} />;
}
