# recipe-book

LaTeX recipe books. Every recipe is its own file in a `recipebox`, so the same
recipe can appear in more than one book.

## Books

| File | What it is |
| --- | --- |
| `main.tex` | **George's Recipe Book** — everything, split into chapters by how it's cooked |
| `Palmer Recipe Book.tex` | **GP's Recipe Book** — the easier course recipes (Fakeaways, Italian) for the flat |
| `Preview.tex` | Quick preview of a handful of recipes |
| `To_Add.tex` | Checklist of recipe ideas for every chapter, built from each folder's `Ideas.tex` |

## Recipe folders

| Folder | Chapter in `main.tex` |
| --- | --- |
| `InstantPot/` | Instant Pot & Pressure Cooker |
| `SlowCooker/` | Slow Cooker |
| `Stovetop/` | Stovetop |
| `Oven/` | Oven |
| `Breakfast/`, `Snacks/`, `Shakes/`, `Desserts/`, `Baking/` | One chapter each |
| `Fakeaways/`, `Italian/` | Cooking-course recipes. Used by Palmer, and placed by method in `main.tex` |
| `Sides/` | Salads & Sides (new recipes go here; the course salad and asparagus stay in `Italian/`) |
| `LowCarb/` | Low Carb (high-protein, very low-carb meals; each file has a `% method:` line) |
| `BreadMaker/` | Bread Maker (Panasonic SD-2501 NZ recipes: machine loaves, doughs, and a tea bread) |

Each folder (except the course folders) also has an `Ideas.tex`: a checklist of
recipes that could go in that chapter. `To_Add.tex` shows them all in one PDF.
Tick an idea with `\done`, or delete its line once the recipe is in the book.

Recipes converted from earlier recipe books start with a `% From ...`
comment saying where they came from (those books have since been removed).
Those from `recipe_book.tex` have `--` for the time because the original
didn't give one.

## Adding a recipe

1. Save it as `Folder/Recipe_Name.tex` (no spaces or `&` in the file name).
2. Add it to the right chapter in `main.tex`, which keeps chapters in title order:

   ```
   python3 tools/add_to_book.py "Slow Cooker" SlowCooker/Recipe_Name
   python3 tools/add_to_book.py "Salads \& Sides" --group "Rice & grains" Sides/Recipe_Name
   ```

   Salads & Sides is split into groups (`\recipegroup{...}` lines in
   `main.tex`), so new sides need `--group`: "Salads", "Rice & grains" or
   "Vegetables & potatoes". Other books still take a plain line:

   ```latex
   \newpage
   \input{InstantPot/Recipe_Name}
   ```

### Ingredient style

Write each ingredient as amount, unit, ingredient, then any preparation after
a comma:

```latex
\item 500\,g lean beef mince
\item 1 large onion, diced
\item 3 garlic cloves, crushed
\item 2 cans (400\,g) kidney beans, drained and rinsed
\item 1\nicefrac{1}{2} cups chicken stock
```

- Metric units with a thin space (`500\,g`, `250\,ml`, `1\,L`); spoons as
  `tbsp` and `tsp`; fractions with `\nicefrac`.
- NZ names: beef mince, chicken stock, capsicum, courgette, spring onions,
  plain flour, cornflour, yoghurt, coriander.

`python3 tools/standardise_ingredients.py` rewrites recipes into this style.
It's safe to run again after adding new recipes; it only changes
lines that don't match yet.

Recipe files can use `recipebox`, `ingredients`, `method` (optionally
`\begin{method}[Rice (Rice Cooker)]` for a custom heading), `notes`,
`notelist`, `variationbox` and `\nutritiontable`.

## Meal planner

`planner/index.html` is a web page for planning the week: choose how many meals
to cook (1 to 7) and what kind each one is (Any, Slow cooker, Instant Pot or
Quick), plus extras, with a combined shopping list
grouped by aisle. It's built from the recipe files, so after adding or
changing recipes, rebuild it:

```
python3 planner/build.py
```

This reads the chapters in `main.tex`, writes `planner/recipes.json` and
regenerates `planner/index.html` from `planner/template.html`.

### Nutrition estimates

The build also estimates calories, protein, carbs and fat per serving from
each recipe's ingredients (`planner/nutrition.py` holds the per-100 g values
and typical weights, such as one onion or a cup of flour). They show on every
recipe in the planner, power the "30 g+ protein" filter and the weekly totals,
and appear under Servings/Time in the PDF books via the generated
`recipe_info.tex`. A recipe's own `\nutritiontable` takes priority. Estimates
are for comparing recipes, so expect them to be within about 10-15%.

