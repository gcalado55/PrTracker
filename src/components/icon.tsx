import { ShareNetworkIcon } from 'phosphor-react-native/src/icons/ShareNetwork';
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { StarIcon } from 'phosphor-react-native/src/icons/Star';
import type { IconProps as PhosphorIconProps, IconWeight } from 'phosphor-react-native';
import * as React from 'react';
import { ArrowsDownUpIcon } from 'phosphor-react-native/src/icons/ArrowsDownUp';
import { BarbellIcon } from 'phosphor-react-native/src/icons/Barbell';
import { CalendarBlankIcon } from 'phosphor-react-native/src/icons/CalendarBlank';
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { ChartLineUpIcon } from 'phosphor-react-native/src/icons/ChartLineUp';
import { CheckIcon } from 'phosphor-react-native/src/icons/Check';
import { ClipboardIcon } from 'phosphor-react-native/src/icons/Clipboard';
import { ClockCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ClockCounterClockwise';
import { CloudArrowUpIcon } from 'phosphor-react-native/src/icons/CloudArrowUp';
import { CloudCheckIcon } from 'phosphor-react-native/src/icons/CloudCheck';
import { CloudSlashIcon } from 'phosphor-react-native/src/icons/CloudSlash';
import { FlameIcon } from 'phosphor-react-native/src/icons/Flame';
import { DownloadSimpleIcon } from 'phosphor-react-native/src/icons/DownloadSimple';
import { HourglassMediumIcon } from 'phosphor-react-native/src/icons/HourglassMedium';
import { ListBulletsIcon } from 'phosphor-react-native/src/icons/ListBullets';
import { PaperPlaneTiltIcon } from 'phosphor-react-native/src/icons/PaperPlaneTilt';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { PauseIcon } from 'phosphor-react-native/src/icons/Pause';
import { PlayIcon } from 'phosphor-react-native/src/icons/Play';
import { ScalesIcon } from 'phosphor-react-native/src/icons/Scales';
import { SlidersHorizontalIcon } from 'phosphor-react-native/src/icons/SlidersHorizontal';
import { SunIcon } from 'phosphor-react-native/src/icons/Sun';
import { TimerIcon } from 'phosphor-react-native/src/icons/Timer';
import { TargetIcon } from 'phosphor-react-native/src/icons/Target';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { TrophyIcon } from 'phosphor-react-native/src/icons/Trophy';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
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
  today: CalendarBlankIcon,
  plans: ClipboardIcon,
  history: ClockCounterClockwiseIcon,
  exercises: BarbellIcon,
  favorite: StarIcon,
  edit: PencilSimpleIcon,
  share: ShareNetworkIcon,
  import: DownloadSimpleIcon,
  filters: SlidersHorizontalIcon,
  progress: ChartLineUpIcon,
  profile: UserIcon,
  timer: TimerIcon,
  weight: ScalesIcon,
  pr: TrophyIcon,
  add: PlusIcon,
  reorder: ArrowsDownUpIcon,
  play: PlayIcon,
  pause: PauseIcon,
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
  appearance: SunIcon,
  offline: WifiSlashIcon,
  synced: CloudCheckIcon,
  syncing: CloudArrowUpIcon,
  'sync-off': CloudSlashIcon,
} as const;

export type IconName = keyof typeof ICONS;

/** Theme color tokens an icon can use (from src/global.css). */
/** 'primary' is the lime fill colour: on white it is too pale for an icon, so use 'primary-text' for lime icons. */
export type IconColor = 'foreground' | 'muted-foreground' | 'primary' | 'primary-text' | 'primary-foreground' | 'pr' | 'destructive' | 'destructive-foreground';

/** Buttons supply their foreground token to icons without an explicit color. */
export const IconColorContext = React.createContext<IconColor>('foreground');

export type IconProps = Omit<PhosphorIconProps, 'color' | 'weight'> & {
  name: IconName;
  /** Theme token; defaults to foreground. */
  color?: IconColor;
  /** Use heavier weights for compact navigation and fill for selected tabs. */
  weight?: IconWeight;
};

export function Icon({ name, color, weight = 'regular', size = 24, ...rest }: IconProps) {
  const contextColor = React.useContext(IconColorContext);
  const Component = ICONS[name];
  const resolved = useCSSVariable(`--color-${color ?? contextColor}`);
  return <Component size={size} weight={weight} color={typeof resolved === 'string' ? resolved : undefined} {...rest} />;
}
