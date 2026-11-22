/*
 * scenarios.js - the three guided walkthroughs (~3 minutes each). Declarative: each step sets who is
 * viewing, which rule set is active, which screen is open, and applies scripted setting changes (ops).
 * "Go to step N" always rebuilds the world and replays the ops of steps 0..N, so any step can be opened directly.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LikeScenarios = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return [
    {
      id: 's1',
      title: '1 · Hiding the number is not hiding people',
      level: 'Level A · creator control (Feature 1)',
      steps: [
        { title: 'Today: Bob hides his like count', viewer: 'dan', rules: 'current', route: '#/p/p_bob_2',
          say: 'Bob chose "Hide like count". Dan sees no number, only "Liked by carol and others".' },
        { title: 'Today: but the list is still open', viewer: 'dan', rules: 'current', route: '#/p/p_bob_2',
          open: { type: 'likes', postId: 'p_bob_2' },
          say: 'Tap the line: anyone can open the full list, scroll it and count it (37 rows). Alice is in it. Hiding the number did not hide the people.' },
        { title: 'Proposal: Bob makes like info creator-only', viewer: 'dan', rules: 'proposal', route: '#/p/p_bob_2',
          ops: [{ op: 'preset', user: 'bob', post: 'p_bob_2', id: 'creator_only' }],
          say: 'Same post, new setting. Dan now sees "Likes hidden by creator" and cannot open the list.' },
        { title: 'Proposal: Bob still sees everything', viewer: 'bob', rules: 'proposal', route: '#/p/p_bob_2',
          open: { type: 'likes', postId: 'p_bob_2' },
          say: 'Only the creator can open the full list, organised by relationship. Creators keep their feedback; strangers lose the ability to scan it.' },
        { title: 'Side by side', viewer: 'dan', rules: 'proposal', route: '#/compare/p_bob_2',
          say: 'Same post, same viewer. Left: today. Right: proposal. Note what is still missing here: Alice cannot protect herself on posts where the creator keeps the list public. That is Scenario 2.' }
      ]
    },
    {
      id: 's2',
      title: '2 · Why Alice needs her own control',
      level: 'Level B · liker control (Feature 3)',
      steps: [
        { title: 'Today: Bob keeps his list public', viewer: 'dan', rules: 'current', route: '#/p/p_bob_1',
          open: { type: 'likes', postId: 'p_bob_1' },
          say: 'Bob made no special choice, and that is his right. Dan opens the list on Bob’s sunset post and finds Alice at the top. Alice has no setting that changes this.' },
        { title: 'Today: even the summary names her', viewer: 'carol', rules: 'current', route: '#/p/p_bob_1',
          ops: [{ op: 'preset', user: 'bob', post: 'p_bob_1', id: 'hide_count' }],
          say: 'Even if Bob hides the number, anyone who follows Alice sees "Liked by alice and others".' },
        { title: 'Proposal: Alice turns on Personal Like Visibility', viewer: 'alice', rules: 'proposal', route: '#/u/alice',
          open: { type: 'account' },
          ops: [{ op: 'hide', user: 'alice', value: true }],
          say: 'Level B: Alice controls her own likes on everybody’s posts, whatever the creator chose. It also covers past likes (proposal D4).' },
        { title: 'Proposal: what Dan sees now', viewer: 'dan', rules: 'proposal', route: '#/p/p_bob_1',
          open: { type: 'likes', postId: 'p_bob_1' }, inspect: { postId: 'p_bob_1', liker: 'alice' },
          ops: [{ op: 'preset', user: 'bob', post: 'p_bob_1', id: 'public_exact' }],
          say: 'Bob’s post is public with an exact count, but Alice’s like appears only as an anonymous user. The count still includes it. Open the exposure table on the right.' },
        { title: 'Proposal: what Alice sees', viewer: 'alice', rules: 'proposal', route: '#/p/p_bob_1',
          open: { type: 'likes', postId: 'p_bob_1' },
          say: 'Alice can still like normally and sees her own like marked "private". She did not have to ask Bob for anything.' },
        { title: 'Proposal: what Bob sees', viewer: 'bob', rules: 'proposal', route: '#/p/p_bob_1',
          open: { type: 'likes', postId: 'p_bob_1' },
          say: 'Bob still gets the like in his total, but not Alice’s identity (proposal D2; the group may decide otherwise).' },
        { title: 'Limit: hiding likes is not location privacy', viewer: 'dan', rules: 'proposal', route: '#/p/p_carol_1',
          say: 'Carol’s public photo tags Alice at Riverside Café. Personal Like Visibility does not touch tags, photos or location. We do not claim it does.' }
      ]
    },
    {
      id: 's3',
      title: '3 · Creators: protect likers without losing numbers',
      level: 'Level A · trade-offs (Features 1 and 2)',
      steps: [
        { title: 'Large creator: show the count, protect the list', viewer: 'dan', rules: 'proposal', route: '#/p/p_leo_1',
          ops: [{ op: 'settings', user: 'leo', post: 'p_leo_1', patch: { countDisplay: 'exact', listAccess: 'creator' } }],
          say: 'Leo shows "560 likes" to brands but nobody can scan the list for a particular person. Trade-off: a brand cannot verify the list, only the number.' },
        { title: 'Small creator: turn off likes', viewer: 'maya', rules: 'proposal', route: '#/p/p_maya_2',
          ops: [{ op: 'preset', user: 'maya', post: 'p_maya_2', id: 'likes_off' }],
          say: 'Maya opts out of the like race on this post (Contention 1). She still sees her retained likes privately.' },
        { title: 'Everyone else sees no like button', viewer: 'bob', rules: 'proposal', route: '#/p/p_maya_2',
          say: 'Nobody can like the post. The existing like is not deleted. Trade-off: less public feedback for Maya.' },
        { title: 'Changing her mind later', viewer: 'maya', rules: 'proposal', route: '#/p/p_maya_2',
          open: { type: 'likes', postId: 'p_maya_2' },
          ops: [{ op: 'preset', user: 'maya', post: 'p_maya_2', id: 'public_exact' }],
          say: 'Settings can change after likes exist. Turning likes back on restores the count and the list: nothing was lost.' }
      ]
    }
  ];
});
