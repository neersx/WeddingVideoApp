import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {resolveWeddingStyle} from './styles';
import {resolveDreamWeddsDetails} from './types';
import {defaultProps, namedPhotoSlides} from '../types';

const style = (weddingCulture: string, weddingTradition = '', videoStyle = '') =>
  resolveWeddingStyle({fields: {weddingCulture, weddingTradition, videoStyle}}).id;

test('resolves culture and tradition with tradition taking precedence', () => {
  assert.equal(style('Indian', 'Hindu'), 'indian-royal');
  assert.equal(style('English', 'Christian'), 'english-garden');
  assert.equal(style('Indian', 'Christian'), 'english-garden');
  assert.equal(style('Indian', 'Muslim'), 'emerald-arches');
  assert.equal(style('Indian', 'Buddhist'), 'lotus-serenity');
  assert.equal(style('Indian', 'Interfaith'), 'neutral-romance');
});
test('handles aliases, whitespace and denomination labels', () => {
  assert.equal(style(' BRITISH '), 'english-garden');
  assert.equal(style('English Christian'), 'english-garden');
  assert.equal(style('Indian', 'Tamil Hindu'), 'indian-royal');
  assert.equal(style('Indian', 'Roman Catholic'), 'english-garden');
});
test('explicit presets override metadata and invalid presets fall back safely', () => {
  assert.equal(style('Indian', 'Hindu', 'forest-gold'), 'forest-gold');
  assert.equal(style('English', 'Christian', 'invalid'), 'english-garden');
  assert.equal(style('unknown', 'unknown'), 'neutral-romance');
  assert.equal(style('', ''), 'neutral-romance');
  assert.equal(style('__proto__', 'constructor', 'toString'), 'neutral-romance');
});
test('normalized payloads preserve tradition and explicit flat fields override nested values', () => {
  const dreamwedds = {culture:'indian', tradition:'Christian', videoStyle:''};
  assert.equal(resolveWeddingStyle({fields:{dreamwedds}}).id, 'english-garden');
  assert.equal(resolveWeddingStyle({fields:{dreamwedds, weddingTradition:'Hindu'}}).id, 'indian-royal');
  assert.equal(resolveWeddingStyle({fields:{dreamwedds:{...dreamwedds,videoStyle:'forest-gold'}}}).id, 'forest-gold');
});

test('explicit portrait tags win regardless of gallery order', () => {
  const props = {
    ...defaultProps,
    couple: {partnerOne: 'Richa', partnerTwo: 'Neeraj'},
    photos: ['couple-1.jpg', 'couple-2.jpg', 'bride.jpg', 'groom.jpg'],
    fields: {namedPhotos: [
      {role: 'couple', imageUrl: 'couple-2.jpg'},
      {role: 'bride', imageUrl: 'bride.jpg'},
      {role: 'groom', imageUrl: 'groom.jpg'},
    ]},
  };
  assert.deepEqual(namedPhotoSlides(props), [
    {bride: true, name: 'Richa', src: 'bride.jpg'},
    {bride: false, name: 'Neeraj', src: 'groom.jpg'},
  ]);
  const untagged = resolveDreamWeddsDetails({...props, fields: {}});
  assert.equal(untagged.bride.imageUrl, '');
  assert.equal(untagged.groom.imageUrl, '');
});
