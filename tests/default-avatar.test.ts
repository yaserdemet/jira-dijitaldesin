import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultAvatarId } from '../src/lib/default-avatar';

test('Yaser ve Harun 4. avatarı alır (ad biçiminden bağımsız)', () => {
  for (const name of ['yaser.dijitaldesin', 'Yaser Kaya', 'YASER', 'Harun', 'harun öztürk', 'Harun.Demir', 'harunates.co']) {
    assert.equal(defaultAvatarId({ id: 'x-' + name, name }), '4', name);
  }
});

test('diğer herkes 4. dışındaki avatarlardan birini alır ve seçim sabittir', () => {
  const people = ['Elif Atlı', 'Rabia Turhan', 'Melike', 'Ayşe', 'Zeynep', 'Selin', 'Deniz', 'Yasemin'];
  const seen = new Set<string>();
  people.forEach((name, i) => {
    const user = { id: `00000000-0000-4000-8000-00000000000${i}`, name };
    const id = defaultAvatarId(user);
    assert.notEqual(id, '4', name);
    assert.ok(['1', '2', '3', '5', '6', '7'].includes(id), name);
    assert.equal(defaultAvatarId(user), id, 'aynı kişi her seferinde aynı avatarı alır');
    seen.add(id);
  });
  assert.ok(seen.size > 1, 'hepsi aynı avatara düşmemeli');
});

test('adı Yaser ile başlayan ama başka bir ad olan kişi (Yasemin) erkek avatarı almaz', () => {
  assert.notEqual(defaultAvatarId({ id: 'a', name: 'Yasemin' }), '4');
});

test('ekipteki kızların her biri farklı bir avatar alır', () => {
  const team = ['Efşan', 'Elif Atlı', 'İkbal', 'Melike', 'nisa.dijitaldesin', 'Rabia Turhan'];
  const ids = team.map((name, i) => defaultAvatarId({ id: 'kimlik-' + i, name }));
  assert.equal(new Set(ids).size, team.length, ids.join(','));
  assert.ok(ids.every(id => id !== '4'));
});
