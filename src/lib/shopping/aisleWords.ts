import type { AisleId } from './aisles'

/**
 * What people write for each aisle, the most usual first; brands are in
 * aisleBrands.ts. The same words are offered while typing. "Chicken soup" needs
 * no place here, as soup has one, but "coconut milk" does, because it is not
 * with the milk.
 */
export const aisleWords: Record<Exclude<AisleId, 'other'>, string> = {
  produce: `
    Bananas, Potatoes, Onions, Carrots, Tomatoes, Apples, Broccoli, Mushrooms,
    Peppers, Garlic, Lettuce, Cucumber, Avocados, Lemons, Strawberries, Grapes,
    Spinach, Salad, Scallions, Sweet potatoes, Red onions, Blueberries, Oranges,
    Raspberries, Ginger, Courgettes, Limes, Mandarins, Celery, Cauliflower,
    Cabbage, Kale, Leeks, Parsnips, Turnip, Cherry tomatoes, Baby potatoes,
    Green beans, Red peppers, Coriander, Parsley, Basil, Mint, Chillies, Pears,
    Kiwis, Pineapple, Mango, Melon, Watermelon, Easy peelers, Clementines,
    Satsumas, Plums, Peaches, Nectarines, Cherries, Spuds, Fruit, Veg,
    Vegetables, Baby spinach, Rocket, Salad leaves, Stir-fry veg, Sprouts,
    Brussels sprouts, Butternut squash, Aubergine, Asparagus, Beetroot, Corn on
    the cob, Baby corn, Mangetout, Sugar snap peas, Spring onions, Shallots,
    Radishes, Fennel, Pak choi, Bean sprouts, Celeriac, Swede, Pumpkin, Rhubarb,
    Blackberries, Gooseberries, Cranberries, Pomegranate, Grapefruit, Figs,
    Coconut, Herbs, Chives, Thyme, Rosemary, Dill, Sage, Lemongrass, Watercress,
    New potatoes, Roosters, Green peppers, Yellow peppers, Mixed peppers, Soup
    vegetables, Flowers, Apricots, Iceberg, Tenderstem, Coleslaw mix, Soup veg,
    Runner beans, French beans, Broad beans, Tangerines, Papaya, Lychees,
    Artichokes, Chard, Chicory, Okra, Cress, Tarragon, Plants, Tulips, Bouquet`,
  bakery: `
    Bread, Sliced pan, Brown bread, Rolls, Wraps, Bagels, Scones, Croissants,
    Cake, Brown soda bread, Sourdough, White bread, Bread rolls, Burger buns,
    Pitta bread, Naan bread, Baguette, Muffins, Pancakes, Batch loaf, Loaf, Soda
    bread, Hot dog rolls, Buns, Brioche, Doughnuts, Donuts, Apple tart, Birthday
    cake, Tortilla wraps, Tortillas, Crumpets, Ciabatta, Focaccia, Flatbreads,
    French stick, Baps, Banana bread, Barmbrack, Brack, Hot cross buns, Mince
    pies, Christmas cake, Christmas pudding, Carrot cake, Chocolate cake,
    Cupcakes, Brownies, Flapjacks, Pastries, Apple pie, Tart, Swiss roll,
    Éclairs, Pain au chocolat, Potato farls, Soda farls, Blaas, Gluten-free
    bread, Naan, Pitta, Pizza bases, Gingerbread, White pan, Brown pan,
    Wholemeal pan, Half pan, Fairy cakes, Panettone, Stollen, Plum pudding, Yule
    log, Crumble, Pavlova, Meringues, Crêpes, Panini, Bloomer, Pop tarts`,
  meat: `
    Chicken, Chicken fillets, Mince, Rashers, Sausages, Ham, Steak, Salmon,
    Bacon, Burgers, Turkey, Fish, Black pudding, Pork chops, Cod, Prawns, Lamb,
    Beef, Pork, Chicken thighs, Chicken wings, Whole chicken, Stewing beef,
    Roast beef, Leg of lamb, Lamb chops, White pudding, Pudding, Steak mince,
    Turkey mince, Streaky rashers, Cooked ham, Chorizo, Salami, Pepperoni, Parma
    ham, Smoked salmon, Salmon darnes, Hake, Haddock, Mackerel, Sea bass,
    Plaice, Trout, Sole, Tuna steaks, Crab, Mussels, Squid, Lobster, Meatballs,
    Cocktail sausages, Hot dogs, Frankfurters, Duck, Goose, Gammon, Ribs, Wings,
    Drumsticks, Striploin, Sirloin, Pancetta, Prosciutto, Lardons, Turkey crown,
    Pigs in blankets, Kebabs, Liver, Kidneys, Meat, Roast, Joint, Chops,
    Seafood, Monkfish, Kippers, Scallops, Oysters, Calamari, Venison, Brisket,
    Ribeye, Pastrami, Haggis`,
  dairy: `
    Milk, Butter, Eggs, Cheese, Yoghurts, Cream, Cheddar, Grated cheese, Greek
    yoghurt, Low-fat milk, Natural yoghurt, Oat milk, Mozzarella, Free-range
    eggs, Parmesan, Feta, Cream cheese, Sour cream, Crème fraîche, Cheese
    slices, Cheese strings, Buttermilk, Cottage cheese, Goat's cheese, Halloumi,
    Skimmed milk, Super milk, Almond milk, Soya milk, Rice milk, Lactose-free
    milk, Chocolate milk, Fresh cream, Whipped cream, Double cream, Spreadable
    butter, Real butter, Margarine, Garlic butter, Red cheddar, Blue cheese,
    Brie, Camembert, Ricotta, Mascarpone, Fresh custard, Kefir, Skyr, Protein
    yoghurt, Fromage frais, Yoghurt drinks, Lard, Gouda, Emmental, Edam,
    Gruyère, Manchego, Stilton, Gorgonzola, Paneer, Dubliner, Quark`,
  chilled: `
    Hummus, Coleslaw, Garlic bread, Sausage rolls, Fresh pasta, Ready meals,
    Fresh soup, Quiche, Sandwiches, Dips, Guacamole, Potato salad, Pasta salad,
    Tofu, Falafel, Lasagne, Tortellini, Ravioli, Gnocchi, Cottage pie,
    Shepherd's pie, Fish pie, Pies, Fresh pizza, Pizza dough, Puff pastry,
    Shortcrust pastry, Filo pastry, Pastry, Pâté, Tzatziki, Houmous, Cheesecake,
    Trifle, Scotch eggs, Chicken kievs, Cauliflower cheese, Mashed potato, Onion
    bhajis, Samosas, Spring rolls, Sushi, Egg mayonnaise, Crab sticks, Veggie
    sausages, Veggie burgers, Chocolate mousse, Chocolate pudding, Sticky toffee
    pudding, Profiteroles, Chicken fillet roll, Pasties, Party food, Antipasti,
    Gratin, Tempeh, Kimchi, Vol-au-vents`,
  breakfast: `
    Tea, Coffee, Cereal, Porridge, Jam, Honey, Tea bags, Marmalade, Cornflakes,
    Peanut butter, Granola, Muesli, Oats, Porridge oats, Hot chocolate, Green
    tea, Decaf coffee, Instant coffee, Ground coffee, Coffee beans, Coffee pods,
    Peppermint tea, Herbal tea, Decaf tea, Strawberry jam, Raspberry jam,
    Chocolate spread, Drinking chocolate, Maple syrup, Lemon curd, Bran flakes,
    Almond butter, Biscoff spread, Earl Grey, Decaf, Espresso, Cappuccino, Bran,
    Oatmeal, Syrup, Compote, Matcha, Bovril`,
  cupboard: `
    Pasta, Rice, Beans, Tuna, Soup, Flour, Sugar, Salt, Pepper, Olive oil,
    Noodles, Spaghetti, Baked beans, Chopped tomatoes, Pasta sauce, Ketchup,
    Stock cubes, Mayonnaise, Gravy, Chickpeas, Lentils, Kidney beans, Sweetcorn,
    Passata, Tomato purée, Pesto, Curry sauce, Coconut milk, Soy sauce, Vinegar,
    Mustard, Brown sauce, Mayo, Sweet chilli sauce, Penne, Basmati rice,
    Couscous, Egg noodles, Oil, Sunflower oil, Rapeseed oil, Vegetable oil,
    Black pepper, Spices, Paprika, Cumin, Curry powder, Chilli powder, Chilli
    flakes, Garlic powder, Garlic granules, Onion powder, Cinnamon, Turmeric,
    Oregano, Mixed herbs, Bay leaves, Ground ginger, Ground coriander, Nutmeg,
    Plum tomatoes, Seasoning, Caster sugar, Brown sugar, Icing sugar, Sweetener,
    Self-raising flour, Plain flour, Cornflour, Baking powder, Bread soda,
    Yeast, Vanilla essence, Cocoa, Raisins, Sultanas, Dates, Ground almonds,
    Pine nuts, Desiccated coconut, Chocolate chips, Cooking chocolate, Icing,
    Sprinkles, Food colouring, Custard, Jelly, Golden syrup, Treacle, Condensed
    milk, Evaporated milk, Cake mix, Pancake mix, Bun cases, Marzipan, Gelatine,
    Suet, Mincemeat, Stuffing, Breadcrumbs, Taco shells, Fajita kit, Fajitas,
    Poppadoms, Salsa, Relish, Chutney, Horseradish, Cranberry sauce, Mint sauce,
    Salad cream, Gherkins, Pickled onions, Crispy onions, Olives, Capers,
    Jalapeños, Anchovies, Sardines, Coconut oil, Coconut cream, Lemon juice, BBQ
    sauce, Sauce, Stock, Stock pots, Curry paste, Tomato paste, Balsamic, Tinned
    tomatoes, Tinned fruit, Rice pudding, Mushy peas, Split peas, Butter beans,
    Black beans, Pearl barley, Quinoa, Bulgur wheat, Polenta, Orzo, Fusilli,
    Macaroni, Tagliatelle, Lasagne sheets, Risotto rice, Rice noodles, Tahini,
    Chia seeds, Seeds, Instant mash, Curry, YR sauce, Baking soda, Bicarbonate
    of soda, Bicarb, Bread mix, Cloves, Cardamom, Garam masala, Cayenne,
    Saffron, Peppercorns, Vanilla, Flaked almonds, Glacé cherries, Mixed peel,
    Mixed fruit, Currants, Prunes, Goose fat, Ghee, Corn, Dressing, Marinade,
    Pickle, Tabasco, Sriracha, Harissa, Miso, Sauerkraut, Sun-dried tomatoes,
    Linguine, Vermicelli, Rigatoni, Ramen, Udon, Semolina, Linseed, Paste`,
  snacks: `
    Crisps, Biscuits, Chocolate, Popcorn, Nuts, Sweets, Crackers, Digestives,
    Cookies, Peanuts, Tortilla chips, Cashews, Jellies, Chewing gum, Rice cakes,
    Cream crackers, Cereal bars, Chocolate biscuits, Dark chocolate, Milk
    chocolate, Crunchie, Roses, White chocolate, Protein bars, Granola bars,
    Bars, Mixed nuts, Almonds, Pistachios, Breadsticks, Oatcakes, Nachos, Prawn
    crackers, Fig rolls, Custard creams, Bourbon creams, Rich tea, Jaffa cakes,
    Shortbread, Ginger nuts, Wafers, Marshmallows, Mints, Jelly babies, Jelly
    beans, Wine gums, Fruit pastilles, Liquorice, Toffees, Fudge, Lollipops,
    Chocolate buttons, Easter eggs, Creme eggs, Selection box, Advent calendar,
    Cheese and onion, Salt and vinegar, Kettle chips, Coconut creams, Walnuts,
    Pecans, Hazelnuts, Trail mix, Pretzels, Popping corn, Chocolates, Truffles,
    Turkish delight, Caramels, Candy canes, Gum, Snacks, Treats, Nibbles,
    Crispbreads`,
  drinks: `
    Water, Wine, Beer, Minerals, Orange juice, Juice, Sparkling water, Coke, Red
    wine, White wine, Squash, Lemonade, Diet Coke, Apple juice, Cordial, Tonic
    water, Smoothies, Gin, Vodka, Prosecco, Cider, Cans, Coke Zero, Energy
    drinks, Fizzy drinks, Fizzy water, Soda water, Ginger ale, Tonic, Ginger
    beer, Red lemonade, Whiskey, Rosé, Cranberry juice, Iced tea, Iced coffee,
    Coconut water, Kombucha, Lager, Stout, Ale, Craft beer, Non-alcoholic beer,
    Champagne, Rum, Brandy, Port, Sherry, Tequila, Mulled wine, Mixers,
    Milkshake, Drinks, Cola, Soda, Whisky, Cava, Vermouth, Liqueur, Elderflower,
    Ice tea, Ice coffee, Milkshakes, Alcohol`,
  household: `
    Toilet roll, Kitchen roll, Washing-up liquid, Bin bags, Dishwasher tablets,
    Washing powder, Bleach, Tin foil, Cling film, Batteries, Light bulbs,
    Sponges, Fabric softener, Candles, Tissues, Washing liquid, Washing pods,
    Washing capsules, Washing tablets, Kitchen spray, Toilet cleaner, Baking
    paper, Freezer bags, Sandwich bags, Air freshener, Matches, Foil,
    Firelighters, Loo roll, Toilet paper, Fabric conditioner, Stain remover,
    Dishwasher salt, Rinse aid, Antibacterial spray, Antibacterial wipes,
    Cleaning wipes, Wipes, Bathroom cleaner, Floor cleaner, Oven cleaner, Glass
    cleaner, Window cleaner, Limescale remover, Drain unblocker, Polish, Cloths,
    Dishcloths, Scourers, Tea towels, Mop, Brush, Hoover bags, Bucket, Clothes
    pegs, Black bags, Recycling bags, Bin liners, Compost, Paper towels,
    Filters, Napkins, Serviettes, Straws, Tea lights, Coal, Briquettes,
    Kindling, Charcoal, Lighter, Bulbs, Sellotape, Wrapping paper, Envelopes,
    Superglue, Christmas crackers, Tin opener, Lunch box, Water filters,
    Descaler, Soda crystals, Fly spray, Plant food, Hot water bottle, Paper,
    Zip-lock bags, Coffee filters, Cleaner, Cleaning spray, Disinfectant,
    Detergent, Dusters, Gloves, Cards, Birthday card, Gift bags, Gift wrap,
    Pens, Stamps, Tape, Glue, Fuses, Plugs, Extension lead, Cocktail sticks,
    Skewers, Cups, Glasses, Plates, Cake tin, Muffin tin, Frying pan, Cheese
    grater, Garlic press, Jam jars, Bin, Balloons, Logs, Christmas lights, Mouse
    traps, Kitchen towel, Blue roll, Trays`,
  toiletries: `
    Toothpaste, Shampoo, Shower gel, Deodorant, Soap, Conditioner, Toothbrushes,
    Hand soap, Hand wash, Tampons, Sanitary towels, Pads, Razors, Cotton wool,
    Cotton buds, Mouthwash, Moisturiser, Face wash, Body wash, Plasters,
    Paracetamol, Vitamins, Shaving foam, Shaving cream, Razor blades, Floss,
    Dental floss, Face wipes, Make-up wipes, Make-up remover, Sun cream, Hand
    cream, Face cream, Body lotion, Lip balm, Bubble bath, Bath salts, Epsom
    salts, Hair dye, Hairspray, Hair gel, Hair bobbins, Hairbrush, Dry shampoo,
    Nail varnish, Nail varnish remover, Nail polish, Panty liners, Condoms,
    Ibuprofen, Painkillers, Throat lozenges, Cough bottle, Antihistamines,
    Contact lens solution, Hand sanitiser, Insect repellent, After sun, Perfume,
    Mascara, Foundation, Make-up, Cod liver oil, Fake tan, Body butter, Micellar
    water, Talcum powder, Tweezers, Tablets, Prescription, Aspirin, Cough
    sweets, Cough syrup, Cough mixture, Eye drops, Nasal spray, Thermometer,
    Bandages, Fish oil, Omega 3, Zinc, Magnesium, Probiotics, Eye cream,
    Antiseptic cream, Lotion, Sunscreen, Cleanser, Toner, Lipstick, Eyeliner,
    Hair ties, Hair clips, Comb, Nail file, Wax strips, Body spray, Aftershave,
    Bath bombs, Hand gel, Face mask, Pregnancy test`,
  baby: `
    Nappies, Baby wipes, Formula, Baby food, Baby milk, Nappy bags, Nappy sacks,
    Nappy cream, Follow-on milk, Soothers, Bibs, Baby bottles, Bottle teats,
    Baby rice, Baby porridge, Rusks, Swim nappies, Pull-ups, Baby shampoo, Baby
    lotion, Baby oil, Baby powder, Teething gel, Gripe water, Breast pads,
    Sterilising tablets, Dummies, Muslin cloths, Food pouches, Water wipes,
    Formula milk, Toddler milk, Teethers, Steriliser`,
  pets: `
    Dog food, Cat food, Cat litter, Dog treats, Cat treats, Puppy food, Kitten
    food, Poo bags, Dog chews, Puppy pads, Bird seed, Bird food, Bird nuts, Fat
    balls, Rabbit food, Hamster food, Fish food, Dog biscuits, Dog shampoo, Hay,
    Sawdust, Flea treatment, Worming tablets, Litter, Catnip, Fish flakes,
    Goldfish flakes, Guinea pig food`,
  frozen: `
    Pizza, Ice cream, Chips, Peas, Frozen peas, Fish fingers, Ice, Oven chips,
    Waffles, Chicken nuggets, Frozen veg, Frozen berries, Potato waffles, Fries,
    Garden peas, Potato wedges, Wedges, Hash browns, Onion rings, Ice pops, Ice
    lollies, Yorkshire puddings, Frozen fruit, Frozen chips, Croquettes, Sweet
    potato fries, Petits pois, Sorbet, Frozen yoghurt, Choc ices, Ice cubes,
    Fish cakes, Chicken goujons, Chicken dippers, Breaded fish, Scampi, Mixed
    veg, Frozen prawns, Gelato, Rösti, Gyoza, Dumplings, Quorn`,
}
