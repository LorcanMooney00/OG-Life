import type { AisleId } from './aisles'

/**
 * Names on packets. Whatever else is written with one is only the flavour, as
 * in "Fanta orange" and "Weetabix chocolate".
 */
export const aisleBrands: Partial<Record<AisleId, string>> = {
  produce: `
    Pink Lady`,
  bakery: `
    Brennans, Pat the Baker, McCambridge, Irish Pride, Mr Kipling`,
  meat: `
    Denny, Galtee, Clonakilty`,
  dairy: `
    Kerrygold, Dairygold, Avonmore, Connacht Gold, Glenisk, Philadelphia,
    Lurpak, Flora, Babybel, Dairylea, Petit Filous, Frubes, Actimel, Activia,
    Müller, Yakult, Benecol, Alpro, Low Low, EasiSingles, Boursin, Cashel Blue,
    Oatly, Laughing Cow, Yoplait`,
  chilled: `
    Cully & Sully`,
  breakfast: `
    Weetabix, Rice Krispies, Coco Pops, Special K, Cheerios, Shreddies, Crunchy
    Nut, Frosties, Alpen, Ready Brek, Flahavan's, Nutella, Barry's, Lyons,
    Bewley's, Nescafé, Kenco, Nespresso, Marmite, Ovaltine, Horlicks, Bonne
    Maman, Kellogg's, Tetley, Twinings`,
  cupboard: `
    Bisto, Oxo, Knorr, Dolmio, Heinz, Batchelors, Pot Noodle, Koka, Nando's, Old
    El Paso, Odlums, Ambrosia, Hellmann's, Lea & Perrins, Uncle Ben's, Loyd
    Grossman, Sacla, Chef, Schwartz, Dr Oetker, Spam, Supernoodles`,
  snacks: `
    Tayto, Pringles, Doritos, Hunky Dorys, Hula Hoops, Walkers, Keogh's, Dairy
    Milk, KitKats, Twix, Mars bars, Snickers, Maltesers, Wispa, Galaxy, Aero,
    Kinder, Lindt, Haribo, Quality Street, Celebrations, Heroes, Kimberley,
    Mikado, Penguins, Club Milk, Hobnobs, Oreos, Ritz, Tuc, Ryvita, Cadbury,
    McVitie's, Jacob's, Terry's, Toblerone, Ferrero Rocher, After Eights,
    Skittles, Starburst, Smarties, M&Ms, Milkybar, Bounty, Rolos, Nature Valley,
    Monster Munch, Skips`,
  drinks: `
    7up, Pepsi, Club Orange, Fanta, Sprite, Lucozade, MiWadi, Ribena,
    Ballygowan, River Rock, Red Bull, Capri-Sun, Fruit Shoots, Robinsons,
    Tropicana, Innocent, Cidona, Guinness, Heineken, Bulmers, Baileys, Jameson,
    Coca-Cola, Schweppes, Volvic, Evian, Carlsberg, Corona, Smithwick's, Peroni,
    Budweiser, Gordon's, Aperol, Monster`,
  household: `
    Fairy, Finish, Persil, Ariel, Surf, Comfort, Lenor, Domestos, Cif, Flash,
    Dettol, Zoflora, Harpic, Febreze, Vanish, Calgon, Andrex, Cushelle, Kleenex,
    Brillo pads, Mr Muscle, Cillit Bang, Toilet Duck, Duracell, Blu Tack, WD-40,
    Air Wick, Ecover, Daz, Bold, Regina, Zip`,
  toiletries: `
    Panadol, Nurofen, Solpadeine, Lemsip, Strepsils, Rennie, Gaviscon, Berocca,
    Dioralyte, Colgate, Sensodyne, Listerine, Nivea, Dove, Radox, Head &
    Shoulders, Gillette, Lynx, Tampax, Vaseline, Savlon, Oral-B, Pantene,
    Tresemmé, Elvive, L'Oréal, Garnier, Carex, Palmolive, E45, Sudafed, Zirtec,
    Compeed, Vicks, Bonjela, Motilium, Imodium`,
  baby: `
    Calpol, Sudocrem, Pampers, Huggies, Aptamil, Cow & Gate, SMA, Liga, Ella's
    Kitchen, Milton, Tommee Tippee`,
  pets: `
    Whiskas, Felix, Sheba, Pedigree, Dreamies, Dentastix, Royal Canin, Iams,
    Bakers, Cesar, Purina, Catsan, Frontline`,
  frozen: `
    Magnums, Cornettos, Viennetta, Ben & Jerry's, Häagen-Dazs, Goodfella's,
    Chicago Town, Birds Eye, Donegal Catch, Green Isle, McCain, Aunt Bessie's,
    Carte D'Or, Solero, Calippo, HB, Strong Roots, Linda McCartney`,
}
