const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

require('../../extensions/instagram/lib.js');
const IGDL = globalThis.IGDL;

describe('Instagram · shortcodeToPk', () => {
  test('converte códigos base64 do Instagram em ID numérico', () => {
    assert.equal(IGDL.shortcodeToPk('B'), '1');
    assert.equal(IGDL.shortcodeToPk('BA'), '64');
    assert.equal(IGDL.shortcodeToPk('_'), '63');
  });

  test('ignora o sufixo de 28 caracteres de posts privados', () => {
    const base = 'DAbC123xyz';
    assert.equal(IGDL.shortcodeToPk(base + 'x'.repeat(28)), IGDL.shortcodeToPk(base));
  });

  test('retorna null para caracteres inválidos ou código zerado', () => {
    assert.equal(IGDL.shortcodeToPk('abc!'), null);
    assert.equal(IGDL.shortcodeToPk('A'), null);
  });
});

describe('Instagram · parseTarget', () => {
  test('reconhece post, reel e tv', () => {
    for (const path of ['/p/DAbC123xyz/', '/reel/DAbC123xyz/', '/reels/DAbC123xyz/', '/tv/DAbC123xyz/']) {
      const t = IGDL.parseTarget('https://www.instagram.com' + path);
      assert.equal(t.kind, 'media', path);
      assert.equal(t.code, 'DAbC123xyz');
      assert.equal(t.pk, IGDL.shortcodeToPk('DAbC123xyz'));
    }
  });

  test('aceita caminho relativo e img_index do carrossel', () => {
    const t = IGDL.parseTarget('/p/DAbC123xyz/?img_index=3');
    assert.equal(t.imgIndex, 3);
  });

  test('reconhece story e destaque', () => {
    assert.deepEqual(IGDL.parseTarget('https://www.instagram.com/stories/fulano/3456789012345/'), {
      kind: 'media',
      pk: '3456789012345',
      code: '3456789012345'
    });
    assert.deepEqual(IGDL.parseTarget('https://www.instagram.com/stories/highlights/17890000000000000/'), {
      kind: 'highlight',
      id: '17890000000000000'
    });
  });

  test('recusa links /share/, outros sites e páginas sem vídeo', () => {
    assert.equal(IGDL.parseTarget('https://www.instagram.com/share/reel/abc/'), null);
    assert.equal(IGDL.parseTarget('https://evil.com/p/DAbC123xyz/'), null);
    assert.equal(IGDL.parseTarget('https://www.instagram.com/fulano/'), null);
    assert.equal(IGDL.parseTarget('https://www.instagram.com/reels/audio/123/'), null);
  });
});

describe('Instagram · escolha do vídeo', () => {
  const item = {
    video_versions: [
      { url: 'https://a.cdninstagram.com/low.mp4', width: 480, height: 854 },
      { url: 'https://a.cdninstagram.com/high.mp4', width: 1080, height: 1920 }
    ],
    video_duration: 12.3
  };

  test('bestVideoUrl escolhe a maior resolução', () => {
    assert.equal(IGDL.bestVideoUrl(item), 'https://a.cdninstagram.com/high.mp4');
    assert.equal(IGDL.bestVideoUrl({}), null);
  });

  test('videoEntries lista vídeos de carrossel ignorando fotos', () => {
    const carousel = { carousel_media: [{ image_versions2: {} }, item, { ...item, video_duration: 30 }] };
    const entries = IGDL.videoEntries(carousel);
    assert.deepEqual(entries.map(e => e.index), [2, 3]);
    assert.deepEqual(IGDL.videoEntries(item).map(e => e.index), [0]);
  });

  test('pickByDuration só decide quando há um único candidato', () => {
    const entries = [{ duration: 10 }, { duration: 20 }, { duration: 20.4 }];
    assert.equal(IGDL.pickByDuration(entries, 10.2), entries[0]);
    assert.equal(IGDL.pickByDuration(entries, 20.2), null);
    assert.equal(IGDL.pickByDuration(entries, NaN), null);
    assert.equal(IGDL.pickByDuration([entries[0]], 10), null);
  });
});

describe('Instagram · segurança e nomes de arquivo', () => {
  test('makeFilename limpa caracteres perigosos e usa a pasta Instagram', () => {
    assert.equal(IGDL.makeFilename('fulano', 'ABC', 0), 'Instagram/fulano_ABC.mp4');
    assert.equal(IGDL.makeFilename('../..\\x', 'A B', 2), 'Instagram/x_A_B_2.mp4');
    assert.equal(IGDL.makeFilename('', '', 0), 'Instagram/video_video.mp4');
  });

  test('isAllowedVideoUrl aceita só HTTPS de servidores da Meta', () => {
    assert.equal(IGDL.isAllowedVideoUrl('https://scontent.cdninstagram.com/v.mp4'), true);
    assert.equal(IGDL.isAllowedVideoUrl('https://video.fbcdn.net/v.mp4'), true);
    assert.equal(IGDL.isAllowedVideoUrl('http://scontent.cdninstagram.com/v.mp4'), false);
    assert.equal(IGDL.isAllowedVideoUrl('https://cdninstagram.com.evil.com/v.mp4'), false);
    assert.equal(IGDL.isAllowedVideoUrl('lixo'), false);
  });
});
