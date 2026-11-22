/*
 * data.js - deterministic SYNTHETIC data. No real people, accounts, photos or Instagram data.
 * buildSeed() always returns the same world (seeded PRNG), so every demo run starts identically.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LikeData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PHOTOS = [
    { file: 'photo-1.svg', alt: 'Sunset over a ridge' },
    { file: 'photo-2.svg', alt: 'Bowl of pasta, stylised' },
    { file: 'photo-3.svg', alt: 'Coffee cups on a table' },
    { file: 'photo-4.svg', alt: 'Mountain trail' },
    { file: 'photo-5.svg', alt: 'Geometric print' },
    { file: 'photo-6.svg', alt: 'Sketchbook page' },
    { file: 'photo-7.svg', alt: 'Outdoor gear flat lay' },
    { file: 'photo-8.svg', alt: 'Rainy street' }
  ];

  var CAST = [
    { id: 'alice', handle: 'alice', name: 'Alice', color: '#7c5cff', bio: 'Hikes, plants, quiet feeds.',
      following: ['bob', 'carol'], followersLabel: '212', followingLabel: '188' },
    { id: 'bob', handle: 'bob', name: 'Bob', color: '#ff7a45', bio: 'Cooking and weekend trips.',
      following: ['alice', 'carol'], followersLabel: '1,204', followingLabel: '380' },
    { id: 'carol', handle: 'carol', name: 'Carol', color: '#18a58a', bio: 'Coffee, friends, photos.',
      following: ['alice', 'bob', 'dan'], followersLabel: '640', followingLabel: '402' },
    { id: 'dan', handle: 'dan', name: 'Dan', color: '#3b82f6', bio: 'Checks the feed a lot.',
      following: ['bob', 'carol', 'maya', 'leo'], followersLabel: '95', followingLabel: '310' },
    { id: 'maya', handle: 'maya_makes', name: 'Maya', color: '#e11d74', bio: 'Small creator. Prints and sketches.',
      following: ['bob', 'leo'], followersLabel: '310', followingLabel: '254' },
    { id: 'leo', handle: 'leo_lens', name: 'Leo', color: '#0f766e', bio: 'Large creator. Brand partnerships.',
      following: ['maya'], followersLabel: '48.2K', followingLabel: '120' }
  ];

  // Posts: [id, author, photoIndex, caption, location, tags, targetLikes, createdAt, settings, castLikes[[user, at]]]
  var POSTS = [
    ['p_bob_1', 'bob', 0, 'Golden hour from the ridge.', null, [], 412, 1006, null,
      [['alice', 99990], ['carol', 99960], ['maya', 99910]]],
    ['p_bob_2', 'bob', 1, 'Sunday pasta experiment.', null, [], 37, 1007, { countDisplay: 'hidden' },
      [['alice', 99985], ['carol', 99950]]],
    ['p_carol_1', 'carol', 2, 'Coffee with @alice at Riverside Café.', 'Riverside Café', ['alice'], 58, 1008, null,
      [['alice', 99980], ['bob', 99940], ['dan', 99900]]],
    ['p_alice_1', 'alice', 3, 'Trail notes.', null, [], 23, 1005, null, [['bob', 99970], ['carol', 99930]]],
    ['p_leo_1', 'leo', 6, 'Partnership with Northwind Gear #ad', null, [], 560, 1004, null,
      [['maya', 99920], ['bob', 99890], ['dan', 99880]]],
    ['p_maya_2', 'maya', 5, 'Sketchbook page 12.', null, [], 9, 1003, null, [['bob', 99870]]],
    ['p_maya_1', 'maya', 4, 'New print drop.', null, [], 14, 1002, null, [['alice', 99860], ['leo', 99850]]],
    ['p_dan_1', 'dan', 7, 'Rainy commute.', null, [], 31, 1001, null, [['carol', 99840]]],
    // Demo post requested in the brief: Alice is the ONLY person who liked it, so her like visibility is easy to see.
    ['p_bob_3', 'bob', 3, 'Trail snack stop.', null, [], 1, 1009, null, [['alice', 99995]]]
  ];

  var ADJ = ['quiet', 'sunny', 'misty', 'bold', 'lazy', 'brisk', 'cosy', 'dizzy', 'eager', 'fuzzy', 'giddy', 'hazy',
    'jolly', 'keen', 'lucky', 'mellow', 'nimble', 'opal', 'plush', 'rusty', 'salty', 'tidy', 'witty', 'zesty'];
  var NOUN = ['fox', 'owl', 'pine', 'brook', 'comet', 'dune', 'ember', 'fern', 'glow', 'heron', 'iris', 'jade',
    'kite', 'lark', 'moss', 'nook', 'orbit', 'pebble', 'quill', 'reef', 'sage', 'tulip', 'umber', 'vale'];
  var CROWD_SIZE = 640;
  var PRIVATE_CROWD_SHARE = 0.04; // ~4% of synthetic crowd already use Personal Like Visibility

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function buildSeed() {
    var rnd = mulberry32(20261203), users = {}, likes = [], posts = [], crowdIds = [], used = {};
    CAST.forEach(function (c) {
      users[c.id] = { id: c.id, handle: c.handle, name: c.name, color: c.color, bio: c.bio,
        following: c.following.slice(), hideMyLikes: false, crowd: false,
        followersLabel: c.followersLabel, followingLabel: c.followingLabel };
    });
    for (var i = 0; i < CROWD_SIZE; i++) {
      var h;
      do { h = ADJ[Math.floor(rnd() * ADJ.length)] + '_' + NOUN[Math.floor(rnd() * NOUN.length)] + (10 + Math.floor(rnd() * 90)); }
      while (used[h]);
      used[h] = true;
      var id = 'c' + ('000' + (i + 1)).slice(-3);
      users[id] = { id: id, handle: h, name: h, color: '#9aa3b2', bio: '', following: [], crowd: true,
        hideMyLikes: rnd() < PRIVATE_CROWD_SHARE };
      crowdIds.push(id);
    }
    POSTS.forEach(function (p) {
      var photo = PHOTOS[p[2]];
      posts.push({ id: p[0], authorId: p[1], image: photo.file, alt: photo.alt, caption: p[3], location: p[4],
        tags: p[5].slice(), createdAt: p[7],
        settings: Object.assign({ likesEnabled: true, countDisplay: 'exact', listAccess: 'everyone' }, p[8]) });
      var cast = p[9], need = p[6] - cast.length;
      cast.forEach(function (c) { likes.push({ postId: p[0], userId: c[0], at: c[1] }); });
      var pool = crowdIds.slice();
      for (var k = pool.length - 1; k > 0; k--) { var j = Math.floor(rnd() * (k + 1)); var t = pool[k]; pool[k] = pool[j]; pool[j] = t; }
      for (var n = 0; n < need; n++) likes.push({ postId: p[0], userId: pool[n], at: 50000 + Math.floor(rnd() * 40000) });
    });
    return { rules: 'proposal', viewerId: 'alice', clock: 0, config: {}, users: users, posts: posts, likes: likes };
  }

  return { PHOTOS: PHOTOS, CAST_IDS: CAST.map(function (c) { return c.id; }), CROWD_SIZE: CROWD_SIZE, buildSeed: buildSeed };
});
