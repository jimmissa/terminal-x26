// Curated Unsplash photos (each ID checked by eye on 2026-11-28). Tags drive keyword search.
export const PHOTOS = [
  ["1509440159596-0249088772ff", "bakery bread loaf rustic"],
  ["1495474472287-4d71bcdd2085", "coffee latte cafe friends"],
  ["1517248135467-4c7edcad34c4", "restaurant dining interior evening"],
  ["1504674900247-0877df9cc836", "food restaurant plates dinner"],
  ["1521017432531-fbd92d768814", "cafe coffee shop interior"],
  ["1560066984-138dadb4c035", "salon hair interior studio"],
  ["1522337360788-8b13dee7a37e", "hair salon beauty stylist"],
  ["1534438327276-14e5300c3a48", "gym fitness weights"],
  ["1571019613454-1cb2f99b2d8b", "fitness workout training personal trainer"],
  ["1490750967868-88aa4486c946", "flowers spring garden yellow"],
  ["1487530811176-3780de880c2d", "florist flowers bouquet wedding roses"],
  ["1555507036-ab1f4038808a", "bakery pastry croissant"],
  ["1486427944299-d1955d23e34d", "bakery cupcakes cake dessert"],
  ["1558961363-fa8fdf82db35", "cookies bakery dessert"],
  ["1497366216548-37526070297c", "office business workspace"],
  ["1556761175-5973dc0f32e7", "business team agency meeting startup"],
  ["1600880292203-757bb62b4baf", "business consulting team clients"],
  ["1629909613654-28e377c37b09", "dental dentist clinic health"],
  ["1441986300917-64674bd600d8", "retail clothing store boutique shop"],
  ["1472851294608-062f824d29cc", "shop store open sign storefront"],
  ["1501339847302-ac426a4a7cbb", "cafe coffee sign"],
  ["1554118811-1e0d58224f24", "cafe coffee interior plants"],
  ["1447933601403-0c6688de566e", "coffee beans roastery"],
  ["1414235077428-338989a2e8c0", "restaurant fine dining dinner wine"],
  ["1565299624946-b28f40a0ae38", "pizza pizzeria restaurant"],
  ["1513104890138-7c749659a591", "pizza italian pizzeria"],
  ["1540189549336-e6e99c3679fe", "salad healthy food fresh"],
  ["1506126613408-eca07ce68773", "yoga wellness meditation studio"],
  ["1544367567-0f2fcb009e0b", "yoga wellness stretching beach"],
  ["1503951914875-452162b0f3f1", "barber grooming shave"],
  ["1585747860715-2ba37e788b70", "barber barbershop interior"],
  ["1416879595882-3373a0480b5b", "garden landscaping plants soil"],
  ["1581578731548-c64695cc6952", "cleaning cleaner home service"],
  ["1504307651254-35680f356dfd", "construction contractor renovation"],
  ["1587300003388-59208cc962cb", "dog pet grooming"],
  ["1450778869180-41d0601e046e", "pets vet veterinary animals"],
  ["1509042239860-f550ce710b93", "coffee latte cafe"],
  ["1559925393-8be0ec4767c8", "cafe street storefront patio"],
  ["1517433670267-08bbd4be890f", "bakery bread display storefront"],
  ["1606787366850-de6330128bfc", "food catering grocery market"],
  ["1488477181946-6428a0291777", "dessert catering strawberry"],
  ["1464306076886-da185f6a9d05", "food healthy catering lunch"],
].map(([id, tags]) => ({ id, tags: tags.split(" ") }));

export const photoUrl = (id, w = 1600) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

// Return photo IDs ranked by how many words of the query match their tags.
export function findPhotos(query, n = 6, exclude = []) {
  const words = String(query || "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
  const scored = PHOTOS.filter((p) => !exclude.includes(p.id))
    .map((p) => ({ p, s: words.reduce((a, w) => a + (p.tags.some((t) => t.startsWith(w) || w.startsWith(t)) ? 1 : 0), 0) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  return scored.slice(0, n).map((x) => x.p.id);
}