Lines marked "(optional)" don't count. Rice, pasta, salad or cheese "to serve"
or "extra to top" does count when it has an amount ("1½ cups rice, to serve"),
and doesn't when it has none ("coriander, to serve"). If a new ingredient isn't
in `nutrition.py` or `prices.py` it's left out of the totals: the build prints
its name and the tests fail. Add the value with a comment saying where it's
from, such as the USDA food number, the packet or the shop. Lime leaves are the
one exception (they weigh next to nothing, and no NZ price was found).

### Tags and storage notes

Each recipe also gets tags for the planner's filters and the books:
**Freezer-friendly**, **Vegetarian**, **Dairy-free**, **Under 30 min** and
**Uses leftovers**. They're worked out automatically from the ingredients,
time and notes (see `diet_tags` in `planner/build.py`). To correct one, add a
comment line anywhere in the recipe file:

```latex
% tags: +freezes -vegetarian
```

The planner also shows a **Storage** box on each recipe, pulled from the
fridge, freezer and reheating advice in its notes.

### Scaling

Open any recipe in the planner and pick ½×, 1×, 1½×, 2× or 3× under
**Make**. The ingredient amounts and servings update, and for planned meals
the shopping list and weekly totals follow. Only the leading amount on each
ingredient line changes (so "2 cans (400 g)" becomes "4 cans (400 g)");
cooking times aren't adjusted.

### Undoing Start next week

