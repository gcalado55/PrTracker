import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) {
  if (specifier === './exercise-model') return next('./exercise-model.ts', context);
  return next(specifier, context);
} });
const { encodeExerciseCode, decodeExerciseCode } = await import('../src/features/exercises/exercise-code.ts');
const draft = { name: '  Elevação 🏋️  ', body_region: 'arms', muscle: 'biceps', equipment: 'band', kind: 'weight_reps' };
const code = encodeExerciseCode({ ...draft, id: 'secret', owner_id: 'private', history: [1] } as any);
assert.deepEqual(decodeExerciseCode(code), { ...draft, name: 'Elevação 🏋️' });
const decoded = JSON.parse(Buffer.from(code.slice(7), 'base64url').toString('utf8'));
assert.deepEqual(Object.keys(decoded), ['name', 'body_region', 'muscle', 'equipment', 'kind']);
assert.ok(!JSON.stringify(decoded).includes('secret'));
const nullable = { name: '運動', body_region: null, muscle: null, equipment: null, kind: null };
assert.deepEqual(decodeExerciseCode(encodeExerciseCode(nullable)), nullable);
const raw = (value: unknown) => 'PRTEX1.' + Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
assert.throws(() => decodeExerciseCode('PRTEX2.' + code.slice(7)));
assert.throws(() => decodeExerciseCode('PRTEX1.' + 'A'.repeat(2048)));
assert.throws(() => decodeExerciseCode('PRTEX1.A'));
assert.throws(() => decodeExerciseCode('PRTEX1.AB')); // noncanonical trailing bits
assert.throws(() => decodeExerciseCode('PRTEX1._w')); // invalid UTF-8
assert.throws(() => decodeExerciseCode('PRTEX1.wIA')); // overlong UTF-8
assert.throws(() => decodeExerciseCode(raw({ ...nullable, id: 'forbidden' })));
assert.throws(() => decodeExerciseCode('PRTEX1.' + Buffer.from('{"name":"first","name":"second","body_region":null,"muscle":null,"equipment":null,"kind":null}').toString('base64url')));
assert.throws(() => decodeExerciseCode(raw({ ...nullable, muscle: 7 })));
assert.throws(() => decodeExerciseCode(raw({ ...nullable, muscle: 'biceps' })));
assert.throws(() => decodeExerciseCode(raw(['not', 'an', 'object'])));
assert.throws(() => decodeExerciseCode(raw({ name: 'Missing fields' })));
assert.throws(() => decodeExerciseCode('PRTEX1.' + Buffer.from('x'.repeat(1025)).toString('base64url')));
console.log('Exercise code assertions passed');
