/* Curated price tiers are approximate, not Yelp prices. Logo assets come from official restaurant sites; see restaurants/sources.json. */
const berkeleyRestaurants = [
  {
    "title": "Berkeley Social Club",
    "cuisine": [
      "Korean",
      "American"
    ],
    "price": 2,
    "year": 2016,
    "metadataSource": "https://sf.eater.com/2016/9/6/12821372/fall-restaurant-openings-san-francisco-2016",
    "synopsis": "Korean American brunch, comfort food and shared plates.",
    "poster": "./restaurants/0.png",
    "posterSource": "https://static.wixstatic.com/media/7734e0_079b78a06dc94b5ca6e6d0754bc04ce4~mv2.png",
    "logoWebsite": "https://www.berkeley-socialclub.com/restaurant",
    "yelpRating": 4.1,
    "yelpSource": "https://www.yelp.com/search?find_desc=Berkeley%20Social%20Club&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Chez Panisse",
    "cuisine": [
      "California",
      "French"
    ],
    "price": 4,
    "year": 1971,
    "metadataSource": "https://visit-berkeley.com/dining/",
    "synopsis": "Seasonal California cooking with French roots and a changing farm-to-table menu.",
    "poster": "./restaurants/1.png",
    "posterSource": "https://www.chezpanisse.com/wp-content/uploads/2020/10/cropped-logo.png",
    "logoWebsite": "https://www.chezpanisse.com/",
    "yelpRating": 4.1,
    "yelpSource": "https://www.yelp.com/search?find_desc=Chez%20Panisse&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Cheese Board Pizza",
    "cuisine": [
      "Pizza",
      "Vegetarian"
    ],
    "price": 1,
    "year": 1985,
    "metadataSource": "https://www.visitberkeley.com/directory/cheese-board-collective-culinary-adventures/",
    "synopsis": "Worker-owned pizzeria with one seasonal vegetarian pizza each day. Pizza service began in 1985; the cheese shop dates to 1967.",
    "poster": "./restaurants/2.png",
    "posterSource": "https://cheeseboardcollective.coop/wp-content/uploads/2016/11/giftcard-300x171.png",
    "logoWebsite": "https://cheeseboardcollective.coop/onlineorders/",
    "yelpRating": 4.6,
    "yelpSource": "https://www.yelp.com/search?find_desc=Cheese%20Board%20Pizza&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Top Dog",
    "cuisine": [
      "American",
      "Hot dogs"
    ],
    "price": 1,
    "year": 1966,
    "metadataSource": "https://visit-berkeley.com/dining/",
    "synopsis": "Casual counter serving grilled sausages and hot dogs near campus.",
    "poster": "./restaurants/3.png",
    "posterSource": "https://www.topdoghotdogs.com/images/logo_black_header.png",
    "logoWebsite": "https://www.topdoghotdogs.com/",
    "yelpRating": 4.2,
    "yelpSource": "https://www.yelp.com/search?find_desc=Top%20Dog&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Noodle Dynasty",
    "cuisine": [
      "Chinese",
      "Noodles"
    ],
    "price": 2,
    "year": 2022,
    "metadataSource": "https://chemistry.berkeley.edu/node/2323",
    "synopsis": "Chinese noodle soups and hand-pulled noodles. Berkeley location opened November 2022 (date supplied by the collection owner).",
    "poster": "./restaurants/4.png",
    "posterSource": "https://media.snackpass.co/storage/v1/render/image/public/website-assets/8b5fd3a1-04e3-47d9-aec5-c63957acf1b5/1758925724811-is1igigl5jb.png?width=200&height=200&resize=contain",
    "logoWebsite": "https://noodledynasty.club/",
    "yelpRating": 4.5,
    "yelpSource": "https://www.yelp.com/search?find_desc=Noodle%20Dynasty&find_loc=Berkeley%2C+CA",
    "openedDate": "2022-11",
    "openingDateSource": "User-provided opening date",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Imm Thai Street Food",
    "cuisine": [
      "Thai",
      "Noodles"
    ],
    "price": 2,
    "year": 2014,
    "metadataSource": "https://berkeleyhighjacket.com/2021/features/sizzle-spice-imm-thai-thrills-patrons",
    "synopsis": "Thai street food, noodle dishes, curries and rice plates.",
    "poster": "./restaurants/5.png",
    "posterSource": "https://images.squarespace-cdn.com/content/v1/5e9491b8bb182a1caddcb6bf/1587374660412-XNLHSE83SZ3QT2UA7MEP/Artboard+17.png?format=1500w",
    "logoWebsite": "https://www.immthaistreetfood.com/",
    "yelpRating": 4.1,
    "yelpSource": "https://www.yelp.com/search?find_desc=Imm%20Thai%20Street%20Food&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "La Note",
    "cuisine": [
      "French",
      "Brunch"
    ],
    "price": 2,
    "year": 1997,
    "metadataSource": "https://visit-berkeley.com/dining/",
    "synopsis": "Proven\u00e7al breakfast and brunch with a garden patio.",
    "poster": "./restaurants/6.png",
    "posterSource": "https://static.wixstatic.com/media/4886f1_0955e176fb8d4d7e8529ed552f752353~mv2.png",
    "logoWebsite": "https://www.lanoterestaurant.com/",
    "yelpRating": 3.9,
    "yelpSource": "https://www.yelp.com/search?find_desc=La%20Note&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Mezzo",
    "cuisine": [
      "American",
      "Salads",
      "Sandwiches"
    ],
    "price": 2,
    "year": 1983,
    "metadataSource": "https://www.mezzo-berkeley.com/",
    "synopsis": "Large salads and sandwiches on homemade bread. Established as Cafe Intermezzo in 1983; reopened as Mezzo in 2017.",
    "poster": "./restaurants/7.png",
    "posterSource": "https://images.squarespace-cdn.com/content/v1/5ad518d3f2e6b1e9b8e8487d/93eb9c79-9f85-4b2f-9e2e-2413bfacdac1/2024-11-13_Mezzo+Trifold+Menu.png",
    "logoWebsite": "https://www.mezzo-berkeley.com/",
    "yelpRating": 4.2,
    "yelpSource": "https://www.yelp.com/search?find_desc=Mezzo&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Jupiter",
    "cuisine": [
      "Pizza",
      "American"
    ],
    "price": 2,
    "year": 1992,
    "metadataSource": "https://www.jupiterbeer.com/history",
    "synopsis": "Wood-fired pizza, craft beer and live music in a garden patio.",
    "poster": "./restaurants/8.png",
    "posterSource": "https://images.squarespace-cdn.com/content/v1/578fdb9959cc68a958c278c3/1473973180930-YRZR370QIGBFMKVQEY0E/Asset+1.png?format=1500w",
    "logoWebsite": "https://www.jupiterbeer.com/",
    "yelpRating": 3.9,
    "yelpSource": "https://www.yelp.com/search?find_desc=Jupiter&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Comal",
    "cuisine": [
      "Mexican",
      "Oaxacan"
    ],
    "price": 3,
    "year": 2012,
    "metadataSource": "https://www.kqed.org/bayareabites/42885/new-mexican-restaurant-comal-opens-its-doors-berkeley",
    "synopsis": "Oaxacan-inspired Mexican cooking, masa dishes and cocktails.",
    "poster": "./restaurants/9.png",
    "posterSource": "https://images.getbento.com/accounts/4771a02641dbeb8c77cbdfeca1a53ff6/media/KXusbfkhTXypoZUhh3Af_Comal_Logo_RGB_WebRes.png",
    "logoWebsite": "https://www.comalberkeley.com/",
    "yelpRating": 3.4,
    "yelpSource": "https://www.yelp.com/search?find_desc=Comal&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Ippudo",
    "cuisine": [
      "Japanese",
      "Noodles",
      "Ramen"
    ],
    "price": 2,
    "year": 2017,
    "metadataSource": "https://www.kqed.org/bayareabites/119400/an-invitation-to-slurp-famous-japanese-ramen-empire-ippudo-to-open-in-berkeley-on-july-28",
    "synopsis": "Japanese ramen specializing in Hakata-style tonkotsu broth.",
    "poster": "./restaurants/10.png",
    "posterSource": "https://cdn.prod.website-files.com/679a5a89664463d8da922929/683a2dbba706563196daa87c_ippudo-logo3.png",
    "logoWebsite": "https://www.ippudous.com/",
    "yelpRating": 3.6,
    "yelpSource": "https://www.yelp.com/search?find_desc=Ippudo&find_loc=Berkeley%2C+CA",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Freshroll",
    "cuisine": [
      "Vietnamese",
      "Rolls"
    ],
    "price": 2,
    "year": 2020,
    "metadataSource": "https://freshrollsf.com/business/2702",
    "synopsis": "Vietnamese-inspired fresh rolls, bowls and noodles. Berkeley location opened January 13, 2020 (date supplied by the collection owner).",
    "poster": "./restaurants/11.png",
    "posterSource": "https://doordash-static.s3-us-west-2.amazonaws.com/media/photosV2/b69390e4-8582-46e6-8ddd-ff865056d464-retina-large.png",
    "logoWebsite": "https://freshrollsf.com/en-US",
    "yelpRating": 4.3,
    "yelpSource": "https://www.yelp.com/search?find_desc=Freshroll&find_loc=Berkeley%2C+CA",
    "openedDate": "2020-01-13",
    "openingDateSource": "User-provided opening date",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  },
  {
    "title": "Zhangliang Malatang",
    "cuisine": [
      "Chinese",
      "Sichuan",
      "Hot pot"
    ],
    "price": 2,
    "year": 2024,
    "metadataSource": "https://coverage-d8fcd6f60dcab764df70fed928f6c989.web.ordersave.com/berkeley",
    "synopsis": "Customizable Chinese malatang with vegetables, noodles and proteins in spicy broth. Berkeley location opened July 2024 (date supplied by the collection owner).",
    "poster": "./restaurants/12.png",
    "posterSource": "https://website-cdn.menusifu.com/wp-content/uploads/zlmalatang.us/2026/07/7151.png",
    "logoWebsite": "https://www.zlmalatang.us/",
    "yelpRating": 3.8,
    "yelpSource": "https://www.yelp.com/search?find_desc=Zhangliang%20Malatang&find_loc=Berkeley%2C+CA",
    "openedDate": "2024-07",
    "openingDateSource": "User-provided opening date",
    "yelpRatingSource": "Collection owner, December 1, 2026"
  }
];
const RestaurantCollection = {
  sources: [
    ['personal','personal labels','your labels and strengths pull restaurants toward shared theme magnets.'],
    ['cuisine','cuisine type','overlap of the listed cuisine tags (intersection / union).'],
    ['price','price','similarity of approximate $–$$$$ price tiers; these are curated estimates, not Yelp prices.'],
    ['year','year opened','opening-year proximity over 60 years.'],
    ['yelp','Yelp star rating','similarity of 1–5 star ratings. Ratings supplied by the collection owner on December 1, 2026; edit them in the collection panel.']
  ],
  score(key,a,b,ratings={}) {
    if(key==='cuisine') { const union=new Set([...a.cuisine,...b.cuisine]); return a.cuisine.filter(c=>b.cuisine.includes(c)).length/union.size; }
    const x=key==='yelp' ? ratings[a.title]?.value ?? a.yelpRating : a[key];
    const y=key==='yelp' ? ratings[b.title]?.value ?? b.yelpRating : b[key];
    return x==null || y==null ? null : Math.max(0,1-Math.abs(x-y)/({price:3,year:60,yelp:4}[key]));
  },
  matrices(ratings={}) { return Object.fromEntries(['cuisine','price','year','yelp'].map(key=>[key,berkeleyRestaurants.map((a,i)=>berkeleyRestaurants.map((b,j)=>i===j?1:this.score(key,a,b,ratings)??.5))])); },
  hasRatings(ratings={}) {return berkeleyRestaurants.every(item=>Number.isFinite(ratings[item.title]?.value ?? item.yelpRating));}
};
const restaurantSynopsisData={inputs:berkeleyRestaurants.map(r=>r.synopsis),scores:RestaurantCollection.matrices().cuisine};
const restaurantMediaData={sources:{}};
