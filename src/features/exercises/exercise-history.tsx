import * as React from 'react';
import { View } from 'react-native';
import { powersync } from '@/db/database';
import { Text } from '@/components/ui/text';
import { MotionSection } from './exercise-motion';

type Session = { day: string; weight:number; reps:number; seconds:number; metres:number; maxWeight:number; maxReps:number; maxSeconds:number; maxMetres:number };

export function ExerciseHistory({id, owner}: {id:string; owner:string|null}) {
  const [sessions, setSessions] = React.useState<Session[]>([]);
  const [message, setMessage] = React.useState('Loading history...');
  React.useEffect(() => {
    let live = true;
    powersync.getAll<Session>(`WITH sessions AS (
      SELECT workout_id, MAX(completed_at) AS day,
        MAX(COALESCE(weight_kg, 0)) AS weight, MAX(COALESCE(reps, 0)) AS reps,
        MAX(COALESCE(duration_seconds, 0)) AS seconds, MAX(COALESCE(distance_m, 0)) AS metres
      FROM workout_sets WHERE exercise_id = ? AND user_id = ? AND completed_at IS NOT NULL
        AND COALESCE(is_warmup, 0) = 0 GROUP BY workout_id
    ) SELECT *, MAX(weight) OVER () AS maxWeight, MAX(reps) OVER () AS maxReps,
      MAX(seconds) OVER () AS maxSeconds, MAX(metres) OVER () AS maxMetres
      FROM sessions ORDER BY day DESC LIMIT 10`, [id, owner]).then(data => {
      if (!live) return;
      setSessions(data.reverse());
      setMessage('Complete a working set to see your history here.');
    }).catch(() => { if (live) setMessage('Could not load workout history.'); });
    return () => { live = false; };
  }, [id,owner]);
  const last = sessions.at(-1);
  const [metric, record, unit] = last?.maxWeight ? ['weight',last.maxWeight,'kg'] as const :
    last?.maxMetres ? ['metres',last.maxMetres,'m'] as const :
    last?.maxSeconds ? ['seconds',last.maxSeconds,'s'] as const : ['reps',last?.maxReps ?? 0,'reps'] as const;
  return <MotionSection>
    <Text className="text-lg font-semibold">History</Text>
    {!last ? <Text className="text-muted-foreground">{message}</Text> : <>
      <Text>Personal best {record} {unit}</Text>
      <View className="h-20 flex-row items-end gap-2">
        {sessions.map((row,index) => <View key={index} accessible accessibilityLabel={row.day.slice(0,10)+' '+row[metric]+' '+unit}
          className="bg-primary flex-1 rounded-sm" style={{height: 76*row[metric]/Math.max(record,1),maxWidth:32}}/>)}
      </View>
      {sessions.slice(-3).reverse().map((row,index) => <View key={index} className="flex-row justify-between">
        <Text className="text-muted-foreground">{row.day.slice(0,10)}</Text><Text>{row[metric]} {unit}</Text>
      </View>)}
    </>}
  </MotionSection>;
}
