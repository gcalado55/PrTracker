import * as React from 'react';
import { ScrollView } from 'react-native';

import { AlertDialogContent } from '@/components/ui/alert-dialog';

/** A dialog that scrolls when its form doesn't fit: large text, a small phone, or the keyboard being open. */
export function FormDialogContent({ children }: { children: React.ReactNode }) {
  return (
    <AlertDialogContent className="max-h-full w-[340px] max-w-full">
      {/* Reaches the dialog's sides, so button shadows aren't cut off. */}
      <ScrollView
        className="-mx-6 shrink grow-0"
        contentContainerClassName="gap-4 px-6"
        keyboardShouldPersistTaps="handled"
        alwaysBounceVertical={false}>
        {children}
      </ScrollView>
    </AlertDialogContent>
  );
}
