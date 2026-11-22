/*
 * logic.js - pure visibility rules for the "like" prototype (no DOM, no dependencies).
 *
 * Two privacy levels are kept separate on purpose:
 *   Level A  creator controls what OTHER people can see/do on THEIR post
 *            (post.settings: likesEnabled, countDisplay, listAccess)
 *   Level B  a person controls whether THEIR OWN identity shows on OTHER people's posts
 *            (user.hideMyLikes  =  "Personal Like Visibility")
 *
 * `rules` = 'proposal' (our design) or 'current' (Instagram today, as documented by our sources).
 * Anything marked PROPOSED is pending agreement by the group (see DECISIONS.md in the full project).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LikeLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var COUNT_DISPLAYS = ['exact', 'summary', 'hidden', 'private'];
  var LIST_ACCESS = ['everyone', 'creator'];

  // Design switches. All PROPOSED (pending group agreement). Overridable via state.config.
  var DEFAULT_CONFIG = {
    CREATOR_SEES_PRIVATE_LIKERS: false, // D2: creator cannot learn who made a private like
    PRIVATE_LIKES_COUNT_IN_TOTAL: true, // D3: private likes still count toward the total
    POPULAR_THRESHOLD: 100              // synthetic threshold for the "Popular post" summary
  };

  // The five presentation states of the design sketch, expressed as post settings.
  var PRESETS = [
    { id: 'public_exact', sketch: 'a', label: 'Show exact like count', status: 'today',
      patch: { likesEnabled: true, countDisplay: 'exact', listAccess: 'everyone' } },
    { id: 'hide_count', sketch: 'b', label: 'Hide like count', status: 'today',
      patch: { likesEnabled: true, countDisplay: 'hidden', listAccess: 'everyone' } },
    { id: 'summary', sketch: 'c', label: 'Show high-level summary', status: 'proposed display mode',
      patch: { likesEnabled: true, countDisplay: 'summary', listAccess: 'everyone' } },
    { id: 'creator_only', sketch: 'd', label: 'Like info creator-only', status: 'proposed feature 1',
      patch: { likesEnabled: true, countDisplay: 'private', listAccess: 'creator' } },
    { id: 'likes_off', sketch: 'e', label: 'Turn off likes', status: 'proposed feature 2',
      patch: { likesEnabled: false } }
  ];

  function cfgOf(state) { return Object.assign({}, DEFAULT_CONFIG, state && state.config); }

  function defaultSettings() {
    return { likesEnabled: true, countDisplay: 'exact', listAccess: 'everyone' };
  }

  /** Settings as they apply under a given rule set. */
  function effectiveSettings(post, rules) {
    var s = Object.assign(defaultSettings(), post.settings);
    if (rules === 'current') {
      // Instagram today: only exact/hidden count; liker list always open; likes cannot be turned off.
      return { likesEnabled: true, countDisplay: s.countDisplay === 'exact' ? 'exact' : 'hidden', listAccess: 'everyone' };
    }
    return s;
  }

  function activePreset(settings) {
    var s = Object.assign(defaultSettings(), settings);
    for (var i = 0; i < PRESETS.length; i++) {
      var p = PRESETS[i].patch, ok = true;
      for (var k in p) if (s[k] !== p[k]) ok = false;
      if (ok) return PRESETS[i].id;
    }
    return 'custom';
  }

  function getPost(state, postId) {
    for (var i = 0; i < state.posts.length; i++) if (state.posts[i].id === postId) return state.posts[i];
    return null;
  }
  function likesOf(state, postId) { return state.likes.filter(function (l) { return l.postId === postId; }); }
  function follows(state, a, b) { var u = state.users[a]; return !!u && u.following.indexOf(b) !== -1; }
  function isPrivateLiker(state, userId, rules) {
    return rules !== 'current' && !!(state.users[userId] && state.users[userId].hideMyLikes);
  }
  function byRecent(a, b) { return b.at - a.at; }
  function plural(n, one, many) { return n === 1 ? one : many; }

  /**
   * Everything the UI needs to draw one post for one viewer. The UI must not re-implement any rule.
   */
  function resolveView(state, viewerId, postId, rules) {
    rules = rules || state.rules || 'proposal';
    var cfg = cfgOf(state);
    var post = getPost(state, postId);
    var S = effectiveSettings(post, rules);
    var isCreator = viewerId === post.authorId;
    var likes = likesOf(state, postId).sort(byRecent);
    var pub = likes.filter(function (l) { return !isPrivateLiker(state, l.userId, rules); });
    var priv = likes.filter(function (l) { return isPrivateLiker(state, l.userId, rules); });
    var total = pub.length + (cfg.PRIVATE_LIKES_COUNT_IN_TOTAL ? priv.length : 0);
    var viewerLike = likes.filter(function (l) { return l.userId === viewerId; })[0] || null;
    var viewerIsPrivateLiker = !!viewerLike && isPrivateLiker(state, viewerId, rules);
    var reasons = [];

    // ---- count / summary line -------------------------------------------------
    var line, namedUserId = null;
    var known = pub.filter(function (l) { return l.userId !== viewerId && follows(state, viewerId, l.userId); })[0];
    var knownName = known ? state.users[known.userId].handle : null;

    function exactText() {
      return total === 0 ? 'Be the first to like this' : total + ' ' + plural(total, 'like', 'likes');
    }
    function hiddenText() { // "Liked by <someone you follow> and others" - never names a private liker
      if (known) {
        namedUserId = known.userId;
        return total <= 1 ? 'Liked by ' + knownName : 'Liked by ' + knownName + ' and others';
      }
      if (total === 0) return 'Be the first to like this';
      if (pub.length === 0 && priv.length > 0) return priv.length === 1 ? 'Liked by an anonymous user' : 'Liked by anonymous users';
      return 'Liked by others';
    }
    function summaryText() {
      if (total === 0) return 'Be the first to like this';
      return total >= cfg.POPULAR_THRESHOLD ? 'Popular post' : 'Liked by some people';
    }
    var othersSee = {
      exact: 'the exact number (e.g. "' + exactText() + '")',
      summary: 'a general summary (e.g. "Popular post")',
      hidden: '"Liked by <someone they follow> and others"',
      'private': '"Likes hidden by creator"'
    }[S.countDisplay];

    if (!S.likesEnabled) {
      line = isCreator ? { kind: 'off', text: 'Likes are turned off for this post' } : null;
      reasons.push('likes_off');
    } else if (isCreator) {
      line = { kind: 'exact', text: exactText() };
      if (S.countDisplay !== 'exact') reasons.push('creator_sees_exact_count');
    } else if (S.countDisplay === 'exact') {
      line = { kind: 'exact', text: exactText() };
    } else if (S.countDisplay === 'summary') {
      line = { kind: 'summary', text: summaryText() };
    } else if (S.countDisplay === 'hidden') {
      var t = hiddenText();
      line = { kind: namedUserId ? 'known' : (/anonymous/.test(t) ? 'anonymous' : 'others'), text: t };
    } else {
      line = { kind: 'private', text: 'Likes hidden by creator' };
    }
    if (line) line.namedUserId = namedUserId;

    // ---- list of likers --------------------------------------------------------
    var canOpen = false;
    if (!S.likesEnabled) canOpen = isCreator; // creator keeps access to retained likes
    else canOpen = isCreator || S.listAccess === 'everyone';
    if (!canOpen && S.likesEnabled) reasons.push('list_creator_only');

    var list = { canOpen: canOpen, entries: [], groups: null, selfPrivate: false, anonymous: { count: 0, rows: [] }, total: null };
    if (canOpen) {
      list.entries = pub.map(function (l) {
        var u = state.users[l.userId];
        return { userId: u.id, handle: u.handle, name: u.name, self: u.id === viewerId, at: l.at };
      });
      var anonCount = priv.length;
      if (viewerIsPrivateLiker) { list.selfPrivate = true; anonCount -= 1; }
      if (isCreator && cfg.CREATOR_SEES_PRIVATE_LIKERS) {
        list.anonymous = {
          count: anonCount,
          rows: priv.filter(function (l) { return l.userId !== viewerId; }).map(function (l) {
            return { userId: l.userId, handle: state.users[l.userId].handle };
          })
        };
        reasons.push('creator_sees_private_identity');
      } else {
        list.anonymous = { count: anonCount, rows: [] };
      }
      if (priv.length) reasons.push('private_likes_anonymised');
      if (isCreator) {
        list.total = total;
        var groups = { mutual: [], follower: [], other: [] };
        list.entries.forEach(function (e) {
          var cf = follows(state, post.authorId, e.userId), lf = follows(state, e.userId, post.authorId);
          groups[cf && lf ? 'mutual' : (lf ? 'follower' : 'other')].push(e);
        });
        list.groups = [
          { key: 'mutual', label: 'Mutual followers', entries: groups.mutual },
          { key: 'follower', label: 'Followers', entries: groups.follower },
          { key: 'other', label: 'Everyone else', entries: groups.other }
        ].filter(function (g) { return g.entries.length; });
      }
    }

    return {
      postId: postId, viewerId: viewerId, rules: rules,
      role: isCreator ? 'creator' : 'third_party',
      viewerLikedPrivately: viewerIsPrivateLiker,
      settings: S,
      othersSee: othersSee,
      likeButton: { visible: S.likesEnabled, liked: !!viewerLike, canToggle: S.likesEnabled },
      countLine: line,
      list: list,
      reasons: reasons
    };
  }

  /** Who can tell that `likerId` liked `postId`? One row per other cast member. */
  function exposure(state, postId, likerId, rules) {
    var rows = [];
    Object.keys(state.users).forEach(function (vid) {
      var u = state.users[vid];
      if (u.crowd || vid === likerId) return;
      var v = resolveView(state, vid, postId, rules), via = [];
      if (v.list.canOpen && v.list.entries.some(function (e) { return e.userId === likerId; })) via.push('list');
      if (v.list.canOpen && v.list.anonymous.rows.some(function (e) { return e.userId === likerId; })) via.push('list (creator view)');
      if (v.countLine && v.countLine.namedUserId === likerId) via.push('summary line');
      rows.push({ viewerId: vid, role: v.role, identifiable: via.length > 0, via: via });
    });
    return rows;
  }

  // ---- mutations (all return { ok, reason }) ---------------------------------------
  function fail(reason) { return { ok: false, reason: reason }; }

  function toggleLike(state, userId, postId, rules) {
    rules = rules || state.rules || 'proposal';
    var post = getPost(state, postId);
    if (!post) return fail('no_such_post');
    if (!effectiveSettings(post, rules).likesEnabled) return fail('likes_off');
    var idx = -1;
    state.likes.forEach(function (l, i) { if (l.postId === postId && l.userId === userId) idx = i; });
    if (idx >= 0) { state.likes.splice(idx, 1); return { ok: true, liked: false }; }
    state.likes.push({ postId: postId, userId: userId, at: (state.clock = (state.clock || 0) + 1) + 1e12 });
    return { ok: true, liked: true };
  }

  function setPostSettings(state, actorId, postId, patch, rules) {
    rules = rules || state.rules || 'proposal';
    var post = getPost(state, postId);
    if (!post) return fail('no_such_post');
    if (post.authorId !== actorId) return fail('not_creator');
    var next = Object.assign(defaultSettings(), post.settings, patch);
    if (COUNT_DISPLAYS.indexOf(next.countDisplay) < 0 || LIST_ACCESS.indexOf(next.listAccess) < 0) return fail('invalid_value');
    if (rules === 'current') {
      if (next.likesEnabled === false || next.listAccess !== 'everyone' || ['exact', 'hidden'].indexOf(next.countDisplay) < 0)
        return fail('not_available_today');
    }
    post.settings = next; // existing likes are never deleted or rewritten
    return { ok: true, settings: next };
  }

  function setHideMyLikes(state, userId, value, rules) {
    rules = rules || state.rules || 'proposal';
    if (rules === 'current') return fail('not_available_today');
    state.users[userId].hideMyLikes = !!value; // evaluated at view time => applies to past likes too (D4)
    return { ok: true };
  }

  function setFollow(state, a, b, on) {
    if (a === b) return fail('self');
    var f = state.users[a].following, i = f.indexOf(b);
    if (on && i < 0) f.push(b);
    if (!on && i >= 0) f.splice(i, 1);
    return { ok: true };
  }

  function createPost(state, authorId, data) {
    var n = state.posts.filter(function (p) { return p.authorId === authorId; }).length + 1;
    var post = {
      id: 'p_' + authorId + '_new' + n, authorId: authorId, image: data.image, caption: data.caption || '',
      location: null, tags: [], createdAt: (state.clock = (state.clock || 0) + 1) + 2e12,
      settings: Object.assign(defaultSettings(), data.settings)
    };
    state.posts.push(post);
    return { ok: true, post: post };
  }

  function feedFor(state, viewerId) {
    var ids = state.users[viewerId].following.concat([viewerId]);
    return state.posts.filter(function (p) { return ids.indexOf(p.authorId) >= 0; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; });
  }

  return {
    COUNT_DISPLAYS: COUNT_DISPLAYS, LIST_ACCESS: LIST_ACCESS, DEFAULT_CONFIG: DEFAULT_CONFIG, PRESETS: PRESETS,
    defaultSettings: defaultSettings, effectiveSettings: effectiveSettings, activePreset: activePreset,
    getPost: getPost, likesOf: likesOf, follows: follows, feedFor: feedFor,
    resolveView: resolveView, exposure: exposure,
    toggleLike: toggleLike, setPostSettings: setPostSettings, setHideMyLikes: setHideMyLikes,
    setFollow: setFollow, createPost: createPost
  };
});
