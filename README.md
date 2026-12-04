# Trustagram: like privacy prototype (17-200)

**Live demo: https://likelab-prototype.vercel.app**

Trustagram is an Instagram-style web prototype we built for 17-200 Ethics and Computing (Fall 2026, Group 16: Daniel Mas Pizarro, Siya Bajaj, Imani Smith). It shows three changes to how likes are shown, and compares each one with how Instagram works today.

It uses synthetic data and AI-generated photos. It is not affiliated with Instagram or Meta.

## What it shows

There are two levels of privacy:

- **Level A, creator control:** the person who made the post decides what other people can see on it.
  - Feature 1: Like info creator-only. Only the creator sees the like count and the list of who liked the post.
  - Feature 2: Turn off likes. Nobody else sees a like button on the post.
- **Level B, liker control:** a person decides whether their own likes show up on other people's posts.
  - Feature 3: Personal Like Visibility. When it is on, your likes are hidden on every post, whatever the creator chose, and that includes likes you made in the past.

## How to run the demo (about 3 minutes per scenario)

1. Open https://likelab-prototype.vercel.app. You start signed in as Alice.
2. Click **Presenter mode** at the top right. The panel has three tools:
   - a rule switch between **Instagram today** and **Our proposal**,
   - the guided scenarios,
   - an inspector that shows what each user can see.
3. Pick a scenario and step through it. Each step changes who is viewing and which rules apply, and it shows a line to say out loud.
   - **Scenario 1: Hiding the number is not hiding people** (Feature 1). Today, when Bob hides his like count, anyone can still open the list of likers and count them. With our proposal, only Bob can open the list.
   - **Scenario 2: Why Alice needs her own control** (Feature 3). Alice turns on Personal Like Visibility. You then see what Dan, Alice and Bob each see.
   - **Scenario 3: Creators protect likers without losing numbers** (Features 1 and 2). A popular post shows its like count but keeps the list private, and a small creator turns likes off.
4. To see one post under both sets of rules, use the side-by-side view, for example `#/compare/p_bob_2`.

## Run it locally

It is a static site with no build step. Clone the repo and open `index.html` in a browser, or start a local server:

```
python3 -m http.server 8000
```

## Files

| File | What it does |
|---|---|
| `logic.js` | The visibility rules (Level A and Level B), with no DOM code |
| `data.js` | The synthetic users, posts and likes |
| `scenarios.js` | The three guided walkthroughs |
| `app.js` | The interface. Every visibility decision comes from `logic.js` |
| `index.html`, `styles.css` | The page and its styles |
| `vercel.json` | Deployment config for Vercel |
