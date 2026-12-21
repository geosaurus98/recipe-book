"""Rough NZ supermarket prices, used to estimate what each recipe costs.

Every price is NZ$ per kg as bought (per litre for liquids), so it works with
the grams that nutrition.grams() gives each shopping item. They're ballpark
figures for comparing recipes, not live prices: change them in the planner
(Shopping > Prices) to match your supermarket, and the planner remembers them.

The last block was added in December 2026 from undated online shelf prices at
PAK'nSAVE (P), New World (N) and Woolworths (W). The product priced is named
beside each one; own-brand or cheapest standard pack where there was a choice.
"""

SPICE = 60  # dried herbs and spices, bought in small jars

PRICES = {
    # Meat and fish
    "beef-mince": 15, "pork-mince": 13, "mince": 14, "chicken": 13,
    "chicken-breast": 14, "chicken-thigh": 12, "chicken-drumstick": 7,
    "pork-shoulder": 12, "pork-loin": 15, "pork-leg": 9, "lamb-mince": 20, "turkey-mince": 14, "white-fish": 28, "lamb-leg": 32, "lamb-shoulder": 18, "stewing-beef": 18, "steak": 30,
    "schnitzel": 18, "sausages": 11, "bacon": 18, "ham": 20, "chorizo": 30,
    "salmon": 40, "tuna": 14, "tinned-salmon": 18, "prawns": 30,
    # Cans and pulses (per kg drained for beans; dry for lentils and split peas)
    "black-beans": 6, "kidney-beans": 6, "cannellini": 6, "chickpeas": 6,
    "baked-beans": 4.5, "lentils": 6, "red-lentils": 5, "split-peas": 4,
    "canned-tomatoes": 3.25, "passata": 4, "tomato-paste": 8.5,
    "coconut-milk": 5, "evaporated-milk": 8, "sundried-tomatoes": 30, "coconut-cream": 6, "salsa": 13, "pasta-sauce": 7,
    "corn": 5, "edamame": 10,
    # Pasta, rice and grains
    "rice": 3, "basmati-rice": 4, "jasmine-rice": 3.5, "brown-rice": 4,
    "pasta": 3, "spaghetti": 3, "noodles": 6, "fresh-noodles": 7, "oats": 4, "barley": 4, "couscous": 6,
    # Baking
    "flour": 2, "bread-flour": 3, "sr-flour": 3, "sugar": 2.5, "brown-sugar": 3.5,
    "caster-sugar": 3.5, "icing-sugar": 4, "cornflour": 6, "cocoa": 25,
    "choc-chips": 25, "baking-powder": 15, "surebake": 30, "milk-powder": 15,
    # Fruit and veg
    "onion": 3, "red-onion": 4, "garlic": 20, "carrot": 2.5, "potato": 2.5,
    "kumara": 5, "pumpkin": 3, "capsicum": 12, "tomato": 8, "spinach": 15,
    "lettuce": 6, "cabbage": 3, "celery": 4, "cucumber": 6, "courgette": 10,
    "broccoli": 8, "mushrooms": 14, "lemon": 8, "lime": 12, "ginger": 20,
    "spring-onion": 15, "coriander": 40, "parsley": 30, "basil": 50,
    "banana": 3.5, "apple": 4,
    # Dairy, eggs and chilled
    "butter": 14, "eggs": 12, "milk": 2.5, "cheese": 13, "parmesan": 35,
    "greek-yoghurt": 7, "yoghurt": 6, "sour-cream": 8, "cream": 9, "feta": 20,
    # Frozen
    "frozen-mixed-veg": 4, "frozen-peas": 4, "berries": 10,
    # Bread and wraps
    "bread": 6, "tortillas": 10,
    # Pantry
    "oil": 5, "olive-oil": 15, "sesame-oil": 25, "soy-sauce": 8,
    "chicken-stock": 3, "beef-stock": 3, "honey": 15, "worcestershire": 12,
    "peanut-butter": 10, "curry-paste": 25, "protein-powder": 40,
    "mayonnaise": 12, "tomato-sauce": 6, "mustard": 15, "wine": 15,
    "vanilla": 100, "salt": 2, "pepper": 60, "lemon-pepper": 60, "taco-seasoning": 40,
    "smoked-paprika": SPICE, "paprika": SPICE, "cumin": SPICE, "oregano": SPICE,
    "thyme": SPICE, "cinnamon": SPICE, "chilli-flakes": SPICE, "chilli-powder": SPICE,
    "mixed-herbs": SPICE, "garlic-powder": SPICE, "garam-masala": SPICE, "turmeric": SPICE,
    "rosemary": SPICE, "onion-powder": SPICE, "cayenne": SPICE, "curry-powder": SPICE,
    "ground-ginger": SPICE, "bay-leaves": SPICE, "white-pepper": SPICE,
    "mustard-powder": SPICE, "ground-coriander": SPICE, "fennel-seeds": SPICE,
    "oyster-sauce": 12, "fish-sauce": 10, "hoisin": 12, "teriyaki-sauce": 10,
    "sweet-chilli": 8, "vinegar": 4, "cider-vinegar": 6, "rice-vinegar": 8,
    "stock": 3, "stock-powder": 30, "baking-soda": 10, "chia": 15, "sesame-seeds": 15,
    "peanuts": 12, "dates": 10, "hummus": 15, "corn-chips": 15,
    # More of the above aisles
    "mozzarella": 15, "macaroni": 3, "rice-noodles": 8, "wholemeal-flour": 3,
    "buns": 8, "frozen-stir-fry": 5, "frozen-spinach": 6, "frozen-broccoli-cauli": 5,
    "cauliflower": 5, "bean-sprouts": 10, "feijoa": 8,
    # From online shelf prices, December 2026
    "cottage-cheese": 15.6,  # P Anchor 500 g
    "cream-cheese": 19,  # P Meadow Fresh 250 g
    "tofu": 16,  # P Daesang firm 300 g
    "dumpling-wrappers": 21,  # P Lian Huat 300 g
    "pastry": 7.3,  # P Pams flaky puff sheets 750 g
    "green-beans": 5,  # P Pams cross cut, frozen 1 kg
    "mango": 14,  # P Pams frozen chunks 750 g
    "avocado": 12,  # N $1.79 each, about 150 g of flesh
    "bok-choy": 15,  # P/N $2.29 each, about 150 g
    "eggplant": 15,  # N per kg
    "asparagus": 16,  # P 250 g bunch
    "orange": 5.8,  # Stats NZ average, June 2026 (figure.nz)
    "chilli": 50,  # W Odd Bunch 200 g
    "snow-peas": 47,  # W 150 g
    "mint": 100, "dill": 266, "lemongrass": 176,  # P Superb Herb cut packs
    "galangal": 20,  # the ginger price: no NZ listing found
    "passionfruit": 13,  # W pulp in syrup 170 g can
    "olives": 17,  # P Pams pitted Kalamata 450 g
    "capers": 41,  # P Delmaine 100 g
    "creamed-corn": 7.5,  # P Wattie's 410 g
    "refried-beans": 10.3,  # P Old El Paso 435 g
    "pineapple": 8.8,  # P Dole chunks in juice 227 g
    "bamboo-shoots": 8,  # P Valcom 225 g
    "curry-roux": 41,  # P S&B Golden Curry
    "doubanjiang": 29,  # N Lee Kum Kee chilli bean sauce 226 g
    "chipotle": 40,  # W La Morena in adobo 100 g
    "guinness": 11.4,  # P 6 x 440 ml, $29.99
    "jam": 6.6,  # P Pams raspberry 450 g
    "rigatoni": 3,  # as other dried pasta
    "lasagne-sheets": 10,  # P Pams egg 400 g
    "quinoa": 13,  # P Pams white 450 g
    "buckwheat": 11,  # P Pams 450 g
    "polenta": 7.4,  # P Sun Valley 500 g
    "granola": 13.7,  # P Pams 400 g
    "cornflakes": 8.2,  # P Pams 500 g
    "popcorn": 7.2,  # P Pop'n'Good 500 g
    "rice-paper": 14,  # P Valcom 250 g
    "pita": 12.6,  # W Giannis wholemeal 6 pack
    "baguette": 12,  # P mini 3 pack, $3.49
    "bread-loaf": 7.5,  # P vienna, $3.39
    "taco-shells": 35,  # P Old El Paso 12 pack
    "oat-biscuits": 16.5,  # P Griffin's chocolate digestives 200 g: no plain oat price found
    "crackers": 13,  # P Vita-Weat 9 Grains 250 g
    "rice-cakes": 17,  # P Pams 128 g
    "breadcrumbs": 7.3,  # P Pams fine 300 g (panko is about 12)
    "coconut": 14,  # P Pams desiccated 500 g
    "dark-choc": 28,  # P Whittaker's 50% 250 g
    "white-choc": 25,  # W baking drops 200 g
    "golden-syrup": 7.4,  # P Chelsea 1 kg
    "treacle": 7.4,  # the golden syrup price: no NZ listing found
    "sultanas": 10.7,  # P/N Pams 400 g
    "dried-fruit": 12,  # N Pams fruit cake mix 1 kg
    "yeast": 53,  # P Edmonds instant 12 x 8 g
    "walnuts": 25.5, "almonds": 22,  # P Pams 450 g
    "cashews": 29.5,  # P roasted unsalted 600 g
    "seeds": 20,  # P Pams pumpkin seeds 300 g
    "tahini": 21,  # W Macro 375 g
    "marmite": 18,  # P Sanitarium 250 g
    "tamarind": 29.5,  # N Exotic Food 200 g
    "laksa-paste": 27.5,  # W Ayam 185 g
    "gochujang": 11,  # N Ottogi 1 kg
    "peri-peri-sauce": 32,  # P Nando's 250 g
    "hot-sauce": 20,  # P Flying Goose sriracha 455 ml
    "bbq-sauce": 5,  # P Pams 560 g
    "sweet-sour-sauce": 7,  # N Pams 510 g
    "chilli-oil": 18,  # P Lao Gan Ma 275 g
    "balsamic": 10,  # Pams 500 ml
    "wine-vinegar": 10.6,  # N Delmaine red 500 ml
    "black-vinegar": 10,  # the balsamic price: no NZ listing found
    "dried-chillies": 31,  # P Mr Number One 100 g
    "salt-pepper": 2,  # as salt
    # Spices at the same rough price as the other jars above
    "mixed-spice": SPICE, "allspice": SPICE, "sage": SPICE, "sichuan-pepper": SPICE,
    "five-spice": SPICE, "ras-el-hanout": SPICE, "caraway-seeds": SPICE, "star-anise": SPICE,
    "cardamom": SPICE, "cloves": SPICE, "peri-peri-seasoning": SPICE,
    "dried-basil": SPICE, "dried-parsley": SPICE,
}
