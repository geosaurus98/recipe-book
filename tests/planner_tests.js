// Browser tests for the meal planner. run_planner_tests.py opens the built
// planner with this file added at the end of the page (after a snippet that
// clears saved data and records errors), then collects the results. It
// drives the real page: every recipe, every tab, cooking mode, scaling, the
// shopping list and the day-by-day plan.
const results = { passed: 0, failed: [] };
const w = window;
const run = src => (0, eval)(src);  // global eval reaches the planner's own let/const variables
function check(name, ok, detail) {
  if (ok) results.passed++;
  else results.failed.push(detail === undefined ? name : `${name}: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
}
function eq(name, got, want) { check(name, JSON.stringify(got) === JSON.stringify(want), { got, want }); }
function test(name, fn) {
  try { fn(); } catch (e) { results.failed.push(`${name}: threw ${e && e.stack || e}`); }
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = sel => document.querySelector(sel);
const click = el => el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
const pageErrors = window.__errors;

// Saving, sharing and shopping ticks: run in both planners. The household is
// played by receive() and a stand-in for Firestore that records what's sent.
async function sharedTests() {
  const S = f => run(`(${f})()`);
  const quiet = async () => { run("clearTimeout(saveTimer)"); await run("flush()"); };
  S(() => { window.__kept = { state: clone(state), confirm: window.confirm }; });

  test("every change is on the phone at once", () => {
    S(() => commit(s => { s.rating.quicksave = 4; }));
    eq("saved before the half second is up", S(() => JSON.parse(localStorage.getItem(LOCAL_KEY)).rating.quicksave), 4);
  });

  test("what changed, one meal or item at a time", () => {
    eq("a meal", run(`diffState({slots:{a:null,b:null}}, {slots:{a:"x",b:null}})`), [[["slots", "a"], "x"]]);
    eq("an extra", run(`diffState({extras:["a","b"]}, {extras:["b","c"]})`), [[["extras"], ["b", "c"], { add: ["c"], remove: ["a"] }]]);
    eq("key order doesn't count", run(`diffState({days:{x:{a:1,b:2}}}, {days:{x:{b:2,a:1}}})`), []);
    eq("a new type of meal keeps its place", run(`diffState({meals:[{key:"a",type:"any"},{key:"b",type:"any"}]}, {meals:[{key:"a",type:"slow"},{key:"b",type:"any"}]})`)[0].length, 2);
    eq("putting changes back", run(`applyOps({slots:{a:"x"},extras:["a"],checked:{q:true}}, diffState({slots:{a:null,b:null},extras:[],checked:{q:true}}, {slots:{a:null,b:"y"},extras:["c"],checked:{}}))`),
      { slots: { a: "x", b: "y" }, extras: ["a", "c"], checked: {} });
  });

  test("unsent changes go back on top of the household's plan", () => {
    S(() => {
      const ids = visibleRecipes().map(r => r.id), k = SLOTS.map(x => x.key);
      window.__t = { ids, k };
      state = sanitize({ week: "2026-01-05", slots: {}, extras: [], checked: {}, rating: {}, example: false });
      lastSynced = clone(state);
      commit(s => { s.slots[k[0]] = ids[0]; s.extras.push(ids[1]); s.checked["item:mine"] = { n: 1 }; });
      const theirs = clone(lastSynced);
      theirs.slots[k[1]] = ids[2]; theirs.extras.push(ids[3]); theirs.checked["item:theirs"] = true; theirs.rating[ids[2]] = 5;
      receive(theirs);
    });
    check("both meals", S(() => state.slots[__t.k[0]] === __t.ids[0] && state.slots[__t.k[1]] === __t.ids[2]));
    eq("both extras", S(() => [__t.ids[1], __t.ids[3]].every(x => state.extras.includes(x))), true);
    eq("both ticks", S(() => Object.keys(state.checked).sort()), ["item:mine", "item:theirs"]);
    eq("only mine left to send", S(() => unsent().map(o => o[0].join(".")).sort()), S(() => ["checked.item:mine", "extras", "slots." + __t.k[0]]));
    S(() => { const next = clone(lastSynced); next.week = "2026-01-12"; next.checked = {}; receive(next); });
    check("a new week drops ticks for the old one", S(() => state.week === "2026-01-12" && !state.checked["item:mine"]));
    check("but keeps the meal", S(() => state.slots[__t.k[0]] === __t.ids[0]));
  });

  const sent = [];
  window.__fs = { FieldPath: class { constructor(...p) { this.p = p.join("."); } }, deleteField: () => "gone", serverTimestamp: () => 0,
    arrayUnion: (...a) => ({ add: a }), arrayRemove: (...a) => ({ remove: a }),
    updateDoc: async (ref, ...a) => { if (window.__noSignal) throw new Error("offline"); sent.push(Object.fromEntries(a.filter((_, i) => i % 2 === 0).map((k, i) => [k.p || k, a[i * 2 + 1]]))); } };
  S(() => {
    fb = { fs: __fs, ref: {}, live: true, settled: false, stop() {} };
    state = sanitize({ week: "2026-01-05", slots: {}, extras: [__t.ids[0]], example: false }); lastSynced = clone(state);
    commit(s => { s.slots[__t.k[0]] = __t.ids[1]; s.extras = [__t.ids[2]]; });
  });
  run("clearTimeout(saveTimer)");
  window.__noSignal = true;
  await run("pushShared()"); run("clearTimeout(saveTimer)");
  check("a failed send stays waiting", S(() => unsent().length === 2));
  window.__noSignal = false;
  await run("pushShared()"); run("clearTimeout(saveTimer)");
  eq("sends the meal and the lost extra, then the new one", sent.map(u => Object.keys(u).sort()), S(() => [["state.extras", "state.slots." + __t.k[0], "updated"], ["state.extras", "updated"]]));
  eq("nothing left to send", S(() => unsent()), []);
  eq("what's synced is kept for next time", S(() => same(JSON.parse(localStorage.getItem(BASE_KEY)).state, state)), true);
  S(() => { fb = null; lastSynced = null; forgetBase(); localStorage.removeItem(BACKUP_KEY); });

  test("moving over from before unsent changes were tracked", () => {
    S(() => {
      state = sanitize({ week: "2026-01-05", slots: { [__t.k[0]]: __t.ids[0] }, pantry: { "item:salt": true }, rating: { [__t.ids[0]]: 5 }, checked: { "item:onion": true }, example: false });
      lastSynced = null;
      receive(clone(state));
    });
    eq("same plan: no backup needed", S(() => backups().length), 0);
    check("old plan, ratings, pantry and ticks kept", S(() => state.slots[__t.k[0]] === __t.ids[0] && state.pantry["item:salt"] && state.rating[__t.ids[0]] === 5 && state.checked["item:onion"] === true));
    S(() => { lastSynced = null; receive({ week: "2026-01-05", slots: {}, pantry: {} }); });
    check("different plan: the household's wins", S(() => !state.pantry["item:salt"]));
    check("and this phone's is backed up", S(() => backups().length === 1 && backups()[0].state.pantry["item:salt"]));
    S(() => { lastSynced = null; forgetBase(); });
  });

  test("joining asks first and the old plan can come back", () => {
    S(() => { localStorage.removeItem(BACKUP_KEY); state = sanitize({ rating: { [__t.ids[0]]: 3 }, example: false }); saveLocal(); });
    window.confirm = () => false;
    check("saying no changes nothing", S(() => !joinHousehold("abcdefghijkmnpqrstuvwxyz", loadLocal()) && !householdCode() && !backups().length));
    window.confirm = () => true;
    check("saying yes joins and keeps a copy", S(() => joinHousehold("abcdefghijkmnpqrstuvwxyz", loadLocal()) && householdCode() && backups().length === 1));
    S(() => { setHouseholdCode(null); state = sanitize({ rating: {}, example: false }); ui.share = true; renderSheet(); });
    click($('[data-act="backup-restore"]'));
    eq("ratings are back", S(() => state.rating[__t.ids[0]]), 3);
    S(() => { ui.share = false; localStorage.removeItem(BACKUP_KEY); renderSheet(); });
  });

  test("recipes this copy of the app doesn't have", () => {
    S(() => { state = sanitize({ slots: { [__t.k[0]]: "Oven-Not_Yet", [__t.k[1]]: __t.ids[0] }, extras: ["Sides-Not_Yet"], example: false }); });
    eq("kept in the plan", S(() => [state.slots[__t.k[0]], state.extras]), ["Oven-Not_Yet", ["Sides-Not_Yet"]]);
    eq("left out of the lists", S(() => plannedIds()), S(() => [__t.ids[0]]));
    for (const t of ["week", "shop", "recipes", "track", "profile"]) run(`ui.tab = "${t}"; render()`);
    run(`ui.tab = "week"; render()`);
    check("the week says why", /doesn't have this recipe yet/.test($(".slot.empty").textContent) && !!$('.slot [data-act="clear-slot"]'));
    click($('[data-act="remove-extra"]'));
    eq("can be removed", run("state.extras"), []);
    eq("a filled meal missing from the week comes back", run(`sanitize({ slots: { mabc1: "Oven-Not_Yet" } }).slots.mabc1`), "Oven-Not_Yet");
  });

  test("the week tab", () => {
    S(() => { state = sanitize({ example: false, slots: Object.fromEntries(__t.k.slice(0, 2).map((k, i) => [k, visibleRecipes().filter(r => SLOTS[i].chapters.includes(methodOf(r)))[i].id])), days: {} }); ui.tab = "week"; openBits.clear(); render(); });
    const title = i => S(new Function(`return BY_ID[state.slots[__t.k[${i}]]].title`));
    const cards = () => [...document.querySelectorAll(".slot h3")].map(h => h.textContent.trim());
    const night = (i, v) => { const sel = $(`.slot .day-select[data-id="${S(new Function(`return state.slots[__t.k[${i}]]`))}"]`); sel.value = v; sel.dispatchEvent(new Event("change", { bubbles: true })); };
    night(0, "4"); night(1, "1");
    eq("nights set on the cards, in night order", cards(), [title(1), title(0)]);
    check("start time on the card", /Start \d+:\d\d [ap]m/.test($(".slot .meta").textContent));
    check("nothing about nights once they're all set", !$('[data-act="fill-days"]'));
    check("empty sections stay out of the way", !document.querySelector('[aria-label="Leftovers"]') && !$('[data-keep="history"]') && !document.querySelector('[data-keep="days"]').open);
    const change = () => $(`[data-act="slot-more"]`), row = () => document.getElementById(change().dataset.key);
    check("Swap and Remove are tucked away", row().hidden);
    click(change());
    check("until Change is tapped", !row().hidden && change().getAttribute("aria-expanded") === "true");
    run("render()");
    check("and stay open on a redraw", !row().hidden);
    run(`openBits.add("week-menu"); render()`);
    check("menu open", $('[data-keep="week-menu"]').open);
    click($("#app-title"));
    check("tapping elsewhere closes it", !$('[data-keep="week-menu"]').open && !run(`openBits.has("week-menu")`));
    S(() => commit(s => { for (const id of Object.values(s.slots)) if (id) s.cooked[id] = true; }));
    check("all cooked: next week is the main button", $(".week-head .btn.primary").dataset.act === "new-week");
    const n = run("SLOTS.length");
    click($('[data-act="meals-minus"]'));
    eq("one fewer takes the empty meal, not a planned one", [run("SLOTS.length"), run("plannedIds().length")], [n - 1, 2]);
    eq("header menu has everything", [...document.querySelectorAll("#app-menu .menu-row")].length, 5);
    run("openBits.clear()");
  });

  test("ticks remember the amount", () => {
    const [a, b, key] = S(() => {
      const w = visibleRecipes().filter(r => r.shop.filter(i => i.aisle === "Meat & fish").length === 1);
      for (const x of w) for (const y of w) if (x !== y) {
        const i = x.shop.find(i => i.aisle === "Meat & fish"), j = y.shop.find(j => j.aisle === "Meat & fish");
        if (i.key === j.key && i.unit === "g" && j.unit === "g" && i.qty === 500 && j.qty === 500 && !i.optional && !j.optional) return [x.id, y.id, "item:" + i.key];
      }
    });
    const row = () => run(`Object.values(shoppingList()).flat().filter(x => x.key === "${key}").map(x => [x.amount, x.done, x.more])[0]`);
    run(`ui.tab = "shop"; state = sanitize({ example: false, slots: {}, extras: ["${a}"] }); render()`);
    const box = () => $(`[data-act="check"][data-key="${key}"]`);
    const tick = on => { box().checked = on; box().dispatchEvent(new Event("change", { bubbles: true })); };
    tick(true);
    eq("stored with the tick", run(`state.checked["${key}"].g`), 500);
    eq("done", row(), ["500 g", true, ""]);
    run(`commit(s => s.extras.push("${b}"))`);
    eq("another meal unticks it", row(), ["1 kg", false, "500 g more"]);
    check("shown on the list", /500 g more/.test(box().closest("li").textContent) && !box().checked);
    check("and in the copied list", run("listText()").includes("(500 g more)"));
    tick(true);
    eq("ticked again covers it all", row(), ["1 kg", true, ""]);
    run(`commit(s => { s.extras = ["${a}"]; })`);
    eq("needing less stays ticked", row()[1], true);
    run(`commit(s => { s.scale["${a}"] = 3; })`);
    eq("scaling up counts too", row()[2], "500 g more");
    run(`commit(s => { s.scale = {}; s.extras = ["${a}", "${b}"]; s.checked = { "${key}": true }; })`);
    eq("ticks from before amounts count as done", row()[1], true);
    check("weight covers a different way of measuring", run(`stillNeeded({ n: 2, w: 300 }, { g: 300, w: 300 })`) === null);
    eq("two people's ticks add up", run(`stillNeeded({ g: 1000, w: 1000 }, addTicks({ g: 500, w: 500 }, { g: 500, w: 500 }))`), null);
    run(`state.checked = { "${key}": {} }; ui.tab = "week"; render()`);
  });

  test("finishing cooking", () => {
    S(() => {
      const r = visibleRecipes().find(r => slotFor(r) && r.nutrition && r.nutrition.per === "serving" && r.nutrition.count === 4 && cookSteps(r).length > 1);
      window.__f = { id: r.id, tracker: clone(tracker) };
      tracker.days = {};
      state = sanitize({ example: false, eaters: 2, slots: {}, extras: [r.id] });
      ui.cook = { id: r.id, step: cookSteps(r).length, have: {} }; renderSheet();
    });
    const now = () => S(() => { const id = __f.id; return { rating: state.rating[id] || 0, cooked: !!state.cooked[id], times: (state.log[id] || []).length,
      fridge: state.leftovers[lotKey(id, "fridge")]?.n || 0, freezer: state.leftovers[lotKey(id, "freezer")]?.n || 0, logged: dayEntries(todayISO()).map(e => e.q) }; });
    const none = { rating: 0, cooked: false, times: 0, fridge: 0, freezer: 0, logged: [] };
    const open = () => { S(() => { ui.cook = { id: __f.id, step: cookSteps(BY_ID[__f.id]).length, have: {} }; renderSheet(); }); click($('[data-act="cook-next"]')); };
    eq("last step leads on", $('[data-act="cook-next"]').textContent, "Finish");
    click($('[data-act="cook-next"]'));
    eq("starts with one serve and the spare portions", S(() => ui.cook.finish), { rating: 0, serves: 1, fridge: 2, freezer: 0 });
    click($('[data-act="finish-rate"][data-v="4"]'));
    click($('[data-act="finish-lot"][data-where="fridge"][data-v="-1"]'));
    click($('[data-act="finish-lot"][data-where="freezer"][data-v="1"]'));
    run("cookGo(1)");
    eq("nothing saved before Save", now(), none);
    click($('[data-act="finish-save"]'));
    const saved = { rating: 4, cooked: true, times: 1, fridge: 1, freezer: 1, logged: [1] };
    eq("all saved in one go", now(), saved);
    check("a main meal never logs as a snack", S(() => dayEntries(todayISO())[0].meal !== "snacks"));
    check("closed", !run("ui.cook") && !$(".cook"));
    check("food log stays off the shared plan", !/"kcal"/.test(run("JSON.stringify(state)")));
    open();
    eq("opening it again starts from what's saved", S(() => ui.cook.finish), { rating: 4, serves: 0, fridge: 1, freezer: 1 });
    click($('[data-act="finish-save"]'));
    eq("saving twice doesn't double up", now(), saved);
    S(() => { commit(s => { s.rating = {}; s.cooked = {}; s.log = {}; s.leftovers = {}; }); tracker.days = {}; });
    open();
    click($('[data-act="finish-serves"][data-v="0.5"]'));
    click($('[data-act="finish-save"]'));
    eq("half a serve", now().logged, [0.5]);
    click($('[data-act="finish-undo"]'));
    eq("undo takes it all back", now(), none);
    open();
    click($('[data-act="cook-prev"]'));
    check("back goes to the last step", /^Step/.test($(".cook-label").textContent));
    click($('[data-act="cook-exit"]'));
    eq("leaving saves nothing", now(), none);
    S(() => commit(s => { s.extras = []; }));
    open(); click($('[data-act="finish-save"]'));
    eq("not on this week's plan: dated, but not ticked", [now().cooked, now().times], [false, 1]);
    S(() => { tracker = __f.tracker; trackCommit(() => {}); });
  });

  test("every recipe has a finish screen", () => {
    const bad = S(() => visibleRecipes().filter(r => cookSteps(r).length).filter(r => {
      ui.cook = { id: r.id, step: 0, have: {} }; openFinish();
      return /undefined|NaN|null/.test(document.querySelector(".finish").textContent) || !!document.querySelector(".finish-lots") !== MEAL_CHAPTERS.includes(methodOf(r));
    }).map(r => r.id));
    eq("no gaps", bad, []);
    run("closeCook()");
  });

  S(() => { state = sanitize(__kept.state); window.confirm = __kept.confirm; ui.tab = "week"; saveLocal(); render(); });
  await quiet();
}

// GP's planner (opened with "#as=gp"): basic recipes only, its own plan and storage.
async function gpMain() {
  await sharedTests();
  test("GP's planner", () => {
    eq("title", $("#app-title").textContent, "GP's Meal Planner");
    eq("switcher shows GP", $("#profile").value, "gp");
    eq("three dinner slots", run("SLOTS.map(s => s.key)"), ["d1", "d2", "d3"]);
    click(document.querySelector('[data-tab="week"]'));
    click($('[data-act="meals-plus"]'));
    eq("GP can add a fourth dinner", run("SLOTS.map(s => s.label)"), ["Dinner 1", "Dinner 2", "Dinner 3", "Dinner 4"]);
    check("GP has no type picker", !$('[data-act="slot-type"]'));
    click($('[data-act="meals-minus"]'));
    const vis = run("visibleRecipes().map(r => [r.id, r.chapter, r.palmer])");
    check("fewer recipes than George", vis.length > 40 && vis.length < run("RECIPES.length"), vis.length);
    check("no slow cooker or Instant Pot", vis.every(([, ch, pal]) => pal || !["slow", "pressure"].includes(ch)));
    check("no Low Carb chapter for GP", vis.every(([, ch]) => ch !== "lowcarb"));
    eq("all of GP's book included", vis.filter(v => v[2]).length, run("RECIPES.filter(r => r.palmer).length"));
    const buttery = run(`visibleRecipes().find(r => dairySwaps(r).some(x => x.key === "butter")).id`);
    run(`ui.open = ${JSON.stringify(buttery)}; renderSheet();`);
    check("dairy-free swaps on the recipe", /margarine/.test($(".storage.dairy") && $(".storage.dairy").textContent), buttery);
    check("copied recipe has GP's swaps", /Swaps:\n- Butter → dairy-free margarine/.test(run(`recipeAsText(BY_ID[${JSON.stringify(buttery)}])`)));
    run(`ui.open = "Italian-Lasagne"; renderSheet();`);
    check("GP's book already says dairy-free", !$(".storage.dairy") && /dairy-free margarine/.test($("#sheet-root").textContent));
    run(`ui.open = "Oven-Cheesy_Tuna_Pasta_Bake"; renderSheet();`);
    check("no swap box when it's already lactose-free", !$(".storage.dairy"));
    run("ui.open = null; renderSheet();");
    run(`commit(s => { s.slots = { d1: "Fakeaways-Butter_Chicken", d2: null, d3: null }; s.extras = []; })`);
    const names = run("Object.values(shoppingList()).flat().map(x => x.name)");
    check("margarine on GP's list, not butter", names.includes("Dairy-free margarine") && !names.includes("Butter"), names);
    click(document.querySelector('[data-tab="recipes"]'));
    eq("cards are the basic ones", document.querySelectorAll(".card").length, vis.length);
    check("no slow cooker chip", !document.querySelector('[data-act="chapter"][data-v="slow"]') && !document.querySelector('[data-act="chapter"][data-v="pressure"]'));
    click(document.querySelector('[data-tab="week"]'));
    click($('[data-act="shuffle-all"]'));
    const picked = run("Object.values(state.slots)");
    check("shuffle fills three easy dinners", picked.every(id => id && run(`isBasic(BY_ID[${JSON.stringify(id)}]) && ["stovetop", "oven"].includes(BY_ID[${JSON.stringify(id)}].chapter)`)), picked);
    run("clearTimeout(saveTimer); flush()");
    check("only GP's planner is saved", run("localStorage.getItem('george-meal-planner-gp') !== null && localStorage.getItem('george-meal-planner') === null"));
    eq("George's slots are dropped", Object.keys(run(`sanitize({ slots: { slow: RECIPES.find(r => r.chapter === "slow").id, d1: null } }).slots`)), ["d1", "d2", "d3"]);
    run("commit(s => { s.slots = { d1: null, d2: null, d3: null }; })");
    const easy = run(`visibleRecipes().find(r => r.chapter === "stovetop").id`);
    run(`ui.open = ${JSON.stringify(easy)}; renderSheet();`);
    check("add as a dinner", /Add as Dinner 1/.test($('[data-act="use"]').textContent), $('[data-act="use"]').textContent);
    click($('[data-act="use"]'));
    eq("planned", run("state.slots.d1"), easy);
    check("share link opens GP's planner", run(`shareLink("abcdefghijkmnpqrstuvwxyz")`).endsWith("&as=gp"));
    check("food log kept separately", run("TRACK_KEY").endsWith("-gp"));
    click(document.querySelector('[data-tab="week"]'));
    click($('[data-act="new-week"]'));
    eq("GP's new week keeps his dinner slots", run("Object.keys(state.slots)"), ["d1", "d2", "d3"]);
    check("GP's swaps default to dairy-free", run("mySwaps().butter") === "Dairy-free margarine");
    click($('[data-act="profile-open"]'));
    check("GP's profile", /GP's profile/.test($("#app").textContent) && /margarine/.test($("#app").textContent));
    for (const tab of ["recipes", "shop", "track", "week"]) {
      click(document.querySelector(`[data-tab="${tab}"]`));
      check(`${tab} tab renders`, $("#app").textContent.trim().length > 50);
    }
  });
  await wait(500);
  check("no errors on the page", pageErrors.length === 0, pageErrors);
  try { localStorage.clear(); } catch {}
  report();
}

async function main() {
  await wait(300);
  if (run("GP")) return gpMain();
  await sharedTests();

  test("page loads", () => {
    check("week tab rendered", /Week of/.test($("#app").textContent), $("#app").textContent.slice(0, 200));
    check("recipes are embedded", run("RECIPES.length") > 150, run("RECIPES.length"));
    check("example week shown", run("state.example") === true);
  });

  test("example week uses recipes that exist", () => {
    for (const id of run("Object.values(EXAMPLE.slots).concat(Object.keys(EXAMPLE.days))"))
      check(`example recipe ${id}`, run(`!!BY_ID[${JSON.stringify(id)}]`));
  });

  test("tabs render", () => {
    for (const tab of ["recipes", "shop", "track", "week"]) {
      click(document.querySelector(`[data-tab="${tab}"]`));
      check(`${tab} tab has content`, $("#app").textContent.trim().length > 50);
    }
    click(document.querySelector('[data-tab="recipes"]'));
    check("every recipe has a card", document.querySelectorAll(".card").length === run("RECIPES.length"));
    click(document.querySelector('[data-tab="week"]'));
  });

  test("every recipe opens", () => {
    for (const id of run("RECIPES.map(r => r.id)")) {
      try {
        run(`ui.open = ${JSON.stringify(id)}; renderSheet();`);
        check(`sheet ${id}`, $("#sheet-title") && $("#sheet-title").textContent.trim().length > 0);
      } catch (e) { results.failed.push(`sheet ${id}: ${e}`); }
    }
    run("ui.open = null; renderSheet();");
  });

  test("copy recipe", () => {
    const id = run(`RECIPES.find(r => r.title === "Thai Basil Beef").id`);
    run(`ui.open = ${JSON.stringify(id)}; renderSheet();`);
    check("copy button on the recipe", !!$('[data-act="copy-recipe"]'));
    const text = run(`recipeAsText(BY_ID[${JSON.stringify(id)}])`);
    check("title first", text.startsWith("Thai Basil Beef\nServes 4"), text.slice(0, 40));
    check("ingredients as a list", /\n- 600 g lean beef mince\n/.test(text));
    check("numbered method", /\n1\. Heat half the oil/.test(text) && /\n5\. Fry the eggs/.test(text));
    check("notes included", /NOTES\n- The mince keeps/.test(text));
    check("no markup left", !/[<>*\\]/.test(text), text.match(/[<>*\\].{0,20}/));
    run(`state.scale[${JSON.stringify(id)}] = 2`);
    check("scaled amounts", /\n- 1\.2 kg lean beef mince|\n- 1200 g lean beef mince/.test(run(`recipeAsText(BY_ID[${JSON.stringify(id)}])`)), run(`recipeAsText(BY_ID[${JSON.stringify(id)}])`).split("\n").find(l => /mince/.test(l)));
    run(`delete state.scale[${JSON.stringify(id)}]`);
    for (const rid of run("RECIPES.map(r => r.id)")) {
      try { const t = run(`recipeAsText(BY_ID[${JSON.stringify(rid)}])`); if (t.length < 40) results.failed.push(`copy ${rid}: too short`); }
      catch (e) { results.failed.push(`copy ${rid}: ${e}`); }
    }
    run("ui.open = null; renderSheet();");
  });

  test("cooking mode steps through every recipe", () => {
    for (const id of run("RECIPES.filter(r => cookSteps(r).length).map(r => r.id)")) {
      try {
        const n = run(`ui.cook = { id: ${JSON.stringify(id)}, step: 0, have: {} }; cookSteps(BY_ID[${JSON.stringify(id)}]).length`);
        for (let i = 0; i <= n; i++) run(`ui.cook.step = ${i}; cookView()`);
        check(`cook ${id}`, true);
      } catch (e) { results.failed.push(`cook ${id}: ${e}`); }
    }
    run("ui.cook = null; renderSheet();");
  });

  test("scaling", () => {
    eq("1½ cups x2", run(`scaleText("1½ cups stock", 2)`), "3 cups stock");
    eq("range x2", run(`scaleText("2–3 garlic cloves", 2)`), "4–6 garlic cloves");
    eq("can size kept", run(`scaleText("1 can (400 g) chopped tomatoes", 2)`), "2 can (400 g) chopped tomatoes");
    eq("half", run(`scaleText("**500 g** beef mince", 0.5)`), "**250 g** beef mince");
    eq("servings", run(`scaleServings("4 (8 burritos)", 2)`), "8 (16 burritos)");
    eq("portion size kept", run(`scaleServings("6 (about ½ cup each)", 2)`), "12 (about ½ cup each)");
  });

  test("adding up amounts", () => {
    eq("grams", run(`amountText([{qty:600,unit:"g"},{qty:500,unit:"g"}], "x")`), "1.1 kg");
    eq("spoons", run(`amountText([{qty:1,unit:"tbsp"},{qty:3,unit:"tsp"}], "x")`), "2 tbsp");
    eq("cans", run(`amountText([{qty:1,unit:"can"},{qty:2,unit:"can"}], "x")`), "3 cans");
  });

  test("sync sends only what changed", () => {
    eq("one tick", run(`diffState({checked:{a:true}, week:"w"}, {checked:{a:true,b:true}, week:"w"})`), [[["checked", "b"], true]]);
    eq("untick", run(`diffState({checked:{a:true}}, {checked:{}})`), [[["checked", "a"], null]]);
    eq("days sync per meal", run(`diffState({days:{x:1}}, {days:{x:2}})`), [[["days", "x"], 2]]);
  });

  // A real plan from here on.
  const slow = run(`RECIPES.find(r => r.chapter === "slow" && r.minutes && r.ahead.length).id`);
  const quick = run(`RECIPES.find(r => r.chapter === "stovetop" && r.minutes && r.meat && !r.ahead.length).id`);
  const pressure = run(`RECIPES.find(r => r.chapter === "pressure" && r.minutes).id`);
  run(`commit(s => { s.slots = { slow: ${JSON.stringify(slow)}, pressure: ${JSON.stringify(pressure)}, quick: ${JSON.stringify(quick)} };
    s.days = { [${JSON.stringify(slow)}]: 2, [${JSON.stringify(quick)}]: 0 }; s.dinner = "18:30"; })`);

  test("day by day", () => {
    const r = run(`BY_ID[${JSON.stringify(slow)}]`);
    eq("slow cooker start time", run(`startAt(BY_ID[${JSON.stringify(slow)}])`), Math.floor((18.5 * 60 - r.minutes) / 5) * 5);
    const tasks = run("dayTasks()");
    check("start reminder on its night", (tasks[2] || []).some(t => t.start && t.id === slow), tasks[2]);
    check("advance prep the night before", (tasks[1] || []).some(t => t.text.startsWith(r.ahead[0].replace(/\.$/, ""))), tasks[1]);
    check("Monday's defrost reminder lands on Sunday", (tasks[-1] || []).some(t => t.id === quick && /freezer|fridge/.test(t.text)), tasks[-1]);
    check("unscheduled meal has no reminders", !Object.values(tasks).flat().some(t => t.id === pressure));
    eq("time format", run("fmtTime(615)"), "10:15 am");
    run("commit(fillDays)");
    check("spread over the week gives the pressure meal a free night", [4, 6].includes(run(`state.days[${JSON.stringify(pressure)}]`)), run("state.days"));
    check("day section rendered", /Day by day/.test($("#app").textContent));
  });

  test("swapping a meal keeps its night", () => {
    click(document.querySelector('[data-act="shuffle-slot"][data-slot="slow"]'));
    const now = run("state.slots.slow");
    check("swapped", now !== slow);
    eq("night moved to the new meal", run(`state.days[${JSON.stringify(now)}]`), 2);
    check("old meal lost its night", run(`state.days[${JSON.stringify(slow)}]`) === undefined);
  });

  test("calendar file", () => {
    const ics = run("icsText()");
    const n = run("Object.values(dayTasks()).flat().length");
    eq("one event per reminder", (ics.match(/BEGIN:VEVENT/g) || []).length, n);
    check("lines are short enough", ics.split("\r\n").every(l => l.length <= 75));
    check("has alarms", /BEGIN:VALARM/.test(ics));
  });

  test("shopping list", () => {
    const groups = run("shoppingList()");
    const items = Object.values(groups).flat();
    check("has items", items.length > 10, items.length);
    const key = items.find(x => !x.optional).key;
    run(`commit(s => { s.pantry[${JSON.stringify(key)}] = true; })`);
    const name = items.find(x => x.key === key).name;
    check("at-home item left out of the copied list", !run("listText()").split("\n").some(l => l === `- ${name}` || l.startsWith(`- ${name} `)));
    click(document.querySelector('[data-tab="shop"]'));
    check("at home section shown", !!$(".at-home"));
    run("commit(s => { s.scale[s.slots.quick] = 2; })");
    check("scaled list still renders", document.querySelectorAll(".aisle").length > 0);
  });

  test("buttons on the week tab", () => {
    click(document.querySelector('[data-tab="week"]'));
    click($('[data-act="shuffle-all"]'));
    check("trio filled", run("Object.values(state.slots).every(Boolean)"));
    const before = run("JSON.stringify({ slots: state.slots, week: state.week, h: state.history.length })");
    click($('[data-act="new-week"]'));
    check("new week clears the plan and nights", run("plannedIds().length === 0 && Object.keys(state.days).length === 0"));
    check("undo offered", !!document.querySelector('#toast-root [data-act="undo-week"]') && !!document.querySelector('.undo-week'));
    click($('.undo-week [data-act="undo-week"]'));
    eq("undo brings the week back", run("JSON.stringify({ slots: state.slots, week: state.week, h: state.history.length })"), before);
    const planned = run("JSON.stringify(state.slots)");
    click($('[data-act="new-week"]'));
    click($('[data-act="reuse-week"][data-i="0"]'));
    eq("use a past week again", run("JSON.stringify(state.slots)"), planned);
    click($('[data-act="new-week"]'));
  });

  test("food log", () => {
    eq("targets from profile", run(`calcTargets({ sex: "male", age: 27, height: 180, weight: 80, activity: "moderate", goal: "maintain" })`),
      { kcal: 2780, protein: 128, carbs: 394, fat: 77 });
    check("cut is lower than maintenance", run(`calcTargets({ sex: "female", age: 30, height: 165, weight: 65, activity: "light", goal: "lose" }).kcal`) <
      run(`calcTargets({ sex: "female", age: 30, height: 165, weight: 65, activity: "light", goal: "maintain" }).kcal`));
    eq("bad profile gives no targets", run(`calcTargets({ sex: "male", age: "", height: 180, weight: 80 })`), null);
    click(document.querySelector('[data-tab="track"]'));
    check("food log tab rendered", /Food log/.test($("#app").textContent));
    $("#tp-age").value = "27"; $("#tp-height").value = "180"; $("#tp-weight").value = "80";
    click($('[data-act="track-calc"]'));
    eq("targets saved", run("tracker.targets.protein"), 128);
    const id = run(`RECIPES.find(r => r.nutrition && r.nutrition.per === "serving").id`);
    const n = run(`BY_ID[${JSON.stringify(id)}].nutrition`);
    click($('[data-act="track-qty"][data-v="2"]'));
    run(`trackClick("track-recipe", { dataset: { id: ${JSON.stringify(id)} } })`);
    eq("two serves logged", run("Math.round(dayTotals(todayISO()).kcal)"), Math.round(n.kcal * 2));
    $("#qa-name").value = "Protein bar"; $("#qa-kcal").value = "200"; $("#qa-protein").value = "20";
    click($('[data-act="track-quick"]'));
    eq("quick add counted", run("Math.round(dayTotals(todayISO()).protein)"), Math.round(n.protein * 2) + 20);
    check("recent foods offered", document.querySelectorAll('[data-act="track-again"]').length === 2);
    click($('[data-act="track-del"]'));
    eq("entry removed", run("dayEntries(todayISO()).length"), 1);
    check("log is not part of the shared plan", run("!('days' in state && JSON.stringify(state).includes('Protein bar'))"));
    run(`ui.open = ${JSON.stringify(id)}; renderSheet();`);
    click($('[data-act="track-log"]'));
    eq("logged from the recipe", run("dayEntries(todayISO()).length"), 2);
    run("ui.open = null; renderSheet();");
    click($('[data-act="track-day"]'));
    check("previous day is empty", /Nothing logged/.test($("#app").textContent));
    run("ui.trackDay = null; ui.trackQty = 1;");
    click(document.querySelector('[data-tab="week"]'));
  });

  test("cost estimates", () => {
    const id = run(`RECIPES.find(r => r.id === "InstantPot-Beef_Lentil_Bolognese").id`);
    const c = run(`recipeCost(BY_ID[${JSON.stringify(id)}])`);
    check("costed", c && c.perServe > 1 && c.perServe < 10, c);
    run(`commit(s => { s.prices["beef-mince"] = 30; })`);
    const c2 = run(`recipeCost(BY_ID[${JSON.stringify(id)}])`);
    check("your price changes the cost", c2.total > c.total + 8, [c.total, c2.total]);
    run(`commit(s => { delete s.prices["beef-mince"]; })`);
    const costed = run("RECIPES.filter(r => recipeCost(r)).length");
    check("most recipes have a cost", costed > 190, costed);
    click(document.querySelector('[data-tab="recipes"]'));
    click($('[data-act="sort-cheap"]'));
    const costs = run("filteredRecipes().slice(0, 20).map(r => recipeCost(r)?.perServe ?? 99)");
    check("cheapest first", costs.every((v, i) => !i || v >= costs[i - 1]), costs);
    click($('[data-act="cheap"]'));
    check("cheap filter", run(`filteredRecipes().every(r => recipeCost(r).perServe <= CHEAP)`) && run("filteredRecipes().length") > 5);
    click($('[data-act="cheap"]')); click($('[data-act="sort-cheap"]'));
  });

  test("leftovers", () => {
    const slow = run(`RECIPES.find(r => r.chapter === "slow" && r.nutrition && r.nutrition.count === 4).id`);
    run(`commit(s => { s.slots.slow = ${JSON.stringify(slow)}; s.cooked = {}; s.leftovers = {}; s.eaters = 2; s.scale = {}; })`);
    click(document.querySelector('[data-tab="week"]'));
    const box = document.querySelector(`[data-act="cooked"][data-id="${slow}"]`);
    box.checked = true; box.dispatchEvent(new Event("change", { bubbles: true }));
    const lid = run(`Object.keys(state.leftovers)[0]`);
    eq("spare portions added", run(`state.leftovers[${JSON.stringify(lid)}].n`), 2);
    check("leftovers section shown", !!$(".leftover"));
    const before = run("dayEntries(todayISO()).length");
    click($(`[data-act="lo-eat"][data-lid="${lid}"]`));
    eq("one eaten", run(`state.leftovers[${JSON.stringify(lid)}].n`), 1);
    eq("logged in the food log", run("dayEntries(todayISO()).length"), before + 1);
    click($(`[data-act="lo-move"][data-lid="${lid}"]`));
    const frozen = run(`Object.entries(state.leftovers).find(([, l]) => l.where === "freezer")`);
    check("moved to the freezer", frozen && frozen[1].n === 1, run("state.leftovers"));
    eq("freezer keeps 90 days", run(`useBy(state.leftovers[${JSON.stringify(frozen[0])}])`), run(`isoAdd(todayISO(), 90)`));
    click($(`[data-act="lo-eat"][data-lid="${frozen[0]}"]`));
    eq("frozen portion must thaw first", run(`state.leftovers[${JSON.stringify(frozen[0])}].n`), 1);
    run(`commit(s => { s.leftovers = {}; })`);
    box.checked = false; document.querySelector(`[data-act="cooked"][data-id="${slow}"]`).dispatchEvent(new Event("change", { bubbles: true }));
    const b2 = document.querySelector(`[data-act="cooked"][data-id="${slow}"]`);
    b2.checked = true; b2.dispatchEvent(new Event("change", { bubbles: true }));
    document.querySelector(`[data-act="cooked"][data-id="${slow}"]`).checked = false;
    document.querySelector(`[data-act="cooked"][data-id="${slow}"]`).dispatchEvent(new Event("change", { bubbles: true }));
    eq("unticking takes today's leftovers back", run("Object.keys(state.leftovers).length"), 0);
    eq("sync sends one leftover at a time", run(`diffState({leftovers:{a:{n:1}}}, {leftovers:{a:{n:1},b:{n:2}}})`), [[["leftovers", "b"], { n: 2 }]]);
  });

  test("what can I make", () => {
    click(document.querySelector('[data-tab="recipes"]'));
    click($('[data-act="make-toggle"]'));
    check("make view shown", !!$(".make"));
    click($('[data-act="have-toggle"][data-key="beef-mince"]'));
    click($('[data-act="have-toggle"][data-key="frozen-mixed-veg"]'));
    const res = run("makeable().map(x => [x.r.id, x.score, x.r.shop.some(i => i.key === 'beef-mince' || i.key === 'frozen-mixed-veg')])");
    check("results use what you have", res.length > 3 && res.every(x => x[2]), res.slice(0, 5));
    check("best matches first", res.every((x, i) => !i || x[1] >= res[i - 1][1]), res.map(x => x[1]));
    check("your meat comes first", run("makeable()[0].r.shop.some(i => i.key === 'beef-mince')"));
    check("cards rendered", document.querySelectorAll(".make ~ .list .card").length === res.length);
    click($('[data-act="have-clear"]'));
    click($('[data-act="make-toggle"]'));
  });

  test("reading ingredient lines", () => {
    const p = t => run(`(() => { const x = parseIngredient(${JSON.stringify(t)}); return [x.key, x.qty, x.unit, x.optional]; })()`);
    eq("grams", p("500 g lean beef mince"), ["beef-mince", 500, "g", false]);
    eq("fraction", p("1/2 cup red lentils, rinsed"), ["red-lentils", 0.5, "cup", false]);
    eq("mixed number", p("1 1/2 cups jasmine rice"), ["jasmine-rice", 1.5, "cup", false]);
    eq("unicode fraction", p("1½ tbsp soy sauce"), ["soy-sauce", 1.5, "tbsp", false]);
    eq("cans", p("2 cans (400 g) black beans, drained"), ["black-beans", 2, "can", false]);
    eq("each", p("2 onions, diced"), ["onion", 2, "", false]);
    eq("to taste", p("Salt, to taste"), ["salt", null, "", true]);
    eq("kg", p("1.2 kg chicken thighs"), ["chicken-thigh", 1200, "g", false]);
    check("unknown ingredient still listed", p("3 tbsp gochujang")[0].startsWith("custom-") || p("3 tbsp gochujang")[0] === "gochujang");
  });

  test("adding a recipe in the planner", () => {
    w.confirm = () => true;
    click(document.querySelector('[data-tab="recipes"]'));
    click($('[data-act="custom-new"]'));
    $("#cf-title").value = "Test Pork & Bean Chilli";
    $("#cf-chapter").value = "slow";
    $("#cf-servings").value = "4";
    $("#cf-time").value = "15 min prep + 8 hr";
    $("#cf-ingredients").value = "Base:\n500 g pork mince\n1 onion, diced\n2 cans (400 g) kidney beans, drained\n1 can (400 g) chopped tomatoes\n2 tsp smoked paprika\nSalt, to taste";
    $("#cf-method").value = "Brown the mince.\nPut everything in the slow cooker.\nCook on low for 8 hours.";
    click($('[data-act="custom-save"]'));
    const id = run(`Object.keys(state.custom)[0]`);
    check("saved", !!id && run(`!!BY_ID[${JSON.stringify(id)}]`));
    const r = run(`BY_ID[${JSON.stringify(id)}]`);
    eq("minutes", r.minutes, 495);
    check("nutrition estimated", r.nutrition && r.nutrition.protein > 25 && r.nutrition.protein < 60, r.nutrition);
    check("costed", run(`recipeCost(BY_ID[${JSON.stringify(id)}]).perServe`) > 1);
    check("tagged pork and mince", r.tags.includes("pork") && r.tags.includes("mince"), r.tags);
    check("sheet open after saving", /Test Pork/.test($("#sheet-title").textContent));
    check("book export", /\\begin\{recipebox\}\{Test Pork \\& Bean Chilli\}\{4\}/.test(run(`customTex(${JSON.stringify(id)})`)) && /SlowCooker\/Test_Pork_and_Bean_Chilli/.test(run(`customTex(${JSON.stringify(id)})`)));
    run(`commit(s => { s.slots.slow = ${JSON.stringify(id)}; })`);
    check("on the shopping list", run(`Object.values(shoppingList()).flat().some(x => x.key === "item:kidney-beans")`));
    check("survives reloading", run(`sanitize(clone(state)).slots.slow`) === id);
    run(`ui.cook = { id: ${JSON.stringify(id)}, step: 0, have: {} }; cookView(); ui.cook = null; renderSheet();`);
    run(`ui.edit = ${JSON.stringify(id)}; ui.open = null; ui.editing = true; renderSheet();`);
    eq("edit form filled in", $("#cf-title").value, "Test Pork & Bean Chilli");
    click($('[data-act="custom-delete"]'));
    check("deleted", run(`!BY_ID[${JSON.stringify(id)}] && !state.custom[${JSON.stringify(id)}] && state.slots.slow === null`));
  });

  await (async () => {
    const realFetch = w.fetch;
    try {
      w.fetch = async url => ({ json: async () => /9415767012345/.test(url)
        ? { status: 1, product: { product_name: "Greek Yoghurt", brands: "Test Dairy", serving_quantity: 150, serving_size: "150 g", nutriments: { "energy-kcal_100g": 80, proteins_100g: 9, carbohydrates_100g: 5, fat_100g: 2.5 } } }
        : { status: 0 } });
      click(document.querySelector('[data-tab="track"]'));
      run("ui.trackMeal = 'snacks'");
      click($('[data-act="scan-open"]'));
      check("scanner opens", !!$("#scan-code"));
      $("#scan-code").value = "9415767012345";
      click($('[data-act="scan-lookup"]'));
      await wait(50);
      eq("product found", run("ui.scan && ui.scan.stage"), "found");
      eq("serving size suggested", $("#scan-grams").value, "150");
      const n = run("dayEntries(todayISO()).length");
      click($('[data-act="scan-add"]'));
      const e = run("dayEntries(todayISO()).slice(-1)[0]");
      eq("logged from the barcode", [e.name, e.kcal, e.protein, e.meal], ["Test Dairy Greek Yoghurt", 120, 14, "snacks"]);
      eq("one more entry", run("dayEntries(todayISO()).length"), n + 1);
      check("product remembered", run("!!tracker.foods['9415767012345']"));
      click($('[data-act="scan-open"]'));
      $("#scan-code").value = "9400000000001";
      click($('[data-act="scan-lookup"]'));
      await wait(50);
      eq("unknown product", run("ui.scan.stage"), "missing");
      click($('[data-act="close"]'));
      check("scanner closed", !run("ui.scan") && !$("#scan-code"));
    } catch (err) { results.failed.push("barcode: threw " + (err && err.stack || err)); }
    finally { w.fetch = realFetch; }
  })();

  test("weight and charts", () => {
    const t = run("todayISO()");
    run(`trackCommit(tr => {
      tr.weights = {};
      for (let i = 0; i < 30; i += 3) tr.weights[isoAdd(${JSON.stringify(t)}, -i)] = 84 - i * 0.05;
      for (let i = 1; i < 20; i++) tr.days[isoAdd(${JSON.stringify(t)}, -i)] = [{ name: "x", meal: i % 2 ? "lunch" : "dinner", kcal: 2000 + i * 20, protein: 120 + i, carbs: 200, fat: 60 }];
    })`);
    check("trend", Math.abs(run(`weightTrend(${JSON.stringify(t)})`) - 83.9) < 0.2, run(`weightTrend(${JSON.stringify(t)})`));
    click(document.querySelector('[data-tab="track"]'));
    check("weight chart", !!document.querySelector(".chart .trend"));
    check("calorie and protein charts", document.querySelectorAll(".chart .bar-mark").length >= 38);
    check("target line", !!document.querySelector(".chart .target"));
    check("no NaN in charts", !/NaN|undefined/.test([...document.querySelectorAll(".chart")].map(c => c.outerHTML).join("")));
    check("protein per meal", document.querySelectorAll(".per-meal li").length >= 2);
    check("suggests new targets", /Update my targets/.test($("#app").textContent), run("tracker.profile.weight"));
    click($('[data-act="weigh-retarget"]'));
    check("targets follow the trend", Math.abs(Number(run("tracker.profile.weight")) - 83.9) < 0.2);
    $("#weigh-kg").value = "83.5";
    click($('[data-act="weigh-save"]'));
    eq("weigh-in saved", run(`tracker.weights[${JSON.stringify(t)}]`), 83.5);
    click(document.querySelector('[data-tab="week"]'));
  });

  test("one shopping trip for both planners", () => {
    const easy = run(`RECIPES.find(r => isBasic(r) && r.chapter === "stovetop" && r.shop.some(i => i.key === "spring-onion")).id`);
    run(`commit(s => { s.slots = { slow: null, pressure: null, quick: null }; s.extras = []; s.checked = {}; s.pantry = {}; })`);
    localStorage.setItem("george-meal-planner-gp", JSON.stringify({ slots: { d1: easy, d2: null, d3: null }, extras: [], scale: {}, checked: { "item:spring-onion": true } }));
    click(document.querySelector('[data-tab="shop"]'));
    const box = $('[data-act="combine"]');
    check("offers GP's list", !!box && /GP's list/.test(box.parentElement.textContent));
    box.checked = true; box.dispatchEvent(new Event("change", { bubbles: true }));
    const rows = run(`Object.values(shoppingList()).flat().map(x => [x.key, [...x.who], x.done])`);
    check("GP's items included", rows.some(r => r[0] === "item:spring-onion" && r[1].includes("gp")), rows.slice(0, 5));
    check("GP's tick shows here", rows.find(r => r[0] === "item:spring-onion")[2]);
    check("tagged with who needs it", /GP/.test(document.querySelector(".aisles .who").textContent));
    const cb = document.querySelector('[data-act="check"][data-key="item:spring-onion"]');
    cb.checked = false; cb.dispatchEvent(new Event("change", { bubbles: true }));
    check("unticking clears GP's tick too", !JSON.parse(localStorage.getItem("george-meal-planner-gp")).checked["item:spring-onion"]);
    const b2 = $('[data-act="combine"]'); b2.checked = false; b2.dispatchEvent(new Event("change", { bubbles: true }));
    check("off again", !run("combineOn()"));
    localStorage.removeItem("george-meal-planner-gp");
  });

  test("plan my week", () => {
    const res = run(`(() => { const p = planWeek({ budget: 200, protein: 20, share: true }); return p && { ids: p.rs.map(r => r.id), fits: p.fits, cost: p.cost, low: p.low }; })()`);
    check("plan found", res && res.fits, res);
    const methods = res.ids.map(id => run(`methodOf(BY_ID[${JSON.stringify(id)}])`));
    eq("one per slot, right methods", methods.slice(0, 2), ["slow", "pressure"]);
    check("quick slot is stovetop or oven", ["stovetop", "oven"].includes(methods[2]), methods);
    check("protein target met", res.low >= 20);
    check("impossible budget says so", run(`planWeek({ budget: 1, protein: 20, share: true }).fits`) === false);
    click(document.querySelector('[data-tab="week"]'));
    click($('[data-act="plan-open"]'));
    $("#plan-budget").value = "200"; $("#plan-protein").value = "20";
    click($('[data-act="plan-run"]'));
    check("result shown", !!$(".plan-result"));
    click($('[data-act="plan-use"]'));
    check("week filled", run("Object.values(state.slots).every(Boolean)"));
  });

  test("prep session and labels", () => {
    const p = run(`(() => { const p = prepPlan(); return { n: p.rs.length, mins: p.rs.map(r => cookMinutes(r) ?? 0), chop: p.chop.map(c => c[0]), portions: p.portions }; })()`);
    eq("three meals", p.n, 3);
    check("longest first", p.mins.every((m, i) => !i || m <= p.mins[i - 1]), p.mins);
    check("chopping list", p.chop.length > 0, p.chop);
    click($('[data-act="prep-open"]'));
    check("prep sheet", /Cooking order/.test($("#sheet-root").textContent) && /to store/.test($("#sheet-root").textContent));
    let printed = 0; w.print = () => printed++;
    click($('[data-act="labels-prep"]'));
    check("labels made", document.querySelectorAll("#print-root .label").length >= 3);
    check("labels show use-by", /Use by/.test($("#print-root").textContent));
    click($('[data-act="close"]'));
  });

  await (async () => {
    try {
      run("window.__said = []; speak = t => __said.push(t);");
      const id = run(`RECIPES.find(r => cookSteps(r).length > 2).id`);
      run(`ui.cook = { id: ${JSON.stringify(id)}, step: 0, have: {} }; renderSheet();`);
      click($('[data-act="cook-speak"]'));
      check("reads the first screen", /^Get ready/.test(run("__said[0] || ''")), run("__said"));
      click($('[data-act="cook-next"]'));
      check("reads the next step", /^Step 1\./.test(run("__said[1] || ''")), run("__said"));
      run("renderSheet()");
      eq("doesn't repeat on redraw", run("__said.length"), 2);
      click($('[data-act="cook-exit"]'));
      check("cooking closed", !run("ui.cook"));
    } catch (err) { results.failed.push("hands-free: threw " + (err && err.stack || err)); }
  })();

  test("swaps, summary and ideas", () => {
    run(`ui.open = "InstantPot-Beef_Lentil_Bolognese"; renderSheet();`);
    check("swaps listed", /Lentils/.test($(".swaps").textContent) && /canned|can of/.test($(".swaps").textContent));
    run("ui.open = null; renderSheet();");
    const id = run("state.slots.slow");
    run(`commit(s => { s.log[${JSON.stringify(id)}] = [todayISO()]; s.rating[${JSON.stringify(id)}] = 5; s.waste = [{ date: todayISO(), id: ${JSON.stringify(id)}, n: 2 }]; })`);
    click(document.querySelector('[data-tab="week"]'));
    const sum = $('[data-keep="summary"]');
    check("weekly summary shown", !!sum && sum.querySelectorAll(".tile").length === 6);
    check("best new recipe", sum.textContent.includes(run(`BY_ID[${JSON.stringify(id)}].title`)));
    check("thrown out counted", /Leftovers thrown out\s*2/.test(sum.textContent.replace(/\s+/g, " ")), sum.textContent);
    click(document.querySelector('[data-tab="recipes"]'));
    click($('[data-act="ideas-toggle"]'));
    const n = document.querySelectorAll("#idea-list .food-list li").length;
    check("ideas listed", n > 300, n);
    const s2 = $("#idea-search"); s2.value = "curry"; s2.dispatchEvent(new Event("input", { bubbles: true }));
    const m = document.querySelectorAll("#idea-list .food-list li").length;
    check("idea search", m > 0 && m < n, m);
    click($('[data-act="idea-write"]'));
    check("draft started from the idea", /curry/i.test($("#cf-title").value));
    click($('[data-act="close"]'));
    click($('[data-act="ideas-toggle"]'));
  });

  test("choose how many meals and what kind", () => {
    click(document.querySelector('[data-tab="week"]'));
    eq("starts with three", run("SLOTS.map(s => s.type)"), ["slow", "pressure", "quick"]);
    click($('[data-act="meals-plus"]')); click($('[data-act="meals-plus"]'));
    eq("five meals", run("SLOTS.length"), 5);
    eq("new meals are Any", run("SLOTS.slice(3).map(s => s.type)"), ["any", "any"]);
    const sel = $(`[data-act="slot-type"][data-slot="${run("SLOTS[3].key")}"]`);
    sel.value = "slow"; sel.dispatchEvent(new Event("change", { bubbles: true }));
    eq("meal 4 is now slow cooker", run("SLOTS[3].type"), "slow");
    click($('[data-act="shuffle-all"]'));
    const ids = run("SLOTS.map(s => state.slots[s.key])");
    check("all five filled", ids.every(Boolean), ids);
    eq("meal 4 got a slow cooker recipe", run(`methodOf(BY_ID[${JSON.stringify(ids[3])}])`), "slow");
    check("no repeats", new Set(ids).size === 5);
    check("plan my week fills all five", run("planWeek({ budget: 400, protein: 20, share: false }).rs.length") === 5);
    check("kept after reload", run("sanitize(clone(state)).meals.length") === 5);
    const q = $(`[data-act="slot-type"][data-slot="${run("SLOTS[2].key")}"]`);
    q.value = "slow"; q.dispatchEvent(new Event("change", { bubbles: true }));
    check("a recipe that no longer fits is cleared", run("state.slots[SLOTS[2].key]") === null);
    click($('[data-act="meals-minus"]')); click($('[data-act="meals-minus"]'));
    eq("back to three", run("SLOTS.length"), 3);
    run("commit(s => { s.meals = clone(DEFAULT_MEALS); })");  // the emptied one went first
    const q2 = $(`[data-act="slot-type"][data-slot="${run("SLOTS[2].key")}"]`);
    q2.value = "quick"; q2.dispatchEvent(new Event("change", { bubbles: true }));
    eq("types restored", run("SLOTS.map(s => s.type)"), ["slow", "pressure", "quick"]);
  });

  test("low carb", () => {
    const lc = run(`RECIPES.filter(r => r.chapter === "lowcarb").map(r => [r.id, methodOf(r), r.diet.includes("low-carb")])`);
    check("at least 30 low-carb recipes", lc.length >= 30, lc.length);
    check("all tagged low carb", lc.every(x => x[2]));
    check("cooking methods read", lc.every(x => ["stovetop", "oven", "slow", "pressure"].includes(x[1])), lc.filter(x => !["stovetop", "oven", "slow", "pressure"].includes(x[1])));
    const sc = lc.find(x => x[1] === "slow")[0];
    eq("low-carb slow cooker goes in the slow cooker slot", run(`slotFor(BY_ID[${JSON.stringify(sc)}])`), "slow");
    check("has a cooking time", run(`cookMinutes(BY_ID[${JSON.stringify(sc)}])`) > 200);
    run("commit(s => { s.prefs = Object.assign({}, s.prefs, { lowCarb: true }); })");
    for (const key of ["slow", "pressure", "quick"]) {
      const picks = run(`(() => { const out = []; for (let i = 0; i < 15; i++) out.push(pickRandom(${JSON.stringify(key)})); return out.filter(Boolean); })()`);
      check(`low-carb mode picks low carb for ${key}`, picks.length && picks.every(id => run(`isLowCarb(BY_ID[${JSON.stringify(id)}])`)), picks);
    }
    check("plan my week stays low carb", run("planWeek({ budget: 200, protein: 20, share: false }).rs.every(isLowCarb)"));
    run("commit(s => { s.prefs = Object.assign({}, s.prefs, { lowCarb: undefined }); })");
    click(document.querySelector('[data-tab="recipes"]'));
    click($('[data-act="diet"][data-v="low-carb"]'));
    check("low carb filter", run("filteredRecipes().length") >= 30 && run("filteredRecipes().every(isLowCarb)"));
    click($('[data-act="diet"][data-v="low-carb"]'));
    click(document.querySelector('[data-tab="week"]'));
  });

  test("profile", () => {
    click($('[data-act="profile-open"]'));
    check("profile page", /George's profile/.test($("#app").textContent));
    const name = $("#pref-name"); name.value = "Georgie"; name.dispatchEvent(new Event("change", { bubbles: true }));
    eq("name in the title", $("#app-title").textContent, "Georgie's Meal Planner");
    const pg = document.querySelector('[data-act="pref-protein"]'); pg.value = "40"; pg.dispatchEvent(new Event("change", { bubbles: true }));
    eq("protein goal", run("proteinGoal()"), 40);
    check("40 g filter", run("RECIPES.filter(isHighProtein).every(r => r.nutrition.protein >= 40)"));
    $("#pref-avoid-input").value = "Capsicums";
    click($('[data-act="pref-add"][data-list="avoid"]'));
    eq("avoiding capsicum", run("prefs().avoid"), ["capsicum"]);
    const picked = run(`(() => { const out = []; for (let i = 0; i < 25; i++) out.push(pickRandom("quick")); return out.filter(Boolean); })()`);
    check("Pick for me skips avoided recipes", picked.every(id => !run(`isAvoided(BY_ID[${JSON.stringify(id)}])`)), picked);
    check("plan skips them", run("planWeek({ budget: 200, protein: 10, share: false }).rs.every(r => !isAvoided(r))"));
    $("#pref-favour-input").value = "Beef mince";
    click($('[data-act="pref-add"][data-list="favour"]'));
    const mince = run(`RECIPES.find(r => r.shop.some(i => i.key === "beef-mince") && !state.fav[r.id] && !state.rating[r.id]).id`);
    eq("favoured twice as often", run(`weight(BY_ID[${JSON.stringify(mince)}])`), 2);
    $("#swap-from").value = "Sour cream"; $("#swap-to").value = "greek yoghurt";
    click($('[data-act="swap-add"]'));
    eq("swap saved", run("mySwaps()['sour-cream']"), "Greek yoghurt");
    const sc = run(`RECIPES.find(r => r.shop.some(i => i.key === "sour-cream" && !/yoghurt/i.test(i.raw))).id`);
    run(`ui.open = ${JSON.stringify(sc)}; renderSheet();`);
    check("swap on the recipe", /greek yoghurt/i.test($(".storage.dairy").textContent));
    run(`ui.open = null; renderSheet(); commit(s => { s.slots.quick = ${JSON.stringify(sc)}; })`);
    check("swap on the shopping list", run("Object.values(shoppingList()).flat().some(x => x.name === 'Greek yoghurt')"));
    click($('[data-act="profile-open"]'));
    click($('[data-act="swap-preset"][data-v="clear"]'));
    eq("swaps cleared", run("Object.keys(mySwaps()).length"), 0);
    check("body stats on the profile", !!$("#tp-age") && /Weight/.test($("#app").textContent));
    check("saved with the plan", run("JSON.stringify(sanitize(clone(state)).prefs)").includes("capsicum"));
    run("commit(s => { s.prefs = {}; })");
    click(document.querySelector('[data-tab="week"]'));
  });

  await wait(700);  // let any async errors surface
  check("no errors on the page", pageErrors.length === 0, pageErrors);
  try { localStorage.clear(); } catch {}
  report();
}
function report() {
  if (report.sent) return;
  report.sent = true;
  fetch(window.__report, { method: "POST", body: JSON.stringify(results) }).catch(() => {});
}
main().catch(e => { results.failed.push("harness: " + (e && e.stack || e)); report(); });
setTimeout(() => { results.failed.push("harness: timed out after 2 minutes"); report(); }, 120000);
