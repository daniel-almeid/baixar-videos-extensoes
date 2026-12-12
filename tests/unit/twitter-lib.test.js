const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

require('../../extensions/twitter/lib.js');
const TWDL = globalThis.TWDL;

describe('Twitter · parseTweet', () => {
  test('reconhece links de x.com, twitter.com e mobile', () => {
    assert.deepEqual(TWDL.parseTweet('https://x.com/fulano/status/1234567890'), { user: 'fulano', id: '1234567890', index: null });
    assert.deepEqual(TWDL.parseTweet('https://twitter.com/fulano/statuses/1234567890'), { user: 'fulano', id: '1234567890', index: null });
    assert.equal(TWDL.parseTweet('https://mobile.x.com/fulano/status/42424242').id, '42424242');
  });

  test('reconhece /i/status, /i/web/status e o índice /video/N', () => {
    assert.deepEqual(TWDL.parseTweet('https://x.com/i/web/status/99999'), { user: null, id: '99999', index: null });
    assert.deepEqual(TWDL.parseTweet('/fulano/status/555/video/2'), { user: 'fulano', id: '555', index: 2 });
  });

  test('recusa outros sites e páginas que não são tweet', () => {
    assert.equal(TWDL.parseTweet('https://evil.com/fulano/status/1'), null);
    assert.equal(TWDL.parseTweet('https://x.com/fulano'), null);
    assert.equal(TWDL.parseTweet('https://x.com.evil.com/a/status/1'), null);
  });
});

describe('Twitter · mídia', () => {
  test('mediaKey extrai a chave da capa do vídeo ou GIF', () => {
    assert.equal(TWDL.mediaKey('https://pbs.twimg.com/amplify_video_thumb/2131000/img/abc.jpg'), '2131000');
    assert.equal(TWDL.mediaKey('https://pbs.twimg.com/ext_tw_video_thumb/777/pu/img/x.jpg'), '777');
    assert.equal(TWDL.mediaKey('https://pbs.twimg.com/tweet_video_thumb/GdX1abc.jpg'), 'GdX1abc');
    assert.equal(TWDL.mediaKey('blob:https://x.com/abc'), null);
    assert.equal(TWDL.mediaKey(''), null);
  });

  test('syndicationToken é determinístico e sem zeros/pontos', () => {
    const tok = TWDL.syndicationToken('1866000000000000000');
    assert.equal(tok, TWDL.syndicationToken('1866000000000000000'));
    assert.match(tok, /^[1-9a-z]+$/);
  });

  test('bestMp4 escolhe o maior bitrate e ignora HLS', () => {
    const url = TWDL.bestMp4([
      { content_type: 'application/x-mpegURL', url: 'https://video.twimg.com/a.m3u8' },
      { content_type: 'video/mp4', bitrate: 832000, url: 'https://video.twimg.com/low.mp4' },
      { content_type: 'video/mp4', bitrate: 2176000, url: 'https://video.twimg.com/high.mp4' }
    ]);
    assert.equal(url, 'https://video.twimg.com/high.mp4');
    assert.equal(TWDL.bestMp4([]), null);
  });

  test('videosFromSyndication inclui o tweet citado', () => {
    const video = key => ({
      type: 'video',
      media_url_https: 'https://pbs.twimg.com/amplify_video_thumb/' + key + '/img/x.jpg',
      video_info: { variants: [{ content_type: 'video/mp4', bitrate: 1, url: 'https://video.twimg.com/' + key + '.mp4' }] }
    });
    const json = {
      id_str: '1',
      user: { screen_name: 'autor' },
      mediaDetails: [{ type: 'photo', media_url_https: 'https://pbs.twimg.com/media/p.jpg' }, video('111')],
      quoted_tweet: { id_str: '2', user: { screen_name: 'citado' }, mediaDetails: [video('222')] }
    };
    const out = TWDL.videosFromSyndication(json);
    assert.deepEqual(
      out.map(v => [v.key, v.user, v.tweetId, v.index]),
      [['111', 'autor', '1', 2], ['222', 'citado', '2', 1]]
    );
    assert.deepEqual(TWDL.videosFromSyndication(null), []);
  });
});

describe('Twitter · segurança e nomes de arquivo', () => {
  test('makeFilename usa a pasta Twitter e só numera quando há vários vídeos', () => {
    assert.equal(TWDL.makeFilename('fulano', '123', 1, 1), 'Twitter/fulano_123.mp4');
    assert.equal(TWDL.makeFilename('fulano', '123', 2, 2), 'Twitter/fulano_123_2.mp4');
    assert.equal(TWDL.makeFilename(null, '123', 0, 1), 'Twitter/twitter_123.mp4');
    assert.equal(TWDL.makeFilename('../x', '1', 0, 1), 'Twitter/x_1.mp4');
  });

  test('isAllowedVideoUrl aceita só HTTPS de video.twimg.com', () => {
    assert.equal(TWDL.isAllowedVideoUrl('https://video.twimg.com/a.mp4'), true);
    assert.equal(TWDL.isAllowedVideoUrl('http://video.twimg.com/a.mp4'), false);
    assert.equal(TWDL.isAllowedVideoUrl('https://pbs.twimg.com/a.mp4'), false);
    assert.equal(TWDL.isAllowedVideoUrl('https://video.twimg.com.evil.com/a.mp4'), false);
  });
});
