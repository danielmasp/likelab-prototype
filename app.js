/*
 * app.js - UI only. Every visibility decision comes from LikeLogic.resolveView(); nothing is re-implemented here.
 * Shell: Instagram-style web layout (sidebar, feed, profile, post menu, settings). Presenter mode (top-right) holds the
 * rule switch (Instagram today / our proposal), the guided scenarios and the inspector, so the main UI stays realistic.
 */
(function () {
  'use strict';
  var L = window.LikeLogic, D = window.LikeData, SC = window.LikeScenarios;
  var state = D.buildSeed(); // launches signed in as Alice
  var ui = { route: /^#\//.test(location.hash) ? location.hash : '#/feed', hist: [], sheet: null, menu: false, panel: false, sc: -1, step: -1,
    confirmUnhide: false, inspectLiker: 'alice', inspect: null, draft: { img: 0, caption: '', preset: 'public_exact' }, toastTimer: null };

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function user(id) { return state.users[id]; }
  function av(u, cls) { return '<span class="av ' + (cls || '') + '" style="background:' + u.color + '" aria-hidden="true">' + esc((u.name || u.handle).charAt(0).toUpperCase()) + '</span>'; }
  function route() { var p = (ui.route || '#/feed').replace(/^#\/?/, '').split('/'); return { name: p[0] || 'feed', id: p[1] }; }
  // The route is kept in memory (works inside sandboxed frames); the URL hash is mirrored when the browser allows it.
  function navigate(h) {
    if (ui.route && ui.route !== h) ui.hist.push(ui.route);
    ui.route = h; ui.more = false;
    try { if (location.hash !== h) location.hash = h; } catch (e) { /* ignore */ }
    render();
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(ui.toastTimer); ui.toastTimer = setTimeout(function () { t.hidden = true; }, 2800);
  }
  var FAIL = { likes_off: 'Likes are turned off for this post.', not_creator: 'Only the creator can change this.',
    not_available_today: 'Not available on Instagram today (switch to "Our proposal" in Presenter mode).', invalid_value: 'Invalid value.' };

  // generic line icons (drawn for this prototype)
  var ICON = {
    home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    people: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4a4 4 0 0 1 0 8M18 15c2.5.6 4 2.4 4 6"/>',
    plus: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
    heart: '<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.800-8 11-8 11z"/>',
    comment: '<path d="M21 12a8 8 0 0 1-11.600 7.100L4 20l1-4.600A8 8 0 1 1 21 12z"/>',
    send: '<path d="M22 3L9.500 13.500M22 3l-7 18-5.500-7.500L2 9z"/>',
    save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    dots: '<circle cx="5" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="19" cy="12" r="1.600"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.400 15a1.700 1.700 0 0 0 .3 1.800l.1.100a2 2 0 1 1-2.800 2.800l-.1-.1a1.700 1.700 0 0 0-1.800-.3 1.700 1.700 0 0 0-1 1.500V21a2 2 0 1 1-4 0v-.1a1.700 1.700 0 0 0-1.100-1.500 1.700 1.700 0 0 0-1.800.3l-.1.100a2 2 0 1 1-2.800-2.800l.1-.1a1.700 1.700 0 0 0 .3-1.800 1.700 1.700 0 0 0-1.500-1H3a2 2 0 1 1 0-4h.1a1.700 1.700 0 0 0 1.500-1.100 1.700 1.700 0 0 0-.3-1.800l-.1-.1a2 2 0 1 1 2.800-2.800l.1.100a1.700 1.700 0 0 0 1.800.3H9a1.700 1.700 0 0 0 1-1.500V3a2 2 0 1 1 4 0v.1a1.700 1.700 0 0 0 1 1.500 1.700 1.700 0 0 0 1.800-.3l.1-.1a2 2 0 1 1 2.800 2.800l-.1.100a1.700 1.700 0 0 0-.3 1.800V9a1.700 1.700 0 0 0 1.500 1H21a2 2 0 1 1 0 4h-.1a1.700 1.700 0 0 0-1.500 1z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
  };
  function ic(name, size, extra) {
    return '<svg width="' + (size || 24) + '" height="' + (size || 24) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + ICON[name] + '</svg>';
  }

  // ---------------------------------------------------------------- post card
  function postCard(p, rules, ctx) {
    var v = L.resolveView(state, state.viewerId, p.id, rules), a = user(p.authorId), isC = v.role === 'creator';
    var h = '<article class="post" data-post="' + p.id + '" data-rules="' + rules + '">';
    h += '<div class="post-h"><span class="ring">' + av(a, 'sm') + '</span><div class="who"><button class="link" data-action="nav" data-to="#/u/' + a.id + '">' + esc(a.handle) + '</button>' +
      (p.location ? '<div class="muted loc">' + esc(p.location) + '</div>' : '') + '</div>' +
      '<button class="dots" data-action="menu" data-post="' + p.id + '" data-rules="' + rules + '" aria-label="More options for this post">' + ic('dots', 22, ' fill="currentColor" stroke="none"') + '</button></div>';
    h += '<img class="photo" src="' + esc(p.image) + '" alt="' + esc(p.alt || 'Synthetic photo') + '">';
    h += '<div class="acts">';
    if (v.likeButton.visible) {
      h += '<button class="heart" data-action="like" data-post="' + p.id + '" data-rules="' + rules + '" aria-pressed="' + v.likeButton.liked +
        '" aria-label="' + (v.likeButton.liked ? 'Unlike' : 'Like') + '">' + ic('heart', 24) + '</button>';
    }
    h += '<span class="dead" title="Comments are out of scope for this prototype">' + ic('comment', 24) + '</span>' +
      '<span class="dead" title="Sharing is out of scope for this prototype">' + ic('send', 24) + '</span><span class="grow"></span><span class="dead">' + ic('save', 24) + '</span></div>';
    if (v.countLine) {
      h += '<div class="likeline" data-kind="' + v.countLine.kind + '">';
      h += v.list.canOpen
        ? '<button data-action="openLikes" data-post="' + p.id + '" data-rules="' + rules + '">' + esc(v.countLine.text) + '</button>'
        : '<span>' + esc(v.countLine.text) + '</span>';
      h += '</div>';
    } else if (!isC) {
      h += '<div class="notice">Likes are turned off for this post.</div>';
    }
    if (v.viewerLikedPrivately) h += '<div class="private-note">Your like here is private: other people see an anonymous user.</div>';
    h += '<div class="cap"><b>' + esc(a.handle) + '</b> ' + esc(p.caption) + '</div>';
    if (isC) h += '<div class="protonote"><b>Your post.</b> Others see: ' + esc(v.othersSee) + '. Use the &middot;&middot;&middot; menu for like settings.</div>';
    return h + '</article>';
  }

  // ---------------------------------------------------------------- screens
  function screenFeed() {
    var posts = L.feedFor(state, state.viewerId);
    return '<div class="col">' + (posts.length ? posts.map(function (p) { return postCard(p, state.rules); }).join('') :
      '<p class="muted">Follow people to see their posts.</p>') + '</div>';
  }
  function screenProfile(id) {
    var u = user(id);
    if (!u || u.crowd) return '<div class="col"><p class="h1">Profile not found</p></div>';
    var own = id === state.viewerId, posts = state.posts.filter(function (p) { return p.authorId === id; }).sort(function (a, b) { return b.createdAt - a.createdAt; });
    var f = L.follows(state, state.viewerId, id);
    var h = '<div class="prof"><div class="prof-top"><span class="ring">' + av(u, 'lg') + '</span><div class="info"><div class="prof-name"><h1>' + esc(u.handle) + '</h1>';
    if (own) h += '<button class="btn" data-action="nav" data-to="#/settings">Settings</button><button class="dots" data-action="nav" data-to="#/settings" aria-label="Settings">' + ic('gear', 22) + '</button>';
    else h += '<button class="btn ' + (f ? '' : 'solid') + '" data-action="follow" data-user="' + id + '">' + (f ? 'Following' : 'Follow') + '</button>';
    h += '</div><div class="stats"><span><b>' + posts.length + '</b> posts</span><span><b>' + esc(u.followersLabel) + '</b> followers</span><span><b>' + esc(u.followingLabel) + '</b> following</span></div>' +
      '<div><b>' + esc(u.name) + '</b><br>' + esc(u.bio) + '</div></div></div><div class="tabline"><span>POSTS</span></div>' +
      '<div class="grid">' + posts.map(function (p) { return '<button data-action="nav" data-to="#/p/' + p.id + '" aria-label="Open post: ' + esc(p.caption) + '"><img src="' + esc(p.image) + '" alt=""></button>'; }).join('') + '</div></div>';
    return h;
  }
  function screenPost(id) {
    var p = L.getPost(state, id);
    if (!p) return '<div class="col"><p class="h1">Post not found</p></div>';
    return '<div class="col"><p><button class="btn" data-action="back">Back</button></p>' + postCard(p, state.rules) + '</div>';
  }
  function screenPeople() {
    var h = '<div class="col"><h1 class="h1">People</h1><ul class="people">';
    D.CAST_IDS.forEach(function (id) {
      if (id === state.viewerId) return;
      var u = user(id), f = L.follows(state, state.viewerId, id);
      h += '<li><span class="ring">' + av(u, 'md') + '</span><div class="grow"><button class="link" data-action="nav" data-to="#/u/' + id + '">' + esc(u.handle) + '</button><div class="muted" style="font-size:12px">' + esc(u.bio) + '</div></div>' +
        '<button class="btn ' + (f ? '' : 'solid') + '" data-action="follow" data-user="' + id + '">' + (f ? 'Following' : 'Follow') + '</button></li>';
    });
    return h + '</ul></div>';
  }
  function screenNew() {
    var d = ui.draft, presets = L.PRESETS.filter(function (p) { return state.rules === 'proposal' || p.status === 'today'; });
    var h = '<div class="col"><h1 class="h1">Create new post</h1><div class="newp"><img src="' + esc(D.PHOTOS[d.img].file) + '" alt="' + esc(D.PHOTOS[d.img].alt) + '"></div><div class="thumbs">';
    D.PHOTOS.forEach(function (ph, i) { h += '<button data-action="draftImg" data-i="' + i + '" aria-pressed="' + (i === d.img) + '" aria-label="' + esc(ph.alt) + '"><img src="' + esc(ph.file) + '" alt=""></button>'; });
    h += '</div><textarea id="caption" placeholder="Write a caption..." aria-label="Caption">' + esc(d.caption) + '</textarea><div><b>Like settings for this post</b>';
    presets.forEach(function (p) {
      h += '<label class="card-opt"><div class="top"><span><input type="radio" name="draftpreset" data-action="draftPreset" value="' + p.id + '"' + (d.preset === p.id ? ' checked' : '') + '>' + esc(p.label) + '</span>' + statusChip(p) + '</div></label>';
    });
    return h + '<p><button class="btn solid" data-action="share">Share</button></p></div></div>';
  }
  function screenCompare(id) {
    var p = L.getPost(state, id || 'p_bob_1');
    if (!p) return '<div class="col"><p class="h1">Post not found</p></div>';
    return '<div class="cmp" style="margin-bottom:10px"><div style="grid-column:1/-1"><button class="btn" data-action="back">Back</button> <span class="muted">Same post, same viewer, same data. Only the rules differ.</span></div></div>' +
      '<div class="cmp"><div><h3>Instagram today <span class="chip today">as documented</span></h3>' + postCard(p, 'current') + '</div>' +
      '<div><h3>Our proposal <span class="chip prop">proposed</span></h3>' + postCard(p, 'proposal') + '</div></div>';
  }
  function screenSettings() {
    var u = user(state.viewerId);
    return '<div class="set-wrap"><h1 class="h1">Settings</h1><div class="card"><h2 style="margin:0 0 4px;font-size:16px">Likes</h2>' + accountBody() +
      '</div><div class="card"><b>Signed in as ' + esc(u.handle) + '</b><p class="muted" style="margin:4px 0 10px">This prototype has no passwords. Switching accounts keeps every setting you changed.</p>' +
      '<button class="btn danger" data-action="logout">Log out</button></div></div>';
  }
  function statusChip(p) {
    return '<span class="chip ' + (p.status === 'today' ? 'today' : 'prop') + '">' + (p.status === 'today' ? 'Instagram today' : esc(p.status)) + '</span>';
  }
  function screenLogin() {
    var h = '<div class="login"><div class="login-card"><div class="logo">LikeLab</div><p>Choose an account to continue. No password needed in this prototype.</p>';
    D.CAST_IDS.forEach(function (id) {
      var u = user(id);
      h += '<button class="acct" data-action="login" data-user="' + id + '" aria-label="Log in as ' + esc(u.handle) + '"><span class="ring">' + av(u, 'md') + '</span><span class="grow"><b>' + esc(u.handle) + '</b><small>' + esc(u.name) + '</small></span><span class="go">Log in</span></button>';
    });
    return h + '<p class="muted" style="font-size:12px;margin-bottom:0">Synthetic accounts. Not affiliated with Instagram or Meta.</p></div></div>';
  }

  // ---------------------------------------------------------------- sheets
  function sheetShell(title, sub, body) {
    return '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="sheet-h"><div><h2>' + esc(title) + '</h2>' +
      (sub ? '<div class="muted" style="font-size:12.5px">' + sub + '</div>' : '') + '</div><button class="x" data-action="closeSheet" aria-label="Close">×</button></div><div class="sheet-b" id="sheet-body">' + body + '</div></div>';
  }
  function sheetMenu(s) {
    var p = L.getPost(state, s.postId), isC = p.authorId === state.viewerId, h = '<div class="sheet menu" role="dialog" aria-modal="true" aria-label="Post options"><div class="menu-list">';
    if (isC) h += '<button data-action="openSettings" data-post="' + s.postId + '" data-rules="' + s.rules + '">' + (s.rules === 'current' ? 'Hide like count' : 'Like settings') + '</button>';
    h += '<button data-action="nav" data-to="#/p/' + s.postId + '">Go to post</button><button data-action="nav" data-to="#/u/' + p.authorId + '">About this account</button>' +
      '<button class="danger" data-action="closeSheet">Cancel</button></div></div>';
    return h;
  }
  function likerRow(e, extra) {
    return '<div class="lk">' + av(user(e.userId), 'sm') + '<div class="grow"><b>' + esc(e.handle) + '</b>' + (e.self ? ' <span class="chip b">You</span>' : '') + (extra ? ' <span class="chip b">' + extra + '</span>' : '') +
      '<small>' + esc(e.name) + '</small></div></div>';
  }
  function sheetLikes(s) {
    var v = L.resolveView(state, state.viewerId, s.postId, s.rules), isC = v.role === 'creator';
    var sub = isC ? ((v.settings.listAccess === 'creator' || !v.settings.likesEnabled) ? 'Only you can see this list' : 'Everyone who can see the post can open this list') +
      (v.list.total != null ? ' · ' + v.list.total + ' likes' : '') : 'Visible to everyone who can see the post';
    var b = '';
    if (v.list.selfPrivate) b += '<div class="lk">' + av(user(state.viewerId), 'sm') + '<div class="grow"><b>You</b> <span class="chip b">Private like</span><small>Other people see an anonymous user, not you</small></div></div>';
    if (v.list.groups) v.list.groups.forEach(function (g) { b += '<div class="grp">' + esc(g.label) + ' (' + g.entries.length + ')</div>' + g.entries.map(function (e) { return likerRow(e); }).join(''); });
    else b += v.list.entries.map(function (e) { return likerRow(e); }).join('');
    var an = v.list.anonymous;
    if (an.count > 0 || an.rows.length) {
      b += '<div class="grp">Anonymous users (' + an.count + ')</div>';
      if (an.rows.length) b += an.rows.map(function (r) { return likerRow({ userId: r.userId, handle: r.handle, name: 'Visible to you only (design switch D2)' }, 'Private like'); }).join('');
      else for (var i = 0; i < an.count; i++) b += '<div class="anon"><span class="av sm" aria-hidden="true">?</span><div><b>Anonymous user</b><br><small>Private like</small></div></div>';
    }
    if (!b) b = '<p class="muted">No likes yet.</p>';
    return sheetShell('Likes', sub, b);
  }
  function sheetSettings(s) {
    var post = L.getPost(state, s.postId), v = L.resolveView(state, state.viewerId, s.postId, s.rules), set = Object.assign(L.defaultSettings(), post.settings);
    var b;
    if (s.rules === 'current') {
      b = '<div class="sw"><div><b>Hide like count</b><p>This is what Instagram offers for likes today. The list of likers stays open to anyone who can see the post.</p></div>' +
        '<input type="checkbox" data-action="curHide" data-post="' + s.postId + '" aria-label="Hide like count"' + (set.countDisplay !== 'exact' ? ' checked' : '') + '></div>';
    } else {
      var active = L.activePreset(post.settings);
      b = '<p class="muted" style="margin:0 0 6px">Level A: what <b>other people</b> can see or do on <b>your</b> post. Changes apply to likes that already exist.</p>';
      L.PRESETS.forEach(function (p) {
        b += '<label class="card-opt"><div class="top"><span><input type="radio" name="preset" data-action="preset" data-post="' + s.postId + '" value="' + p.id + '"' + (active === p.id ? ' checked' : '') + '>' + esc(p.label) + '</span>' + statusChip(p) + '</div></label>';
      });
      b += '<details' + (active === 'custom' ? ' open' : '') + '><summary>Custom combination' + (active === 'custom' ? ' (active)' : '') + '</summary><div class="adv">' +
        '<label for="f-likes">Likes</label><select id="f-likes" data-action="setField" data-field="likesEnabled" data-post="' + s.postId + '"><option value="true"' + (set.likesEnabled ? ' selected' : '') + '>On</option><option value="false"' + (!set.likesEnabled ? ' selected' : '') + '>Off</option></select>' +
        '<label for="f-count">What others see as the count</label><select id="f-count" data-action="setField" data-field="countDisplay" data-post="' + s.postId + '">' +
        [['exact', 'Exact number'], ['summary', 'General summary'], ['hidden', '"Liked by ... and others"'], ['private', 'Nothing ("Likes hidden by creator")']].map(function (o) { return '<option value="' + o[0] + '"' + (set.countDisplay === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        '<label for="f-list">Who can open the list of likers</label><select id="f-list" data-action="setField" data-field="listAccess" data-post="' + s.postId + '"><option value="everyone"' + (set.listAccess === 'everyone' ? ' selected' : '') + '>Everyone</option><option value="creator"' + (set.listAccess === 'creator' ? ' selected' : '') + '>Only me</option></select></div></details>';
    }
    b += '<div class="warn"><b>Others will see:</b> ' + esc(v.othersSee) + '.<br><span class="muted">' + (set.listAccess === 'creator' && s.rules === 'proposal' ? 'They cannot open the list.' : 'They can open the list of likers (except people using Personal Like Visibility).') + '</span></div>';
    return sheetShell('Post settings', 'Like controls for this post', b);
  }
  function accountBody() {
    var u = user(state.viewerId), cur = state.rules === 'current';
    var b = '<p class="muted" style="margin:0 0 4px">Whether <b>your</b> identity appears when you like <b>other people’s</b> posts. It takes priority over what the post’s creator chose.</p>' +
      '<div class="sw"><div><b>Personal Like Visibility</b><p>Keep my likes private. I can still like anything; others see “Liked by an anonymous user”.</p></div>' +
      '<input type="checkbox" data-action="hideToggle" aria-label="Personal Like Visibility"' + ((u.hideMyLikes && !cur) ? ' checked' : '') + (cur ? ' aria-disabled="true"' : '') + '></div>';
    if (cur) b += '<div class="warn">Not available on Instagram today. Switch to “Our proposal” in Presenter mode to use it.</div>';
    if (ui.confirmUnhide) b += '<div class="warn"><b>Turn off Personal Like Visibility?</b><br>Your past likes will become visible again, wherever the post allows a list.<div class="navrow" style="margin-top:8px"><button class="btn solid" data-action="confirmUnhide">Turn off</button><button class="btn" data-action="keepPrivate">Keep private</button></div></div>';
    return b + '<p class="muted" style="font-size:12.5px">Limits: this does not hide tags, photos, comments or locations that show where you are, and it does not stop someone from guessing from timing or from a post’s total.</p>';
  }

  var REASON = {
    likes_off: 'Likes are off: no new likes; the creator keeps the retained ones.',
    creator_sees_exact_count: 'The creator always sees the exact count.',
    list_creator_only: 'The liker list is restricted to the creator.',
    creator_sees_private_identity: 'Design switch D2 on: the creator can see who liked privately.',
    private_likes_anonymised: 'Private likes (Personal Like Visibility) are shown as anonymous users.'
  };
  function guide(r) {
    var h = '<p class="muted" style="margin:10px 0 0">Two levels of control: <span class="chip a">Level A</span> the creator decides what others see on <b>their</b> post. <span class="chip b">Level B</span> a person decides whether <b>their</b> identity shows on <b>other people’s</b> posts.</p><h3>Walkthroughs (~3 min each)</h3><div class="sc-tabs">';
    SC.forEach(function (s, i) { h += '<button data-action="scenario" data-i="' + i + '" aria-pressed="' + (ui.sc === i) + '">' + esc(s.title) + '<small>' + esc(s.level) + '</small></button>'; });
    h += '</div>';
    if (ui.sc >= 0) {
      var S = SC[ui.sc];
      h += '<ol class="steps">' + S.steps.map(function (st, i) { return '<li><button data-action="step" data-i="' + i + '"' + (i === ui.step ? ' aria-current="step"' : '') + '>' + (i + 1) + '. ' + esc(st.title) + '</button></li>'; }).join('') + '</ol>';
      if (ui.step >= 0) h += '<div class="say" id="say">' + esc(S.steps[ui.step].say) + '</div>';
      h += '<div class="navrow"><button class="ghost" data-action="prev"' + (ui.step <= 0 ? ' disabled' : '') + '>Back</button><button class="primary" data-action="next"' + (ui.step >= S.steps.length - 1 ? ' disabled' : '') + '>' + (ui.step < 0 ? 'Start' : 'Next') + '</button></div>';
    }
    var pid = r.name === 'p' || r.name === 'compare' ? (r.id || 'p_bob_1') : null;
    if (pid && L.getPost(state, pid)) {
      var rules = state.rules, v = L.resolveView(state, state.viewerId, pid, rules), S2 = v.settings;
      h += '<h3>Inspector <span class="muted" style="font-weight:500">(' + esc(user(state.viewerId).name) + ' viewing ' + esc(user(L.getPost(state, pid).authorId).name) + '’s post)</span></h3><dl class="kv">' +
        '<dt>Role</dt><dd>' + (v.role === 'creator' ? 'Creator' : 'Third party') + '</dd><dt>Rules</dt><dd>' + (rules === 'current' ? 'Instagram today' : 'Our proposal') + '</dd>' +
        '<dt>Likes</dt><dd>' + (S2.likesEnabled ? 'on' : 'off') + '</dd><dt>Count shown</dt><dd>' + esc(S2.countDisplay) + '</dd><dt>List opens for</dt><dd>' + (S2.listAccess === 'creator' ? 'creator only' : 'everyone') + '</dd>' +
        '<dt>Line under photo</dt><dd>' + esc(v.countLine ? v.countLine.text : '(none)') + '</dd></dl>';
      if (v.reasons.length) h += '<ul style="margin:6px 0 0;padding-left:18px">' + v.reasons.map(function (x) { return '<li>' + esc(REASON[x] || x) + '</li>'; }).join('') + '</ul>';
      var likers = state.likes.filter(function (l) { return l.postId === pid && !user(l.userId).crowd; }).map(function (l) { return l.userId; });
      if (ui.inspect && ui.inspect.postId === pid && likers.indexOf(ui.inspect.liker) >= 0) ui.inspectLiker = ui.inspect.liker;
      if (likers.length) {
        if (likers.indexOf(ui.inspectLiker) < 0) ui.inspectLiker = likers[0];
        var t = L.exposure(state, pid, ui.inspectLiker, 'current'), p = L.exposure(state, pid, ui.inspectLiker, 'proposal'), n = t.length;
        var tc = t.filter(function (x) { return x.identifiable; }).length, pc = p.filter(function (x) { return x.identifiable; }).length;
        h += '<h3>Who can tell that <select data-action="inspect" aria-label="Liker to inspect">' + likers.map(function (id) { return '<option value="' + id + '"' + (id === ui.inspectLiker ? ' selected' : '') + '>' + esc(user(id).name) + '</option>'; }).join('') + '</select> liked this post?</h3>' +
          '<p class="muted" style="margin:0 0 6px">Computed by the same rules the screens use. Today: <b>' + tc + ' of ' + n + '</b> other people. Proposal: <b>' + pc + ' of ' + n + '</b>.</p>' +
          '<table class="exp"><thead><tr><th>Viewer</th><th>Today</th><th>Proposal</th></tr></thead><tbody>' + t.map(function (row, i) {
            var pr = p[i];
            return '<tr><td>' + esc(user(row.viewerId).name) + (row.role === 'creator' ? ' <span class="muted">(creator)</span>' : '') + '</td><td>' + chipYN(row) + '</td><td>' + chipYN(pr) + '</td></tr>';
          }).join('') + '</tbody></table>';
      }
    }
    var cfg = Object.assign({}, L.DEFAULT_CONFIG, state.config);
    h += '<details><summary>Pending-decision switches (for group discussion)</summary><p class="muted">Defaults are <b>proposals</b>, not group decisions.</p>' +
      '<div class="sw"><div><b>D2 · Creator can see who liked privately</b><p>Default off: privacy holds against the creator too.</p></div><input type="checkbox" data-action="cfg" data-key="CREATOR_SEES_PRIVATE_LIKERS" aria-label="D2"' + (cfg.CREATOR_SEES_PRIVATE_LIKERS ? ' checked' : '') + '></div>' +
      '<div class="sw"><div><b>D3 · Private likes count in totals</b><p>Default on: creators still get the feedback signal.</p></div><input type="checkbox" data-action="cfg" data-key="PRIVATE_LIKES_COUNT_IN_TOTAL" aria-label="D3"' + (cfg.PRIVATE_LIKES_COUNT_IN_TOTAL ? ' checked' : '') + '></div></details>';
    return h;
  }
  function chipYN(row) { return row.identifiable ? '<span class="chip yes">Can tell</span> <span class="muted">' + esc(row.via.join(', ')) + '</span>' : '<span class="chip no">Cannot</span>'; }

  // ---------------------------------------------------------------- render
  function sidebar(r) {
    var me = user(state.viewerId);
    var items = [['feed', '#/feed', 'Home', 'home'], ['people', '#/people', 'People', 'people'], ['new', '#/new', 'Create', 'plus']];
    var h = '<nav class="side" aria-label="Main"><div class="logo">Like<span>Lab</span></div>';
    items.forEach(function (t) { h += '<button class="nav" data-action="nav" data-to="' + t[1] + '"' + (r.name === t[0] ? ' aria-current="page"' : '') + '>' + ic(t[3], 24) + '<span class="lbl">' + t[2] + '</span></button>'; });
    h += '<button class="nav" data-action="nav" data-to="#/u/' + me.id + '"' + (r.name === 'u' && r.id === me.id ? ' aria-current="page"' : '') + '>' + av(me, 'sm') + '<span class="lbl">Profile</span></button>';
    h += '<div class="spacer"></div>';
    if (ui.more) h += '<div class="more-menu"><button data-action="nav" data-to="#/settings">Settings</button><button data-action="logout">Switch accounts</button><button data-action="logout">Log out</button></div>';
    h += '<button class="nav" data-action="more" aria-expanded="' + !!ui.more + '">' + ic('menu', 24) + '<span class="lbl">More</span></button></nav>';
    return h;
  }
  function bottomNav(r) {
    var me = user(state.viewerId);
    return '<nav class="bottom" aria-label="Main">' + [['feed', '#/feed', 'home'], ['people', '#/people', 'people'], ['new', '#/new', 'plus']].map(function (t) {
      return '<button data-action="nav" data-to="' + t[1] + '" aria-label="' + t[0] + '"' + (r.name === t[0] ? ' aria-current="page"' : '') + '>' + ic(t[2], 26) + '</button>';
    }).join('') + '<button data-action="nav" data-to="#/u/' + me.id + '" aria-label="Profile">' + av(me, 'sm') + '</button><button data-action="more" aria-label="More">' + ic('menu', 26) + '</button></nav>';
  }
  function rail() {
    var me = user(state.viewerId);
    return '<aside class="rail"><div class="me"><span class="ring">' + av(me, 'md') + '</span><div class="grow"><b>' + esc(me.handle) + '</b><span class="muted">' + esc(me.name) + '</span></div>' +
      '<button class="sw-link" data-action="logout">Switch</button></div><div class="legal">Prototype for a class project. Synthetic accounts and posts. Not affiliated with Instagram or Meta.</div></aside>';
  }
  function render() {
    var r = route(), keepY = window.scrollY, sb = $('sheet-body'), keepS = sb ? sb.scrollTop : 0, root = $('root');
    document.body.classList.toggle('panel-open', ui.panel);
    $('btn-panel').setAttribute('aria-expanded', ui.panel);
    if (!state.viewerId) { root.innerHTML = screenLogin(); }
    else {
      var h;
      if (r.name === 'u') h = screenProfile(r.id); else if (r.name === 'p') h = screenPost(r.id); else if (r.name === 'people') h = screenPeople();
      else if (r.name === 'new') h = screenNew(); else if (r.name === 'compare') h = screenCompare(r.id); else if (r.name === 'settings') h = screenSettings(); else h = screenFeed();
      var wide = r.name === 'compare';
      root.innerHTML = '<div class="shell"' + (wide ? ' style="grid-template-columns:72px minmax(0,1fr)"' : '') + '>' + sidebar(r) + '<main class="main" id="main">' + h + '</main>' + (wide ? '' : rail()) + '</div>' + bottomNav(r);
    }
    var shHtml = null, s = ui.sheet;
    if (s && state.viewerId) {
      if (s.type === 'likes') { var v = L.resolveView(state, state.viewerId, s.postId, s.rules); if (v.list.canOpen) shHtml = sheetLikes(s); else ui.sheet = null; }
      else if (s.type === 'settings') { var po = L.getPost(state, s.postId); if (po && po.authorId === state.viewerId) shHtml = sheetSettings(s); else ui.sheet = null; }
      else if (s.type === 'menu') shHtml = sheetMenu(s);
    } else ui.sheet = null;
    $('modal').hidden = !shHtml; $('modal').innerHTML = shHtml || '';
    $('panel').hidden = !ui.panel;
    if (ui.panel) {
      $('panel').innerHTML = '<h2>Presenter mode</h2><div class="seg" role="group" aria-label="Rule set"><button data-action="rules" data-rules="current" id="rules-current" aria-pressed="' + (state.rules === 'current') + '">Instagram today</button>' +
        '<button data-action="rules" data-rules="proposal" id="rules-proposal" aria-pressed="' + (state.rules === 'proposal') + '">Our proposal</button></div> ' +
        '<button class="ghost" data-action="compare" id="btn-compare">Compare side by side</button> <button class="ghost" data-action="reset" id="btn-reset">Reset demo</button>' + guide(r);
    }
    window.scrollTo(0, keepY); var nb = $('sheet-body'); if (nb) nb.scrollTop = keepS;
  }

  // ---------------------------------------------------------------- scenarios
  function applyOp(o) {
    var res;
    if (o.op === 'preset') res = L.setPostSettings(state, o.user, o.post, L.PRESETS.filter(function (p) { return p.id === o.id; })[0].patch, 'proposal');
    else if (o.op === 'settings') res = L.setPostSettings(state, o.user, o.post, o.patch, 'proposal');
    else if (o.op === 'hide') res = L.setHideMyLikes(state, o.user, o.value, 'proposal');
    if (res && !res.ok) console.warn('scenario op failed', o, res);
  }
  function runTo(sc, i) {
    state = D.buildSeed();
    for (var k = 0; k <= i; k++) (SC[sc].steps[k].ops || []).forEach(applyOp);
    var st = SC[sc].steps[i];
    state.rules = st.rules; state.viewerId = st.viewer; ui.sc = sc; ui.step = i; ui.confirmUnhide = false; ui.inspect = st.inspect || null; ui.panel = true;
    ui.sheet = st.open ? { type: st.open.type, postId: st.open.postId, rules: st.rules } : null;
    navigate(st.route);
  }

  // ---------------------------------------------------------------- events
  function patchPost(postId, patch, rules) {
    var res = L.setPostSettings(state, state.viewerId, postId, patch, rules);
    if (!res.ok) toast(FAIL[res.reason] || res.reason);
    render();
  }
  function act(a, t) {
    var d = t.dataset;
    switch (a) {
      case 'panel': ui.panel = !ui.panel; render(); break;
      case 'more': ui.more = !ui.more; render(); break;
      case 'login': state.viewerId = d.user; ui.sheet = null; ui.confirmUnhide = false; ui.hist = []; ui.route = '#/feed'; try { location.hash = '#/feed'; } catch (e) { /* ignore */ } render(); break;
      case 'logout': state.viewerId = null; ui.sheet = null; ui.more = false; ui.confirmUnhide = false; render(); break;
      case 'rules': state.rules = d.rules; ui.sheet = null; ui.confirmUnhide = false; render(); break;
      case 'nav': ui.sheet = null; navigate(d.to); break;
      case 'back': ui.sheet = null; if (ui.hist.length) { ui.route = ui.hist.pop(); try { location.hash = ui.route; } catch (e) { /* ignore */ } render(); } else navigate('#/feed'); break;
      case 'like': var r1 = L.toggleLike(state, state.viewerId, d.post, d.rules); if (!r1.ok) toast(FAIL[r1.reason]); render(); break;
      case 'menu': ui.sheet = { type: 'menu', postId: d.post, rules: d.rules }; render(); break;
      case 'openLikes': ui.sheet = { type: 'likes', postId: d.post, rules: d.rules }; render(); break;
      case 'openSettings': ui.sheet = { type: 'settings', postId: d.post, rules: d.rules }; render(); break;
      case 'closeSheet': ui.sheet = null; ui.confirmUnhide = false; render(); break;
      case 'preset': patchPost(d.post, L.PRESETS.filter(function (p) { return p.id === t.value; })[0].patch, ui.sheet.rules); break;
      case 'setField': patchPost(d.post, (function () { var o = {}; o[d.field] = d.field === 'likesEnabled' ? t.value === 'true' : t.value; return o; })(), ui.sheet.rules); break;
      case 'curHide': patchPost(d.post, { countDisplay: t.checked ? 'hidden' : 'exact' }, 'current'); break;
      case 'hideToggle':
        if (state.rules === 'current') { toast(FAIL.not_available_today); render(); break; }
        if (t.checked) { L.setHideMyLikes(state, state.viewerId, true, 'proposal'); ui.confirmUnhide = false; } else ui.confirmUnhide = true;
        render(); break;
      case 'confirmUnhide': L.setHideMyLikes(state, state.viewerId, false, 'proposal'); ui.confirmUnhide = false; render(); break;
      case 'keepPrivate': ui.confirmUnhide = false; render(); break;
      case 'follow': L.setFollow(state, state.viewerId, d.user, !L.follows(state, state.viewerId, d.user)); render(); break;
      case 'compare': ui.sheet = null; var rr = route(); navigate('#/compare/' + ((rr.name === 'p' || rr.name === 'compare') && rr.id ? rr.id : 'p_bob_1')); break;
      case 'reset': state = D.buildSeed(); ui.sheet = null; ui.sc = -1; ui.step = -1; ui.inspect = null; ui.confirmUnhide = false; ui.draft = { img: 0, caption: '', preset: 'public_exact' }; ui.hist = []; navigate('#/feed'); break;
      case 'scenario': ui.sc = +d.i; ui.step = -1; render(); break;
      case 'step': runTo(ui.sc, +d.i); break;
      case 'next': runTo(ui.sc, ui.step + 1); break;
      case 'prev': runTo(ui.sc, ui.step - 1); break;
      case 'draftImg': ui.draft.img = +d.i; render(); break;
      case 'draftPreset': ui.draft.preset = t.value; break;
      case 'share':
        var pr = L.PRESETS.filter(function (p) { return p.id === ui.draft.preset; })[0] || L.PRESETS[0];
        var res = L.createPost(state, state.viewerId, { image: D.PHOTOS[ui.draft.img].file, caption: ui.draft.caption, settings: pr.patch });
        state.posts[state.posts.length - 1].alt = D.PHOTOS[ui.draft.img].alt;
        ui.draft = { img: 0, caption: '', preset: 'public_exact' }; navigate('#/p/' + res.post.id); break;
      case 'cfg': state.config[d.key] = t.checked; render(); break;
      case 'inspect': ui.inspectLiker = t.value; ui.inspect = null; render(); break;
    }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-action]');
    if (!t) { if (e.target.id === 'modal' && ui.sheet) { ui.sheet = null; render(); } return; }
    if (t.tagName === 'SELECT' || (t.tagName === 'INPUT' && t.type !== 'button')) return;
    act(t.dataset.action, t);
  });
  document.addEventListener('change', function (e) {
    var t = e.target.closest('[data-action]');
    if (t && (t.tagName === 'SELECT' || t.type === 'radio' || t.type === 'checkbox')) act(t.dataset.action, t);
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'caption') ui.draft.caption = e.target.value; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); } });
  window.addEventListener('hashchange', function () { if (/^#\//.test(location.hash) && location.hash !== ui.route) { ui.route = location.hash; render(); } });

  window.LikeLab = { getState: function () { return state; }, runTo: runTo };
  render();
})();