**Start next week** (under **More** on the week tab; it becomes the main button
from Saturday, or once every meal is cooked) saves the week to Recent weeks and clears it. Straight
after, an **Undo** button shows for a few seconds, and until you plan
something new the week tab offers **Bring back the week of ...**, which
restores the meals, nights and shopping ticks. For an older week, tap **Use this
week again** under Recent weeks to put its meals back on the plan (nights
and ticks aren't kept for those).

### Favourites, ratings and history

Star recipes as favourites and rate them 1-5 in the planner. Ticking
**Cooked** on a planned meal logs the date (shown as "Cooked 3 times · last on
12 Oct") and asks for a rating. **Pick for me** and **Shuffle all** favour
favourites (3×) and well-rated recipes (4★ 2×, 5★ 3×), rarely pick 1-2★ ones,
and skip anything cooked in the last 28 days or planned in the last four
weeks.

### Cooking mode

**Start cooking** on any recipe opens a full-screen view: a "Get ready"
ingredient checklist, then one step at a time in large text with the
ingredients that step uses (at the chosen scale). Swipe, tap Next/Back or use
the arrow keys. Steps that mention a time get a one-tap timer that beeps and
vibrates, and the screen stays on while cooking mode is open (on browsers that
support it). Timers stop if the app is closed.

**Finish** on the last step opens one screen to rate the meal, log what you ate
and say how many portions went in the fridge and freezer. It starts with one
serve and the spare portions filled in. **Save** also marks the meal as cooked,
and **Undo** takes it all back. Rating and leftovers are shared with your
household; the food log stays on your phone. **Back** or **Exit** saves nothing.

### Copy a recipe

**Copy recipe** on any recipe copies it as plain text, ready to paste into a
message or notes app: title, servings and time, ingredients at the chosen
scale, the numbered method and the notes. In GP's planner it also lists his
dairy-free swaps.

### Ticking the shopping list

A tick remembers how much you bought. If you then add a meal or scale one up,
the item comes back asking for the difference ("500 g more"), on the page and
in the shared or copied list. Needing less keeps it ticked, and so does needing
up to 5% more. Spices, sauces and other "Pantry: check first" items stay ticked
whatever the amount, since you buy those by the jar. Ticks made before this was
added count as done until you untick them or start the next week.

### Pantry

Tap **Have it** on a shopping-list item you always keep at home and it moves
to a collapsed **At home** section, off the list and out of the shared/copied
text, for every future week. **Spices & staples are at home** does the whole
"Pantry: check first" aisle at once. Ran out? Tap the item under **At home** to
put it back. The pantry syncs with the rest of the planner when sharing.

### The week tab

Meals are listed in the order you'll eat them. Each card has its night, start
time and **Cooked** tick; **Change** opens Swap, Browse, the kind of meal and
Remove. **More** holds the things you need less often: Start next week, Shuffle
all meals, Prep session, and the mince and protein filters for Shuffle and Pick
for me. Extras and Leftovers only take up room when there are some, and **Day
by day**, **Your last 7 days** and **Recent weeks** are folded away at the
bottom. **Menu** in the header has who you're planning for, Profile, Share and
the recipe book PDFs.

### Nights and start times

Pick a night on each meal's card (or tap **Spread over the week**, which shows
while a meal has no night). Set your dinner time under **Day by day** or in
Profile, and the planner uses each
recipe's cooking time to say when to start: "Get the slow cooker going:
11:15 am". The night before, it reminds you of the recipe's advance prep, or
to move the meat from the freezer to the fridge. Today's jobs show in a box at
the top of the planner, and **Day by day** lists the whole week. **Add to
calendar** there downloads a calendar file with an
alert for each reminder. Swapping a meal keeps its night, and the nights sync
when sharing. Recipes with no time in the book use a typical time (8 hr slow
cooker, 50 min pressure cooker, 30–45 min quick) and say it's a guess.

### Food log

The **Food log** tab tracks calories, protein, carbs and fat for each day
against your own targets. Under **Your targets**, enter sex, age, height,
weight, activity and goal and tap **Work them out**: calories come from the
Mifflin-St Jeor formula (about 20% below maintenance to lose weight, 300 kcal
above to build muscle), protein is 1.6-2 g per kg of body weight, fat is 25%
of calories and carbs are the rest. Every number can then be changed by hand.

Add food by searching your recipes (½, 1, 1½ or 2 serves, using each recipe's
estimate), tapping a meal planned for that night, re-adding something from
**Recent**, or **Quick add** for anything else (type its calories and
macros). **Log a serve** on any recipe adds one serve to today. Entries are
grouped into breakfast, lunch, dinner and snacks, and **Last 7 days** shows
daily calories and protein with a tick for days on target.

The log is private to each device: it's stored separately from the meal
plan, so it isn't shared with your household or synced between devices.

**Scan a barcode** opens the camera (or type the number under the barcode)
and looks the product up in [Open Food Facts](https://world.openfoodfacts.org),
a free shared database; enter how many grams you had. Products you've found
are remembered on the device. Scanning uses the browser's barcode reader
where there is one (Chrome on Android) and otherwise loads ZXing from
jsDelivr, so the first scan needs a signal.

**Weight** logs a weigh-in for the day and charts the last 12 weeks, with a
line for the 7-day average. If that trend is 2 kg or more away from the
weight your targets use, it offers to update them. **Last 4 weeks** charts
daily calories and protein against your targets and shows your average
protein at each meal.

### Leftovers and freezer

Ticking **Cooked** on a planned meal puts the spare portions in
**Leftovers** on the week tab (servings, times the scale, minus the number of
people eating each meal, which you can set in Profile). Each lot shows where it is
and when to eat it by: 3 days in the fridge, about 3 months frozen. **Eat
one** takes a portion and logs it in your food log; **Freeze** and **Thaw in
fridge** move it and restart the clock. Fridge leftovers also appear in the
food log's Add food. Leftovers are shared with your household. Unticking
Cooked the same day takes them back off.

### Costs

Every recipe shows a rough cost per serve, the week tab and shopping list
show what the week's ingredients cost, and the recipe filters include
**Under $3 a serve** and **Cheapest first**. Costs are worked out from the
weight of each ingredient (the same weights the nutrition estimates use) and
rough NZ prices per kg in `planner/prices.py`. They count what the recipe
uses, not whole packets. Change any price under **Shopping > Prices**; your
prices are saved and shared with your household. Add a line to `prices.py`
for an ingredient that isn't priced yet.

### What can I make?

On the Recipes tab, **What can I make?** lists the main ingredients from your
recipes to tick off. Recipes that use them are ranked by how few other things
they need, with ones using your meat first. Spices, oils, sauces, stock and
anything in your pantry count as had unless you untick that.

### Adding recipes in the planner

**Add a recipe** on the Recipes tab saves a recipe in the planner itself:
name, chapter, servings, time, ingredients (one per line, amount first) and
method. It's shared with your household and works like any other recipe:
planning, the shopping list, cooking mode, costs and the food log. Nutrition
is estimated from the ingredients unless you type it in. To put it in the
PDF, open it and tap **Copy for the book**: that copies the recipe as LaTeX
with the file name and `add_to_book.py` command at the top. Save it in that
folder, run the command, and delete the planner copy once the book version
is published.

### George's and GP's planners

**Planning for** at the top switches between George's planner and GP's. GP's
planner only shows basic recipes: everything in GP's Recipe Book, plus
recipes that take 45 minutes or less with 14 ingredients or fewer and don't
use the slow cooker or Instant Pot. Its week is a number of easy dinners
(three to start with) rather than meals of different kinds. Each
planner has its own week, shopping list, favourites, leftovers, prices, added
recipes and food log, saved separately on the device and, when sharing, in
its own copy of the household. The share link opens whichever planner you
shared from (it ends in `&as=gp` for GP's), and a link ending in `#as=gp`
opens GP's planner directly. The limits are `BASIC_MINUTES` and
`BASIC_INGREDIENTS` in `planner/template.html`.

GP is dairy-free, using dairy-free margarine, coconut yoghurt, coconut cream
and lactose-free milk and cheese instead. His planner shows a **Dairy-free**
box on any recipe with dairy (and on the cooking mode's Get ready screen),
and his shopping list names the swap ("Dairy-free margarine", not "Butter").
Lines that already give a dairy-free option, as in GP's book, are left as
they are. The swaps are `DAIRY_SWAPS` in `planner/template.html`.

### One shopping trip for both

On the Shopping tab, **Include GP's list** (or George's, from GP's planner)
adds the other planner's meals to your list, with each item tagged George,
GP or Both. A tick on either list shows on both, and unticking clears it on
both. It reads the other planner from the same device, or live from the
shared household when sharing is on. The setting is remembered per device.

### Plan my week

**Plan my week** on the week tab asks for a budget for the week's meals and
a minimum protein per serve, then tries a few hundred combinations and picks
the best fit. It favours favourites and good ratings, skips recently cooked
meals, and (optionally) prefers meals that share ingredients so nothing is
half-used. If nothing fits it shows the closest and says so.

### Prep session

**Prep session** (under **More** on the week tab) turns the week's meals into a batch-cooking plan: the
cooking order (longest first, and which appliances can run at once), what to
defrost the night before, every fresh ingredient to chop in one list (with
the recipes that need it), and how many portions to store. **Print freezer
labels** (also under Leftovers) prints labels 2 across with the name, date
cooked, use-by date, calories and protein per portion, and reheating advice.
Choose "Save as PDF" in the print dialog to keep them.

### Hands-free cooking

In cooking mode, **Read aloud** speaks each step as you reach it, and
**Voice** listens for "next", "back", "repeat" and "stop" so you don't need
to touch the phone. Voice control works in Chrome and Edge (Android or
computer); Read aloud works in every browser. Words the planner says itself
are ignored, so a step that contains "next" won't skip ahead.

### Swaps, weekly summary and ideas

- **Out of something?** on each recipe lists swaps for its ingredients
  (`SWAPS` in `planner/template.html`).
- **Your last 7 days** at the bottom of the week tab shows meals cooked and what they cost, average daily protein,
  weight change, leftovers thrown out (the **Throw out** button under
  Leftovers counts them) and your best-rated new recipe.
- **Ideas** on the Recipes tab lists the ideas from every folder's
  `Ideas.tex` that aren't in the book yet. **Write it up** starts an Add a
  recipe draft with the name and chapter filled in.

### Profile

**Profile** (under **Menu**) opens the current planner's profile (George's and
GP's are separate):

- **Name**, used in the planner's title.
- **Goals and defaults:** protein per serve (sets the "g+ protein" filters
  and Plan my week), the week's budget (Plan my week's starting point),
  people eating each meal (leftovers) and dinner time (Day by day).
- **Likes and dislikes:** ingredients to favour (picked twice as often) or
  avoid (skipped by Pick for me, Shuffle, Plan my week and What can I make,
  and noted on recipe cards).
- **Your swaps:** shown on recipes, in cooking mode and on the shopping
  list. GP's start as his dairy-free swaps; **Add lighter swaps** adds lite
  coconut milk, Greek yoghurt for sour cream and similar.
- **Body and daily targets** and **Weight** from the Food log, which stay on
  the device.

Everything except the body stats is saved with the planner, so it follows
it to other devices when sharing.

### Meals this week

On the week tab, **Meals this week** sets how many meals to cook (1 to 7),
and **Change** on each meal card has its type: **Any** (any cooking method), **Slow cooker**,
**Instant Pot** or **Quick** (stovetop or oven). Pick for me, Shuffle all,
Plan my week and browsing for a meal all follow the type. Changing a meal's
type clears its recipe if it no longer fits. New meals start as Any. It
starts as one slow cooker, one Instant Pot and one quick meal. GP's planner
can change the number of dinners; they're always easy stovetop or oven meals.

### Low carb

The **Low Carb** chapter (George's book) has 30 high-protein, very low-carb
meals in six groups: salads and cold bowls, stir-fries, hot meat and veg, slow
cooker, Instant Pot and quick. Each file says how it's cooked with a
`% method: stovetop` (or `oven`, `slow`, `pressure`) line, so the planner can
put it in the right slot of the week and work out start times and leftovers.

Every recipe in the Low Carb chapter, plus any other main or side that comes
out at 15 g carbs or less a serve (with carbs giving no more than a quarter of
the calories), gets a **Low carb** tag and filter chip. Carbs are estimated
from the ingredients and include fibre, so they read a little higher than the
"digestible carbs" in the original recipes. **Low-carb meals only** in Profile
makes Pick for me, Shuffle and Plan my week choose low-carb recipes. The Low
Carb chapter is kept out of GP's planner.

### Sharing between people

With Firebase set up, **Share the planner** appears under **Menu** in the header. It
creates a household link; everyone who opens it sees the same week, shopping
list ticks, scales, favourites and ratings, live. The food log is never shared.

- **Two people at once:** each meal, extra, tick and rating is sent on its own,
  so they don't overwrite each other. If you both change the same meal, the
  last change wins.
- **No signal:** every change is saved on the phone straight away. Anything the
  household hasn't had yet is kept, even if you close the app, and is added to
  the household's plan when you're back online.
- **Joining:** opening a link replaces the plan on your phone, so it asks first
  and keeps a copy (the last three). To get one back, choose **Stop sharing on
  this device**, then pick it under **Share the planner**.
- **Older copies of the app:** a phone that hasn't updated yet may not have a
  new recipe. It keeps the meal on the plan and says to reopen the app.

How it works: the browser keeps the plan and a second copy as the household
last had it. The difference between the two is what still has to be sent. Plans
saved before this was added carry over; if a phone's plan doesn't match the
household's the first time, the household's wins and the phone's is kept as one
of those copies. `firestore.rules` hasn't changed.

One-time setup (free Firebase Spark plan):

1. At <https://console.firebase.google.com>, add a project (Analytics off).
2. **Build > Firestore Database > Create database**, production mode, a nearby
   location (e.g. `australia-southeast1`).
3. On its **Rules** tab, paste `firestore.rules` from this repo and publish.
4. **Project settings > Your apps > Web (`</>`)**, register an app, and copy
   the `firebaseConfig` values into `planner/sync-config.json`:

   ```json
   { "apiKey": "...", "authDomain": "...", "projectId": "...",
     "storageBucket": "...", "messagingSenderId": "...", "appId": "..." }
   ```

These values identify the project rather than grant access, so they're safe
to commit; the rules are what protect the data. Households can only be read
or changed by someone with their link.

## Website

Every push to `main` runs `.github/workflows/publish.yml`, which rebuilds the
planner, compiles `main.tex` and `Palmer Recipe Book.tex` to PDF, and publishes
them to GitHub Pages:

- Planner: <https://geosaurus98.github.io/recipe-book/>
- Books: [`books/main.pdf`](https://geosaurus98.github.io/recipe-book/books/main.pdf)
  and [`books/palmer.pdf`](https://geosaurus98.github.io/recipe-book/books/palmer.pdf)

So there's no need to run `build.py` before pushing, though it's handy for
checking changes locally. Progress and errors show on the repo's Actions tab.

Before publishing, the workflow runs two sets of checks, and a failure stops
the site from updating (the Actions tab shows what broke):

- `python -m unittest discover tests` checks every recipe file parses, has
  ingredients and steps, uses known aisles and gets a sensible nutrition
  estimate, and that both books only include files that exist.
- `python tests/run_planner_tests.py` opens the built planner in headless
  Chrome (or Edge) and works through it: every recipe and cooking-mode step,
  scaling, the shopping list and pantry, sync updates, the day-by-day plan and
  calendar file. Run `python planner/build.py` first when running it locally.

The planner works as a home-screen app: open the planner link on your phone,
then use **Share → Add to Home Screen** (iPhone, in Safari) or **⋮ → Add to
Home screen** (Android, in Chrome). It opens full-screen and still works with
no signal. The icon is drawn by `tools/make_icons.py` (needs Pillow); the app
settings are in `planner/manifest.webmanifest` and `planner/sw.js`. If you
change `sw.js`, bump the `CACHE` name in it so phones pick up the new version.
