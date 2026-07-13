# App Icon Concepts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce six selectable visual directions for the memo app icon, then convert the chosen direction into the complete Expo icon asset set.

**Architecture:** Concept artwork is created as deterministic SVG so geometry and safe-area behavior remain controllable. A local comparison page renders every concept at large, launcher, and favicon sizes; final PNG assets are exported only after the user chooses a direction.

**Tech Stack:** SVG, HTML/CSS, Node.js, Expo asset configuration, bundled image conversion tools

---

### Task 1: Create the six icon concepts

**Files:**
- Create: `artifacts/icon-concepts/technology.svg`
- Create: `artifacts/icon-concepts/retro.svg`
- Create: `artifacts/icon-concepts/pop.svg`
- Create: `artifacts/icon-concepts/mainstream.svg`
- Create: `artifacts/icon-concepts/minimal.svg`
- Create: `artifacts/icon-concepts/soft-realism.svg`

- [ ] **Step 1: Draw the shared memo symbol**

Use a centered folded-note silhouette with one bold record line. Keep all essential geometry inside the central 66% of the 1024 x 1024 view box so Android launcher masks do not crop it.

- [ ] **Step 2: Apply six distinct visual languages**

Use these fixed directions:

```text
technology: near-black background, cyan/green luminous geometry
retro: warm paper, dark green ink, muted red print accent
pop: saturated coral, yellow, blue and green dimensional layers
mainstream: white/light gray background, dark green symbol
minimal: black and white, flat silhouette, maximum small-size clarity
soft-realism: pale paper, restrained shadow, green record line
```

- [ ] **Step 3: Validate SVG structure**

Run:

```powershell
Get-ChildItem artifacts\icon-concepts\*.svg | Select-String -Pattern '<svg|viewBox="0 0 1024 1024"'
```

Expected: all six files contain an SVG root and the same 1024 x 1024 view box.

### Task 2: Build the visual comparison

**Files:**
- Create: `artifacts/icon-concepts/index.html`

- [ ] **Step 1: Start the local visual companion**

Run:

```powershell
python -m http.server 4173 --bind 127.0.0.1 --directory artifacts\icon-concepts
```

Expected: the comparison page is available at `http://127.0.0.1:4173/index.html`.

- [ ] **Step 2: Render each concept at three sizes**

The comparison page must show each design at approximately 192 px, 64 px, and 32 px, plus circular and rounded-square mask previews. Each card must be selectable and labeled with its style name.

- [ ] **Step 3: Inspect the page**

Open the local comparison URL and verify that all six cards load, no icon is clipped, and labels do not overlap.

### Task 3: Collect the selected direction

**Files:**
- Read: `artifacts/icon-concepts/index.html`

- [ ] **Step 1: Ask the user to select a card**

Provide the local comparison URL and ask the user to click one preferred direction.

- [ ] **Step 2: Read the selection**

Use the user's written style name or card number as the final selection. Do not replace application assets before a direction is selected.

### Task 4: Export the final Expo asset set

**Files:**
- Modify: `assets/images/icon.png`
- Modify: `assets/images/android-icon-foreground.png`
- Modify: `assets/images/android-icon-background.png`
- Modify: `assets/images/android-icon-monochrome.png`
- Modify: `assets/images/splash-icon.png`
- Modify: `assets/images/favicon.png`

- [ ] **Step 1: Preserve the current assets**

Create versioned backups under `artifacts/icon-backup-v1/` before replacing any project resource.

- [ ] **Step 2: Export selected artwork**

Export a 1024 x 1024 full icon, transparent adaptive foreground, matching adaptive background, one-color monochrome image, splash symbol, and favicon. Preserve the selected concept's geometry and palette.

- [ ] **Step 3: Verify image dimensions and alpha**

Inspect every output with an image metadata tool. Expected: all configured files exist, foreground and monochrome assets have alpha, and the full icon is 1024 x 1024.

- [ ] **Step 4: Run project checks**

Run:

```powershell
npm run typecheck
npm run lint
npm test
npx expo config --type public
```

Expected: all commands exit successfully and Expo resolves every configured icon path.

- [ ] **Step 5: Review launcher masks**

Render the selected icon under circular, squircle, and rounded-square masks at launcher size. Expected: the folded corner and record line remain visible in every mask.
