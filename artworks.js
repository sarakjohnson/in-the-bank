/* Museum-verified public-domain paintings. Original colors; see docs/ARTWORK.md. */
(function(root){
  const works = [
  {
    "id": "aic-16568",
    "title": "Water Lilies",
    "artist": "Claude Monet",
    "date": "1906",
    "image": "assets/artworks/aic-16568.jpg",
    "alt": "Painting of a pond seen up close spotted with thickly painted pink and white water lilies and a shadow across the top third of the picture.",
    "sourceUrl": "https://www.artic.edu/artworks/16568",
    "imageUrl": "https://www.artic.edu/iiif/2/3c27b499-af56-f0d5-93b5-a7f2f1ad5813/full/843,/0/default.jpg",
    "metadataUrl": "https://api.artic.edu/api/v1/artworks/16568?fields=id,title,artist_title,date_display,image_id,is_public_domain,credit_line,thumbnail,color,artwork_type_title",
    "museum": "Art Institute of Chicago",
    "creditLine": "Mr. and Mrs. Martin A. Ryerson Collection",
    "isPublicDomain": true,
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "rightsUrl": "https://www.artic.edu/open-access/open-access-images",
    "verifiedOn": "2026-11-29",
    "paletteMatches": [
      {
        "token": "soft-olive",
        "target": "#8E9867",
        "sample": "#789271",
        "coverage": 2
      },
      {
        "token": "cornflower",
        "target": "#7DA3D6",
        "sample": "#5e84a5",
        "coverage": 6
      }
    ]
  },
  {
    "id": "aic-14620",
    "title": "Cliff Walk at Pourville",
    "artist": "Claude Monet",
    "date": "1882",
    "image": "assets/artworks/aic-14620.jpg",
    "alt": "Painting of a cliff overlooking the sea. Two figures in long dresses, one with a parasol, stand on the cliff beneath blue sky.",
    "sourceUrl": "https://www.artic.edu/artworks/14620",
    "imageUrl": "https://www.artic.edu/iiif/2/b0effb1c-ff23-bbaa-f809-9fd94e31c1a0/full/843,/0/default.jpg",
    "metadataUrl": "https://api.artic.edu/api/v1/artworks/14620?fields=id,title,artist_title,date_display,image_id,is_public_domain,credit_line,thumbnail,color,artwork_type_title",
    "museum": "Art Institute of Chicago",
    "creditLine": "Mr. and Mrs. Lewis Larned Coburn Memorial Collection",
    "isPublicDomain": true,
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "rightsUrl": "https://www.artic.edu/open-access/open-access-images",
    "verifiedOn": "2026-11-29",
    "paletteMatches": [
      {
        "token": "soft-olive",
        "target": "#8E9867",
        "sample": "#8c8d6b",
        "coverage": 22.8
      },
      {
        "token": "cornflower",
        "target": "#7DA3D6",
        "sample": "#7d95b6",
        "coverage": 26.6
      }
    ]
  },
  {
    "id": "aic-64818",
    "title": "Stacks of Wheat (End of Summer)",
    "artist": "Claude Monet",
    "date": "1890–91",
    "image": "assets/artworks/aic-64818.jpg",
    "alt": "Painting composed of short, dense brushstrokes depicts two domed stacks of wheat that cast long shadows on a field. The angled light indicates either a rising or setting sun.",
    "sourceUrl": "https://www.artic.edu/artworks/64818",
    "imageUrl": "https://www.artic.edu/iiif/2/a38e2828-ec6f-ece1-a30f-70243449197b/full/843,/0/default.jpg",
    "metadataUrl": "https://api.artic.edu/api/v1/artworks/64818?fields=id,title,artist_title,date_display,image_id,is_public_domain,credit_line,thumbnail,color,artwork_type_title",
    "museum": "Art Institute of Chicago",
    "creditLine": "Gift of Arthur M. Wood, Sr. in memory of Pauline Palmer Wood",
    "isPublicDomain": true,
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "rightsUrl": "https://www.artic.edu/open-access/open-access-images",
    "verifiedOn": "2026-11-29",
    "paletteMatches": [
      {
        "token": "warm-blush",
        "target": "#EEDBD1",
        "sample": "#bbb5a6",
        "coverage": 5.6
      },
      {
        "token": "soft-olive",
        "target": "#8E9867",
        "sample": "#9d9573",
        "coverage": 12.1
      },
      {
        "token": "sea-glass",
        "target": "#C9E0DD",
        "sample": "#afb3af",
        "coverage": 3.5
      }
    ]
  },
  {
    "id": "aic-28560",
    "title": "The Bedroom",
    "artist": "Vincent van Gogh",
    "date": "1889",
    "image": "assets/artworks/aic-28560.jpg",
    "alt": "Painting of bedroom, blue walls, green window, tan bed, red bedding.",
    "sourceUrl": "https://www.artic.edu/artworks/28560",
    "imageUrl": "https://www.artic.edu/iiif/2/6644829f-f292-c5c4-a73c-0356a6fdbf0d/full/843,/0/default.jpg",
    "metadataUrl": "https://api.artic.edu/api/v1/artworks/28560?fields=id,title,artist_title,date_display,image_id,is_public_domain,credit_line,thumbnail,color,artwork_type_title",
    "museum": "Art Institute of Chicago",
    "creditLine": "Helen Birch Bartlett Memorial Collection",
    "isPublicDomain": true,
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "rightsUrl": "https://www.artic.edu/open-access/open-access-images",
    "verifiedOn": "2026-11-29",
    "paletteMatches": [
      {
        "token": "soft-olive",
        "target": "#8E9867",
        "sample": "#889472",
        "coverage": 18.4
      },
      {
        "token": "cornflower",
        "target": "#7DA3D6",
        "sample": "#7692b1",
        "coverage": 14.2
      }
    ]
  },
  {
    "id": "aic-153798",
    "title": "Woman in a Garden",
    "artist": "Berthe Morisot",
    "date": "1882–83",
    "image": "assets/artworks/aic-153798.jpg",
    "alt": "A work made of oil on canvas.",
    "sourceUrl": "https://www.artic.edu/artworks/153798",
    "imageUrl": "https://www.artic.edu/iiif/2/5edb357d-2e8f-8673-d9e8-4b1150af3895/full/843,/0/default.jpg",
    "metadataUrl": "https://api.artic.edu/api/v1/artworks/153798?fields=id,title,artist_title,date_display,image_id,is_public_domain,credit_line,thumbnail,color,artwork_type_title",
    "museum": "Art Institute of Chicago",
    "creditLine": "A Millennium Gift of Sara Lee Corporation",
    "isPublicDomain": true,
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "rightsUrl": "https://www.artic.edu/open-access/open-access-images",
    "verifiedOn": "2026-11-29",
    "paletteMatches": [
      {
        "token": "warm-blush",
        "target": "#EEDBD1",
        "sample": "#c9c2a9",
        "coverage": 3
      },
      {
        "token": "soft-olive",
        "target": "#8E9867",
        "sample": "#8c8c6b",
        "coverage": 20.9
      }
    ]
  },
  {
    "id": "aic-14655",
    "title": "Two Sisters (On the Terrace)",
    "artist": "Pierre-Auguste Renoir",
    "date": "1881",
    "image": "assets/artworks/aic-14655.jpg",
    "alt": "Impressionist painting of two girls on balcony, bright flower hat, knitting basket.",
    "sourceUrl": "https://www.artic.edu/artworks/14655",
    "imageUrl": "https://www.artic.edu/iiif/2/3a608f55-d76e-fa96-d0b1-0789fbc48f1e/full/843,/0/default.jpg",
    "metadataUrl": "https://api.artic.edu/api/v1/artworks/14655?fields=id,title,artist_title,date_display,image_id,is_public_domain,credit_line,thumbnail,color,artwork_type_title",
    "museum": "Art Institute of Chicago",
    "creditLine": "Mr. and Mrs. Lewis Larned Coburn Memorial Collection",
    "isPublicDomain": true,
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "rightsUrl": "https://www.artic.edu/open-access/open-access-images",
    "verifiedOn": "2026-11-29",
    "paletteMatches": [
      {
        "token": "warm-blush",
        "target": "#EEDBD1",
        "sample": "#c4bab2",
        "coverage": 1.7
      },
      {
        "token": "soft-olive",
        "target": "#8E9867",
        "sample": "#8a8e6b",
        "coverage": 15.4
      },
      {
        "token": "sea-glass",
        "target": "#C9E0DD",
        "sample": "#b5bdbd",
        "coverage": 6.3
      }
    ]
  },
  {
    "id": "aic-111436",
    "title": "The Basket of Apples",
    "artist": "Paul Cezanne",
    "date": "c. 1893",
    "image": "assets/artworks/aic-111436.jpg",
    "alt": "Painting of a basket of green and red-yellow apples spilling over into a white cloth placed on a wooden table, with a dark green bottle and a plate of pale biscuits behind.",
    "sourceUrl": "https://www.artic.edu/artworks/111436",
    "imageUrl": "https://www.artic.edu/iiif/2/52ac8996-3460-cf71-cb42-5c4d0aa29b74/full/843,/0/default.jpg",
    "metadataUrl": "https://api.artic.edu/api/v1/artworks/111436?fields=id,title,artist_title,date_display,image_id,is_public_domain,credit_line,thumbnail,color,artwork_type_title",
    "museum": "Art Institute of Chicago",
    "creditLine": "Helen Birch Bartlett Memorial Collection",
    "isPublicDomain": true,
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "rightsUrl": "https://www.artic.edu/open-access/open-access-images",
    "verifiedOn": "2026-11-29",
    "paletteMatches": [
      {
        "token": "warm-blush",
        "target": "#EEDBD1",
        "sample": "#bdb6a1",
        "coverage": 1.5
      },
      {
        "token": "soft-olive",
        "target": "#8E9867",
        "sample": "#8d8e71",
        "coverage": 9.1
      }
    ]
  }
];
  if(typeof module!=='undefined'&&module.exports)module.exports=works;else root.BANK_ARTWORKS=works;
})(globalThis);
