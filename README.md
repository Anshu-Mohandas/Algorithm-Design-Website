# TreeSpace 3D

Explore. Interact. Understand.

An interactive site for learning **interval trees**, **AVL trees** and **Red-Black trees**. You run the real algorithms, watch the tree move in 3D, and read why each step happens. It runs entirely in the browser, with no backend, database or environment variables.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.19 or newer (22 LTS is a good choice). Check with `node -v`. Open a terminal in this folder, then:

| Task | Command |
|---|---|
| 1. Install dependencies | `npm install` |
| 2. Run locally | `npm run dev`, then open the address it prints |
| 3. Run the tests | `npm test` |
| 4. Build for production | `npm run build` (output goes to `dist/`) |
| Check the production build | `npm run preview` |

If PowerShell says that running scripts is disabled, use Command Prompt instead, or type `npm.cmd` in place of `npm`.

## Deploy to Vercel

**From the terminal**

```bash
npx vercel          # first run: sign in, accept the defaults, get a preview link
npx vercel --prod   # publish to your public address
```

**From GitHub:** push this folder to a repository, open [vercel.com/new](https://vercel.com/new), import the repository and press Deploy. Vercel detects Vite. Each later push deploys again.

`vercel.json` sends every path to `index.html`, so links such as `/learn/avl` also work after a refresh.

## Deploy to Netlify

```bash
npm run build
npx netlify-cli deploy --dir=dist          # preview
npx netlify-cli deploy --dir=dist --prod   # public
```

Or import the repository at [app.netlify.com](https://app.netlify.com). `netlify.toml` already has the build command, the output folder and the redirect rule.

## What is inside

| Page | Path |
|---|---|
| Home | `/` |
| Visualisers | `/interval`, `/avl`, `/red-black` |
| Lessons (beginner and technical) | `/learn`, `/learn/interval`, `/learn/avl`, `/learn/red-black` |
| Comparison | `/compare` |
| Challenges | `/challenges` |

**Keyboard:** Space plays and pauses, the left and right arrow keys move one step.

**Share an example** with a link. Values are inserted in order, then the operation plays:

```
/avl?build=30,10,40,5,20&op=insert&value=25
/red-black?build=25,30,80,50&op=delete&value=25
/interval?build=15_20,10_30,17_19&op=findAll&value=14_16
```

## How it works

```
operation  ->  algorithm (plain TypeScript)  ->  trace of steps  ->  step player  ->  3D scene + step panel
```

Each algorithm takes a tree and returns a **trace**: a list of steps. Every step holds a complete copy of the tree at that moment, the explanation, the condition that was tested, the changes and the role of each node. The scene draws whatever tree is in the current step, so it cannot show something the algorithm did not do. Going backwards is just showing an earlier step.

Nodes keep the same id for life. That is why a rotation shows the same spheres moving to new places.

```
src/
  algorithms/      No React or Three.js in here
    core.ts          Working tree, rotation, step recorder, shared BST search and removal
    intervalTree.ts  avlTree.ts  redBlackTree.ts  traversal.ts
    validate.ts      Property checks that recompute everything from scratch
    index.ts         Run any operation by name
  visualization/   Layout, animation, camera, lights, text labels
  components/      3D nodes and edges, panels, controls, 2D drawings
  pages/           One file per page
  hooks/           Visualiser state, page title and accent, media queries
  data/            Lessons, presets, pseudocode, complexity, colours
  utils/           Input parsing, challenge generator
  tests/           Vitest suites
```

## Choices worth knowing

- **The interval tree does not balance itself.** It is the standard augmented BST, so costs are O(h), and h can reach n for sorted input. Load the "Sorted input" example to see it.
- **Intervals are closed.** [30, 40] and [40, 45] overlap because they share 40.
- **Intervals with the same low** are ordered by their high endpoint. Exact duplicates are rejected, as are duplicate keys.
- **Height of a leaf is 1** in the AVL tree, and NIL has height 0. Some books start at 0 and -1. Balance factors are the same either way.
- **Deletion with two children** uses the in-order successor and moves the node itself, as in CLRS. Books that use the predecessor can give a different, equally valid tree.
- **Limits:** whole numbers from -999 to 999, and up to 63 nodes.

## Tests

`npm test` covers:

- Thousands of random insertions, deletions and searches on each tree. The result is compared with a simple list or set, and every property is checked after each operation.
- All four AVL rotations, deletions that need more than one rotation, and every Red-Black insertion and deletion case on both sides.
- Interval queries compared with brute force, including touching endpoints and no overlaps.
- Empty trees, single nodes, duplicates, missing keys, root deletion, and sorted input in both directions.
- Every built-in example does what its label says, every step has a matching line of pseudocode, and nodes never overlap in the layout.
