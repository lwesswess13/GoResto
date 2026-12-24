import { PrismaClient, PhotoType } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Début du peuplement intégral GoResto Algérie (Restaurants d'Alger + Promos)...");

  // 1. Nettoyage ordonné pour respecter les contraintes d'intégrité référentielle
  await prisma.pointTransaction.deleteMany();
  await prisma.loyaltyHistory.deleteMany();
  await prisma.loyaltyPass.deleteMany();
  await prisma.dailyCashRegister.deleteMany();
  await prisma.orderPayment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.tableOrder.deleteMany();
  await prisma.review.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.promoSlot.deleteMany();
  await prisma.promotion.deleteMany();
  await prisma.diningTable.deleteMany();
  await prisma.diningArea.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.menuCategory.deleteMany();
  await prisma.restaurantPhoto.deleteMany();
  await prisma.restaurantClosure.deleteMany();
  await prisma.restaurantHour.deleteMany();
  await prisma.restaurantMember.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.commune.deleteMany();
  await prisma.wilaya.deleteMany();
  await prisma.user.deleteMany();

  console.log("✔ Base de données nettoyée.");

  // 2. Création des Wilayas (16 - Alger, 31 - Oran)
  await prisma.wilaya.createMany({
    data: [
      { code: "16", nameFr: "Alger", nameAr: "الجزائر" },
      { code: "31", nameFr: "Oran", nameAr: "وهران" },
    ],
  });

  // 3. Création des Communes d'Alger
  const communeHydra = await prisma.commune.create({
    data: {
      wilayaCode: "16",
      nameFr: "Hydra",
      nameAr: "حيدرة",
      postCode: "16035",
    },
  });

  const communeAinBenian = await prisma.commune.create({
    data: {
      wilayaCode: "16",
      nameFr: "Aïn Benian",
      nameAr: "عين البنيان",
      postCode: "16018",
    },
  });

  const communeBenAknoun = await prisma.commune.create({
    data: {
      wilayaCode: "16",
      nameFr: "Ben Aknoun",
      nameAr: "بن عكنون",
      postCode: "16028",
    },
  });

  const communeAlgerCentre = await prisma.commune.create({
    data: {
      wilayaCode: "16",
      nameFr: "Alger-Centre",
      nameAr: "الجزائر الوسطى",
      postCode: "16000",
    },
  });

  const communeBabElOued = await prisma.commune.create({
    data: {
      wilayaCode: "16",
      nameFr: "Bab El Oued",
      nameAr: "باب الوادي",
      postCode: "16008",
    },
  });

  const communeElBiar = await prisma.commune.create({
    data: {
      wilayaCode: "16",
      nameFr: "El Biar",
      nameAr: "الأبيار",
      postCode: "16030",
    },
  });

  const communeDelyIbrahim = await prisma.commune.create({
    data: {
      wilayaCode: "16",
      nameFr: "Dely Ibrahim",
      nameAr: "دالي إبراهيم",
      postCode: "16020",
    },
  });

  console.log(
    `✔ Communes d'Alger créées (${communeHydra.nameFr}, ${communeAinBenian.nameFr}, ${communeBenAknoun.nameFr}, ${communeAlgerCentre.nameFr}, ${communeBabElOued.nameFr}, ${communeElBiar.nameFr}, ${communeDelyIbrahim.nameFr}).`
  );

  // 4. Hachage bcrypt unique pour les comptes de démonstration (Mot de passe : GoResto2026!)
  const passwordHash = await bcrypt.hash("GoResto2026!", 10);

  // Super Admin & Clients vérifiés
  const superAdmin = await prisma.user.create({
    data: {
      name: "Amine SuperAdmin GoResto",
      email: "admin@goresto.dz",
      phone: "+213661000001",
      passwordHash,
      role: "SUPER_ADMIN",
      status: "ACTIVE",
    },
  });

  const customerKarim = await prisma.user.create({
    data: {
      name: "Karim Benali",
      email: "karim.benali@gmail.com",
      phone: "+213550123456",
      passwordHash,
      role: "CUSTOMER",
      status: "ACTIVE",
    },
  });

  const customerYasmine = await prisma.user.create({
    data: {
      name: "Yasmine Mansouri",
      email: "yasmine.mansouri@gmail.com",
      phone: "+213770654321",
      passwordHash,
      role: "CUSTOMER",
      status: "ACTIVE",
    },
  });

  // 5. Définition complète des 5 restaurants emblématiques d'Alger
  const restaurantsSeedData = [
    {
      owner: {
        name: "Mourad Khelifi (Gérant Le Bardo)",
        email: "owner.lebardo@goresto.dz",
        phone: "+213661112233",
      },
      restaurant: {
        name: "Le Bardo",
        slug: "le-bardo-hydra",
        descriptionFr:
          "Institution gastronomique nichée sur les hauteurs d'Hydra. Le Bardo sublime le patrimoine culinaire algérois dans un cadre feutré mêlant boiseries de cèdre, zelliges anciens et service de haute tradition.",
        descriptionAr: "مؤسسة ذواقة راقية في أعالي حيدرة تقدم أرقى الأطباق الجزائرية الأصيلة.",
        address: "14 Chemin Mackley, Hydra, Alger",
        communeId: communeHydra.id,
        neighborhood: "Hydra",
        latitude: 36.7458,
        longitude: 3.0389,
        phone: "+21323481122",
        email: "contact@lebardo-alger.dz",
        priceRange: 4,
        defaultCapacity: 60,
        avgMealMinutes: 105,
        googlePlaceId: "ChIJLeBardoHydraAlger16035",
        googleRating: 4.7,
        googleReviewsCount: 342,
      },
      photos: [
        {
          url: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1400&q=85",
          altText: "Salle principale feutrée du restaurant Le Bardo à Hydra",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=80",
          altText: "Carré d'agneau rôti aux herbes de l'Atlas",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80",
          altText: "Dressage gastronomique Le Bardo",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=80",
          altText: "Patio extérieur illuminé à Hydra",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=1200&q=80",
          altText: "Assortiment de douceurs algéroises et thé à la menthe",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Entrées Chaudes & Traditionnelles",
          nameAr: "مقبلات تقليدية",
          items: [
            {
              nameFr: "Chorba Frik Royale au Jarret d'Agneau",
              description: "Frik vert concassé du Constantinois, viande d'agneau fondante, coriandre fraîche et citron.",
              priceDZD: 1400,
            },
            {
              nameFr: "Duo de Bourek Annabi & El Djazair",
              description: "Feuilles de dioul artisanales croustillantes farcies au bœuf haché parfumé à la cannelle et crevettes royales.",
              priceDZD: 1600,
            },
            {
              nameFr: "Salade Méchouia tiède à l'Huile d'Olive de Kabylie",
              description: "Poivrons et tomates grillés au feu de bois, ail confit et thon blanc.",
              priceDZD: 1200,
            },
          ],
        },
        {
          nameFr: "Plats Signatures & Tajines d'Alger",
          nameAr: "الأطباق الرئيسية",
          items: [
            {
              nameFr: "Couscous Royal Le Bardo aux 4 Viandes",
              description: "Semoule fine roulée à la main, épaule d'agneau, poulet fermier, merguez artisanales et bouillon parfumé.",
              priceDZD: 3800,
            },
            {
              nameFr: "Chakhchoukha de Biskra à l'Agneau Confit",
              description: "Feuilles de رقاق (rougag) fines arrosées d'une sauce rouge onctueuse aux pois chiches et épices douces.",
              priceDZD: 3400,
            },
            {
              nameFr: "Tajine Zitoune Revisité au Poulet Fermier & Olives Violettes",
              description: "Mijoté au safran véritable, quenelles de veau et champignons frais.",
              priceDZD: 2900,
            },
          ],
        },
        {
          nameFr: "Desserts & Pâtisseries Fines",
          nameAr: "حلويات",
          items: [
            {
              nameFr: "Assiette Dégustation : Dziriettes, Baklawa & Makrout El Louz",
              description: "Accompagnée d'un thé vert infusé à la menthe fraîche et pignons de pin.",
              priceDZD: 1500,
            },
            {
              nameFr: "Mhalbi Algérois à l'Eau de Fleur d'Oranger",
              description: "Crème de riz fine parfumée à la cannelle de Ceylan et pistaches concassées.",
              priceDZD: 950,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerKarim.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 5,
          ambianceRating: 5,
          priceQualityRating: 4,
          comment:
            "Un sans-faute absolu pour notre dîner en famille à Hydra. Le Couscous Royal est d'une finesse exceptionnelle et le service est digne des plus grandes tables.",
          tags: ["En famille", "Spécialités algériennes", "Cadre calme"],
          photos: [
            "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80",
          ],
          restaurantReply:
            "Merci infiniment Monsieur Benali pour votre fidélité ! Toute la brigade du Bardo sera ravie de vous accueillir à nouveau très prochainement.",
        },
      ],
    },
    {
      owner: {
        name: "Cap. Redha Brahimi (Gérant La Madrague Bleue)",
        email: "owner.madrague@goresto.dz",
        phone: "+213552223344",
      },
      restaurant: {
        name: "La Madrague Bleue",
        slug: "la-madrague-bleue-ain-benian",
        descriptionFr:
          "Face au port de pêche d'Aïn Benian (La Madrague), dégustez l'arrivage sauvage du jour : dorades royales, rougets de roche, espadon et crevettes rouges d'Alger grillés au feu de bois.",
        descriptionAr: "أجود الأسماك وفواكه البحر الطازجة مباشرة من ميناء عين البنيان (المضربة).",
        address: "Front de Mer, Port de La Madrague, Aïn Benian, Alger",
        communeId: communeAinBenian.id,
        neighborhood: "Port de La Madrague",
        latitude: 36.8045,
        longitude: 2.9218,
        phone: "+21323304455",
        email: "reservation@madraguebleue.dz",
        priceRange: 3,
        defaultCapacity: 80,
        avgMealMinutes: 95,
        googlePlaceId: "ChIJMadragueBleueAinBenian16",
        googleRating: 4.6,
        googleReviewsCount: 518,
      },
      photos: [
        {
          url: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=1400&q=85",
          altText: "Plateau de fruits de mer et poissons frais de La Madrague",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=1200&q=80",
          altText: "Dorade sauvage grillée au fenouil",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=1200&q=80",
          altText: "Crevettes royales rouges de Méditerranée à la plancha",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80",
          altText: "Table dressée avec vue sur le port d'Aïn Benian",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=1200&q=80",
          altText: "Paëlla marine géante aux calamars et langoustines",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Entrées Marines & Soupes du Pêcheur",
          nameAr: "مقبلات بحرية",
          items: [
            {
              nameFr: "Soupe de Poissons de Roche de La Madrague",
              description: "Servie avec sa rouille maison à l'ail rose, croûtons dorés et gruyère râpé.",
              priceDZD: 1300,
            },
            {
              nameFr: "Calamars Frais Dorés à la Romaine & Sauce Tartare",
              description: "Anneaux de calamars sauvages tendres, citron frais de Chlef.",
              priceDZD: 1850,
            },
            {
              nameFr: "Sardines d'Alger en Escabèche (Dolma Sardine)",
              description: "Filets de sardines fraîches marinés à la dersa algéroise, cumin et coriandre.",
              priceDZD: 1250,
            },
          ],
        },
        {
          nameFr: "Pêche Sauvage du Jour au Feu de Bois",
          nameAr: "أسماك مشوية",
          items: [
            {
              nameFr: "Crevettes Rouges Royales de Cherchell Grillées (300g)",
              description: "Saisies à la plancha à l'huile d'olive vierge, fleur de sel et persillade.",
              priceDZD: 4600,
            },
            {
              nameFr: "Dorade Royale Sauvage Entière au Four",
              description: "Cuite sur lit de pommes de terre fondantes, tomates cerises et olives noires.",
              priceDZD: 3500,
            },
            {
              nameFr: "Paëlla Royale de La Madrague (Par personne)",
              description: "Riz safrané, gambas, moules, anneaux d'encornets et filet de mérou.",
              priceDZD: 3100,
            },
          ],
        },
        {
          nameFr: "Desserts Frais",
          nameAr: "التحليات",
          items: [
            {
              nameFr: "Tarte au Citron de Mitidja Meringuée",
              description: "Pâte sablée pur beurre et crème acidulée au citron frais.",
              priceDZD: 950,
            },
            {
              nameFr: "Coupe Glacée Artisanale Pistache & Nougat",
              description: "Trois boules artisanales avec éclats d'amandes grillées.",
              priceDZD: 850,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerYasmine.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 4,
          ambianceRating: 5,
          priceQualityRating: 5,
          comment:
            "Les crevettes rouges et la dorade sauvage étaient d'une fraîcheur incomparable ! La terrasse face au port de La Madrague au coucher du soleil vaut le détour.",
          tags: ["Vue mer / panoramique", "Terrasse agréable", "Entre amis"],
          photos: [
            "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80",
          ],
          restaurantReply:
            "Chère Madame Mansouri, merci pour ce superbe retour ! Nos pêcheurs rentrent au port chaque matin à 6h pour vous garantir cette fraîcheur.",
        },
      ],
    },
    {
      owner: {
        name: "Sofiane Touati (Gérant Dar El Bey)",
        email: "owner.darelbey@goresto.dz",
        phone: "+213771334455",
      },
      restaurant: {
        name: "Dar El Bey",
        slug: "dar-el-bey-sidi-yahia",
        descriptionFr:
          "Au cœur de l'artère animée de Sidi Yahia, Dar El Bey célèbre l'art des grillades au charbon de bois et des grands plats mijotés algériens dans une atmosphère conviviale et familiale.",
        descriptionAr: "دار الباي في سيدي يحيى: مشويات فاخرة على الفحم وأطباق تقليدية عائلية.",
        address: "42 Boulevard Sidi Yahia, Hydra, Alger",
        communeId: communeHydra.id,
        neighborhood: "Sidi Yahia",
        latitude: 36.7412,
        longitude: 3.0465,
        phone: "+21323548899",
        email: "contact@darelbey-dz.com",
        priceRange: 3,
        defaultCapacity: 75,
        avgMealMinutes: 90,
        googlePlaceId: "ChIJDarElBeySidiYahiaAlger",
        googleRating: 4.5,
        googleReviewsCount: 289,
      },
      photos: [
        {
          url: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1400&q=85",
          altText: "Grillades au charbon de bois chez Dar El Bey Sidi Yahia",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?auto=format&fit=crop&w=1200&q=80",
          altText: "Épaule d'agneau méchoui dorée au four",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=1200&q=80",
          altText: "Assortiment de salades algériennes et kemias",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80",
          altText: "Salle familiale chaleureuse de Dar El Bey",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?auto=format&fit=crop&w=1200&q=80",
          altText: "Kalbelouz et thé traditionnel en fin de repas",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Kemias & Entrées du Bey",
          nameAr: "مقبلات دار الباي",
          items: [
            {
              nameFr: "Assiette de 5 Kemias Algéroises",
              description: "Zaalouk d'aubergines fumées, houmous à l'huile de Kabylie, betteraves marinées, olives cassées et hmiss piquant.",
              priceDZD: 1500,
            },
            {
              nameFr: "Hmiss Traditionnel au Charbon & Galette Kesra Chaude",
              description: "Poivrons verts grillés à la flamme, tomates fraîches et huile d'olive nouvelle.",
              priceDZD: 900,
            },
          ],
        },
        {
          nameFr: "Grillades au Feu de Bois & Méchoui",
          nameAr: "المشويات والمشوي",
          items: [
            {
              nameFr: "Méchoui d'Agneau des Hauts Plateaux (Portion 400g)",
              description: "Épaule d'agneau rôtie 5 heures à basse température, servie avec riz basmati aux amandes.",
              priceDZD: 3600,
            },
            {
              nameFr: "Plateau Grillades Mixte Dar El Bey",
              description: "Côtelettes d'agneau, brochettes de filet de bœuf, chiche taouk mariné et merguez maison.",
              priceDZD: 3300,
            },
            {
              nameFr: "Rechta Algéroise au Poulet Fermier",
              description: "Pâtes fraîches artisanales étirées à la main, sauce blanche parfumée à la cannelle, navets et pois chiches.",
              priceDZD: 2400,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerKarim.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 5,
          ambianceRating: 4,
          priceQualityRating: 5,
          comment:
            "Le hmiss au charbon et le méchoui d'agneau sont incroyables. Les portions sont très généreuses pour le prix à Sidi Yahia !",
          tags: ["Portions généreuses", "En famille", "Service rapide"],
          photos: [],
          restaurantReply:
            "Barak Allahou fik Monsieur Benali ! Au plaisir de vous revoir autour de nos grillades.",
        },
      ],
    },
    {
      owner: {
        name: "Nabil Zerrouki (Gérant Le Cèdre Royal)",
        email: "owner.cedreroyal@goresto.dz",
        phone: "+213661998877",
      },
      restaurant: {
        name: "Le Cèdre Royal",
        slug: "le-cedre-royal-val-dhydra",
        descriptionFr:
          "Adresse prisée des déjeuners d'affaires et dîners élégants au Val d'Hydra. Le Cèdre Royal marie gastronomie méditerranéenne, pièces de bœuf maturées et mezzés levantins haut de gamme.",
        descriptionAr: "الأرز الملكي في فال ديدرا: مطبخ متوسطي راقٍ ومثالي لغداء العمل.",
        address: "18 Route du Val d'Hydra, Ben Aknoun, Alger",
        communeId: communeBenAknoun.id,
        neighborhood: "Val d'Hydra",
        latitude: 36.7525,
        longitude: 3.0241,
        phone: "+21323591010",
        email: "conciergerie@lecedreroyal.dz",
        priceRange: 4,
        defaultCapacity: 65,
        avgMealMinutes: 100,
        googlePlaceId: "ChIJLeCedreRoyalValHydraAlger",
        googleRating: 4.8,
        googleReviewsCount: 195,
      },
      photos: [
        {
          url: "https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=1400&q=85",
          altText: "Cadre élégant et contemporain du Cèdre Royal au Val d'Hydra",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1558030006-450675393462?auto=format&fit=crop&w=1200&q=80",
          altText: "Filet de bœuf grillé et réduction au poivre noir",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&q=80",
          altText: "Salade méditerranéenne fraîcheur",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1578474846511-04ba529f0b88?auto=format&fit=crop&w=1200&q=80",
          altText: "Salon privé VIP pour réunions d'affaires au Val d'Hydra",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=1200&q=80",
          altText: "Fondant au chocolat noir grand cru et glace vanille",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Entrées Méditerranéennes & Mezzés Chauds",
          nameAr: "مقبلات متوسطية",
          items: [
            {
              nameFr: "Burrata Crémeuse des Pouilles & Tomates Anciennes de Tipaza",
              description: "Pesto de basilic frais, pignons torréfiés et filet de vinaigre balsamique vieilli.",
              priceDZD: 2100,
            },
            {
              nameFr: "Carpaccio de Bœuf au Parmesan 24 Mois & Roquette",
              description: "Tranches fines de filet de bœuf, câpres et huile d'olive vierge extra.",
              priceDZD: 1950,
            },
          ],
        },
        {
          nameFr: "Viandes d'Exception & Poissons Nobles",
          nameAr: "اللحوم والأسماك الفاخرة",
          items: [
            {
              nameFr: "Filet de Bœuf Rossini au Foie Gras de Canard Poêlé",
              description: "Cœur de filet tendre, écrasé de pommes de terre à l'huile de truffe blanche.",
              priceDZD: 4900,
            },
            {
              nameFr: "Pavé de Saumon Sauvage Rôti au Miel & Sésame",
              description: "Servi avec un risotto crémeux aux asperges vertes et zestes de citron.",
              priceDZD: 4200,
            },
            {
              nameFr: "Tagliatelles Fraîches aux Crevettes Royales & Bisque",
              description: "Pâtes fraîches maison, réduction de crustacés et basilic ciselé.",
              priceDZD: 3100,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerYasmine.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 5,
          ambianceRating: 5,
          priceQualityRating: 4,
          comment:
            "Cadre idéal au Val d'Hydra pour un déjeuner professionnel. Calme, stationnement facile avec voiturier et le filet de bœuf était cuit à la perfection.",
          tags: ["Repas d'affaires", "Cadre calme", "Service rapide"],
          photos: [],
          restaurantReply:
            "Nous vous remercions Madame Mansouri. Notre espace VIP reste à votre disposition pour vos prochains déjeuners de direction.",
        },
      ],
    },
    {
      owner: {
        name: "Meriem Belkacem (Gérante Casbah Lounge)",
        email: "owner.casbahlounge@goresto.dz",
        phone: "+213558445566",
      },
      restaurant: {
        name: "Casbah Lounge",
        slug: "casbah-lounge-alger-centre",
        descriptionFr:
          "Situé sur la mythique rue Didouche Mourad à Alger-Centre, Casbah Lounge fusionne cuisine urbaine néo-algérienne, brunchs gourmands et salon de thé aux pâtisseries traditionnelles revisitées.",
        descriptionAr: "قصبة لاونج في شارع ديدوش مراد بالجزائر الوسطى: أجواء عصرية وحلويات تقليدية.",
        address: "68 Rue Didouche Mourad, Alger-Centre, Alger",
        communeId: communeAlgerCentre.id,
        neighborhood: "Didouche Mourad",
        latitude: 36.7689,
        longitude: 3.0512,
        phone: "+21323712233",
        email: "hello@casbahlounge.dz",
        priceRange: 2,
        defaultCapacity: 50,
        avgMealMinutes: 75,
        googlePlaceId: "ChIJCasbahLoungeDidoucheAlger",
        googleRating: 4.6,
        googleReviewsCount: 412,
      },
      photos: [
        {
          url: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1400&q=85",
          altText: "Ambiance branchée du Casbah Lounge rue Didouche Mourad",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1200&q=80",
          altText: "Burger Gourmet El Bahdja au cheddar affiné",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1579954115545-a95591f28bfc?auto=format&fit=crop&w=1200&q=80",
          altText: "Smoothies frais et mojitos vierges à la menthe d'Alger",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=80",
          altText: "Thé à la menthe et pâtisseries algéroises",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=1200&q=80",
          altText: "Assiette Brunch complet du week-end à Alger-Centre",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Cuisine Urbaine & Spécialités Fusion",
          nameAr: "أطباق عصرية",
          items: [
            {
              nameFr: "Smash Burger El Bahdja Double Bœuf & Sauce Maison",
              description: "Pain brioché toasté, double steak smashé, cheddar affiné, oignons caramélisés et frites maison aux épices.",
              priceDZD: 1650,
            },
            {
              nameFr: "Club Sandwich Casbah au Poulet Mariné & Avocat",
              description: "Pain complet artisanal, blanc de volaille grillé, œuf bio et salade croquante.",
              priceDZD: 1400,
            },
            {
              nameFr: "Tajine Mtewem Express en Cassolette Individuelle",
              description: "Boulettes de viande hachée aux amandes, sauce blanche à l'ail confit et pois chiches.",
              priceDZD: 2100,
            },
          ],
        },
        {
          nameFr: "Douceurs de la Casbah & Boissons Signature",
          nameAr: "حلويات القصبة والمشروبات",
          items: [
            {
              nameFr: "Trilogie de Pâtisseries Algéroises & Café Turc à la Cardamome",
              description: "Tcharek M'sakar, Mkhabez aux amandes et Griwech au miel pur.",
              priceDZD: 1200,
            },
            {
              nameFr: "Cheesecake Pistache de Bronte & Fleur d'Oranger",
              description: "Biscuit croustillant et coulis intense à la pistache torréfiée.",
              priceDZD: 1100,
            },
            {
              nameFr: "Citronnade Fraîche Menthe & Gingembre (Cherbet revisité)",
              description: "Pressée minute avec les citrons de Boufarik et feuilles de menthe fraîche.",
              priceDZD: 650,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerKarim.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 5,
          ambianceRating: 5,
          priceQualityRating: 5,
          comment:
            "Le meilleur spot sur Didouche Mourad ! Le Burger El Bahdja est délicieux et les pâtisseries traditionnelles avec le café turc sont un pur régal.",
          tags: ["Entre amis", "Romantique", "Service rapide"],
          photos: [],
          restaurantReply:
            "Merci beaucoup Karim ! Toute l'équipe du Casbah Lounge vous attend pour tester notre nouveau brunch du vendredi.",
        },
      ],
    },
    {
      owner: {
        name: "Sofiane Rahmani (Gérant Dar Safran)",
        email: "owner.darsafran@goresto.dz",
        phone: "+213551200101",
      },
      restaurant: {
        name: "Dar Safran",
        slug: "dar-safran-hydra",
        descriptionFr:
          "Cuisine méditerranéenne & grillades au feu de bois sur terrasse ombragée à Hydra.",
        descriptionAr: "دار الزعفران - مطبخ متوسطي ومشويات على الحطب",
        communeId: communeHydra.id,
        neighborhood: "Hydra",
        address: "18 Rue Yahia Mazouni, Hydra, Alger",
        latitude: 36.7468,
        longitude: 3.0355,
        phone: "+21323482210",
        email: "contact@darsafran.dz",
        priceRange: 3,
        minNoticeMinutes: 60,
        googlePlaceId: "ChIJDarSafranHydra16035",
        googleRating: 4.8,
        googleReviewsCount: 142,
      },
      promoPercent: 20,
      promoCode: "SAFRAN20",
      promoName: "Offre Terrasse Hydra -20%",
      photos: [
        {
          url: "/images/home/hero-algiers.jpg",
          altText: "Terrasse méditerranéenne de Dar Safran à Hydra",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&q=80",
          altText: "Salle intérieure chaleureuse Dar Safran",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&q=80",
          altText: "Grillades au feu de bois Dar Safran",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80",
          altText: "Ambiance du soir Dar Safran",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200&q=80",
          altText: "Table dressée Dar Safran",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Grillades au Feu de Bois",
          nameAr: "مشويات على الحطب",
          items: [
            {
              nameFr: "Côte d'Agneau Grillée au Romarin & Safran",
              description: "Légumes rôtis de saison et sauce vierge aux herbes.",
              priceDZD: 3200,
            },
            {
              nameFr: "Brochettes de Lotte & Gambas Marinées",
              description: "Riz basmati safrané et citron confit.",
              priceDZD: 3500,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerKarim.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 5,
          ambianceRating: 5,
          priceQualityRating: 5,
          comment: "Superbe terrasse à Hydra et grillades parfaitement maîtrisées.",
          tags: ["Terrasse", "Service top"],
          photos: [],
          restaurantReply: "Merci Karim ! Au plaisir de vous revoir très vite chez Dar Safran.",
        },
      ],
    },
    {
      owner: {
        name: "Nabil Ziani (Gérant Le Comptoir de Sidi Yahia)",
        email: "owner.comptoir@goresto.dz",
        phone: "+213551200102",
      },
      restaurant: {
        name: "Le Comptoir de Sidi Yahia",
        slug: "le-comptoir-sidi-yahia",
        descriptionFr:
          "Bistronomie algéroise, viandes maturées et desserts maison au cœur de Sidi Yahia.",
        descriptionAr: "لو كونتوار سيدي يحيى - بيسترونومي ولحوم معتقة",
        communeId: communeHydra.id,
        neighborhood: "Sidi Yahia",
        address: "42 Rue Sidi Yahia, Hydra, Alger",
        latitude: 36.7439,
        longitude: 3.0402,
        phone: "+21323489012",
        email: "bonjour@comptoir-sidiyahia.dz",
        priceRange: 3,
        minNoticeMinutes: 60,
        googlePlaceId: "ChIJComptoirSidiYahia16035",
        googleRating: 4.7,
        googleReviewsCount: 98,
      },
      promoPercent: 30,
      promoCode: "COMPTOIR30",
      promoName: "Happy Hour Bistronomie -30%",
      photos: [
        {
          url: "/images/home/hero-algiers.jpg",
          altText: "Le Comptoir de Sidi Yahia",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200&q=80",
          altText: "Salle bistronomique",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&q=80",
          altText: "Pièce de bœuf maturée",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80",
          altText: "Comptoir du soir",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&q=80",
          altText: "Desserts maison",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Viandes & Bistronomie",
          nameAr: "لحوم و أطباق خاصة",
          items: [
            {
              nameFr: "Entrecôte Maturée 28 Jours & Purée Truffée",
              description: "Jus corsé au poivre noir et échalotes confites.",
              priceDZD: 3800,
            },
            {
              nameFr: "Fondant au Chocolat Noir & Glace Vanille Bourbon",
              description: "Préparé minute, cœur coulant.",
              priceDZD: 950,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerYasmine.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 5,
          ambianceRating: 5,
          priceQualityRating: 4,
          comment: "Viandes exceptionnelles et ambiance très soignée sur Sidi Yahia.",
          tags: ["Bistronomie", "Cadre chic"],
          photos: [],
          restaurantReply: "Merci beaucoup Yasmine, à très bientôt !",
        },
      ],
    },
    {
      owner: {
        name: "Samira Boudiaf (Gérante La Terrasse d'El Biar)",
        email: "owner.elbiar@goresto.dz",
        phone: "+213551200103",
      },
      restaurant: {
        name: "La Terrasse d'El Biar",
        slug: "la-terrasse-el-biar",
        descriptionFr:
          "Vue panoramique sur la baie d'Alger, cuisine du marché et tajines mijotés.",
        descriptionAr: "شرفة الأبيار - إطلالة بانورامية على خليج الجزائر",
        communeId: communeElBiar.id,
        neighborhood: "El Biar",
        address: "11 Boulevard Bougara, El Biar, Alger",
        latitude: 36.7662,
        longitude: 3.0308,
        phone: "+21323914455",
        email: "contact@terrasse-elbiar.dz",
        priceRange: 2,
        minNoticeMinutes: 60,
        googlePlaceId: "ChIJTerrasseElBiar16030",
        googleRating: 4.7,
        googleReviewsCount: 76,
      },
      promoPercent: 15,
      promoCode: "ELBIAR15",
      promoName: "Vue Baie d'Alger -15%",
      photos: [
        {
          url: "/images/home/hero-algiers.jpg",
          altText: "Vue panoramique La Terrasse d'El Biar",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80",
          altText: "Salle vitrée El Biar",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&q=80",
          altText: "Ambiance familiale",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&q=80",
          altText: "Tajine traditionnel",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200&q=80",
          altText: "Dîner au coucher du soleil",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Tajines & Cuisine du Marché",
          nameAr: "طواجن ومطبخ اليوم",
          items: [
            {
              nameFr: "Tajine d'Agneau aux Pruneaux & Amandes",
              description: "Mijoté 4 heures aux épices douces et sésame torréfié.",
              priceDZD: 2400,
            },
            {
              nameFr: "Dorade Royale Rôtie au Fenouil",
              description: "Légumes grillés et huile d'olive de Kabylie.",
              priceDZD: 2800,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerKarim.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 4,
          ambianceRating: 5,
          priceQualityRating: 5,
          comment: "Vue magnifique sur la baie d'Alger, idéal pour un dîner en famille.",
          tags: ["Vue mer", "En famille"],
          photos: [],
          restaurantReply: "Merci Karim, toute l'équipe de La Terrasse d'El Biar vous remercie !",
        },
      ],
    },
    {
      owner: {
        name: "Hichem Mansouri (Gérant Table El-Djazair)",
        email: "owner.eldjazair@goresto.dz",
        phone: "+213551200104",
      },
      restaurant: {
        name: "Table El-Djazair",
        slug: "table-el-djazair-alger-centre",
        descriptionFr:
          "Recettes ancestrales revisitées au cœur d'Alger-Centre dans un décor raffiné.",
        descriptionAr: "مائدة الجزائر - أطباق تقليدية عصرية",
        communeId: communeAlgerCentre.id,
        neighborhood: "Alger-Centre",
        address: "25 Rue Larbi Ben M'hidi, Alger-Centre, Alger",
        latitude: 36.7715,
        longitude: 3.0589,
        phone: "+21321631122",
        email: "contact@table-eldjazair.dz",
        priceRange: 3,
        minNoticeMinutes: 60,
        googlePlaceId: "ChIJTableElDjazair16000",
        googleRating: 4.8,
        googleReviewsCount: 115,
      },
      promoPercent: 15,
      promoCode: "DJAZAIR15",
      promoName: "Découverte Gastronomique -15%",
      photos: [
        {
          url: "/images/home/hero-algiers.jpg",
          altText: "Table El-Djazair Alger-Centre",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&q=80",
          altText: "Salle principale Table El-Djazair",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80",
          altText: "Art de la table algérois",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&q=80",
          altText: "Rechta revisitée",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200&q=80",
          altText: "Salon privé",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Patrimoine Revisité",
          nameAr: "التراث الجزائري",
          items: [
            {
              nameFr: "Rechta Fermière à la Canelle & Pois Chiches Confits",
              description: "Pâtes fraîches roulées à la main, volaille fermière.",
              priceDZD: 2200,
            },
            {
              nameFr: "Mtewem Royal aux Amandes Grillées",
              description: "Boulettes d'agneau parfumées à l'ail et cumin.",
              priceDZD: 2900,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerYasmine.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 5,
          ambianceRating: 5,
          priceQualityRating: 5,
          comment: "Un vrai voyage culinaire au centre d'Alger, service impeccable.",
          tags: ["Gastronomique", "Alger-Centre"],
          photos: [],
          restaurantReply: "Merci Yasmine ! Ravi que notre carte vous ait séduite.",
        },
      ],
    },
    {
      owner: {
        name: "Rayan Kaci (Gérant Braises & Smash Dely)",
        email: "owner.smashdely@goresto.dz",
        phone: "+213551200105",
      },
      restaurant: {
        name: "Braises & Smash Dely",
        slug: "braises-smash-dely-ibrahim",
        descriptionFr:
          "Burgers artisanaux, frites maison et milkshakes à Dely Ibrahim.",
        descriptionAr: "براز آند سماش دالي إبراهيم - برغر حرفي",
        communeId: communeDelyIbrahim.id,
        neighborhood: "Dely Ibrahim",
        address: "14 Rue Ahmed Ouaked, Dely Ibrahim, Alger",
        latitude: 36.7535,
        longitude: 2.9875,
        phone: "+21323309988",
        email: "hello@braises-smash.dz",
        priceRange: 1,
        minNoticeMinutes: 30,
        googlePlaceId: "ChIJBraisesSmashDely16020",
        googleRating: 4.6,
        googleReviewsCount: 64,
      },
      promoPercent: 25,
      promoCode: "SMASH25",
      promoName: "Menu Smash -25%",
      photos: [
        {
          url: "/images/home/hero-algiers.jpg",
          altText: "Braises & Smash Dely Ibrahim",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=1200&q=80",
          altText: "Double Smash Burger maison",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80",
          altText: "Salle urbaine Dely Ibrahim",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&q=80",
          altText: "Comptoir commandes",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200&q=80",
          altText: "Frites maison & sauces",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Smash Burgers & Sides",
          nameAr: "سماش برغر",
          items: [
            {
              nameFr: "Double Smash Dely & Cheddar Affiné",
              description: "Pain brioché maison, oignons caramélisés et sauce secrète.",
              priceDZD: 1150,
            },
            {
              nameFr: "Frites Fraîches Croustillantes & Sauce Truffe",
              description: "Pommes de terre locales coupées chaque matin.",
              priceDZD: 450,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerKarim.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 4,
          ambianceRating: 5,
          priceQualityRating: 5,
          comment: "Meilleur smash burger de Dely Ibrahim, rapide et généreux.",
          tags: ["Entre amis", "Street Food"],
          photos: [],
          restaurantReply: "Merci Karim ! À très vite pour un nouveau Smash.",
        },
      ],
    },
    {
      owner: {
        name: "Lina Haddad (Gérante Atelier Brunch Ben Aknoun)",
        email: "owner.atelierbrunch@goresto.dz",
        phone: "+213551200106",
      },
      restaurant: {
        name: "Atelier Brunch Ben Aknoun",
        slug: "atelier-brunch-ben-aknoun",
        descriptionFr:
          "Café de spécialité, viennoiseries chaudes et assiettes brunch à Ben Aknoun.",
        descriptionAr: "أتيليه برانش بن عكنون - قهوة مختصة وبرانش",
        communeId: communeBenAknoun.id,
        neighborhood: "Ben Aknoun",
        address: "8 Rue des Frères Bouadou, Ben Aknoun, Alger",
        latitude: 36.7591,
        longitude: 3.0052,
        phone: "+21323791234",
        email: "contact@atelierbrunch.dz",
        priceRange: 2,
        minNoticeMinutes: 30,
        googlePlaceId: "ChIJAtelierBrunch16028",
        googleRating: 4.8,
        googleReviewsCount: 89,
      },
      promoPercent: 20,
      promoCode: "BRUNCH20",
      promoName: "Formule Brunch Matin -20%",
      photos: [
        {
          url: "/images/home/hero-algiers.jpg",
          altText: "Atelier Brunch Ben Aknoun",
          isCover: true,
        },
        {
          url: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&q=80",
          altText: "Espace café lumineux",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80",
          altText: "Assiettes brunch",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200&q=80",
          altText: "Viennoiseries maison",
          isCover: false,
        },
        {
          url: "https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&q=80",
          altText: "Terrasse matin",
          isCover: false,
        },
      ],
      categories: [
        {
          nameFr: "Assiettes Brunch & Café",
          nameAr: "برانش و قهوة",
          items: [
            {
              nameFr: "Assiette Brunch Signature (Œufs Bénédicte & Avocat)",
              description: "Pain au levain toasté, saumon fumé et jus pressé.",
              priceDZD: 1950,
            },
            {
              nameFr: "Pancakes Sirop d'Érable & Fruits Rouges",
              description: "Pâte légère maison, chantilly vanille.",
              priceDZD: 1100,
            },
          ],
        },
      ],
      reviews: [
        {
          userId: customerYasmine.id,
          rating: 5,
          foodRating: 5,
          serviceRating: 5,
          ambianceRating: 5,
          priceQualityRating: 5,
          comment: "Super adresse pour le brunch du samedi à Ben Aknoun.",
          tags: ["Brunch", "Cosy"],
          photos: [],
          restaurantReply: "Merci Yasmine ! Au plaisir de vous servir votre prochain brunch.",
        },
      ],
    },
  ];

  // 6. Insertion séquentielle de chaque restaurant avec son propriétaire, ses 5 photos, son menu, ses 3 zones/6 tables, ses 7 jours d'horaires et ses avis
  for (let i = 0; i < restaurantsSeedData.length; i++) {
    const item = restaurantsSeedData[i];

    // Créer le propriétaire dédié
    const ownerUser = await prisma.user.create({
      data: {
        name: item.owner.name,
        email: item.owner.email,
        phone: item.owner.phone,
        passwordHash,
        role: "RESTAURATEUR_OWNER",
        status: "ACTIVE",
      },
    });

    // Calculer la moyenne initiale à partir des avis du seed
    const reviewsCount = item.reviews.length;
    const averageRating =
      reviewsCount > 0
        ? Number(
            (
              item.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewsCount
            ).toFixed(2)
          )
        : 0;

    // Créer le restaurant
    const createdRestaurant = await prisma.restaurant.create({
      data: {
        ...item.restaurant,
        status: "ACTIVE",
        isAutoConfirm: true,
        isOnboarded: true,
        requireBillAmountOnExit: true,
        ownerFullName: item.owner.name,
        ownerPhone: item.owner.phone,
        legalBusinessName: `SARL ${item.restaurant.name.toUpperCase()} ALGER`,
        tradeRegisterNumber: `16/00-${1002003 + i}B26`,
        averageRating,
        reviewsCount,
      },
    });

    // Rattacher le propriétaire dans RestaurantMember
    await prisma.restaurantMember.create({
      data: {
        restaurantId: createdRestaurant.id,
        userId: ownerUser.id,
        role: "OWNER",
        canViewFinances: true,
        canManageMenu: true,
        canManagePhotos: true,
        canManageTables: true,
        canManageStaff: true,
      },
    });

    // Créer les 5 photos obligatoires
    for (let pIdx = 0; pIdx < item.photos.length; pIdx++) {
      const p = item.photos[pIdx];
      await prisma.restaurantPhoto.create({
        data: {
          restaurantId: createdRestaurant.id,
          url: p.url,
          altText: p.altText,
          sortOrder: pIdx + 1,
          isCover: p.isCover,
          type: p.isCover ? PhotoType.COVER : PhotoType.GALLERY,
        },
      });
    }

    // Créer les promotions et créneaux promo (PromoSlot + Promotion) pour que les badges promo s'affichent
    const promoPercent =
      "promoPercent" in item && typeof item.promoPercent === "number"
        ? item.promoPercent
        : 20;
    const promoCode =
      "promoCode" in item && typeof item.promoCode === "string"
        ? item.promoCode
        : `GORESTO${i + 1}20`;
    const promoName =
      "promoName" in item && typeof item.promoName === "string"
        ? item.promoName
        : `Offre GoResto -${promoPercent}%`;

    await prisma.promotion.create({
      data: {
        restaurantId: createdRestaurant.id,
        name: promoName,
        code: promoCode,
        discountType: "PERCENT",
        discountValue: promoPercent,
        minOrderDZD: 2000,
        isActive: true,
      },
    });

    for (let day = 0; day <= 6; day++) {
      await prisma.promoSlot.create({
        data: {
          restaurantId: createdRestaurant.id,
          dayOfWeek: day,
          startTime: "19:00",
          endTime: "21:30",
          discountPercent: promoPercent,
          maxCovers: 16,
          label: `Offre Soir -${promoPercent}%`,
          isActive: true,
        },
      });
    }

    // Créer les 7 jours d'horaires d'ouverture (Midi & Soir)
    for (let day = 0; day <= 6; day++) {
      await prisma.restaurantHour.create({
        data: {
          restaurantId: createdRestaurant.id,
          dayOfWeek: day,
          lunchOpen: day === 5 ? "13:00" : "12:00", // Vendredi ouverture après la prière
          lunchClose: "15:30",
          dinnerOpen: "19:00",
          dinnerClose: day === 4 || day === 5 ? "23:45" : "23:00",
          isClosed: false,
        },
      });
    }

    // Créer les catégories et plats en DZD
    for (let cIdx = 0; cIdx < item.categories.length; cIdx++) {
      const cat = item.categories[cIdx];
      const createdCat = await prisma.menuCategory.create({
        data: {
          restaurantId: createdRestaurant.id,
          nameFr: cat.nameFr,
          nameAr: cat.nameAr,
          sortOrder: cIdx + 1,
        },
      });

      for (const dish of cat.items) {
        await prisma.menuItem.create({
          data: {
            categoryId: createdCat.id,
            nameFr: dish.nameFr,
            description: dish.description,
            priceDZD: dish.priceDZD,
            isAvailable: true,
          },
        });
      }
    }

    // Créer 3 zones de salle et 6 tables physiques par restaurant
    const areaMain = await prisma.diningArea.create({
      data: {
        restaurantId: createdRestaurant.id,
        name: "Salle Principale",
      },
    });
    const areaTerrace = await prisma.diningArea.create({
      data: {
        restaurantId: createdRestaurant.id,
        name: "Terrasse & Patio",
      },
    });
    const areaVip = await prisma.diningArea.create({
      data: {
        restaurantId: createdRestaurant.id,
        name: "Salon Privé / Famille",
      },
    });

    const tablesConfig = [
      { name: "T1", minCovers: 2, maxCovers: 2, areaId: areaMain.id },
      { name: "T2", minCovers: 2, maxCovers: 4, areaId: areaMain.id },
      { name: "T3", minCovers: 4, maxCovers: 6, areaId: areaMain.id },
      { name: "T4 (Terrasse)", minCovers: 2, maxCovers: 4, areaId: areaTerrace.id },
      { name: "T5 (Terrasse)", minCovers: 2, maxCovers: 4, areaId: areaTerrace.id },
      { name: "T6 (Salon VIP)", minCovers: 6, maxCovers: 10, areaId: areaVip.id },
    ];

    const createdTables = [];
    for (const t of tablesConfig) {
      const tbl = await prisma.diningTable.create({
        data: {
          restaurantId: createdRestaurant.id,
          areaId: t.areaId,
          name: t.name,
          minCovers: t.minCovers,
          maxCovers: t.maxCovers,
          isActive: true,
        },
      });
      createdTables.push(tbl);
    }

    // Créer les réservations honorées (COMPLETED) et leurs avis certifiés associés
    for (let rIdx = 0; rIdx < item.reviews.length; rIdx++) {
      const rev = item.reviews[rIdx];
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - (3 + i));

      const completedRes = await prisma.reservation.create({
        data: {
          referenceNumber: `GR-2026-ALG${i + 1}${rIdx + 1}`,
          restaurantId: createdRestaurant.id,
          userId: rev.userId,
          tableId: createdTables[1].id,
          guestName:
            rev.userId === customerKarim.id
              ? "Karim Benali"
              : "Yasmine Mansouri",
          guestPhone:
            rev.userId === customerKarim.id ? "+213550123456" : "+213770654321",
          guestEmail:
            rev.userId === customerKarim.id
              ? "karim.benali@gmail.com"
              : "yasmine.mansouri@gmail.com",
          date: pastDate,
          time: "20:00",
          covers: 4,
          status: "COMPLETED",
          billAmountDZD: 11800,
          seatedAt: pastDate,
          completedAt: pastDate,
        },
      });

      await prisma.review.create({
        data: {
          restaurantId: createdRestaurant.id,
          userId: rev.userId,
          reservationId: completedRes.id,
          rating: rev.rating,
          foodRating: rev.foodRating,
          serviceRating: rev.serviceRating,
          ambianceRating: rev.ambianceRating,
          priceQualityRating: rev.priceQualityRating,
          comment: rev.comment,
          tags: rev.tags,
          photos: rev.photos,
          restaurantReply: rev.restaurantReply,
          repliedAt: new Date(),
          status: "PUBLISHED",
        },
      });
    }

    // Créer également une réservation COMPLETED sans avis pour permettre de tester immédiatement PostMealReviewModal avec le compte karim.benali@gmail.com
    if (i === 0) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      await prisma.reservation.create({
        data: {
          referenceNumber: "GR-2026-TESTAVIS",
          restaurantId: createdRestaurant.id,
          userId: customerKarim.id,
          tableId: createdTables[0].id,
          guestName: "Karim Benali",
          guestPhone: "+213550123456",
          guestEmail: "karim.benali@gmail.com",
          date: yesterday,
          time: "20:30",
          covers: 2,
          status: "COMPLETED",
          billAmountDZD: 8400,
          seatedAt: yesterday,
          completedAt: yesterday,
        },
      });
    }

    console.log(
      `✔ Restaurant créé : ${createdRestaurant.name} (/restaurant/${createdRestaurant.slug}) — Propriétaire : ${item.owner.email}`
    );
  }

  console.log("==========================================================");
  console.log("🎉 SEED GORESTO ALGER TERMINÉ AVEC SUCCÈS !");
  console.log("Mot de passe universel de test : GoResto2026!");
  console.log("- Super Admin : admin@goresto.dz");
  console.log("- Client Test (avec repas prêt à noter) : karim.benali@gmail.com");
  console.log("- Gérant Le Bardo (Hydra) : owner.lebardo@goresto.dz");
  console.log("- Gérant La Madrague Bleue (Aïn Benian) : owner.madrague@goresto.dz");
  console.log("- Gérant Dar El Bey (Sidi Yahia) : owner.darelbey@goresto.dz");
  console.log("- Gérant Le Cèdre Royal (Val d'Hydra) : owner.cedreroyal@goresto.dz");
  console.log("- Gérante Casbah Lounge (Alger-Centre) : owner.casbahlounge@goresto.dz");
  console.log("==========================================================");
}

main()
  .catch((e) => {
    console.error("❌ Erreur lors du seed GoResto:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
